"use client";

import { useEffect, type RefObject } from "react";

/**
 * Arrastar com o dedo quando o card é redesenhado num portal.
 *
 * Ao começar o arraste, o card passa para o `<body>` e o elemento que recebeu o
 * toque sai da página. O navegador continua entregando o toque a esse elemento,
 * que já não chega ao `window`, onde o @hello-pangea/dnd escuta: o card parava
 * no lugar e soltar o dedo não encerrava o arraste. Aqui o elemento de origem
 * repassa o toque ao `window` só enquanto estiver fora da página.
 */
export function useTouchDragRelay(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    if (!enabled || typeof TouchEvent === "undefined") return;
    let release: (() => void) | null = null;

    const onTouchStart = (start: TouchEvent) => {
      const target = start.target;
      if (!(target instanceof Element) || !ref.current?.contains(target)) return;
      release?.();

      const relay = (event: Event) => {
        const touch = event as TouchEvent;
        if (!target.isConnected) {
          const copy = new TouchEvent(touch.type, {
            bubbles: true,
            cancelable: true,
            touches: Array.from(touch.touches),
            targetTouches: Array.from(touch.targetTouches),
            changedTouches: Array.from(touch.changedTouches),
          });
          window.dispatchEvent(copy);
          // Sem isto a página rola junto e o navegador cancela o toque.
          if (copy.defaultPrevented && touch.cancelable) touch.preventDefault();
        }
        if (touch.type !== "touchmove" && touch.touches.length === 0) release?.();
      };

      target.addEventListener("touchmove", relay, { passive: false });
      target.addEventListener("touchend", relay, { passive: false });
      target.addEventListener("touchcancel", relay);
      release = () => {
        target.removeEventListener("touchmove", relay);
        target.removeEventListener("touchend", relay);
        target.removeEventListener("touchcancel", relay);
        release = null;
      };
    };

    document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    return () => {
      document.removeEventListener("touchstart", onTouchStart, { capture: true });
      release?.();
    };
  }, [ref, enabled]);
}
