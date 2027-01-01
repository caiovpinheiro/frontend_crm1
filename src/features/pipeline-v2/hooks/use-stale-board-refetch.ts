"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

/** Espera até buscar de novo: sorteada, para as telas não pedirem juntas. */
export const STALE_BOARD_REFETCH_MIN_MS = 2_500;
export const STALE_BOARD_REFETCH_MAX_MS = 4_000;
/** Novas buscas seguidas enquanto o servidor continuar avisando "antigo". */
export const STALE_BOARD_MAX_ATTEMPTS = 2;
/**
 * Depois deste tempo sem nova busca, um quadro antigo abre outra sequência.
 * Menor que o poll de 120 s: sem isto, um servidor lento uma única vez
 * deixaria a tela sem nova busca em todos os polls seguintes (cada poll
 * encontra o cache vencido e recebe de novo o quadro antigo).
 */
export const STALE_BOARD_ATTEMPTS_RESET_MS = 60_000;

/**
 * Busca o quadro de novo, poucos segundos depois de o servidor avisar
 * (`X-Board-Stale: 1`) que devolveu o último quadro calculado e que um novo
 * está a caminho.
 *
 * Devolve `onBoardLoaded(hash, stale)`, que o `queryFn` chama ao terminar.
 * Só essa query é refeita, e só se ela ainda estiver na tela
 * (`enabled` + aba visível) e sem outra busca em andamento.
 */
export function useStaleBoardRefetch(params: {
  /** `boardPagingKey(queryKey)`: identidade estável entre renders. */
  hash: string;
  enabled: boolean;
  visible: boolean;
}): (hash: string, stale: boolean) => void {
  const { hash } = params;
  const active = params.enabled && params.visible;
  const qc = useQueryClient();

  /** Quadro na tela agora; `null` = escondido, desligado ou desmontado. */
  const activeHash = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef({ hash, count: 0, lastAt: 0 });

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => {
    if (!active) return;
    activeHash.current = hash;
    return () => {
      activeHash.current = null;
      clear();
    };
  }, [active, hash, clear]);

  return useCallback(
    (loadedHash: string, stale: boolean) => {
      // Resposta de um quadro que já saiu da tela.
      if (loadedHash !== activeHash.current) return;
      clear();

      const now = Date.now();
      const seq = attempts.current;
      if (!stale || seq.hash !== loadedHash || now - seq.lastAt >= STALE_BOARD_ATTEMPTS_RESET_MS) {
        attempts.current = { hash: loadedHash, count: 0, lastAt: 0 };
      }
      if (!stale || attempts.current.count >= STALE_BOARD_MAX_ATTEMPTS) return;

      const arm = () => {
        const delay =
          STALE_BOARD_REFETCH_MIN_MS +
          Math.random() * (STALE_BOARD_REFETCH_MAX_MS - STALE_BOARD_REFETCH_MIN_MS);
        timer.current = setTimeout(() => {
          timer.current = null;
          // `visibilitychange` já limpa o timer; confere de novo na hora.
          if (document.visibilityState !== "visible") return;
          // Só strings/números na chave: ida e volta por JSON preserva.
          const queryKey = JSON.parse(loadedHash) as readonly unknown[];
          // Busca em andamento: a resposta dela traz o próprio aviso.
          if (qc.getQueryState(queryKey)?.fetchStatus !== "idle") return;
          // Mover/editar em andamento: espera, para a resposta não passar
          // por cima do otimista. Não conta como tentativa (nada foi pedido).
          if (qc.isMutating() > 0) {
            arm();
            return;
          }
          attempts.current.count += 1;
          attempts.current.lastAt = Date.now();
          void qc.refetchQueries(
            { queryKey, exact: true, type: "active" },
            { cancelRefetch: false },
          );
        }, delay);
      };
      arm();
    },
    [qc, clear],
  );
}
