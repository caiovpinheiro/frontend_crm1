/** @vitest-environment jsdom */
/**
 * Quadro antigo (`X-Board-Stale: 1`): a tela busca de novo UMA vez, poucos
 * segundos depois, no máximo 2 seguidas — e nunca com a aba escondida, a
 * tela fechada ou outro quadro na tela.
 */
import { QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sse = vi.hoisted(() => ({
  handler: null as ((event: string, data: unknown) => void) | null,
}));
vi.mock("@/hooks/use-sse", () => ({
  useSSE: (_url: string, handler: (event: string, data: unknown) => void) => {
    sse.handler = handler;
  },
}));

import { getBoardFiltered, type BoardStageDto } from "@/features/pipeline-v2/api";
import { resetBoardConditionalCache } from "@/features/pipeline-v2/api/board-conditional";
import {
  boardKey,
  useBoard,
  useBoardFiltered,
  useBoardSearch,
} from "@/features/pipeline-v2/hooks/use-board";
import { useBoardLoadMore } from "@/features/pipeline-v2/hooks/use-board-load-more";
import { usePipelineRealtime } from "@/features/pipeline-v2/hooks/use-pipeline-realtime";
import { createFakeBoardServer } from "@/test-support/fake-board-server";

const ETAG = 'W/"v1"';

type Call = { method: string; url: string; status: number };

let calls: Call[];
/** Aviso de cada resposta do board, em ordem; acabou a lista = o último. */
let staleHeaders: (string | null)[];
let latencyMs: number;
let qc: QueryClient;

const boardCalls = () => calls.filter((c) => /\/board(\?|$)/.test(c.url));

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  staleHeaders = [null];
  latencyMs = 0;
  sse.handler = null;
  setVisibility("visible");
  resetBoardConditionalCache();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  const server = createFakeBoardServer({ st1: 60 });
  let served = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};
      if (latencyMs) await new Promise((r) => setTimeout(r, latencyMs));
      if (url.includes("/board/columns")) {
        calls.push({ method, url, status: 200 });
        return Response.json({ columns: await server.getBoardColumns("p1", body) });
      }
      const stale = staleHeaders[Math.min(served, staleHeaders.length - 1)];
      served += 1;
      const headers: Record<string, string> = {
        ETag: ETAG,
        ...(stale == null ? {} : { "X-Board-Stale": stale }),
      };
      if (new Headers(init?.headers).get("if-none-match") === ETAG) {
        calls.push({ method, url, status: 304 });
        return new Response(null, { status: 304, headers });
      }
      calls.push({ method, url, status: 200 });
      return Response.json(await server.getBoard(), { headers });
    }),
  );
});

afterEach(() => {
  cleanup();
  qc.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setVisibility("visible");
});

function setVisibility(value: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, value });
  document.dispatchEvent(new Event("visibilitychange"));
}

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Monta e espera a 1ª resposta (bem antes dos 2,5 s da nova busca). */
async function mount<P, R>(hook: (props: P) => R, initialProps?: P) {
  const view = renderHook(hook, { wrapper: Wrapper, initialProps });
  await advance(500);
  return view;
}

const useNormalBoard = (pipelineId = "p1") => useBoard({ pipelineId, perStage: 10 });

describe("busca de novo depois de um quadro antigo", () => {
  it("1 e depois 0: uma nova busca, entre 2,5 e 4 s", async () => {
    staleHeaders = ["1", "0"];
    await mount(() => useNormalBoard());
    expect(boardCalls()).toHaveLength(1);
    await advance(1_900);
    expect(boardCalls()).toHaveLength(1);
    await advance(2_200);
    expect(boardCalls()).toHaveLength(2);
    await advance(60_000);
    expect(boardCalls()).toHaveLength(2);
  });

  it("1 sempre: para em 2 e só volta no poll de 120 s", async () => {
    staleHeaders = ["1"];
    await mount(() => useNormalBoard());
    await advance(100_000);
    expect(boardCalls()).toHaveLength(3);

    // O poll volta, e abre outra sequência de no máximo 2.
    await advance(30_000);
    expect(boardCalls().length).toBeGreaterThanOrEqual(4);
    await advance(20_000);
    expect(boardCalls()).toHaveLength(6);
  });

  it("outras buscas logo depois de esgotar as 2 não abrem nova sequência", async () => {
    staleHeaders = ["1"];
    const view = await mount(() => useNormalBoard());
    await advance(10_000);
    expect(boardCalls()).toHaveLength(3);
    await act(async () => void view.result.current.refetch());
    await advance(10_000);
    expect(boardCalls()).toHaveLength(4);
  });

  it("0 zera a contagem", async () => {
    staleHeaders = ["1", "1", "0", "1", "1", "1"];
    const view = await mount(() => useNormalBoard());
    await advance(10_000);
    expect(boardCalls()).toHaveLength(3);
    await act(async () => void view.result.current.refetch());
    await advance(20_000);
    expect(boardCalls()).toHaveLength(6);
  });

  it.each([["0"], [null]])("cabeçalho %s: nenhuma busca a mais", async (header) => {
    staleHeaders = [header];
    await mount(() => useNormalBoard());
    await advance(60_000);
    expect(boardCalls()).toHaveLength(1);
  });

  it("filtrado (POST): o 304 traz o aviso da resposta atual, não o do corpo guardado", async () => {
    staleHeaders = ["1", "0"];
    await mount(() =>
      useBoardFiltered({ pipelineId: "p1", status: "OPEN", filters: { tagIds: ["t1"] }, perStage: 50 }),
    );
    await advance(60_000);
    expect(boardCalls().map((c) => c.status)).toEqual([200, 304]);
  });

  it("getBoardFiltered: 200 com 0 guardado e 304 com 1 → antigo", async () => {
    staleHeaders = ["0", "1", null];
    const seen: boolean[] = [];
    const ask = async () => {
      const p = getBoardFiltered("p1", { perStage: 10, onStale: (v) => seen.push(v) });
      await vi.advanceTimersByTimeAsync(500);
      await p;
    };
    await ask();
    await ask();
    await ask();
    expect(boardCalls().map((c) => c.status)).toEqual([200, 304, 304]);
    expect(seen).toEqual([false, true, false]);
  });

  it("busca por texto também busca de novo", async () => {
    staleHeaders = ["1", "0"];
    await mount(() => useBoardSearch({ pipelineId: "p1", status: "OPEN", search: "maria" }));
    await advance(60_000);
    expect(boardCalls()).toHaveLength(2);
  });

  it("refetchWhenStale: false (Configurações) não busca de novo", async () => {
    staleHeaders = ["1"];
    await mount(() => useBoard({ pipelineId: "p1", refetchWhenStale: false }));
    await advance(60_000);
    expect(boardCalls()).toHaveLength(1);
  });
});

