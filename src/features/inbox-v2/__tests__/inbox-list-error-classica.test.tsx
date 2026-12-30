/** @vitest-environment jsdom */
/**
 * Interface CLÁSSICA com a lista da Inbox respondendo erro: chamadas, campos do hook a cada render
 * e o HTML da coluna. O retrato foi gravado no código de antes do campo `listError`; o mesmo teste
 * roda depois, sem regravar (só pode somar um campo).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConversationColumn } from "@/components/crm/conversation-column";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useInboxConversationList } from "@/features/inbox-v2/hooks/use-inbox-conversation-list";
import { refreshInboxLists } from "@/features/inbox-v2/hooks/inbox-list-refresh";
import { queryRetry } from "@/lib/rate-limit";

const FILTERS = {};
const ANTES = ["listData", "hasNextPage", "isFetchingNextPage", "isPlaceholderData", "handleLoadMore", "listBootstrapping", "rows", "tabCounts", "filterTotal"] as const;

let calls: string[];
let renders: unknown[];

function Lista() {
  const r = useInboxConversationList({
    tab: ["todos"],
    filters: FILTERS,
    canFetchInbox: true,
    tabHydrated: true,
    filtersHydrated: true,
    sessionStatus: "authenticated",
  });
  renders.push(JSON.stringify(ANTES.map((k) => (typeof r[k] === "function" ? "fn" : (r[k] ?? null)))));
  return (
    <ConversationColumn
      conversations={[]}
      tabsOverride={[{ id: "todos", label: "Todas", count: r.listBootstrapping ? undefined : r.tabCounts?.todos }]}
      selectedTabIds={["todos"]}
      totalCount={r.filterTotal}
      hasMore={r.hasNextPage && !r.isPlaceholderData}
      isLoadingMore={r.isFetchingNextPage}
      isLoading={r.listBootstrapping}
      onLoadMore={r.handleLoadMore}
      hideSearch
    />
  );
}

beforeEach(() => {
  calls = [];
  renders = [];
  document.documentElement.classList.remove("ui-d4");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe.each([500, 403])("lista da Inbox na clássica com resposta %i", (status) => {
  it("mesmas chamadas, mesmos campos e momentos, mesma tela", async () => {
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      return url.includes("counts=1")
        ? new Response(JSON.stringify({ todos: 4 }), { status: 200 })
        : new Response(JSON.stringify({ message: "falhou" }), { status });
    });
    // A nova tentativa é a do app (uma), só sem a espera.
    const qc = new QueryClient({ defaultOptions: { queries: { retry: queryRetry, retryDelay: 20 } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <TooltipProvider>
          <Lista />
        </TooltipProvider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(container.textContent).toContain("Nenhuma conversa encontrada."));
    await new Promise((r) => setTimeout(r, 120));
    const q = qc.getQueryCache().findAll({ queryKey: ["inbox-conversations"] })[0]!;
    expect({
      calls,
      renders,
      cache: { status: q.state.status, falhas: q.state.fetchFailureCount, dado: q.state.data ?? null, erro: String(q.state.error) },
      html: container.innerHTML,
    }).toMatchSnapshot();
  });
});

it("listError (só a nova interface lê): vem sem dado carregado, some quando a busca volta e não aparece com lista na tela", async () => {
  let ok = false;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    if (String(input).includes("counts=1")) return new Response("{}", { status: 200 });
    if (!ok) return new Response("{}", { status: 500 });
    const c = { id: "c1", status: "OPEN", channel: "whatsapp", channelId: "ch", contactId: "p1", contact: { id: "p1", name: "Bia" }, updatedAt: "2026-01-01T10:00:00Z" };
    return new Response(JSON.stringify({ items: [c], perPage: 50, page: 1, hasMore: false, nextCursor: null }), { status: 200 });
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { result } = renderHook(
    () => useInboxConversationList({ tab: ["todos"], filters: FILTERS, canFetchInbox: true, tabHydrated: true, filtersHydrated: true, sessionStatus: "authenticated" }),
    { wrapper: ({ children }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider> },
  );
  await waitFor(() => expect(result.current.listError).toBeInstanceOf(Error));
  ok = true;
  // O mesmo "Atualizar" que a coluna já tem.
  await act(async () => void (await refreshInboxLists(qc)));
  await waitFor(() => expect(result.current.rows).toHaveLength(1));
  expect(result.current.listError).toBeNull();
  ok = false;
  await act(async () => void (await refreshInboxLists(qc)));
  expect(result.current.rows).toHaveLength(1);
  expect(result.current.listError).toBeNull();
});
