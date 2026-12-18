/** @vitest-environment jsdom */
/**
 * D4: entrar na Inbox sem conversa na URL abre a primeira à vista, mas abrir
 * sozinha NÃO é ler. `POST /read` também manda o visto azul ao cliente:
 *
 *  - abertura automática: nenhum POST, contador intacto, URL sem `?c=`;
 *  - mensagem recebida com ela aberta: nenhum POST, o contador sobe;
 *  - ação da pessoa (`engage`): 1 POST, e daí em diante é uma conversa comum.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ markConversationRead: vi.fn() }));
vi.mock("@/features/inbox-v2/api/conversations", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/inbox-v2/api/conversations")>()),
  markConversationRead: api.markConversationRead,
}));
const sse = vi.hoisted(() => ({ handlers: null as Record<string, (data: unknown) => void> | null }));
vi.mock("@/hooks/use-sse", () => ({
  subscribeSSEEvents: vi.fn((_url: string, handlers: Record<string, (data: unknown) => void>) => {
    sse.handlers = handlers;
    return () => {
      sse.handlers = null;
    };
  }),
  useSSEConnected: () => true,
}));
const toastCtx = vi.hoisted(() => ({ register: vi.fn(() => () => {}) }));
vi.mock("@/features/inbox-v2/context/message-toast-context", () => ({
  useMessageToast: () => ({ registerActiveConversation: toastCtx.register }),
}));
vi.mock("@/lib/api", () => ({ apiUrl: (path: string) => `http://api.test${path}` }));

import { firstVisibleConversationId } from "@/components/crm/conversation-column";
import type { ConversationListRow } from "@/features/inbox-v2/api";
import {
  useMarkConversationRead,
  useMarkConversationReadIfUnread,
} from "@/features/inbox-v2/hooks/use-conversation-actions";
import { useInboxActiveConversation } from "@/features/inbox-v2/hooks/use-inbox-active-conversation";
import { useInboxAutoOpen } from "@/features/inbox-v2/hooks/use-inbox-auto-open";
import { useInboxRealtime } from "@/features/inbox-v2/hooks/use-realtime";

const T0 = "2026-10-06T12:00:00.000Z";
const LIST_KEY = ["inbox-conversations", "todos", {}, ""] as const;
const NUMBERS: Record<string, number> = { A: 11, B: 12, C: 13 };

const row = (id: string, unreadCount: number) =>
  ({
    id,
    number: NUMBERS[id],
    status: "OPEN",
    channel: "whatsapp",
    channelId: "ch_1",
    contactId: `ct-${id}`,
    contact: { id: `ct-${id}`, name: `Contato ${id}` },
    assignedToId: "u_me",
    unreadCount,
    hasHumanReply: false,
    lastMessageDirection: "in",
    lastMessageAt: T0,
    lastInboundAt: T0,
    updatedAt: T0,
    createdAt: T0,
    closedAt: null,
  }) as unknown as ConversationListRow;

function makeClient(rows: ConversationListRow[]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  qc.setQueryData(LIST_KEY, { pages: [{ items: rows }], pageParams: [null] });
  return qc;
}
const unreadOf = (qc: QueryClient, id: string) =>
  qc
    .getQueryData<{ pages: { items: ConversationListRow[] }[] }>(LIST_KEY)
    ?.pages[0]?.items.find((r) => r.id === id)?.unreadCount;

const VISIBLE_TABS = [{ id: "todos" as const }];
const TAB = ["todos" as const];
const noop = () => {};

/** A mesma ligação da página (`_v2-client.tsx`), com os hooks de verdade. */
function useScreen({ rows, enabled = true }: { rows: ConversationListRow[]; enabled?: boolean }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [autoOpenedId, setAutoOpenedId] = useState<string | null>(null);
  const passive = activeId !== null && activeId === autoOpenedId;
  const markReadIfUnread = useMarkConversationReadIfUnread();
  const { mutate } = useMarkConversationRead();
  const { conversationApiId, urlHydrated } = useInboxActiveConversation({
    activeId,
    setActiveId,
    rows,
    listData: rows,
    visibleTabs: VISIBLE_TABS,
    tab: TAB,
    replaceTab: noop,
    passive,
  });
  useInboxRealtime({
    activeConversationId: conversationApiId,
    currentUserId: "u_me",
    onOpenConversationInbound: (id) => mutate(id),
    passive,
  });
  const { engage } = useInboxAutoOpen({
    enabled,
    ready: urlHydrated,
    activeId,
    setActiveId,
    autoOpenedId,
    setAutoOpenedId,
    firstId: () => rows[0]?.id ?? null,
    listVersion: rows,
    markReadIfUnread,
  });
  return { activeId, setActiveId, passive, engage };
}

function mount(rows: ConversationListRow[], enabled = true) {
  const qc = makeClient(rows);
  const view = renderHook(useScreen, {
    initialProps: { rows, enabled },
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    ),
  });
  return { qc, view };
}

const settle = () => act(async () => { await Promise.resolve(); });
function inbound(conversationId: string) {
  act(() => {
    sse.handlers!.new_message!({
      conversationId,
      contactId: `ct-${conversationId}`,
      direction: "in",
      content: "oi",
      messageType: "text",
      timestamp: "2026-10-06T12:00:05.000Z",
    });
  });
}

