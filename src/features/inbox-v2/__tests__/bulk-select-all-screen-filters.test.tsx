/** @vitest-environment jsdom */
/**
 * "Todas do filtro" × filtros que o lote ignora (data, direção, Painel): o
 * pedido `allInFilter: true` fecharia conversas fora do que a pessoa filtrou.
 * Nada aqui fala com servidor: o `fetch` é simulado.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    error: toastError,
    success: vi.fn(),
    warning: vi.fn(),
    loading: vi.fn(),
    custom: vi.fn(),
    dismiss: vi.fn(),
  }),
}));
vi.mock("@/lib/api", () => ({ apiUrl: (path: string) => `http://api.test${path}` }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/components/ui/confirm-dialog", () => ({
  useConfirm: () => ({ confirm: async () => true, dialog: null }),
}));
vi.mock("@/features/inbox-v2/hooks", async () => {
  const actions = await import("../hooks/use-conversation-actions");
  return {
    useBulkAssignConversations: actions.useBulkAssignConversations,
    useTeamUsers: () => ({ data: [{ id: "u1", name: "Ana" }], isLoading: false }),
  };
});

import { ConversationColumn } from "@/components/crm/conversation-column";
import { TooltipProvider } from "@/components/ui/tooltip";
import { UI_D4_CLASS } from "@/lib/ui-variant";

import {
  INBOX_SELECT_ALL_BLOCKED_MESSAGE,
  inboxFiltersBlockSelectAll,
  inboxListServerFilters,
  type InboxFilters,
  type InboxTab,
} from "../api";
import { BulkReassignPopover } from "../extras/bulk-reassign-popover";
import { useBulkConversationAction } from "../hooks/use-conversation-actions";
import { useInboxBulkActions } from "../hooks/use-inbox-bulk-actions";
import { useInboxSelection } from "../hooks/use-inbox-selection";

const BLOCKING: [string, InboxFilters][] = [
  ["última mensagem, de", { lastMessageFrom: "2026-12-18" }],
  ["última mensagem, até", { lastMessageTo: "2026-12-18" }],
  ["criação, de", { createdFrom: "2026-12-18" }],
  ["criação, até", { createdTo: "2026-12-18" }],
  ["direção", { lastMessageDirection: "in" }],
  ["recorte do Painel", { painelException: "no_reply" }],
];
const SERVER: InboxFilters = { channelIds: ["ch1"], sortBy: "unreadCount", sortOrder: "asc" };
const TAB: InboxTab[] = ["todos"];

const fetchMock = vi.fn(
  async (_url: unknown, _init?: RequestInit) =>
    new Response(JSON.stringify({ updated: 3, skipped: [] }), { status: 200 }),
);
const bodies = () =>
  fetchMock.mock.calls
    .filter(([url]) => String(url).endsWith("/api/conversations/bulk"))
    .map(([, init]) => JSON.parse(String(init?.body)));

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);

beforeEach(() => {
  qc = new QueryClient();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  document.documentElement.classList.remove(UI_D4_CLASS);
});

/** Seleção + encerramento ligados como na página. */
function setupResolve(filters: InboxFilters, canSkipAutomations = false) {
  return renderHook(
    (props: { filters: InboxFilters }) => {
      const selection = useInboxSelection(TAB, props.filters);
      const bulkAction = useBulkConversationAction();
      const actions = useInboxBulkActions({
        bulkAction,
        selectedIds: selection.selectedIds,
        selectAllFilter: selection.selectAllFilter,
        exitSelectionMode: selection.exitSelectionMode,
        filterTotal: 1283,
        tab: TAB,
        setTab: () => {},
        filters: props.filters,
        displayRows: [],
        sessionUserId: null,
        canSkipAutomations,
        refreshInboxQueue: async () => {},
      });
      return { selection, actions };
    },
    { wrapper, initialProps: { filters } },
  );
}

describe("lista única dos filtros", () => {
  it.each(BLOCKING)("%s bloqueia a seleção total", (_name, filter) => {
    expect(inboxFiltersBlockSelectAll({ ...SERVER, ...filter })).toBe(true);
  });

  it("filtros do servidor e ordenação não bloqueiam", () => {
    expect(
      inboxFiltersBlockSelectAll({
        ...SERVER,
        ownerIds: ["u1"],
        stageIds: ["s1"],
        tagIds: ["t1"],
        sources: ["site"],
        windowState: "open",
        sessionExpiresWithinHours: 2,
      }),
    ).toBe(false);
  });

  it("a lista continua sem mandar ao servidor o que só vale na tela", () => {
    expect(
      inboxListServerFilters({
        channelIds: ["ch1"],
        painelException: "no_reply",
        lastMessageDirection: "in",
        lastMessageFrom: "2026-12-18",
        lastMessageTo: "2026-12-18",
        createdFrom: "2026-12-18",
        createdTo: "2026-12-18",
      }),
    ).toEqual({ channelIds: ["ch1"], painelException: "no_reply" });
  });
});

