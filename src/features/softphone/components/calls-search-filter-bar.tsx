"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconPhoneIncoming, IconPhoneOutgoing, IconStatusChange } from "@tabler/icons-react";

import { useLiveFilter } from "@/hooks/use-live-filter";
import { SearchFilterBar } from "@/components/crm/search-filter-bar";
import { FilterChip } from "@/components/crm/filter-popover";
import { FilterCategoryColumn, FilterColumnsModal } from "@/components/crm/filter-columns-modal";
import type { CallDirection, CallStatus, ListCallsFilters } from "../api/types";

export type CallsFilterState = Pick<
  ListCallsFilters,
  "direction" | "status" | "dateFrom" | "dateTo"
>;

const DIRECTION_OPTIONS: { value: "" | CallDirection; label: string; icon: ReactNode }[] = [
  { value: "", label: "Todas as direções", icon: null },
  { value: "INBOUND", label: "Recebidas", icon: <IconPhoneIncoming size={14} /> },
  { value: "OUTBOUND", label: "Realizadas", icon: <IconPhoneOutgoing size={14} /> },
];

const STATUS_OPTIONS: { value: "" | CallStatus; label: string }[] = [
  { value: "", label: "Todos os status" },
  { value: "ANSWERED", label: "Atendidas" },
  { value: "COMPLETED", label: "Completadas" },
  { value: "MISSED", label: "Perdidas" },
  { value: "BUSY", label: "Ocupado" },
  { value: "FAILED", label: "Falhou" },
];

function countActive(f: CallsFilterState): number {
  let n = 0;
  if (f.direction) n++;
  if (f.status) n++;
  return n;
}

interface CallsSearchFilterBarProps {
  search: string;
  onSearch: (v: string) => void;
  filters: CallsFilterState;
  onFiltersChange: (f: CallsFilterState) => void;
}

/**
 * Busca + painel de filtros — Direção | Status.
 * Período fica no ícone de calendário do SectionHeader.
 */
export function CallsSearchFilterBar({
  search,
  onSearch,
  filters,
  onFiltersChange,
}: CallsSearchFilterBarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CallsFilterState>(filters);

  // Na D4 cada clique já aplica (com o período de fora, como o botão); na clássica `change` é o `setDraft`.
  const { live, change, cancel } = useLiveFilter({
    draft,
    setDraft,
    onApply: (next) => onFiltersChange({ ...next, dateFrom: filters.dateFrom, dateTo: filters.dateTo }),
  });

  const activeCount = countActive(filters);
  const draftCount = countActive(draft);

  useEffect(() => {
    if (open) setDraft(filters);
  }, [open, filters]);

  function handleClear() {
    cancel();
    const next: CallsFilterState = {
      direction: undefined,
      status: undefined,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    };
    setDraft(next);
    onFiltersChange(next);
  }

  function handleApply() {
    if (!live) {
      onFiltersChange({
        ...draft,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
      });
    }
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative w-full">
      <SearchFilterBar
        value={search}
        onChange={onSearch}
        placeholder="Pesquisar e filtrar..."
        ariaLabel="Buscar e filtrar chamadas"
        filterOpen={open}
        activeCount={activeCount}
        onFilterClick={() => setOpen((o) => !o)}
        onClearChips={handleClear}
        chips={[
          ...(filters.direction
            ? [{
                id: "direction",
                title: "Direção",
                count: 1,
                onRemove: () => onFiltersChange({ ...filters, direction: undefined }),
              }]
            : []),
          ...(filters.status
            ? [{
                id: "status",
                title: "Status",
                count: 1,
                onRemove: () => onFiltersChange({ ...filters, status: undefined }),
              }]
            : []),
        ]}
      />

      <FilterColumnsModal
        open={open}
        onClose={() => setOpen(false)}
        onClear={handleClear}
        onApply={handleApply}
        count={draftCount || activeCount}
        clearDisabled={draftCount === 0 && activeCount === 0}
        title="Filtros"
        labelledBy="Filtros de chamadas"
      >
        <FilterCategoryColumn
          title="Direção"
          icon={<IconPhoneIncoming size={16} stroke={2.2} />}
          count={draft.direction ? 1 : 0}
          onClear={() => change((prev) => ({ ...prev, direction: undefined }))}
        >
          {DIRECTION_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.value || "all-dir"}
              tone="fill"
              selected={(draft.direction ?? "") === opt.value}
              onClick={() =>
                change((prev) => ({
                  ...prev,
                  direction: opt.value || undefined,
                }))
              }
            >
              {opt.label}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
        <FilterCategoryColumn
          title="Status"
          icon={<IconStatusChange size={16} stroke={2.2} />}
          count={draft.status ? 1 : 0}
          onClear={() => change((prev) => ({ ...prev, status: undefined }))}
        >
          {STATUS_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.value || "all-st"}
              tone="fill"
              selected={(draft.status ?? "") === opt.value}
              onClick={() =>
                change((prev) => ({
                  ...prev,
                  status: opt.value || undefined,
                }))
              }
            >
              {opt.label}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
      </FilterColumnsModal>
    </div>
  );
}
