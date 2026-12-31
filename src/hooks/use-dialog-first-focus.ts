"use client";

import { useEffect, type RefObject } from "react";

/** Limite de espera (cerca de 1 s): sem `<dialog>` aberto até lá, desiste. */
const MAX_FRAMES = 60;

/**
 * Leva o foco ao primeiro campo de um Dialog ao abrir e quando `step` muda.
 * O Dialog só chama `showModal()` alguns quadros depois de montar, e isso põe o
 * foco no botão de fechar; por isso espera ele estar aberto para focar o campo.
 */
export function useDialogFirstFocus(open: boolean, target: RefObject<HTMLElement | null>, selector?: string, step?: number) {
  useEffect(() => {
    if (!open) return;
    let frames = 0;
    let id = requestAnimationFrame(function tryFocus() {
      const el = selector ? target.current?.querySelector<HTMLElement>(selector) : target.current;
      if (el?.closest("dialog")?.open) {
        // No toque o foco fica na janela, como na peça comum: focar o campo abriria o teclado por cima do conteúdo.
        const touch = window.matchMedia?.("(pointer: coarse)").matches;
        ((touch && el.closest<HTMLElement>('[data-d4-part="dlg-panel"]')) || el).focus();
        return;
      }
      frames += 1;
      if (frames < MAX_FRAMES) id = requestAnimationFrame(tryFocus);
    });
    return () => cancelAnimationFrame(id);
  }, [open, target, selector, step]);
}
