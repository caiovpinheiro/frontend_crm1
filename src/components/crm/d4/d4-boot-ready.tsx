"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

import { finishD4Boot } from "@/lib/d4-boot";

const subscribe = () => () => {};

/** Já hidratou? Vira `true` na mesma renderização em que o `useUiD4Active` troca. */
export function useD4BootHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

/** Dentro do `<Suspense>` da página: tira a capa quando ela assume. Não põe nada no HTML. */
export function D4BootReady() {
  const hydrated = useD4BootHydrated();
  useLayoutEffect(() => {
    if (hydrated) finishD4Boot();
  }, [hydrated]);
  return null;
}