describe("encerrar", () => {
  it("sem esses filtros, 'todas do filtro' segue igual (e sem a ordenação)", async () => {
    const { result } = setupResolve(SERVER);
    act(() => result.current.selection.setSelectAllFilter(true));
    act(() => result.current.actions.handleBulkAction("resolve"));
    await waitFor(() => expect(bodies()).toHaveLength(1));
    expect(bodies()[0]).toEqual({
      ids: [],
      action: "resolve",
      allInFilter: true,
      tab: "todos",
      search: "",
      filters: { channelIds: ["ch1"] },
    });
  });

  it.each(BLOCKING)("%s ligado depois: a seleção cai e nada é enviado", async (_name, filter) => {
    const { result, rerender } = setupResolve(SERVER);
    act(() => {
      result.current.selection.setSelectedIds(new Set(["c1", "c2"]));
      result.current.selection.setSelectAllFilter(true);
    });
    expect(result.current.selection.selectAllFilter).toBe(true);

    rerender({ filters: { ...SERVER, ...filter } });
    expect(result.current.selection.selectAllFilter).toBe(false);
    expect(result.current.selection.selectedIds.size).toBe(0);
    act(() => result.current.actions.handleBulkAction("resolve"));
    await act(async () => {});
    expect(bodies()).toEqual([]);

    // Tirar o filtro não ressuscita a seleção total.
    rerender({ filters: SERVER });
    expect(result.current.selection.selectAllFilter).toBe(false);
  });

  it("filtro ligado com a confirmação já aberta: recusa e avisa", async () => {
    const { result, rerender } = setupResolve(SERVER, true);
    act(() => result.current.selection.setSelectAllFilter(true));
    act(() => result.current.actions.handleBulkAction("resolve"));
    expect(result.current.actions.bulkConfirmOpen).toBe(true);

    rerender({ filters: { ...SERVER, lastMessageFrom: "2026-12-18" } });
    act(() => result.current.actions.executeBulkResolve());
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(INBOX_SELECT_ALL_BLOCKED_MESSAGE),
    );
    expect(bodies()).toEqual([]);
  });

  it("com o filtro ativo, os cards marcados vão por id", async () => {
    const { result } = setupResolve({ ...SERVER, lastMessageFrom: "2026-12-18" });
    act(() => result.current.selection.setSelectedIds(new Set(["c1", "c2"])));
    act(() => result.current.actions.handleBulkAction("resolve"));
    await waitFor(() => expect(bodies()).toHaveLength(1));
    expect(bodies()[0]).toEqual({ ids: ["c1", "c2"], action: "resolve" });
  });

  it("mudar só a ordenação mantém a seleção", () => {
    const { result, rerender } = setupResolve(SERVER);
    act(() => {
      result.current.selection.setSelectedIds(new Set(["c1"]));
      result.current.selection.setSelectAllFilter(true);
    });
    rerender({ filters: { ...SERVER, sortBy: "lastInboundAt", sortOrder: "desc" } });
    expect(result.current.selection.selectedIds.size).toBe(1);
    expect(result.current.selection.selectAllFilter).toBe(true);
  });
});

describe.each([
  ["reatribuir", "Ana", "u1"],
  ["remover responsável", "Sem responsável", null],
])("%s", (_name, option, assignedToId) => {
  // `allInFilter` forçado: prova a trava do envio, sem depender da tela.
  async function choose(filters: InboxFilters) {
    render(
      <BulkReassignPopover conversationIds={["c1"]} allInFilter tab="todos" search="" filters={filters} />,
      { wrapper },
    );
    fireEvent.click(screen.getByRole("button", { name: "Reatribuir" }));
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(option) }));
  }

  it("sem esses filtros, envia como antes", async () => {
    await choose(SERVER);
    await waitFor(() => expect(bodies()).toHaveLength(1));
    expect(bodies()[0]).toMatchObject({
      allInFilter: true,
      action: "assign",
      assignedToId,
      filters: { channelIds: ["ch1"] },
    });
  });

  it.each(BLOCKING)("%s ativo: recusa e avisa", async (_filter, filter) => {
    await choose({ ...SERVER, ...filter });
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(INBOX_SELECT_ALL_BLOCKED_MESSAGE),
    );
    expect(bodies()).toEqual([]);
  });
});

describe.each([["clássica", false], ["nova (D4)", true]])("barra de seleção %s", (_name, d4) => {
  function mount(over: Partial<React.ComponentProps<typeof ConversationColumn>>) {
    if (d4) document.documentElement.classList.add(UI_D4_CLASS);
    render(
      <TooltipProvider>
        <ConversationColumn
          conversations={[
            { id: "c1", name: "Kato", preview: "oi", time: "10:00" },
          ] as unknown as React.ComponentProps<typeof ConversationColumn>["conversations"]}
          tabsOverride={[{ id: "todos", label: "Todas" }]}
          selectedTabIds={["todos"]}
          hideSearch
          selectionMode
          selectedIds={new Set(["c1"])}
          onSelectAllFilterChange={() => {}}
          {...over}
        />
      </TooltipProvider>,
      { wrapper },
    );
  }

  it("sem esses filtros, oferece todas do filtro", () => {
    mount({ totalCount: 1283 });
    expect(screen.getByRole("button", { name: "Selecionar todas as 1.283 conversas do filtro" })).toBeTruthy();
  });

  it("com um deles, troca o botão pela explicação", () => {
    mount({ totalCount: 1283, selectAllNotice: INBOX_SELECT_ALL_BLOCKED_MESSAGE });
    expect(screen.queryByRole("button", { name: /conversas do filtro/ })).toBeNull();
    expect(screen.getByText(INBOX_SELECT_ALL_BLOCKED_MESSAGE)).toBeTruthy();
  });
});
