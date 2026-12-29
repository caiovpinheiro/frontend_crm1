/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { D4GridResizer } from "./d4-grid-resizer";

function Grid() {
  return (
    <div data-testid="grid">
      <div className="col" />
      <D4GridResizer k="flq" side="end" min={280} max={560} col=".col" chat=".chat" label="Redimensionar fila de negócios" />
      <div className="chat" />
    </div>
  );
}

describe("D4GridResizer (protótipo d4-rs.js)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    cleanup();
  });

  it("é um separador acessível com os limites da coluna", () => {
    render(<Grid />);
    const sep = screen.getByRole("separator", { name: "Redimensionar fila de negócios" });
    expect(sep.getAttribute("aria-orientation")).toBe("vertical");
    expect(sep.getAttribute("aria-valuemin")).toBe("280");
    expect(sep.getAttribute("aria-valuemax")).toBe("560");
    expect(sep.getAttribute("tabindex")).toBe("0");
  });

  it("Home grava o mínimo na grade e neste navegador; Enter restaura o padrão", () => {
    render(<Grid />);
    const sep = screen.getByRole("separator");
    const grid = screen.getByTestId("grid");
    fireEvent.keyDown(sep, { key: "Home" });
    expect(grid.style.getPropertyValue("--rs-flq")).toBe("280px");
    expect(window.localStorage.getItem("d4:rs:flq")).toBe("280");
    fireEvent.keyDown(sep, { key: "Enter" });
    expect(grid.style.getPropertyValue("--rs-flq")).toBe("");
    expect(window.localStorage.getItem("d4:rs:flq")).toBeNull();
  });

  it("largura lembrada entra na grade ao montar, dentro dos limites", () => {
    window.localStorage.setItem("d4:rs:flq", "900");
    render(<Grid />);
    expect(screen.getByTestId("grid").style.getPropertyValue("--rs-flq")).toBe("560px");
  });

  it("fica no vão antes do painel mesmo medida com ele ainda deslizando (transform)", () => {
    // Layout: painel em 960 com 360 de largura; na tela, ainda 48 px à direita.
    const layout = { offsetLeft: 960, offsetTop: 0, offsetWidth: 360 };
    const own = new Map(Object.keys(layout).map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)!]));
    for (const [k, v] of Object.entries(layout)) Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => v });
    const rect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      return this.className === "panel" ? new DOMRect(1008, 0, 360, 700) : new DOMRect(0, 0, 1320, 700);
    };
    try {
      render(
        <div style={{ columnGap: "20px" }}>
          <div className="chat" />
          <D4GridResizer k="flp" side="start" min={320} max={560} col=".panel" chat=".chat" label="Redimensionar detalhes do negócio" />
          <div className="panel" />
        </div>,
      );
      // Área de 16 px no meio do vão de 20: 960 - 10 - 8.
      expect(screen.getByRole("separator").style.left).toBe("942px");
    } finally {
      HTMLElement.prototype.getBoundingClientRect = rect;
      for (const [k, d] of own) Object.defineProperty(HTMLElement.prototype, k, d);
    }
  });
});
