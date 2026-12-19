"use client";

import * as React from "react";

/**
 * Registro, em módulo, das janelas (`<dialog>`) da D4 abertas, da mais antiga à
 * mais nova. Serve a quem precisa aparecer NA FRENTE da janela de cima (avisos/toasts):
 * o top-layer do `showModal()` deixa tudo fora dela inerte e atrás. Só a D4 registra.
 * Contexto React não serve: o Toaster global fica fora da árvore da janela.
 */
const stack: HTMLDialogElement[] = [];
const listeners = new Set<() => void>();
let top: HTMLDialogElement | null = null;

function publish() {
  const next = stack[stack.length - 1] ?? null;
  if (next === top) return;
  top = next;
  listeners.forEach((l) => l());
}

/** Registra uma janela; devolve o cancelamento. Chamar de um efeito. */
export function registerTopDialog(node: HTMLDialogElement): () => void {
  stack.push(node);
  publish();
  return () => {
    const i = stack.lastIndexOf(node);
    if (i >= 0) stack.splice(i, 1);
    publish();
  };
}

/** A janela de cima agora (ou null). */
export function getTopDialogNode(): HTMLDialogElement | null {
  return top;
}

/** Avisa quando a janela de cima muda. Devolve o cancelamento. */
export function subscribeTopDialog(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A janela de cima, reativa: onde portar o que precisa ficar na frente. Sem janela: null (use o body). */
export function useTopDialogNode(): HTMLDialogElement | null {
  return React.useSyncExternalStore(subscribeTopDialog, getTopDialogNode, () => null);
}
