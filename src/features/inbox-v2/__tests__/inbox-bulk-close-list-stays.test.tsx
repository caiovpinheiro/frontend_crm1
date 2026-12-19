/** @vitest-environment jsdom */
/**
 * Lote de encerramento × lista montada: em "Todas" com filtro de servidor, cada
 * bloco do lote cortava a lista para a 1ª página e cancelava o "carregar mais";
 * e a aba guardava duas cópias de cada conversa encerrada, mesmo das que nunca
 * mostrou.
 *
 * Harness: `useInboxRealtime` real, QueryClient real, SSE e `fetch` simulados.
 */
import {
  InfiniteQueryObserver,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sse = vi.hoisted(() => ({
  handlers: null as Record<string, (data: unknown) => void> | null,
}));
vi.mock("@/hooks/use-sse", () => ({
  subscribeSSEEvents: vi.fn((_url: string, handlers: Record<string, (data: unknown) => void>) => {
    sse.handlers = handlers;
    return () => {
      sse.handlers = null;
    };
  }),
  useSSEConnected: () => true,
}));
vi.mock("@/features/inbox-v2/context/message-toast-context", () => ({
  useMessageToast: () => ({ registerActiveConversation: () => () => {} }),
}));
vi.mock("@/lib/api", () => ({ apiUrl: (path: string) => `http://api.test${path}` }));

import type { ConversationListRow, InboxFilters, TabCounts } from "@/features/inbox-v2/api";
import { useCachedConversationRow } from "@/features/inbox-v2/hooks/use-cached-conversation-row";
import { useInboxRealtime } from "@/features/inbox-v2/hooks/use-realtime";
import { setInboxViewerScope } from "@/features/inbox-v2/inbox-viewer-scope";

const T0 = "2026-12-18T12:00:00.000Z";
const T1 = "2026-12-18T12:00:30.000Z";
const ME = "u_me";
const CHANNEL: InboxFilters = { channelIds: ["ch_1"] };

type Page = { items: ConversationListRow[]; total?: number };
type ListCache = { pages: Page[]; pageParams: unknown[] };

function row(n: number, over: Partial<ConversationListRow> = {}): ConversationListRow {
  return {
    id: `c${n}`,
    number: n,
    status: "OPEN",
    channel: "whatsapp",
    channelId: "ch_1",
    contact: { id: `ct-${n}`, name: `Contato ${n}`, phone: null },
    assignedToId: ME,
    assignedTo: { id: ME, name: "Eu", type: "HUMAN" },
    unreadCount: 0,
    hasHumanReply: true,
    lastMessageDirection: "in",
    lastMessageAt: T0,
    lastInboundAt: T0,
    updatedAt: T0,
    createdAt: T0,
    closedAt: null,
    ...over,
  } as unknown as ConversationListRow;
}
const closed = (n: number, over: Partial<ConversationListRow> = {}) =>
  row(n, { status: "RESOLVED", closedAt: T1, ...over });

/** Evento que o lote publica por conversa, com o `card` do barramento. */
const closeEvent = (n: number) => ({
  conversationId: `c${n}`,
  status: "RESOLVED",
  closedAt: T1,
  card: closed(n),
});

let qc: QueryClient;
const listFetch = vi.fn();
const fetchMock = vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 }));

/** Lista montada com duas páginas já carregadas (quem rolou). */
function mountList(tab: string, filters: InboxFilters, pages: ConversationListRow[][]) {
  const key = ["inbox-conversations", tab, filters, ""] as const;
  qc.setQueryData(key, {
    pages: pages.map((items) => ({ items, total: 1283 })),
    pageParams: pages.map((_, i) => i + 1),
  });
  new InfiniteQueryObserver<Page>(qc, {
    queryKey: key,
    queryFn: async () => {
      listFetch(tab);
      return qc.getQueryData<ListCache>(key)!.pages[0]!;
    },
    initialPageParam: 1,
    getNextPageParam: () => undefined,
    staleTime: Infinity,
  }).subscribe(() => {});
  return key;
}
const pagesOf = (key: readonly unknown[]) =>
  qc.getQueryData<ListCache>(key)!.pages.map((p) => p.items.map((r) => r.id));
const copies = () => qc.getQueryCache().findAll({ queryKey: ["inbox-conversation"] }).length;

