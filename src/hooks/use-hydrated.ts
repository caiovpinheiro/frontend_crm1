"use client";

import { useSyncExternalStore } from "react";

const semAssinatura = () => () => {};

/**
 * `false` no HTML do servidor e na hidratação; `true` logo depois, no navegador.
 * Para textos que dependem do fuso ou do idioma do navegador (hora, data): se o servidor
 * escreve um texto e o navegador outro, o React refaz a página inteira e o `<html>` perde
 * a classe `ui-d4`, e a tela cai na interface clássica.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(semAssinatura, () => true, () => false);
}
