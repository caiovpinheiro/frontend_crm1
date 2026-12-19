// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useLayoutViewportWidth } from "./use-viewport-width";

afterEach(() => document.documentElement.removeAttribute("style"));

describe("useLayoutViewportWidth", () => {
  it("sem a escala da D4 é a própria largura da janela", () => {
    const { result } = renderHook(() => useLayoutViewportWidth());
    expect(result.current).toBe(window.innerWidth);
  });

  it("com a escala da D4 devolve px de layout", () => {
    document.documentElement.style.setProperty("--d-scale", "0.88");
    const { result } = renderHook(() => useLayoutViewportWidth());
    expect(result.current).toBe(Math.round(window.innerWidth / 0.88));
  });
});
