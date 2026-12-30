/** @vitest-environment jsdom */
/** Nova interface (D4): cabeçalho do Pipeline numa linha, na peça D4PageHeader; a interface atual não muda. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

import { PipelineHeader } from "../pipeline-header";

const props = {
  tabsOverride: <></>,
  titleAccessory: <button type="button">Funil</button>,
  searchSlot: <input aria-label="Buscar" />,
  period: <button type="button">Período</button>,
  tools: <button type="button">Filtros salvos</button>,
  menuSlot: <button type="button">Mais ações</button>,
};

beforeEach(() => {
  ui.d4 = true;
});
afterEach(cleanup);

describe("PipelineHeader D4", () => {
  it("ordem da linha: funil, busca, período, salvos, visões, busca geral, Novo negócio e mais ações", () => {
    const onView = vi.fn();
    const onNew = vi.fn();
    const { container } = render(<PipelineHeader {...props} activeView="flow" onViewChange={onView} onNewDeal={onNew} />);
    const main = container.querySelector<HTMLElement>("header.d4-pipe-head .d4-ph-main")!;
    expect(within(main).getByRole("heading", { level: 1, name: "Pipeline" })).toBeTruthy();
    expect([...main.querySelectorAll("button, input")].map((e) => e.getAttribute("aria-label") ?? e.textContent)).toEqual([
      "Funil",
      "Buscar",
      "Período",
      "Filtros salvos",
      "Kanban",
      "Flow",
      "Lista",
      "Buscar ou ir para",
      "Novo negócio",
      "Mais ações",
    ]);
    const views = within(main).getByRole("group", { name: "Visão do funil" });
    expect(within(views).getByRole("button", { name: "Flow" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(views).getByRole("button", { name: "Lista" }));
    expect(onView).toHaveBeenCalledWith("list");
    fireEvent.click(screen.getByRole("button", { name: "Novo negócio" }));
    expect(onNew).toHaveBeenCalledTimes(1);
  });

  it("interface atual: sem a peça nova, sem os botões novos", () => {
    ui.d4 = false;
    const { container } = render(<PipelineHeader {...props} activeView="flow" onNewDeal={() => {}} />);
    expect(container.querySelector(".d4-ph")).toBeNull();
    expect(screen.queryByRole("button", { name: "Novo negócio" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Filtros salvos" })).toBeNull();
  });
});
