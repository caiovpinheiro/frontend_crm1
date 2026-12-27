/** @vitest-environment jsdom */
/** Estatísticas de Logs: vazio, falha e dados, nas duas interfaces, sem números de exemplo. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mesmo com o modo de demonstração ligado, a aba não mostra números de exemplo.
vi.mock("@/lib/page-mock-mode", () => ({ isPageMockMode: () => true, shouldAutoDemoEmpty: () => true }));

import { useLogsActivityStats, type ActivityStats } from "@/features/activity-feed/use-activity-stats";
import { LogsStatsTab } from "./_stats-tab";

const EMPTY: ActivityStats = {
  window: { from: "2026-11-27T03:00:00.000Z", to: "2026-12-27T02:59:59.999Z" },
  totals: { total: 0, byActorType: {}, byEntityType: {}, byType: [] },
  timeline: [{ day: "2026-12-26", count: 0 }],
  timelineByActor: [{ day: "2026-12-26", HUMAN: 0, AI: 0, AUTOMATION: 0, INTEGRATION: 0, SYSTEM: 0 }],
  hourly: [{ hour: 0, count: 0 }],
};
const DATA: ActivityStats = {
  ...EMPTY,
  totals: { total: 7, byActorType: { HUMAN: 7 }, byEntityType: { DEAL: 7 }, byType: [{ type: "STAGE_CHANGED", count: 7 }] },
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function Harness({ d4 }: { d4: boolean }) {
  return <LogsStatsTab query={useLogsActivityStats(true, { dateFrom: "2026-11-27T03:00:00.000Z" })} d4={d4} />;
}

function open(d4: boolean, fetchMock: ReturnType<typeof vi.fn>) {
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Harness d4={d4} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe.each([
  ["clássica", false],
  ["D4", true],
])("Estatísticas de Logs — %s", (_name, d4) => {
  it("resposta vazia mostra Sem dados e nenhum número", async () => {
    const { container } = open(d4, vi.fn(async () => json(EMPTY)));
    expect(await screen.findByText("Sem dados")).toBeTruthy();
    expect(screen.queryByText("Total de eventos")).toBeNull();
    expect(container.textContent).not.toMatch(/\d/);
  });

  it("falha mostra o erro e Tentar de novo refaz a chamada", async () => {
    const fetchMock = vi.fn(async () => json({ message: "Erro" }, 500));
    const { container } = open(d4, fetchMock);
    const retry = await screen.findByRole("button", { name: "Tentar de novo" });
    expect(screen.getByRole("alert").textContent).toContain("Tente de novo em alguns instantes.");
    expect(container.textContent).not.toMatch(/\d|servidor|API|backend/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(async () => json(DATA));
    fireEvent.click(retry);
    expect(await screen.findByText("Total de eventos")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("resposta sem os totais é falha, não quebra a tela", async () => {
    open(d4, vi.fn(async () => json({ items: [] })));
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeTruthy();
  });

  it("perfil sem acesso: diz quem vê as estatísticas, sem Tentar de novo", async () => {
    open(d4, vi.fn(async () => json({}, 403)));
    expect(await screen.findByText(/Só administradores e gestores/)).toBeTruthy();
    // Repetir não muda o resultado: sem botão.
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });

  it("com dados, mostra os números da API", async () => {
    const fetchMock = vi.fn(async () => json(DATA));
    const { container } = open(d4, fetchMock);
    await waitFor(() => expect(screen.getByText("Total de eventos")).toBeTruthy());
    expect(container.textContent).toContain("7");
    expect(container.textContent).not.toContain("248");
    expect(String(fetchMock.mock.calls[0])).toContain("/api/activity-feed/stats?dateFrom=");
  });
});
