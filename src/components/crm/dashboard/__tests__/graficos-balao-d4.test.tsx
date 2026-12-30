/** @vitest-environment jsdom */
/** Balão dos gráficos do Dashboard na D4: desenho do protótipo, sem a caixa padrão da biblioteca. */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { Bar, BarChart, Line, LineChart, XAxis } from "recharts";
import { afterEach, describe, expect, it } from "vitest";

import { D4ChartTip, D4ChartTooltip, d4EndDot, d4EndLabelsFit } from "../d4-chart-parts";

afterEach(() => cleanup());

const payload = [
  { name: "Novo", value: 1200, color: "blue", payload: { incomplete: true } },
  { name: "Fechamento", value: 2.5, color: "green", payload: { incomplete: true } },
];
const lines = (el: HTMLElement) => [...el.querySelectorAll(".d4-dz-tip-r")].map((r) => [...r.children].map((c) => c.textContent).join("|"));

describe("balão", () => {
  it("dia em cima, valor brasileiro e nome por série, e Total só nas empilhadas", () => {
    const { container, rerender } = render(<D4ChartTip active label="29/12" payload={payload} total />);
    expect(container.querySelector(".d4-dz-tip-t")?.textContent).toBe("29/12 · parcial");
    expect(lines(container)).toEqual(["|1.200|Novo", "|2,5|Fechamento", "|1.202,5|Total"]);
    rerender(<D4ChartTip active label="29/12" payload={payload} />);
    expect(lines(container)).toHaveLength(2);
    rerender(<D4ChartTip active label="29/12" payload={payload.slice(0, 1)} total />);
    expect(lines(container)).toEqual(["|1.200|Novo"]);
  });

  it("dia sem valor não abre balão vazio", () => {
    const { container } = render(<D4ChartTip active label="29/12" payload={[{ name: "Tempo", value: null }]} />);
    expect(container.innerHTML).toBe("");
  });

  it("no gráfico: segue a ordem das séries e o realce não é o bloco cinza", async () => {
    const { container } = render(
      <BarChart width={400} height={200} data={[{ d: "29/12", z: 3, a: 4 }]}>
        <XAxis dataKey="d" />
        <D4ChartTooltip bars total />
        <Bar dataKey="z" name="Zeta" stackId="s" fill="red" isAnimationActive={false} />
        <Bar dataKey="a" name="Alfa" stackId="s" fill="blue" isAnimationActive={false} />
      </BarChart>,
    );
    const wrap = container.querySelector(".recharts-wrapper")!;
    fireEvent.mouseEnter(wrap, { clientX: 200, clientY: 100 });
    fireEvent.mouseMove(wrap, { clientX: 200, clientY: 100 });
    await waitFor(() => expect(lines(container)).toEqual(["|3|Zeta", "|4|Alfa", "|7|Total"]));
    expect(container.querySelector(".recharts-tooltip-cursor")?.getAttribute("fill-opacity")).toBe("0.08");
    expect(container.querySelector(".recharts-default-tooltip")).toBeNull();
  });
});

describe("ponta das linhas", () => {
  const chart = (name?: string) =>
    render(
      <LineChart width={400} height={200} data={[{ v: 1 }, { v: 4 }, { v: null }]}>
        <Line dataKey="v" dot={d4EndDot([1, 4, null], "red", name)} isAnimationActive={false} />
      </LineChart>,
    ).container;

  it("um ponto só, no último dia com valor, e o nome cortado leva o nome inteiro no título", () => {
    const el = chart("WhatsApp Vendas · 11 99999-0036");
    expect(el.querySelectorAll("[data-d4-end] circle")).toHaveLength(1);
    expect(el.querySelector("[data-d4-end] title")?.textContent).toBe("WhatsApp Vendas · 11 99999-0036");
    expect(el.querySelector("[data-d4-end] text")?.lastChild?.textContent).toMatch(/…$/);
    cleanup();
    expect(chart().querySelector("[data-d4-end] text")).toBeNull();
  });

  it("nomes só aparecem com 2 a 4 linhas e sem um cobrir o outro", () => {
    expect(d4EndLabelsFit([[1, 8], [1, 4]], 125)).toBe(true);
    expect(d4EndLabelsFit([[1, 8], [1, 8]], 125)).toBe(false);
    expect(d4EndLabelsFit([[1, 8]], 125)).toBe(false);
    expect(d4EndLabelsFit([[0], [0]], 125)).toBe(false);
    expect(d4EndLabelsFit([[8], [6], [4], [2], [0]], 125)).toBe(false);
  });
});
