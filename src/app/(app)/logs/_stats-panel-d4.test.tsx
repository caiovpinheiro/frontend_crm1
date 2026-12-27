// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(cleanup);

import { MOCK_ACTIVITY_STATS } from "@/features/activity-feed/mock-stats";
import { LogsStatsPanel } from "./_stats-panel";

// recharts precisa de tamanho; o teste olha só os números e a legenda da rosca.
describe("Estatísticas: números no padrão brasileiro só na D4", () => {
  it("D4 mostra percentual com vírgula e cartões de indicador", () => {
    const { container } = render(<LogsStatsPanel stats={MOCK_ACTIVITY_STATS} d4 />);
    const pcts = Array.from(container.querySelectorAll("li span.font-semibold")).map((e) => e.textContent ?? "").filter((t) => t.endsWith("%"));
    expect(pcts.length).toBeGreaterThan(0);
    for (const p of pcts) expect(p).toMatch(/^\d+,\d%$/);
    expect(container.querySelectorAll(".d4-kpi").length).toBe(6);
    expect(screen.getByText("Total de eventos")).toBeTruthy();
  });
  it("clássica segue com ponto e sem cartões D4", () => {
    const { container } = render(<LogsStatsPanel stats={MOCK_ACTIVITY_STATS} />);
    const pcts = Array.from(container.querySelectorAll("li span.font-semibold")).map((e) => e.textContent ?? "").filter((t) => t.endsWith("%"));
    for (const p of pcts) expect(p).toMatch(/^\d+\.\d%$/);
    expect(container.querySelectorAll(".d4-kpi").length).toBe(0);
  });
});
