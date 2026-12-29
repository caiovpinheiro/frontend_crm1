// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(cleanup);

import type { ActivityStats } from "@/features/activity-feed/use-activity-stats";
import { LogsStatsPanel } from "./_stats-panel";

const STATS: ActivityStats = {
  window: { from: "2026-12-01", to: "2026-12-02" },
  totals: {
    total: 248,
    byActorType: { HUMAN: 142, AI: 38, AUTOMATION: 52, INTEGRATION: 16, SYSTEM: 0 },
    byEntityType: { DEAL: 88, CONTACT: 54, MESSAGE: 72, CONVERSATION: 24, ACTIVITY: 10 },
    byType: [
      { type: "MESSAGE_RECEIVED", count: 48 },
      { type: "MESSAGE_SENT", count: 22 },
    ],
  },
  timeline: [{ day: "2026-12-01", count: 248 }],
  timelineByActor: [
    { day: "2026-12-01", HUMAN: 142, AI: 38, AUTOMATION: 52, INTEGRATION: 16, SYSTEM: 0 },
  ],
  hourly: [{ hour: 14, count: 18 }],
};

// recharts precisa de tamanho; o teste olha só os números e a legenda da rosca.
describe("Estatísticas: números no padrão brasileiro só na D4", () => {
  it("D4 mostra percentual com vírgula e cartões de indicador", () => {
    const { container } = render(<LogsStatsPanel stats={STATS} d4 />);
    const pcts = Array.from(container.querySelectorAll("li span.font-semibold")).map((e) => e.textContent ?? "").filter((t) => t.endsWith("%"));
    expect(pcts.length).toBeGreaterThan(0);
    for (const p of pcts) expect(p).toMatch(/^\d+,\d%$/);
    expect(container.querySelectorAll(".d4-kpi").length).toBe(6);
    expect(screen.getByText("Total de eventos")).toBeTruthy();
  });
  it("clássica segue com ponto e sem cartões D4", () => {
    const { container } = render(<LogsStatsPanel stats={STATS} />);
    const pcts = Array.from(container.querySelectorAll("li span.font-semibold")).map((e) => e.textContent ?? "").filter((t) => t.endsWith("%"));
    for (const p of pcts) expect(p).toMatch(/^\d+\.\d%$/);
    expect(container.querySelectorAll(".d4-kpi").length).toBe(0);
  });
});