let narrow = false;
beforeEach(() => {
  narrow = false;
  api.markConversationRead.mockReset().mockResolvedValue(undefined);
  toastCtx.register.mockClear();
  window.history.replaceState(null, "", "/inbox");
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 })));
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: narrow, media: q, addEventListener: noop, removeEventListener: noop }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("abrir a primeira conversa sozinha", () => {
  it("não marca como lida, nem com mensagem recebida; marca depois da ação da pessoa", async () => {
    const { qc, view } = mount([row("A", 2), row("B", 1)]);
    expect(view.result.current.activeId).toBe("A");
    expect(view.result.current.passive).toBe(true);
    await settle();
    inbound("A");
    await settle();
    expect(api.markConversationRead).not.toHaveBeenCalled();
    expect(unreadOf(qc, "A")).toBe(3);
    // Não é "conversa aberta" para os avisos, nem vai para a URL.
    expect(toastCtx.register).not.toHaveBeenCalled();
    expect(window.location.search).toBe("");

    act(() => {
      view.result.current.engage();
      view.result.current.engage();
    });
    await waitFor(() => expect(api.markConversationRead).toHaveBeenCalledTimes(1));
    expect(api.markConversationRead).toHaveBeenCalledWith("A");
    expect(unreadOf(qc, "A")).toBe(0);
    expect(view.result.current.activeId).toBe("A");
    expect(toastCtx.register).toHaveBeenCalledWith("A");
    expect(window.location.search).toBe("?c=11");

    // Daí em diante, mensagem recebida marca como lida (comportamento de sempre).
    inbound("A");
    await waitFor(() => expect(api.markConversationRead).toHaveBeenCalledTimes(2));
  });

  it("não lidas mandadas pelo servidor aparecem enquanto ninguém agiu", async () => {
    const { qc } = mount([row("A", 0)]);
    act(() => {
      sse.handlers!.conversation_updated!({ conversationId: "A", unreadCount: 4 });
    });
    await settle();
    expect(unreadOf(qc, "A")).toBe(4);
    expect(api.markConversationRead).not.toHaveBeenCalled();
  });

  it("a lista que se atualiza sozinha não troca a conversa aberta", () => {
    const { view } = mount([row("A", 1), row("B", 0)]);
    view.rerender({ rows: [row("C", 1), row("A", 1)], enabled: true });
    expect(view.result.current.activeId).toBe("A");
    view.rerender({ rows: [row("C", 1)], enabled: true });
    expect(view.result.current.activeId).toBe("A");
    expect(view.result.current.passive).toBe(true);
  });

  it("conversa da URL continua valendo, sem ser tratada como automática", () => {
    window.history.replaceState(null, "", "/inbox?c=12");
    const { view } = mount([row("A", 1), row("B", 1)]);
    expect(view.result.current.activeId).toBe("B");
    expect(view.result.current.passive).toBe(false);
  });

  it("fila vazia espera a primeira conversa", () => {
    const { view } = mount([]);
    expect(view.result.current.activeId).toBeNull();
    view.rerender({ rows: [row("B", 1)], enabled: true });
    expect(view.result.current.activeId).toBe("B");
    expect(view.result.current.passive).toBe(true);
  });

  it("voltar pelo navegador para a Inbox sem conversa abre a primeira de novo, sem ler", async () => {
    const { view } = mount([row("A", 0), row("B", 0)]);
    act(() => view.result.current.setActiveId("B"));
    expect(window.location.search).toBe("?c=12");
    expect(view.result.current.passive).toBe(false);
    act(() => {
      window.history.replaceState(null, "", "/inbox");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(view.result.current.activeId).toBe("A");
    expect(view.result.current.passive).toBe(true);
    await settle();
    expect(api.markConversationRead).not.toHaveBeenCalled();
  });

  it("não abre na clássica nem no celular", () => {
    expect(mount([row("A", 1)], false).view.result.current.activeId).toBeNull();
    cleanup();
    narrow = true;
    expect(mount([row("A", 1)]).view.result.current.activeId).toBeNull();
  });
});

describe("firstVisibleConversationId", () => {
  const card = (id: string, queueTab: string, lastActivityAt: string) =>
    ({ id, queueTab, lastActivityAt }) as unknown as Parameters<typeof firstVisibleConversationId>[0][number];
  const cards = [card("n", "esperando", "2026-10-06T12:00:00Z"), card("v", "entrada", "2026-10-05T12:00:00Z")];

  it("segue a ordenação e pula a seção recolhida", () => {
    const tabs = ["entrada", "esperando"];
    const porFila = firstVisibleConversationId(cards, tabs);
    const primeira = cards.find((c) => c.id === porFila)!;
    localStorage.setItem("inbox:collapsed-queues", JSON.stringify([primeira.queueTab]));
    expect(firstVisibleConversationId(cards, tabs)).toBe(cards.find((c) => c.id !== porFila)!.id);
    localStorage.setItem("inbox:collapsed-queues", JSON.stringify(tabs));
    expect(firstVisibleConversationId(cards, tabs)).toBeNull();
    localStorage.setItem("inbox:multi-queue-ordenacao", "1");
    expect(firstVisibleConversationId(cards, tabs)).toBe("n");
    expect(firstVisibleConversationId([], ["entrada"])).toBeNull();
  });
});