function mountRealtime(activeId: string | null = null, passive = false) {
  return renderHook(
    () => {
      useInboxRealtime({ activeConversationId: activeId, currentUserId: ME, passive });
      return useCachedConversationRow(activeId);
    },
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
      ),
    },
  );
}
function emit(data: unknown) {
  act(() => sse.handlers!.conversation_updated!(data));
}
const settle = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(5_000);
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.setSystemTime(Date.parse(T1));
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  setInboxViewerScope(qc, { userId: ME, ownOnly: false });
  listFetch.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  qc.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("encerramento fora das páginas carregadas, em 'Todas' com filtro", () => {
  it.each<[string, InboxFilters]>([
    ["canal", CHANNEL],
    ["etapa", { stageIds: ["s1"] }],
    ["etiqueta", { tagIds: ["t1"] }],
    ["origem", { sources: ["site"] }],
  ])("%s: não busca, não corta a lista e não guarda cópia", async (_name, filters) => {
    const key = mountList("todos", filters, [[row(1)], [row(2)]]);
    mountRealtime();

    for (let n = 100; n < 150; n++) emit(closeEvent(n));
    await settle();

    expect(listFetch).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(pagesOf(key)).toEqual([["c1"], ["c2"]]);
    expect(copies()).toBe(0);
  });

  it("card que está na lista muda para encerrada no lugar", async () => {
    const key = mountList("todos", CHANNEL, [[row(1)], [row(2)]]);
    mountRealtime();

    emit(closeEvent(2));
    await settle();

    expect(pagesOf(key)).toEqual([["c1"], ["c2"]]);
    expect(qc.getQueryData<ListCache>(key)!.pages[1]!.items[0]!.status).toBe("RESOLVED");
    expect(listFetch).not.toHaveBeenCalled();
  });

  it("'Encerradas' com filtro segue buscando: ali o card entra mesmo", async () => {
    mountList("finalizados", CHANNEL, [[closed(1)]]);
    mountRealtime();

    emit(closeEvent(100));
    await settle();

    expect(listFetch).toHaveBeenCalledTimes(1);
  });
});

describe("continua entrando na lista certa", () => {
  it("encerrada que reabre: entra em Aguardando e busca 'Todas' com filtro", async () => {
    const waiting = mountList("esperando", {}, [[row(1)]]);
    mountList("todos", CHANNEL, [[row(1)]]);
    mountRealtime();

    emit(closeEvent(100));
    await settle();
    expect(pagesOf(waiting)).toEqual([["c1"]]);
    expect(listFetch).not.toHaveBeenCalled();

    emit({ conversationId: "c100", status: "OPEN", closedAt: null, card: row(100) });
    await settle();
    expect(pagesOf(waiting)).toEqual([["c100", "c1"]]);
    expect(listFetch.mock.calls).toEqual([["todos"]]);
  });

  it.each([
    ["aberta", row(100, { assignedToId: "u_bia" })],
    ["encerrada", closed(100, { assignedToId: "u_bia" })],
  ])("%s que muda de responsável: busca a lista filtrada por ele", async (_name, card) => {
    mountList("todos", { ownerIds: ["u_bia"] }, [[row(1, { assignedToId: "u_bia" })]]);
    mountRealtime();

    emit({
      conversationId: "c100",
      assignedToId: "u_bia",
      assignedTo: { id: "u_bia", name: "Bia", type: "HUMAN" },
      previousAssignedToId: ME,
      card,
    });
    await settle();

    expect(listFetch).toHaveBeenCalledTimes(1);
  });

  it("aberta fora da lista que muda de responsável entra no topo da aba dela", async () => {
    const waiting = mountList("esperando", {}, [[row(1)]]);
    mountRealtime();

    emit({ conversationId: "c100", assignedToId: ME, previousAssignedToId: "u_bia", card: row(100) });
    await settle();

    expect(pagesOf(waiting)).toEqual([["c100", "c1"]]);
  });
});

describe("conversa aberta que não está na lista", () => {
  it.each([
    ["aberta pela pessoa", false],
    ["aberta pela própria tela", true],
  ])("%s, sem cópia em cache: o encerramento aparece na hora", async (_name, passive) => {
    mountList("todos", CHANNEL, [[row(1)]]);
    const view = mountRealtime("c100", passive);
    expect(view.result.current).toBeNull();

    emit(closeEvent(100));
    await settle();

    expect(view.result.current?.status).toBe("RESOLVED");
  });

  it("aberta por link pelo número: o encerramento chega à cópia por id", async () => {
    // O link busca por número; a página troca para o id e passa a ler por ele.
    qc.setQueryData(["inbox-conversation", "100"], row(100));
    const view = mountRealtime("c100");

    emit(closeEvent(100));
    await settle();

    expect(view.result.current?.status).toBe("RESOLVED");
    expect(
      qc.getQueryData<ConversationListRow>(["inbox-conversation", "100"])?.status,
    ).toBe("RESOLVED");
  });
});

describe("contadores das abas", () => {
  const countsKey = ["conversations", "tab-counts", {}, null];
  const counts = () => qc.getQueryData<TabCounts>(countsKey)!;
  beforeEach(() => {
    qc.setQueryData(countsKey, { todos: 1283, abertas: 1283, esperando: 1283, finalizados: 0 });
  });

  it("encerrada que estava na lista: sai de uma fila e entra na outra, uma vez só", async () => {
    mountList("todos", CHANNEL, [[row(1)], [row(2)]]);
    mountRealtime();

    emit(closeEvent(1));
    emit(closeEvent(1));
    await settle();

    expect(counts()).toMatchObject({ esperando: 1282, finalizados: 1 });
  });

  it("encerrada que a tela nunca viu: não mexe nos contadores, nem ao reabrir", async () => {
    mountList("todos", CHANNEL, [[row(1)]]);
    mountRealtime();
    const before = counts();

    emit(closeEvent(100));
    emit({ conversationId: "c100", status: "OPEN", closedAt: null, card: row(100) });
    await settle();

    // Antes, a cópia fazia o reabrir tirar 1 de Encerradas sem o encerrar ter somado.
    expect(counts()).toEqual(before);
  });
});
