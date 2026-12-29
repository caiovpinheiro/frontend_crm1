"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";

/** `GET /api/deals/:id/notes` devolve no máximo 50; no limite, o total real é desconhecido. */
const NOTES_LIMIT = 50;

/**
 * Quantas notas a aba "Notas" do negócio mostra, SÓ se a lista já foi carregada
 * (cache de `DealNotesTab`). Apenas lê o cache: não busca, não segura e não
 * renova nada. Lista desatualizada (nota nova sem recarregar) não vira número.
 */
export function useLoadedNotesCount(dealId: string | null | undefined): string | null {
  const qc = useQueryClient();
  const subscribe = useCallback((cb: () => void) => qc.getQueryCache().subscribe(cb), [qc]);
  const read = () => {
    const state = dealId ? qc.getQueryState<unknown[]>(["deal-notes", dealId]) : undefined;
    if (!state || !Array.isArray(state.data) || !state.data.length) return null;
    if (state.isInvalidated && state.fetchStatus === "idle") return null;
    return state.data.length >= NOTES_LIMIT ? `${NOTES_LIMIT}+` : String(state.data.length);
  };
  return useSyncExternalStore(subscribe, read, () => null);
}
