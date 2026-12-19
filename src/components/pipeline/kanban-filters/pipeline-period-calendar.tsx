"use client"

import { D4Period, D4_PERIOD_PRESET_KEYS_90 } from "@/components/crm/d4/d4-period"
import {
  PeriodCalendarButton,
  PeriodIsoRangePanel,
} from "@/components/crm/period-calendar-button"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"

import {
  isPeriodFilterActive,
  type AdvancedDealFilters,
  type DateRangeValue,
} from "./types"

function isoSide(value: string | null | undefined): string {
  return value ?? ""
}

function rangeFromIso(from: string, to: string): DateRangeValue | undefined {
  if (!from && !to) return undefined
  return { from: from || null, to: to || null }
}

type PipelinePeriodCalendarProps = {
  filters: AdvancedDealFilters
  onPatch: (partial: Partial<AdvancedDealFilters>) => void
}

/**
 * Período do funil no ícone canônico do header (Criação + Fechamento).
 * Escreve os mesmos `createdAt` / `closedAt` que a aba Período do modal usava.
 */
export function PipelinePeriodCalendar(props: PipelinePeriodCalendarProps) {
  return useUiD4Active() ? <PipelinePeriodD4 {...props} /> : <PipelinePeriodClassic {...props} />
}

/** Nova interface (D4): o seletor único de período, com as duas datas no topo do painel. */
function PipelinePeriodD4({ filters, onPatch }: PipelinePeriodCalendarProps) {
  return (
    <div data-tour="pipeline-period" className="d4-per-slot">
      <D4Period
        className="d4-fbtn"
        presets={D4_PERIOD_PRESET_KEYS_90}
        fields={[
          {
            id: "createdAt",
            label: "Criação",
            value: { from: isoSide(filters.createdAt?.from), to: isoSide(filters.createdAt?.to) },
          },
          {
            id: "closedAt",
            label: "Fechamento",
            value: { from: isoSide(filters.closedAt?.from), to: isoSide(filters.closedAt?.to) },
          },
        ]}
        onChange={({ from, to }, field) =>
          onPatch(
            field === "closedAt"
              ? { closedAt: rangeFromIso(from, to) }
              : { createdAt: rangeFromIso(from, to) },
          )
        }
      />
    </div>
  )
}

function PipelinePeriodClassic({ filters, onPatch }: PipelinePeriodCalendarProps) {
  const createdFrom = isoSide(filters.createdAt?.from)
  const createdTo = isoSide(filters.createdAt?.to)
  const closedFrom = isoSide(filters.closedAt?.from)
  const closedTo = isoSide(filters.closedAt?.to)
  const active = isPeriodFilterActive(filters)

  return (
    <div data-tour="pipeline-period" className="flex shrink-0">
      <PeriodCalendarButton active={active}>
        <PeriodIsoRangePanel
          from={createdFrom}
          to={createdTo}
          onChange={({ from, to }) => onPatch({ createdAt: rangeFromIso(from, to) })}
          rangeLabel="Criação"
          secondary={{
            label: "Fechamento",
            from: closedFrom,
            to: closedTo,
            onChange: ({ from, to }) => onPatch({ closedAt: rangeFromIso(from, to) }),
          }}
          allowClear
          onClear={() => onPatch({ createdAt: undefined, closedAt: undefined })}
        />
      </PeriodCalendarButton>
    </div>
  )
}
