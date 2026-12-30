"use client";

/**
 * Trigger canônico de busca + Filtrar — thin wrapper de `SearchFilterBar`
 * (pílula `h-10` de `/settings`). Mantido para não quebrar imports de
 * Pipeline, Inbox, Cobertura e Demandas.
 */

import * as React from "react";

import type { ActiveFilterChipModel } from "@/components/crm/active-filter-chip";
import { SearchFilterBar } from "@/components/crm/search-filter-bar";

export type FilterSearchTriggerProps = {
  search: string;
  onSearch: (value: string) => void;
  onOpenFilters: () => void;
  /** Estado aberto do modal — destaca o botão. */
  filtersOpen?: boolean;
  activeCount?: number;
  placeholder?: string;
  ariaLabel?: string;
  /** @deprecated Tooltip legado; o rótulo "Filtrar" já descreve a ação. */
  tooltipLabel?: string;
  className?: string;
  onFocus?: () => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  /** Esconde o texto "Filtrar" (barra compacta mobile). */
  filterLabel?: string | false;
  /** Chips Kommo (`Título: N`) dentro da pílula. */
  chips?: ActiveFilterChipModel[];
  /** D4: "Limpar tudo" na linha de filtros ativos. */
  onClearChips?: () => void;
  /** D4: texto do botão de limpar os filtros ativos. */
  clearChipsLabel?: string;
  /** Nova interface (D4): busca e "Filtrar" separados. */
  variant?: "glass" | "d4";
};

export function FilterSearchTrigger({
  search,
  onSearch,
  onOpenFilters,
  filtersOpen = false,
  activeCount = 0,
  placeholder = "Pesquisar e filtrar...",
  ariaLabel,
  tooltipLabel: _tooltipLabel,
  className,
  onFocus,
  onKeyDown,
  filterLabel,
  chips,
  onClearChips,
  clearChipsLabel,
  variant,
}: FilterSearchTriggerProps) {
  void _tooltipLabel;
  return (
    <SearchFilterBar
      value={search}
      onChange={onSearch}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      className={className}
      withFilter
      filterOpen={filtersOpen}
      activeCount={activeCount}
      onFilterClick={onOpenFilters}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      clearable
      filterLabel={filterLabel}
      chips={chips}
      onClearChips={onClearChips}
      clearChipsLabel={clearChipsLabel}
      variant={variant}
    />
  );
}
