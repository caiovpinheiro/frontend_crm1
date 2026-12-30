// @vitest-environment jsdom
/** Posição do que abre solto no `body` com o `zoom` da D4: px da janela ÷ escala. */
import { afterEach, describe, expect, it } from "vitest";

import { computePopoverPosition } from "@/features/pipeline-v2/extras/use-portal-popover";

import { d4LayoutRect, d4PortalZoom, d4Viewport } from "./ui-variant";

const root = document.documentElement;

function at(left: number, top: number, width: number, height: number): HTMLElement {
  const el = document.createElement("button");
  el.getBoundingClientRect = () => new DOMRect(left, top, width, height);
  return el;
}

afterEach(() => {
  root.removeAttribute("style");
  root.classList.remove("ui-d4");
});

describe("portal na escala da D4", () => {
  it("escala 1: devolve os números do navegador, sem conta", () => {
    const el = at(100, 200, 40, 32);
    expect(d4LayoutRect(el)).toEqual(el.getBoundingClientRect());
    expect(d4Viewport()).toEqual({ width: window.innerWidth, height: window.innerHeight });
  });

  it("escala 0.85: retângulo e janela em px de layout", () => {
    root.style.setProperty("--d-scale", "0.85");
    const r = d4LayoutRect(at(85, 170, 34, 17));
    expect([r.left, r.top, r.width, r.height, r.right, r.bottom].map(Math.round)).toEqual([100, 200, 40, 20, 140, 220]);
    expect(d4Viewport().width).toBeCloseTo(window.innerWidth / 0.85);
  });

  it("o popover fica dentro da janela depois do zoom, colado ao botão", () => {
    root.style.setProperty("--d-scale", "0.85");
    const width = 320;
    const edge = window.innerWidth;
    const trigger = at(edge - 40, 300, 34, 34);
    const pos = computePopoverPosition(d4LayoutRect(trigger), 200, width);
    expect((pos.left + width) * 0.85).toBeLessThanOrEqual(edge);
    expect(pos.left * 0.85).toBeGreaterThanOrEqual(0);
    expect((pos.top ?? 0) * 0.85).toBeGreaterThanOrEqual(334);
    expect((pos.top ?? 0) * 0.85).toBeLessThan(334 + 12);
  });

  it("o zoom só existe na nova interface", () => {
    expect(d4PortalZoom()).toEqual({});
    root.classList.add("ui-d4");
    expect(d4PortalZoom()).toEqual({ zoom: "var(--d-scale, 1)" });
  });
});
