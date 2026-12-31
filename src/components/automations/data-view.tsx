"use client"

import { createContext, useContext, type CSSProperties, type HTMLAttributes, type ReactNode } from "react"

import {
  LIST_CARD_HEAD_CLASS,
  LIST_CARD_HEAD_STATIC_CLASS,
  LIST_CARD_ROW_CLASS,
  LIST_CARD_STACK_CLASS,
} from "@/components/crm/sortable-header"
import { ListHScroll } from "@/components/crm/list-hscroll"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { cn } from "@/lib/utils"

import type { CardsTableView } from "./view-toggle"

type DataViewContextValue = {
  view: CardsTableView
  columnClass: string
  style?: CSSProperties
}

const DataViewContext = createContext<DataViewContextValue>({
  view: "cards",
  columnClass: "",
})

export function DataView({
  view,
  columnClass,
  header,
  children,
  className,
  style,
  fitViewport = false,
}: {
  view: CardsTableView
  columnClass: string
  header: ReactNode
  children: ReactNode
  className?: string
  style?: CSSProperties
  /** Cabe na coluna da página; células truncam em vez de abrir scroll-X. */
  fitViewport?: boolean
}) {
  const isTabela = view === "tabela"
  const d4 = useUiD4Active()

  // Nova interface: a lista canônica em grade (d4-lista.css). As colunas vêm em `--d4-stbl-cols`.
  if (d4) {
    return (
      <DataViewContext.Provider value={{ view, columnClass, style }}>
        <div className={cn("d4-stbl d4-stbl-g", className)}>
          <div className="d4-stbl-h" style={style}>
            {header}
          </div>
          {children}
        </div>
      </DataViewContext.Provider>
    )
  }

  return (
    <DataViewContext.Provider value={{ view, columnClass, style }}>
      <div
        className={cn(
          isTabela
            // overflow-hidden: clipa o head no raio — sem isto o sticky
            // list-col-head (bg canvas) “corta” os cantos da borda.
            ? "overflow-hidden rounded-xl border border-border bg-card"
            : LIST_CARD_STACK_CLASS,
          fitViewport ? "w-full min-w-0 max-w-full" : "w-full min-w-max",
          className,
        )}
      >
        <div
          className={cn(
            columnClass,
            isTabela
              ? LIST_CARD_HEAD_STATIC_CLASS
              : LIST_CARD_HEAD_CLASS,
            isTabela && "border-b border-border bg-secondary/40",
            "w-full",
          )}
          style={style}
        >
          {header}
        </div>
        {children}
      </div>
    </DataViewContext.Provider>
  )
}

/**
 * Célula da lista. Na nova interface é uma célula de verdade (margens da lista
 * canônica e rótulo no cartão do celular); na clássica não acrescenta nada.
 */
export function DataCell({
  label,
  className,
  align,
  children,
}: {
  label?: string
  className?: string
  align?: "right"
  children: ReactNode
}) {
  const d4 = useUiD4Active()
  if (!d4) return <>{children}</>
  return (
    <div className={className} data-label={label} data-d4-align={align}>
      {children}
    </div>
  )
}

/** Moldura da lista: painel branco com rolagem própria na nova interface; `ListHScroll` na clássica. */
export function DataPanel({ label, children }: { label: string; children: ReactNode }) {
  const d4 = useUiD4Active()
  if (!d4) return <ListHScroll>{children}</ListHScroll>
  return (
    <section className="d4-scard" aria-label={label}>
      <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label={`Tabela: ${label}`}>
        {children}
      </div>
    </section>
  )
}

export function DataRow({
  className,
  style,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const ctx = useContext(DataViewContext)
  const isTabela = ctx.view === "tabela"
  const d4 = useUiD4Active()

  return (
    <div
      className={d4 ? cn("d4-stbl-r", className) : cn(
        ctx.columnClass,
        isTabela
          ? "border-t border-border px-5 py-2.5 transition-colors hover:bg-secondary/40"
          : LIST_CARD_ROW_CLASS,
        "w-full",
        className,
      )}
      style={ctx.style || style ? { ...ctx.style, ...style } : undefined}
      {...props}
    >
      {children}
    </div>
  )
}
