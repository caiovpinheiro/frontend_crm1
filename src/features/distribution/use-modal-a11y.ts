"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Acessibilidade de um painel modal feito à mão: ao abrir, leva o foco para dentro;
 * Tab e Shift+Tab ficam presos no painel; ao fechar, devolve o foco a quem abriu.
 * (Esc e clique fora continuam sendo tratados pelo próprio diálogo.) `enabled=false` não faz nada.
 */
export function useModalA11y(panelRef: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const panel = panelRef.current;
    if (!panel) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const items = () => Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest("[hidden]") && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden");
    // No celular (toque) o primeiro campo abriria o teclado ou o seletor de hora: o foco vai para o painel.
    // No computador: primeiro campo útil; sem ele, o painel.
    const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
    const first = coarse
      ? panel
      : (panel.querySelector<HTMLElement>('input:not([type="hidden"]):not([type="checkbox"]),select,textarea') ?? items()[0] ?? panel);
    first.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      // Uma janela por cima (confirmação) cuida do próprio foco.
      const above = document.activeElement?.closest("dialog[open]");
      if (above && !above.contains(panel)) return;
      const list = items();
      if (list.length === 0) {
        e.preventDefault();
        return;
      }
      const head = list[0];
      const tail = list[list.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active)) {
        e.preventDefault();
        head.focus();
      } else if (e.shiftKey && active === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && active === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [panelRef, enabled]);
}
