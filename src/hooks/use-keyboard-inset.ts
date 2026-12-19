"use client";

import { useEffect, type RefObject } from "react";

/**
 * Altura do teclado virtual em `--d4-kb` no elemento: folhas de baixo da D4
 * somam essa folga para o rodapé não ficar atrás do teclado.
 */
export function useKeyboardInset(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const vv = window.visualViewport;
    const el = ref.current;
    if (!active || !vv || !el) return;
    const update = () => {
      // Com a página ampliada pelos dedos a diferença não é teclado.
      const kb = vv.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      el.style.setProperty("--d4-kb", `${kb}px`);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      el.style.removeProperty("--d4-kb");
    };
  }, [ref, active]);
}
