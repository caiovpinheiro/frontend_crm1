"use client";

import { useEffect, useRef } from "react";

/**
 * Pedido de "Criar" vindo do "+" da barra de baixo da nova interface (D4).
 *
 * - Em outra tela: o "+" navega para a tela dona com `?criar=<tipo>`; a tela
 *   abre o próprio formulário ao montar e tira o parâmetro da URL.
 * - Já na tela dona: o "+" dispara o evento `bwipo:criar` e a tela abre o
 *   formulário sem navegar.
 *
 * Cada tela continua dona do seu formulário (permissões e regras dela).
 */
export type CreateIntent = "negocio" | "contato" | "tarefa";

export const CREATE_INTENT_EVENT = "bwipo:criar";
export const CREATE_INTENT_PARAM = "criar";

export function requestCreate(kind: CreateIntent): void {
  window.dispatchEvent(new CustomEvent<CreateIntent>(CREATE_INTENT_EVENT, { detail: kind }));
}

export function useCreateIntent(kind: CreateIntent, open: () => void, ready = true): void {
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get(CREATE_INTENT_PARAM) === kind) {
      url.searchParams.delete(CREATE_INTENT_PARAM);
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      openRef.current();
    }
    const onCreate = (e: Event) => {
      if ((e as CustomEvent<CreateIntent>).detail === kind) openRef.current();
    };
    window.addEventListener(CREATE_INTENT_EVENT, onCreate);
    return () => window.removeEventListener(CREATE_INTENT_EVENT, onCreate);
  }, [kind, ready]);
}