describe("não busca de novo", () => {
  beforeEach(() => {
    staleHeaders = ["1"];
  });

  it("aba escondida", async () => {
    await mount(() => useNormalBoard());
    act(() => setVisibility("hidden"));
    await advance(60_000);
    expect(boardCalls()).toHaveLength(1);
  });

  it("tela fechada", async () => {
    const view = await mount(() => useNormalBoard());
    view.unmount();
    await advance(60_000);
    expect(boardCalls()).toHaveLength(1);
  });

  it("funil trocado: o anterior não é pedido de novo", async () => {
    staleHeaders = ["1", "0"];
    const view = await mount<string, unknown>((id) => useNormalBoard(id), "p1");
    view.rerender("p2");
    await advance(60_000);
    expect(boardCalls().map((c) => c.url.match(/pipelines\/(\w+)/)![1])).toEqual(["p1", "p2"]);
  });

  it("ordem trocada", async () => {
    staleHeaders = ["1", "0"];
    const view = await mount<"asc" | "desc", unknown>(
      (direction) =>
        useBoard({ pipelineId: "p1", sort: { field: "lastInteraction", direction } }),
      "asc",
    );
    view.rerender("desc");
    await advance(60_000);
    expect(boardCalls()).toHaveLength(2);
    expect(boardCalls()[1]!.url).toContain("direction=desc");
  });

  it("já há uma busca em andamento", async () => {
    staleHeaders = ["1", "0"];
    const view = await mount(() => useNormalBoard());
    latencyMs = 10_000;
    act(() => void view.result.current.refetch());
    await advance(60_000);
    expect(boardCalls()).toHaveLength(2);
  });

  it("movimento em andamento: espera terminar", async () => {
    staleHeaders = ["1", "0"];
    let finish!: () => void;
    const view = await mount(() => {
      useNormalBoard();
      return useMutation({ mutationFn: () => new Promise<void>((r) => (finish = r)) });
    });
    await act(async () => view.result.current.mutate());
    await advance(20_000);
    expect(boardCalls()).toHaveLength(1);
    await act(async () => finish());
    await advance(4_500);
    expect(boardCalls()).toHaveLength(2);
  });
});

describe("a nova busca é silenciosa", () => {
  it("mantém coluna expandida e prévia ao vivo; mensagens não pedem nem adiam a busca", async () => {
    staleHeaders = ["1", "0"];
    const view = await mount(() => {
      usePipelineRealtime(true);
      return {
        board: useNormalBoard(),
        more: useBoardLoadMore({ pipelineId: "p1", firstPageSize: 10 }),
      };
    });
    await act(async () => {
      void view.result.current.more.loadMore(["st1"]);
      await vi.advanceTimersByTimeAsync(500);
    });
    const ids = () =>
      qc.getQueryData<BoardStageDto[]>(boardKey("p1", "OPEN"))![0]!.deals.map((d) => d.id);
    const expanded = ids();
    expect(expanded).toHaveLength(40);

    const sizes = new Set<number>();
    const stop = qc.getQueryCache().subscribe(() => sizes.add(ids().length));
    for (let i = 0; i < 8; i += 1) {
      act(() =>
        sse.handler?.("new_message", {
          organizationId: "org-1",
          conversationId: "c1",
          contactId: "ct-st1-d0",
          direction: "in",
          content: `ao vivo ${i}`,
          timestamp: new Date().toISOString(),
        }),
      );
      await advance(500);
      expect(view.result.current.board.data).toBeDefined();
      expect(view.result.current.board.isPlaceholderData).toBe(false);
    }
    await advance(1_000);
    stop();

    expect(boardCalls()).toHaveLength(2);
    expect(ids()).toEqual(expanded);
    expect([...sizes]).toEqual([40]);
    expect(view.result.current.board.data![0]!.deals[0]!.lastMessage).toMatchObject({
      content: "ao vivo 7",
    });
  });
});
