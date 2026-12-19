"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from "react"
import { createPortal } from "react-dom"
import {
  IconAlertTriangle,
  IconBolt,
  IconCircleCheck,
  IconClock,
  IconCornerUpLeft,
  IconInbox,
  IconInfoCircle,
  IconMessage2,
  IconMessages,
  IconPhone,
  IconRobot,
  IconX,
  type Icon as TablerIcon,
} from "@tabler/icons-react"
import type { TabItem } from "./tabs-glass"
import { d4Scale } from "@/lib/ui-variant"

/** Tom D4 de cada fila (protótipo d4-q1.js `QUEUES[].tone`). */
const QUEUE_TONE: Record<string, string> = {
  todos: "neutral",
  entrada: "info",
  esperando: "warning",
  ligar: "success",
  respondidas: "info",
  resolvidos: "warning",
  agente_ia: "ai",
  automacao: "ai",
  finalizados: "success",
  erro: "danger",
}

/** Ícone D4 de cada fila (protótipo d4-q1.js `QUEUES[].icon`). */
const QUEUE_ICON: Record<string, TablerIcon> = {
  todos: IconMessages,
  entrada: IconInbox,
  esperando: IconCornerUpLeft,
  ligar: IconPhone,
  respondidas: IconMessage2,
  resolvidos: IconClock,
  agente_ia: IconRobot,
  automacao: IconBolt,
  finalizados: IconCircleCheck,
  erro: IconAlertTriangle,
}

/** Tom do rótulo de cada grupo (protótipo d4-q1.js `GROUP_TONE`). */
const GROUP_TONE: Record<string, string> = {
  action: "warning",
  serving: "info",
  automation: "ai",
  done: "success",
  attention: "danger",
}

export function inboxQueueIconD4(id: string | undefined): TablerIcon | undefined {
  return id ? QUEUE_ICON[id] : undefined
}

export function inboxQueueToneD4(id: string | undefined): string {
  return (id && QUEUE_TONE[id]) || "neutral"
}

type Group = { key: string; label: string | null; items: Array<{ tab: TabItem; idx: number }> }

function groupTabs(tabs: ReadonlyArray<TabItem>): Group[] {
  const groups: Group[] = []
  tabs.forEach((tab, idx) => {
    const key = tab.group ?? `__row-${idx}`
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.items.push({ tab, idx })
      return
    }
    groups.push({ key, label: tab.groupLabel ?? null, items: [{ tab, idx }] })
  })
  return groups
}

/**
 * Seletor de filas da Inbox na nova interface (D4, protótipo d4-q1.js
 * `dlg-q1-filas`): popover ancorado no gatilho a partir do tablet e folha de
 * baixo no celular. Cada fila é uma caixa de marcar nativa; setas/Home/End
 * andam entre elas, Esc ou clique fora fecham e o foco volta ao gatilho.
 */
