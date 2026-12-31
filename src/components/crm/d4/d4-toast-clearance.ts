"use client";

import * as React from "react";

/**
 * Barras e painéis presos embaixo da tela (seleção em massa, salvar, ligação). O Toaster sobe os
 * avisos para cima deles, em vez de cobrir os botões.
 */
const nodes = new Set<HTMLElement>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Meia largura do maior aviso (560px) mais um respiro. */
const HALF = 292;

function measure(): number {
  const center = window.innerWidth / 2;
  let out = 0;
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    // Só conta quem está na metade de baixo e na faixa do meio, onde os avisos ficam.
    if (!r.height || r.bottom < window.innerHeight / 2 || r.top < 80) continue;
    if (r.right < center - HALF || r.left > center + HALF) continue;
    out = Math.max(out, Math.round(window.innerHeight - r.top));
  }
  return out;
}

/** `ref` para o elemento preso embaixo da tela. */
export function toastClearanceRef(el: HTMLElement | null) {
  if (!el) return;
  nodes.add(el);
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(emit);
  observer?.observe(el);
  emit();
  return () => {
    nodes.delete(el);
    observer?.disconnect();
    emit();
  };
}

/** Quantos px do pé da janela estão ocupados na faixa dos avisos (0 = livre). */
export function useToastClearance(): number {
  return React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("resize", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("resize", cb);
      };
    },
    measure,
    () => 0,
  );
}

/** O mesmo que `toastClearanceRef`, para quem já tem o próprio `ref` no elemento. */
export function useToastClearanceMark(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  React.useEffect(() => (active ? toastClearanceRef(ref.current) : undefined), [ref, active]);
}
