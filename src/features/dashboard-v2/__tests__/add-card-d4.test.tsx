/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { AddDashboardCardDialog } from "../components/add-dashboard-card-dialog";

function open(presentIds: string[] = ["kpis"]) {
  const fns = { onAddPreset: vi.fn(), onAddStage: vi.fn(), onCreate: vi.fn(), onOpenChange: vi.fn() };
  render(
    <AddDashboardCardDialog
      open
      fields={[]}
      stages={[]}
      presentIds={presentIds}
      presets={[
        { id: "kpis", label: "Indicadores" },
        { id: "funnel", label: "Funil e progresso" },
      ]}
      {...fns}
    />,
  );
  return fns;
}

afterEach(() => {
  cleanup();
  ui.d4 = true;
});

describe("Adicionar card (D4)", () => {
  it("o que já está no painel fica desligado; tocar no outro só escolhe, e Adicionar adiciona e fecha", () => {
    const fns = open();
    const has = screen.getByText("Indicadores").closest("button")!;
    expect(has.disabled).toBe(true);
    fireEvent.click(has);
    const add = screen.getByText("Adicionar").closest("button")!;
    expect(add.disabled).toBe(true);
    const funnel = screen.getByText("Funil e progresso").closest("button")!;
    expect(funnel.querySelector("svg.d4-dz-cat-plus.tabler-icon-plus")?.getAttribute("aria-hidden")).toBe("true");
    expect(has.querySelector(".d4-dz-cat-plus")).toBeNull();
    fireEvent.click(funnel);
    expect(funnel.querySelector(".tabler-icon-plus")).toBeNull();
    expect(funnel.querySelector(".tabler-icon-check")).not.toBeNull();
    expect(funnel.getAttribute("aria-pressed")).toBe("true");
    expect(fns.onAddPreset).not.toHaveBeenCalled();
    fireEvent.click(add);
    expect(fns.onAddPreset).toHaveBeenCalledTimes(1);
    expect(fns.onAddPreset).toHaveBeenCalledWith("funnel");
    expect(fns.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("Dinâmico cria o mesmo card de antes", () => {
    const fns = open();
    fireEvent.click(screen.getByText("Dinâmico"));
    fireEvent.click(screen.getAllByText("Adicionar card").at(-1)!);
    expect(fns.onCreate).toHaveBeenCalledTimes(1);
    expect(fns.onCreate.mock.calls[0][0]).toMatchObject({ type: "event", eventType: "messages_in", title: "Mensagens recebidas" });
  });

  it("clássica: continua com escolher e depois Adicionar", () => {
    ui.d4 = false;
    const fns = open();
    fireEvent.click(screen.getByText("Funil e progresso"));
    expect(fns.onAddPreset).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Adicionar"));
    expect(fns.onAddPreset).toHaveBeenCalledWith("funnel");
  });
});
