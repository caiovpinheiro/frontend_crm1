/** @vitest-environment jsdom */
/**
 * Contador de tarefas atrasadas da barra lateral (D4): só busca quando ligado,
 * refaz a cada 5 min com a aba visível e depois de mexer numa tarefa.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OVERDUE_TASKS_POLL_MS } from "@/lib/shell-polling";

import { invalidateActivities, useOverdueTaskCount } from "../hooks";

let qc: QueryClient;
let body: unknown;
const fetchMock = vi.fn(async (_url: RequestInfo | URL) => new Response(JSON.stringify(body), { status: 200 }));
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);
const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  body = { count: 2 };
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  qc = new QueryClient();
});

afterEach(() => {
  cleanup();
  qc.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("useOverdueTaskCount", () => {
  it("desligado (interface clássica, celular, item oculto) não faz pedido", async () => {
    const { result } = renderHook(() => useOverdueTaskCount(false), { wrapper });
    await flush(OVERDUE_TASKS_POLL_MS * 2);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current).toBe(0);
  });

  it("busca ao abrir e de novo só a cada 5 minutos", async () => {
    const { result } = renderHook(() => useOverdueTaskCount(true), { wrapper });
    await flush(10);
    expect(result.current).toBe(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/activities/overdue-count");
    await flush(OVERDUE_TASKS_POLL_MS - 1_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await flush(1_500);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("mexer numa tarefa atualiza na hora", async () => {
    const { result } = renderHook(() => useOverdueTaskCount(true), { wrapper });
    await flush(10);
    body = { count: 1 };
    act(() => invalidateActivities(qc));
    await flush(10);
    expect(result.current).toBe(1);
  });

  it("resposta sem número vale zero", async () => {
    body = {};
    const { result } = renderHook(() => useOverdueTaskCount(true), { wrapper });
    await flush(10);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(0);
  });
});
