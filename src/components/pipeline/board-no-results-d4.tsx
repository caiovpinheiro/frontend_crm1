"use client";

import { IconAdjustmentsHorizontal } from "@tabler/icons-react";

import { D4State } from "@/components/crm/d4/d4-state";

/** Filtro ou busca aplicados, board respondido sem erro e nenhum negócio em etapa nenhuma. */
export function boardHasNoResults(p: {
  filtering: boolean;
  pending: boolean;
  failed: boolean;
  columnCount: number;
  total: number;
}): boolean {
  return p.filtering && !p.pending && !p.failed && p.columnCount > 0 && p.total === 0;
}

/** Kanban com filtro sem resultado (protótipo do Pipeline), no lugar das colunas vazias. */
export function BoardNoResultsD4({ onClear }: { onClear: () => void }) {
  return (
    <div role="status" className="contents">
      <D4State
        kind="noresults"
        icon={IconAdjustmentsHorizontal}
        title="Nenhum negócio com esses filtros"
        text="Ajuste a busca ou limpe os filtros para ver o funil inteiro."
        onClear={onClear}
      />
    </div>
  );
}
