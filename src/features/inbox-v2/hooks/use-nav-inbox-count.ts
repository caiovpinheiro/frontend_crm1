"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useDocumentVisible } from "@/hooks/use-document-visible";
import { INBOX_COUNTS_BACKEND_CACHE_MS, NAV_INBOX_COUNT_POLL_MS } from "@/lib/shell-polling";

import { tabCountsQuery } from "./use-conversations";

/** Contagem sem filtro nem busca: a mesma entrada que a Inbox usa quando não há filtro. */
const COUNTS = tabCountsQuery({}, null);

/**
 * Fila "Cliente respondeu" (`esperando`) para a barra lateral (D4).
 *
 * Lê o cache da Inbox como observador DESLIGADO (`enabled: false`): mostra o
 * que a Inbox e o SSE gravarem, mas não conta como query ativa. Se contasse,
 * cada troca de fila, envio de template, encerramento ou reconexão do SSE
 * (`refetchQueries`/`invalidateQueries` com `type: "active"`) faria um GET a
 * mais por causa da barra.
 *
 * Os pedidos da barra são só estes, sempre com a aba visível:
 *  - fora da Inbox: ao abrir a página e quando o dado completa 5 min;
 *  - ao entrar na Inbox: um, se o dado tiver mais de 90 s (ela não refaz ao
 *    montar quando já há cache). Depois, com a Inbox aberta, nenhum.
 */
export function useNavInboxCount(enabled: boolean, onInbox: boolean): number {
  const qc = useQueryClient();
  const visible = useDocumentVisible();
  const { data } = useQuery({ ...COUNTS, enabled: false });

  useEffect(() => {
    if (!enabled || !visible) return;
    const state = qc.getQueryState(COUNTS.queryKey);
    // Falha também conta como tentativa: não insiste a cada troca de aba.
    const age = Date.now() - Math.max(state?.dataUpdatedAt ?? 0, state?.errorUpdatedAt ?? 0);
    const load = () => void qc.prefetchQuery({ ...COUNTS, staleTime: 0 });

    if (onInbox) {
      if (age >= INBOX_COUNTS_BACKEND_CACHE_MS) load();
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (ms: number) => {
      timer = setTimeout(() => {
        load();
        schedule(NAV_INBOX_COUNT_POLL_MS);
      }, ms);
    };
    schedule(Math.max(0, NAV_INBOX_COUNT_POLL_MS - age));
    return () => clearTimeout(timer);
  }, [enabled, visible, onInbox, qc]);

  return enabled ? (data?.esperando ?? 0) : 0;
}
