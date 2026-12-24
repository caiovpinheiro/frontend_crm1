"use client";

import { useEffect, type RefObject } from "react";

/**
 * Cabeçalho da conversa (D4): o nome do contato fica sempre inteiro. Quando ele e o nome do
 * responsável não cabem juntos, a pílula do responsável fica só avatar + seta
 * (`data-own-compact` no cabeçalho), como o protótipo faz quando aperta. O nome segue na dica
 * e no nome acessível do botão. Nunca mostra o nome do responsável cortado.
 */
const ATTR = "data-own-compact";
/** Espaço entre o avatar e o nome dentro da pílula (`.d4-ix-own` gap). */
const GAP = 6;

export function useD4HeadOwnFit(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const head = ref.current;
    if (!enabled || !head || typeof ResizeObserver === "undefined") return;
    // Largura do texto do nome do contato (o h2 ocupa a coluna toda, então scrollWidth não serve).
    const range = document.createRange();
    const textWidth = (el: HTMLElement) => {
      range.selectNodeContents(el);
      return range.getBoundingClientRect().width;
    };
    const fit = () => {
      const h2 = head.querySelector<HTMLElement>(".d4-ix-who > h2");
      const name = head.querySelector<HTMLElement>(".d4-ix-own-n");
      if (!h2 || !name) {
        head.removeAttribute(ATTR);
        return;
      }
      if (!head.hasAttribute(ATTR)) {
        if (name.scrollWidth > name.clientWidth + 0.5 || h2.scrollWidth > h2.clientWidth + 0.5) {
          head.setAttribute(ATTR, "");
        }
      } else if (h2.clientWidth - textWidth(h2) >= name.scrollWidth + GAP) {
        head.removeAttribute(ATTR);
        // Se ainda assim não couber (fonte, arredondamento), volta para só o avatar.
        if (name.scrollWidth > name.clientWidth + 0.5 || h2.scrollWidth > h2.clientWidth + 0.5) {
          head.setAttribute(ATTR, "");
        }
      }
    };
    const ro = new ResizeObserver(fit);
    ro.observe(head);
    const mo = new MutationObserver(fit);
    mo.observe(head, { subtree: true, childList: true, characterData: true });
    void document.fonts?.ready.then(fit);
    fit();
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [ref, enabled]);
}
