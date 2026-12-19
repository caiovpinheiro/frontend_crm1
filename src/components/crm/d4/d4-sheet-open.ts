"use client";

import * as React from "react";

/**
 * Folhas de baixo abertas (camada e menu no celular). Elas não são `<dialog>`, então o
 * `top-dialog` não as vê; o Toaster usa isto para subir os avisos ao topo e não cobrir os botões da folha.
 */
let count = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Marca uma folha aberta enquanto `active`. */
export function useSheetOpenMark(active: boolean) {
  React.useEffect(() => {
    if (!active) return;
    count += 1;
    emit();
    return () => {
      count -= 1;
      emit();
    };
  }, [active]);
}

export function useAnySheetOpen(): boolean {
  return React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    () => count > 0,
    () => false,
  );
}
