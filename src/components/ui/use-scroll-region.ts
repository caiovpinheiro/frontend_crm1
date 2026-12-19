"use client";

import * as React from "react";

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), summary, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/**
 * Só D4. Corpo que rola e não tem nada focável dentro: o teclado não consegue rolar
 * (axe `scrollable-region-focusable`). Recebe o elemento (estado, não ref: ele nasce depois do portal). Devolve as props que tornam a região focável e
 * com nome, e SÓ nesse caso (rola E sem focável). Com campo ou botão dentro, nada muda.
 */
export function useScrollRegionProps(
  el: HTMLElement | null,
  enabled: boolean,
  label = "Conteúdo da janela",
): { tabIndex?: 0; role?: "region"; "aria-label"?: string } {
  const [needs, setNeeds] = React.useState(false);
  React.useEffect(() => {
    if (!enabled || !el) return;
    const check = () => {
      const scrolls = el.scrollHeight > el.clientHeight + 1;
      setNeeds(scrolls && !el.querySelector(FOCUSABLE));
    };
    check();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    ro?.observe(el);
    const mo = new MutationObserver(check);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["tabindex", "disabled", "href"] });
    return () => {
      ro?.disconnect();
      mo.disconnect();
    };
  }, [el, enabled]);
  return needs ? { tabIndex: 0, role: "region", "aria-label": label } : {};
}
