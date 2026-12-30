// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import { d4DragStyle } from "./d4-drag-style";

const dragging = {
  position: "fixed",
  top: 85,
  left: 17,
  width: 255,
  height: 170,
  transform: "translate(34px, -8.5px)",
} as const;

afterEach(() => document.documentElement.style.removeProperty("--d-scale"));

describe("d4DragStyle", () => {
  it("escala 1 (computador e clássica): devolve o próprio objeto da lib", () => {
    expect(d4DragStyle(dragging)).toBe(dragging);
    expect(d4DragStyle(dragging, { detached: true })).toBe(dragging);
    expect(d4DragStyle(undefined)).toBeUndefined();
  });

  it("0.85: px da janela viram px de layout, e o zoom da área os devolve ao dedo", () => {
    document.documentElement.style.setProperty("--d-scale", "0.85");
    const out = d4DragStyle(dragging)!;
    expect(out.top).toBeCloseTo(100);
    expect(out.left).toBeCloseTo(20);
    expect(out.width).toBeCloseTo(300);
    expect(out.height).toBeCloseTo(200);
    expect(out.transform).toBe("translate(40px, -10px)");
    expect(out.zoom).toBeUndefined();
  });

  it("solto no body: leva o zoom da área", () => {
    document.documentElement.style.setProperty("--d-scale", "0.85");
    expect(d4DragStyle(dragging, { detached: true })!.zoom).toBe(0.85);
  });

  it("vizinhos deslocados: só o transform; parado não muda", () => {
    document.documentElement.style.setProperty("--d-scale", "0.85");
    expect(d4DragStyle({ transform: "translate(0px, 85px)" })).toEqual({ transform: "translate(0px, 100px)" });
    const still = { transition: "none" };
    expect(d4DragStyle(still)).toBe(still);
  });
});
