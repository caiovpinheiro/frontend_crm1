/** Moldura do editor de fluxo (D4): texto das execuções, onde o fluxo abre e o resumo de execuções. */
import type { Node } from "@xyflow/react";
import { describe, expect, it } from "vitest";

import type { AutomationStats } from "@/lib/automation-stats-types";
import { flowRunSummary } from "@/lib/flow-node-stats";

import { openViewportD4, runsLabel } from "./flow-editor-d4";

const node = (x: number, y: number, w = 320, h = 180): Node => ({
  id: "t",
  position: { x, y },
  data: {},
  measured: { width: w, height: h },
});

describe("runsLabel", () => {
  it("sem execuções fica vazio", () => {
    expect(runsLabel(0, null, "all")).toBe("");
    expect(runsLabel(0, 98, "today")).toBe("");
  });
  it("uma execução no singular", () => {
    expect(runsLabel(1, null, "all")).toBe("1 execução");
  });
  it("milhar em pt-BR e taxa de sucesso", () => {
    expect(runsLabel(1310, 98, "all")).toBe("1.310 execuções · 98% de sucesso");
  });
  it("período acrescenta o sufixo antes da taxa", () => {
    expect(runsLabel(1310, 98, "today")).toBe("1.310 execuções hoje · 98% de sucesso");
    expect(runsLabel(5, null, "7d")).toBe("5 execuções em 7 dias");
  });
  it("successRate null omite o trecho", () => {
    expect(runsLabel(12, null, "all")).toBe("12 execuções");
  });
});

describe("openViewportD4", () => {
  const zoom = 0.8;
  it("celular: centra o gatilho na largura e usa y = 72 - y·zoom", () => {
    const v = openViewportD4(node(100, 50), [node(100, 50), node(500, 50)], { width: 400, height: 700 });
    expect(v.zoom).toBe(zoom);
    expect(v.x).toBeCloseTo(400 / 2 - (100 + 160) * zoom);
    expect(v.y).toBeCloseTo(72 - 50 * zoom);
  });
  it("um nó só centra na largura, com y = min(0, 72 - y·zoom)", () => {
    const t = node(100, 200);
    const v = openViewportD4(t, [t], { width: 1200, height: 800 });
    expect(v.x).toBeCloseTo(1200 / 2 - (100 + 160) * zoom);
    expect(v.y).toBe(Math.min(0, 72 - 200 * zoom));
    expect(v.y).toBeCloseTo(-88);
    expect(openViewportD4(node(100, 10), [node(100, 10)], { width: 1200, height: 800 }).y).toBe(0);
  });
  it("computador: x = min(0, 56 - x·zoom) e y = min(0, h/2 - (y+h/2)·zoom)", () => {
    const t = node(300, 700);
    const v = openViewportD4(t, [t, node(800, 400)], { width: 1400, height: 800 });
    expect(v.x).toBeCloseTo(56 - 300 * zoom);
    expect(v.y).toBeCloseTo(800 / 2 - (700 + 90) * zoom);
    expect(v.y).toBeLessThan(0);
  });
  it("computador: nunca rola para antes da origem", () => {
    const t = node(10, 10);
    const v = openViewportD4(t, [t, node(800, 10)], { width: 1400, height: 800 });
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
  });
  it("sem medida usa 320x180", () => {
    const t: Node = { id: "t", position: { x: 100, y: 0 }, data: {} };
    const v = openViewportD4(t, [t], { width: 1000, height: 800 });
    expect(v.x).toBeCloseTo(500 - 260 * zoom);
  });
});

describe("flowRunSummary", () => {
  const stats = (trigger: Record<string, number>) => ({ trigger }) as unknown as AutomationStats;
  it("usa STARTED como total e arredonda o sucesso sobre o que terminou", () => {
    const r = flowRunSummary(stats({ STARTED: 1310, COMPLETED: 1256, FAILED: 28 }));
    expect(r.runs).toBe(1310);
    expect(r.successRate).toBe(98);
  });
  it("sem STARTED usa completos + falhas", () => {
    const r = flowRunSummary(stats({ COMPLETED: 3, FAILED: 1 }));
    expect(r.runs).toBe(4);
    expect(r.successRate).toBe(75);
  });
  it("nada terminado: taxa null", () => {
    expect(flowRunSummary(stats({ STARTED: 5 }))).toEqual({ runs: 5, successRate: null });
  });
  it("stats indefinido: zero execuções", () => {
    expect(flowRunSummary(undefined)).toEqual({ runs: 0, successRate: null });
  });
});
