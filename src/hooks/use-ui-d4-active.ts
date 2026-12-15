"use client";

import { useSyncExternalStore } from "react";

import { UI_D4_CLASS } from "@/lib/ui-variant";

/**
 * A nova interface (D4) está aplicada agora? Lê a classe `ui-d4` do `<html>`
 * — a mesma que o script anti-FOUC põe antes do primeiro paint e que o
 * `UiVariantApplier` mantém — e acompanha a troca pela chave em Perfil.
 *
 * Diferente de `useUiVariant().ui`, não espera a preferência chegar do
 * servidor, então a tela não pisca da interface atual para a nova.
 * No servidor (SSR) vale sempre a interface atual.
 */
export function useUiD4Active(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

let observer: MutationObserver | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!observer && typeof MutationObserver !== "undefined") {
    observer = new MutationObserver(() => listeners.forEach((l) => l()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && observer) {
      observer.disconnect();
      observer = null;
    }
  };
}

function getSnapshot(): boolean {
  return document.documentElement.classList.contains(UI_D4_CLASS);
}

function getServerSnapshot(): boolean {
  return false;
}