export function InboxQueuePopoverD4({
  anchorRef,
  tabs,
  isSelected,
  iconFor,
  onToggle,
  onClose,
}: {
  anchorRef: RefObject<HTMLButtonElement | null>
  tabs: ReadonlyArray<TabItem>
  isSelected: (tab: TabItem, idx: number) => boolean
  /** Ícone das filas fora do catálogo do protótipo. */
  iconFor: (tab: TabItem) => TablerIcon
  /** Marca/desmarca a fila; devolve `true` quando o seletor deve fechar. */
  onToggle: (tab: TabItem, idx: number) => boolean
  onClose: () => void
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number; w: number } | null>(null)

  useLayoutEffect(() => {
    const el = anchorRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const w = Math.max(r.width, 360 * d4Scale())
    setPos({ x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 6, w })
  }, [anchorRef])

  // Os ouvintes do documento chamam sempre o `onClose` mais recente.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  const close = (refocus: boolean) => {
    onCloseRef.current()
    if (refocus) anchorRef.current?.focus()
  }

  useEffect(() => {
    if (!pos) return
    const panel = panelRef.current
    const first =
      panel?.querySelector<HTMLInputElement>(".d4-ix-qopt input:checked") ??
      panel?.querySelector<HTMLInputElement>(".d4-ix-qopt input")
    first?.focus()
    // `pos` só muda na abertura: foco inicial uma vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos === null])

  useEffect(() => {
    function onDown(e: MouseEvent) {
      const t = e.target as Node
      if (panelRef.current?.contains(t)) return
      if (anchorRef.current?.contains(t)) return
      if (t instanceof Element && t.closest(".driver-overlay, .driver-popover")) return
      onCloseRef.current()
    }
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key !== "Escape") return
      e.preventDefault()
      onCloseRef.current()
      anchorRef.current?.focus()
    }
    // capture: o painel é portal em document.body (mesmo motivo do seletor clássico).
    document.addEventListener("mousedown", onDown, true)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown, true)
      document.removeEventListener("keydown", onKey)
    }
  }, [anchorRef])

  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLInputElement>(".d4-ix-qopt input"))
    if (!items.length) return
    let i = items.indexOf(document.activeElement as HTMLInputElement)
    i =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? items.length - 1
          : (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
    items[i]?.focus()
    e.preventDefault()
  }

  if (typeof document === "undefined") return null

  const style = pos
    ? ({ "--d4-qx": `${pos.x}px`, "--d4-qy": `${pos.y}px`, "--d4-qw": `${pos.w}px` } as CSSProperties)
    : { visibility: "hidden" as const }

  return createPortal(
    <>
      <div className="d4-ix-qscrim" aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        className="d4-ix-qpop"
        style={style}
      >
        <div className="d4-ix-qhead">
          <h2 id={titleId} className="d4-ix-qtitle">Caixa de entrada</h2>
          <button type="button" className="d4-ix-qclose" aria-label="Fechar filas" onClick={() => close(true)}>
            <IconX aria-hidden />
          </button>
        </div>
        <div className="d4-ix-qlist" role="group" aria-label="Filas da caixa de entrada" onKeyDown={onListKey}>
          {groupTabs(tabs).map((group) => (
            <div
              key={group.key}
              className="d4-ix-qgroup-wrap"
              {...(group.key.startsWith("__row-") ? {} : { "data-tour": `inbox-queue-group-${group.key}` })}
            >
              {group.label ? (
                <p className="d4-ix-qgroup" data-d4-tone={GROUP_TONE[group.key] ?? "neutral"}>
                  {group.label}
                </p>
              ) : null}
              {group.items.map(({ tab, idx }) => {
                const on = isSelected(tab, idx)
                const Icon = (tab.id && QUEUE_ICON[tab.id]) || iconFor(tab)
                const count = typeof tab.count === "number" ? tab.count : null
                return (
                  <label
                    key={`${tab.id ?? tab.label}-${idx}`}
                    className="d4-ix-qopt"
                    data-on={on ? "" : undefined}
                    title={tab.title ?? undefined}
                    {...(tab.id === "todos" ? { "data-tour": "inbox-queue-todos" } : {})}
                  >
                    <input
                      type="checkbox"
                      className="d4-check"
                      checked={on}
                      onChange={() => {
                        if (onToggle(tab, idx)) close(true)
                      }}
                    />
                    <span className="d4-ix-qtile" data-d4-tone={inboxQueueToneD4(tab.id)} aria-hidden>
                      <Icon />
                    </span>
                    <span className="d4-ix-qtxt">
                      <strong>{tab.label}</strong>
                      {tab.description ? <span>{tab.description}</span> : null}
                    </span>
                    {count !== null ? (
                      <span className="d4-count" aria-label={`${count.toLocaleString("pt-BR")} ${count === 1 ? "conversa" : "conversas"}`}>
                        {count.toLocaleString("pt-BR")}
                      </span>
                    ) : null}
                  </label>
                )
              })}
            </div>
          ))}
        </div>
        <p className="d4-ix-qfoot">
          <IconInfoCircle aria-hidden />
          <span>Marque várias filas para ver juntas. Contagens por fila.</span>
        </p>
      </div>
    </>,
    document.body,
  )
}
