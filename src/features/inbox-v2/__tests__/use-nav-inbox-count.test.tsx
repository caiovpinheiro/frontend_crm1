/** @vitest-environment jsdom */
/**
 * "Cliente respondeu" na barra lateral (D4): usa o cache da Inbox, não repete
 * o pedido dela e não consulta além do próprio ritmo (5 min; 90 s ao entrar).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { patchInboxTabCounts } from "@/features/inbox-v2/hooks/apply-outbound-inbox-card";
import { useTabCounts } from "@/features/inbox-v2/hooks/use-conversations";
import { useNavInboxCount } from "@/features/inbox-v2/hooks/use-nav-inbox-count";
import { INBOX_COUNTS_BACKEND_CACHE_MS, NAV_INBOX_COUNT_POLL_MS } from "@/lib/shell-polling";

let qc: QueryClient;
let esperando = 4;
let status = 200;
const fetchMock = vi.fn(async (_url: RequestInfo | URL) => new Response(JSON.stringify({ esperando }), { status }));
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);
const flush = (ms = 10) => act(() => vi.advanceTimersByTimeAsync(ms));
const rail = (enabled = true, onInbox = false) =>
  renderHook((p: { enabled: boolean; onInbox: boolean }) => useNavInboxCount(p.enabled, p.onInbox), {
    wrapper,
    initialProps: { enabled, onInbox },
  });

beforeEach(() => {
  vi.useFakeTimers();
  esperando = 4;
  status = 200;
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  cleanup();
  qc.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("useNavInboxCount", () => {
  it("sem permissão (desligado) não consulta nem mostra, mesmo com cache", async () => {
    const { result, rerender } = rail();
    await flush();
    expect(result.current).toBe(4);
    rerender({ enabled: false, onInbox: false });
    await flush(NAV_INBOX_COUNT_POLL_MS * 2);
    expect(result.current).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fora da Inbox: um pedido ao abrir e outro só depois de 5 min", async () => {
    const { result } = rail();
    await flush();
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/conversations?counts=1");
    expect(result.current).toBe(4);
    await flush(NAV_INBOX_COUNT_POLL_MS - 1_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    esperando = 6;
    await flush(2_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current).toBe(6);
  });

  it("Inbox aberta sem filtro: um GET só para as duas, e nenhum da barra depois", async () => {
    const { result } = rail(true, true);
    const inbox = renderHook(() => useTabCounts(true, {}), { wrapper });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(4);
    expect(inbox.result.current.data?.esperando).toBe(4);
    await flush(NAV_INBOX_COUNT_POLL_MS * 2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ações que refazem as queries ativas não geram pedido por causa da barra", async () => {
    rail();
    await flush();
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ["conversations", "tab-counts"] });
      await qc.refetchQueries({ queryKey: ["conversations", "tab-counts"], type: "active" });
    });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("acompanha o ±1 do SSE sem consultar", async () => {
    const { result } = rail(true, true);
    await flush();
    act(() => patchInboxTabCounts(qc, "esperando", "respondidas"));
    await flush();
    expect(result.current).toBe(3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ao entrar na Inbox só refaz se o dado passou de 90 s", async () => {
    const { rerender } = rail();
    await flush();
    await flush(INBOX_COUNTS_BACKEND_CACHE_MS - 5_000);
    rerender({ enabled: true, onInbox: true });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    rerender({ enabled: true, onInbox: false });
    await flush(10_000);
    rerender({ enabled: true, onInbox: true });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("falha da API não vira insistência", async () => {
    status = 500;
    const { result, rerender } = rail();
    await flush();
    rerender({ enabled: true, onInbox: true });
    await flush();
    rerender({ enabled: true, onInbox: false });
    await flush();
    expect(result.current).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
