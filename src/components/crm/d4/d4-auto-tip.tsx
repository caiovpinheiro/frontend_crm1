"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { placeLayer } from "./d4-layer";

/**
 * Dica D4 dos botões que perdem o texto por falta de espaço: quem mede (`fitD4Header`) marca o botão com
 * `data-auto-tip` e esta peça, uma por cabeçalho, mostra a mesma dica das outras (`[data-d4-tip]`, d4-pieces.css).
 */
export function D4AutoTip({ root }: { root: React.RefObject<HTMLElement | null> }) {
  const [on, setOn] = React.useState<{ el: HTMLElement; text: string } | null>(null);
  const tipRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    const show = (e: Event) => {
      const hit = (e.target as Element).closest<HTMLElement>("[data-auto-tip]");
      // Com o menu do botão aberto não há dica.
      const text = hit?.getAttribute("aria-expanded") === "true" ? "" : (hit?.dataset.autoTip ?? "");
      setOn((prev) => (hit && text ? (prev?.el === hit && prev.text === text ? prev : { el: hit, text }) : null));
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType !== "touch") show(e);
    };
    const focus = (e: FocusEvent) => {
      if ((e.target as Element).matches(":focus-visible")) show(e);
    };
    const hide = () => setOn(null);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    el.addEventListener("pointerover", over);
    el.addEventListener("pointerleave", hide);
    el.addEventListener("pointerdown", hide);
    el.addEventListener("focusin", focus);
    el.addEventListener("focusout", hide);
    document.addEventListener("keydown", key, true);
    return () => {
      el.removeEventListener("pointerover", over);
      el.removeEventListener("pointerleave", hide);
      el.removeEventListener("pointerdown", hide);
      el.removeEventListener("focusin", focus);
      el.removeEventListener("focusout", hide);
      document.removeEventListener("keydown", key, true);
    };
  }, [root]);

  React.useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!tip || !on) return;
    const at = placeLayer({
      anchor: on.el.getBoundingClientRect(),
      size: tip.getBoundingClientRect(),
      viewport: { width: window.innerWidth, height: window.innerHeight },
      side: "bottom",
      align: "center",
      offset: 8,
    });
    tip.style.top = `${at.top}px`;
    tip.style.left = `${at.left}px`;
  }, [on]);

  if (!on) return null;
  // O nome do botão já é o mesmo texto (`aria-label`): para o leitor de tela a dica não se repete.
  return createPortal(
    <div ref={tipRef} data-d4-tip="" aria-hidden="true" className="d4-auto-tip">
      {on.text}
    </div>,
    document.body,
  );
}
