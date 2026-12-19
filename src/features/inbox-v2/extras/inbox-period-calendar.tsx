"use client"

import { useState } from "react"

import { D4Period, D4_PERIOD_PRESET_KEYS_90 } from "@/components/crm/d4/d4-period"
import {
  PeriodCalendarButton,
  PeriodIsoRangePanel,
} from "@/components/crm/period-calendar-button"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import type { InboxFilters } from "@/features/inbox-v2/api/types"

export function isInboxPeriodActive(f: InboxFilters): boolean {
  return Boolean(f.lastMessageFrom || f.lastMessageTo || f.createdFrom || f.createdTo)
}

type InboxPeriodCalendarProps = {
  filters: InboxFilters
  onChange: (next: InboxFilters) => void
  /** D4: abre pelo item "Período" do menu ⋯ da lista. */
  openRequest?: number
  anchorOnly?: boolean
  onClosed?: () => void
}

/**
 * Período do Inbox no ícone canônico do header (fora da pílula Filtrar).
 * Última mensagem → `lastMessageAt` / `lastInboundAt`; criação → `createdAt`.
 */
export function InboxPeriodCalendar(props: InboxPeriodCalendarProps) {
  return useUiD4Active() ? <InboxPeriodD4 {...props} /> : <InboxPeriodClassic {...props} />
}

/** Nova interface (D4): o seletor único de período, com as duas datas no topo do painel. */
function InboxPeriodD4({ filters, onChange, openRequest = 0, anchorOnly, onClosed }: InboxPeriodCalendarProps) {
  const [open, setOpen] = useState(false)
  // Cada incremento do pedido (item "Período" do menu ⋯) abre o painel.
  const [seen, setSeen] = useState(openRequest)
  if (seen !== openRequest) {
    setSeen(openRequest)
    setOpen(true)
  }
  return (
    <D4Period
      className="d4-fbtn"
      anchorOnly={anchorOnly}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) onClosed?.()
      }}
      presets={D4_PERIOD_PRESET_KEYS_90}
      fields={[
        {
          id: "lastMessage",
          label: "Última mensagem",
          value: { from: filters.lastMessageFrom ?? "", to: filters.lastMessageTo ?? "" },
        },
        {
          id: "created",
          label: "Criação",
          value: { from: filters.createdFrom ?? "", to: filters.createdTo ?? "" },
        },
      ]}
      onChange={({ from, to }, field) =>
        onChange(
          field === "created"
            ? { ...filters, createdFrom: from || undefined, createdTo: to || undefined }
            : { ...filters, lastMessageFrom: from || undefined, lastMessageTo: to || undefined },
        )
      }
    />
  )
}

function InboxPeriodClassic({
  filters,
  onChange,
  openRequest,
  anchorOnly,
  onClosed,
}: InboxPeriodCalendarProps) {
  return (
    <PeriodCalendarButton
      active={isInboxPeriodActive(filters)}
      openRequest={openRequest}
      anchorOnly={anchorOnly}
      onClosed={onClosed}
    >
      <PeriodIsoRangePanel
        from={filters.lastMessageFrom ?? ""}
        to={filters.lastMessageTo ?? ""}
        onChange={({ from, to }) =>
          onChange({
            ...filters,
            lastMessageFrom: from || undefined,
            lastMessageTo: to || undefined,
          })
        }
        rangeLabel="Última mensagem"
        secondary={{
          label: "Criação",
          from: filters.createdFrom ?? "",
          to: filters.createdTo ?? "",
          onChange: ({ from, to }) =>
            onChange({
              ...filters,
              createdFrom: from || undefined,
              createdTo: to || undefined,
            }),
        }}
        allowClear
        onClear={() =>
          onChange({
            ...filters,
            lastMessageFrom: undefined,
            lastMessageTo: undefined,
            createdFrom: undefined,
            createdTo: undefined,
          })
        }
      />
    </PeriodCalendarButton>
  )
}
