"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";

import { useStableCallback } from "@/hooks/use-stable-callback";

/**
 * Nova interface (D4, protótipo `vInbox`): entrar na Inbox sem conversa na URL
 * abre a primeira da lista, onde lista e conversa aparecem juntas.
 *
 * Abrir sozinha NÃO é ler: nada de `POST /read` (ele manda o visto azul ao
 * cliente) até a pessoa agir — clicar nela na lista, clicar na conversa ou
 * começar a escrever. Enquanto isso, `autoOpenedId === activeId` e a tela trata
 * a conversa como "só à vista": continua não lida, não entra na URL e não
 * silencia avisos (`useInboxRealtime({ passive })`).
 *
 * Só na entrada (ou ao voltar, pelo navegador, para a Inbox sem conversa): a
 * lista que se atualiza sozinha nunca troca a conversa aberta.
 */
export function useInboxAutoOpen(params: {
  /** D4 com lista e conversa lado a lado. */
  enabled: boolean;
  /** URL já lida e lista da fila atual carregada. */
  ready: boolean;
  activeId: string | null;
  setActiveId: Dispatch<SetStateAction<string | null>>;
  autoOpenedId: string | null;
  setAutoOpenedId: Dispatch<SetStateAction<string | null>>;
  /** Primeira conversa à vista na coluna; `null` com a fila vazia. */
  firstId: () => string | null;
  /** Muda quando a lista muda (a fila vazia espera a primeira conversa). */
  listVersion: unknown;
  /** Marca como lida quando há não lidas (`useMarkConversationReadIfUnread`). */
  markReadIfUnread: (id: string) => unknown;
}) {
  const {
    enabled,
    ready,
    activeId,
    setActiveId,
    autoOpenedId,
    setAutoOpenedId,
    listVersion,
    markReadIfUnread,
  } = params;
  const firstId = useStableCallback(params.firstId);
  const enteringRef = useRef(true);

  useEffect(() => {
    const onPop = () => {
      enteringRef.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (activeId) {
      enteringRef.current = false;
      // Trocou de conversa: voltar à primeira depois é escolha da pessoa.
      if (autoOpenedId && autoOpenedId !== activeId) setAutoOpenedId(null);
      return;
    }
    if (!enabled || !ready || !enteringRef.current) return;
    // `useViewportLayout` aposta em desktop no 1º render: confere a tela de verdade.
    if (window.matchMedia?.("(max-width: 767px)").matches) return;
    const id = firstId();
    if (!id) return;
    enteringRef.current = false;
    setAutoOpenedId(id);
    setActiveId(id);
  }, [activeId, autoOpenedId, enabled, ready, listVersion, firstId, setActiveId, setAutoOpenedId]);

  /** A pessoa agiu na conversa aberta sozinha: daqui em diante é uma conversa aberta comum. */
  const engage = useStableCallback(() => {
    if (!activeId || activeId !== autoOpenedId) return;
    setAutoOpenedId(null);
    markReadIfUnread(activeId);
  });

  return { engage };
}
