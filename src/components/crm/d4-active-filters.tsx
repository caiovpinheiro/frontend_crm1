"use client"

import { createContext, useContext } from "react"
import { createPortal } from "react-dom"
import { IconX } from "@tabler/icons-react"

import type { ActiveFilterChipModel } from "@/components/crm/active-filter-chip"

/**
 * Nova interface (D4): linha de filtros ativos abaixo do cabeçalho, como no
 * protótipo (`b-factive`: "Status: 1 ×" … "Limpar tudo"). O cabeçalho do
 * Pipeline oferece o lugar da linha; a busca continua sempre digitável.
 */
export const D4ActiveFiltersSlot = createContext<HTMLElement | null>(null)

export function D4ActiveFilters({
  chips,
  onClear,
  clearLabel,
}: {
  chips: ActiveFilterChipModel[]
  onClear?: () => void
  /** Só o texto, sem ícone (Inbox: "Limpar"). Sem ele, "× Limpar tudo". */
  clearLabel?: string
}) {
  const slot = useContext(D4ActiveFiltersSlot)
  if (chips.length === 0) return null
  const row = (
    <div className="d4-factive" role="group" aria-label="Filtros ativos">
      <span className="d4-sr" role="status">
        {chips.length} {chips.length === 1 ? "filtro ativo" : "filtros ativos"}
      </span>
      {chips.map((chip) => {
        const label = chip.textD4 ?? (chip.count != null ? `${chip.title}: ${chip.count}` : chip.title)
        return (
          <button
            key={chip.id}
            type="button"
            className="d4-fchip"
            aria-label={`Remover filtro ${label}`}
            onClick={chip.onRemove}
          >
            <span>
              {chip.textD4 ?? chip.title}
              {chip.textD4 == null && chip.count != null ? (
                <>
                  : <strong>{chip.count}</strong>
                </>
              ) : null}
            </span>
            <IconX aria-hidden="true" />
          </button>
        )
      })}
      {onClear ? (
        <button type="button" className="d4-fclear" onClick={onClear}>
          {clearLabel ? null : <IconX aria-hidden="true" />}
          <span>{clearLabel ?? "Limpar tudo"}</span>
        </button>
      ) : null}
    </div>
  )
  return slot ? createPortal(row, slot) : row
}
