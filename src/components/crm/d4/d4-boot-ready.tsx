"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";

import { D4_BOOT_WAIT, finishD4Boot } from "@/lib/d4-boot";

const subscribe = () => () => {};

/**
 * Avisa a capa que a página assumiu. Espera a mesma renderização em que o
 * `useUiD4Active` troca, para a interface atual não aparecer por um quadro.
 */
export function D4BootReady() {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  useLayoutEffect(() => {
    if (hydrated) finishD4Boot();
  }, [hydrated]);
  return null;
}

/**
 * Marcador no HTML: esta página vai avisar. Se ela sair da tela sem avisar (erro,
 * ou o usuário navegou antes), libera a capa.
 */
export function D4BootWait() {
  useEffect(
    () => () => {
      if (!document.querySelector(`[${D4_BOOT_WAIT}]`)) finishD4Boot();
    },
    [],
  );
  return <span hidden {...{ [D4_BOOT_WAIT]: "" }} />;
}
