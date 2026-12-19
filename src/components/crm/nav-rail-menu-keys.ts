import type * as React from "react";

/**
 * Teclado dos menus da barra (marca e conta) na nova interface (D4). O
 * `DropdownMenu` do projeto não põe o foco no menu nem anda com as setas; aqui
 * isso vale só para os dois, sem mexer no componente que o CRM inteiro usa.
 */
const ITEMS = '[role^="menuitem"]:not(:disabled):not([tabindex="-1"])';

export const railMenuKeys = {
  /** Aberto pelo teclado: o foco entra no primeiro item. Com o mouse, nada muda. */
  ref: (menu: HTMLDivElement | null) => {
    if (menu && document.activeElement?.matches(":focus-visible")) {
      menu.querySelector<HTMLElement>(ITEMS)?.focus({ preventScroll: true });
    }
  },
  onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
    const menu = e.currentTarget;
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      const trigger = document.getElementById(menu.getAttribute("aria-labelledby") ?? "");
      trigger?.focus();
      trigger?.click();
      return;
    }
    const items = [...menu.querySelectorAll<HTMLElement>(ITEMS)];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[e.key];
    if (to === undefined || items.length === 0) return;
    e.preventDefault();
    items[(to + items.length) % items.length].focus();
  },
};
