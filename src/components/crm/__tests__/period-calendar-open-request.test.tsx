/** @vitest-environment jsdom */
/**
 * Período aberto pelo menu ⋯ da Inbox D4: `openRequest` abre o painel,
 * `anchorOnly` some com o botão do calendário e `onClosed` devolve o foco.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PeriodCalendarButton } from "../period-calendar-button";

// jsdom não tem ResizeObserver (o painel reposiciona ao redimensionar).
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

afterEach(cleanup);

describe("PeriodCalendarButton openRequest/anchorOnly/onClosed", () => {
  it("sem pedido não abre; cada incremento abre; Esc fecha e avisa", () => {
    const onClosed = vi.fn();
    const { rerender, container } = render(
      <PeriodCalendarButton openRequest={0} anchorOnly onClosed={onClosed}>
        <p>painel do período</p>
      </PeriodCalendarButton>,
    );
    expect(screen.queryByText("painel do período")).toBeNull();
    const anchor = container.querySelector(".d4-period-anchor");
    expect(anchor?.getAttribute("aria-hidden")).toBe("true");
    expect(anchor?.getAttribute("tabindex")).toBe("-1");
    expect(screen.queryByRole("button", { name: "Filtrar por período" })).toBeNull();

    rerender(
      <PeriodCalendarButton openRequest={1} anchorOnly onClosed={onClosed}>
        <p>painel do período</p>
      </PeriodCalendarButton>,
    );
    expect(screen.getByText("painel do período")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("painel do período")).toBeNull();
    expect(onClosed).toHaveBeenCalledTimes(1);

    rerender(
      <PeriodCalendarButton openRequest={2} anchorOnly onClosed={onClosed}>
        <p>painel do período</p>
      </PeriodCalendarButton>,
    );
    expect(screen.getByText("painel do período")).toBeTruthy();
  });

  it("interface clássica: botão do calendário segue igual", () => {
    render(
      <PeriodCalendarButton>
        <p>painel</p>
      </PeriodCalendarButton>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por período" }));
    expect(screen.getByText("painel")).toBeTruthy();
  });
});
