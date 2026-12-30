/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
const push = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { CustomMetricCard, TaskInsightCard } from "../custom-metric-card";

const def = { id: "c1", type: "event" as const, title: "Mensagens recebidas", chartType: "bar" as const };
const rows = [
  { id: "u1", name: "Ana", value: 3000 },
  { id: "u2", name: "Bruno", value: 1317 },
];

afterEach(() => {
  cleanup();
  push.mockReset();
  ui.d4 = true;
});

describe("Card criado pela pessoa (D4)", () => {
  it("moldura dos outros cards, tipo, total e a tabela com os mesmos dados", () => {
    const { container } = render(<CustomMetricCard def={def} value={4317} unit="count" rows={rows} href="/x" />);
    expect(screen.getByRole("heading", { level: 2, name: "Mensagens recebidas" })).toBeTruthy();
    expect(screen.getByText("Por evento")).toBeTruthy();
    expect(screen.getByText("4.317")).toBeTruthy();
    const toggle = screen.getByRole("button", { name: "Ver tabela de Mensagens recebidas" });
    expect(toggle.closest('[role="link"]')).toBeNull();
    fireEvent.click(toggle);
    expect(push).not.toHaveBeenCalled();
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(screen.getByText("3.000")).toBeTruthy();
    fireEvent.click(screen.getByRole("link"));
    expect(push).toHaveBeenCalledWith("/x");
  });

  it("sem linhas: só o número, sem o botão de tabela", () => {
    render(<CustomMetricCard def={def} value={null} unit="count" rows={[]} />);
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("tarefas: mantém a lista por pessoa", () => {
    render(
      <TaskInsightCard title="Tarefas da equipe" total={1} chartType="bar" groups={[{ id: "g", name: "Ana", count: 1, items: [{ id: "i", title: "Ligar", dueAt: null }] }]} />,
    );
    expect(screen.getByText("Ligar")).toBeTruthy();
    expect(screen.getByText("Sem prazo")).toBeTruthy();
  });

  it("interface atual: sem classes D4 e título h3", () => {
    ui.d4 = false;
    const { container } = render(<CustomMetricCard def={def} value={4317} unit="count" rows={rows} />);
    expect(container.innerHTML).not.toContain("d4-");
    expect(screen.getByRole("heading", { level: 3 })).toBeTruthy();
  });
});
