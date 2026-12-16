"use client"

import { memo } from "react"
import { IconClock, IconPlus } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { useJustArrived } from "@/lib/just-arrived"
import { summarizeSendError } from "@/lib/meta-error-catalog"
import { StatusTicks } from "@/components/crm/status-ticks"
import { TooltipGlass } from "@/components/crm/tooltip-glass"
import { AwaitingReplyFooter } from "@/components/crm/awaiting-reply-footer"
import { useInboxSettings } from "@/features/conversations-settings/hooks/use-inbox-settings"
import {
  D4Avatar,
  D4ChannelIcon,
  D4DealBadges,
  D4ProductValue,
  D4Tag,
  D4UnreadCount,
  formatCalendarDateD4,
  formatMessageTimeD4,
  splitTagsD4,
  type D4TagItem,
} from "@/components/crm/d4"
import { AwaitingMessagesTooltip, type Deal } from "./deal-card"

/**
 * Card do Kanban na nova interface (D4) — "Cartões vivos". Mesmos dados,
 * cliques e slots do `DealCard` atual (o board escolhe um ou outro pela
 * chave "Nova interface"); muda o visual para as peças K01–K13.
 *
 * Ordem (protótipo, `dealCard` em d4-b.js): contato em destaque, título e
 * "#N · 02/12"; selos; prévia da última mensagem; produto · valor; tags com
 * o "+"; responsável e etapa.
 */
interface DealCardD4Props {
  deal: Deal
  /** Tags com a cor cadastrada (até 2 à vista e "+N", K11). */
  tags?: readonly D4TagItem[]
  onClick?: () => void
  /** Botão do popover de tags (o `+`). */
  tagsAddSlot?: React.ReactNode
  /** Popover do responsável (K07). */
  ownerSlot?: React.ReactNode
  /** Menu "Mover de etapa" com a pílula da etapa (K06). */
  moveMenuSlot?: React.ReactNode
  /** Menu "⋯ Mais ações" (K15), no canto do topo. */
  moreSlot?: React.ReactNode
  isSelected?: boolean
  onToggleSelect?: () => void
  selectionMode?: boolean
}

function dealOpenHref(deal: Deal): string {
  const raw = deal.dealNumber.replace(/^#/, "")
  return /^\d+$/.test(raw) ? `/pipeline?deal=${encodeURIComponent(raw)}` : "/pipeline"
}

/**
 * Menu "⋯": não abre o negócio nem inicia o arrasto. O `preventDefault` vale
 * só para o clique no próprio botão (dentro do link do card); o menu e os
 * diálogos dele (perda, duplicar, excluir) são portais — o evento React
 * passa por aqui, mas impedir o padrão ali quebraria rádio, checkbox e
 * seleção desses diálogos.
 */
const STOP_MORE = {
  onClick: (e: React.MouseEvent) => {
    e.stopPropagation()
    if (e.currentTarget.contains(e.target as Node)) e.preventDefault()
  },
  onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
  onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
  onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
  onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(),
}

/** Cliques dentro do card que não abrem o negócio nem iniciam o arrasto. */
const STOP = {
  onClick: (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation() },
  onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
  onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
  onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
}

export const DealCardD4 = memo(function DealCardD4({
  deal,
  tags = [],
  onClick,
  tagsAddSlot,
  ownerSlot,
  moveMenuSlot,
  moreSlot,
  isSelected,
  onToggleSelect,
  selectionMode,
}: DealCardD4Props) {
  const showCheckbox = !!selectionMode && !!onToggleSelect
  const unread = deal.unreadCount ?? 0
  const justArrived = useJustArrived(deal.contactId)
  const unreplied = deal.message?.direction === "in"
  const { settings: inboxSettings } = useInboxSettings()
  const showInboundSignal = inboxSettings.showInboundSignal && unreplied

  const status = (deal.status ?? "OPEN").toUpperCase()
  const title = deal.title?.trim() || deal.subtitle
  const created = deal.createdAt ? formatCalendarDateD4(deal.createdAt) : ""
  const caption = created ? `${deal.dealNumber} · ${created}` : deal.dealNumber
  const { visible, hidden } = splitTagsD4(tags)
  const msg = deal.message
  const msgTime = msg ? (msg.at ? formatMessageTimeD4(msg.at) : msg.time) : ""

  return (
    <a
      href={dealOpenHref(deal)}
      draggable={false}
      aria-label={`Abrir negócio ${deal.dealNumber} — ${deal.name}`}
      onClick={(e) => {
        if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault()
          onClick?.()
        }
      }}
      className={cn("d4-deal", showCheckbox && "d4-deal-selecting")}
      data-selected={isSelected ? "" : undefined}
      data-just-arrived={justArrived ? "" : undefined}
    >
      {showCheckbox ? (
        <label className="d4-deal-check" {...STOP} onClick={(e) => { STOP.onClick(e); onToggleSelect() }}>
          <input type="checkbox" checked={!!isSelected} readOnly tabIndex={-1} />
          <span className="d4-sr">Selecionar {deal.name}</span>
        </label>
      ) : null}

      <div className="d4-deal-top">
        <D4Avatar
          size="sm"
          name={deal.name}
          seed={deal.contactId ?? deal.name}
          imageUrl={deal.avatarUrl ?? null}
          channel={deal.channel ?? null}
          srLabel={false}
        />
        <div className="d4-deal-id">
          <strong className="d4-deal-cname" title={deal.name}>{deal.name}</strong>
          {title ? <span className="d4-deal-title" title={title}>{title}</span> : null}
          <span className="d4-caption">{caption}</span>
        </div>
        {moreSlot ? <div className="d4-deal-more" {...STOP_MORE}>{moreSlot}</div> : null}
      </div>

      <D4DealBadges
        status={{
          // "Parado" só com a contagem de dias (K08: "Parado há 12 d"). O board
          // manda só `isRotting`, ligado na maioria dos negócios: sem os dias,
          // o selo virava ruído em todo card. Volta quando o backend mandar a
          // data de entrada na etapa.
          stale: false,
          overdue: status === "OPEN" && !!deal.hasOverdueActivity,
          won: status === "WON",
          lostReason: status === "LOST" ? (deal.lostReason ?? null) : undefined,
        }}
      />

      {msg ? (
        <div className="d4-prev" data-ours={msg.ours ? "" : undefined}>
          {deal.channel ? <D4ChannelIcon channel={deal.channel} /> : null}
          {msg.direction === "out" && msg.status === "failed" ? (
            <TooltipGlass label={summarizeSendError(msg.sendError) || "Falha no envio"} side="top">
              <span className="d4-prev-fail">
                <StatusTicks status="failed" onLightBg size="card" />
              </span>
            </TooltipGlass>
          ) : null}
          <TooltipGlass
            plain
            label={
              <AwaitingMessagesTooltip
                texts={msg.awaitingTexts && msg.awaitingTexts.length > 0 ? msg.awaitingTexts : [msg.text]}
              />
            }
            side="top"
            align="center"
            sideOffset={8}
          >
            <span className="d4-prev-t">{msg.text}</span>
          </TooltipGlass>
          {msgTime || unread ? (
            <span className="d4-prev-m">
              {msgTime ? <span className="d4-meta">{msgTime}</span> : null}
              <D4UnreadCount count={unread} />
            </span>
          ) : null}
        </div>
      ) : deal.timeAgo ? (
        <span className="d4-meta d4-deal-when">
          <IconClock aria-hidden="true" size={14} />
          {deal.timeAgo}
        </span>
      ) : null}

      {/* K13 só quando há produto ou valor: "Sem produto · Sem valor" em
          quase todo card só aumentava a altura. */}
      {deal.productName?.trim() || (deal.value ?? 0) > 0 ? (
        <D4ProductValue product={deal.productName} value={deal.value ?? null} />
      ) : null}

      {visible.length ? (
        <div className="d4-tags" {...(tagsAddSlot ? STOP : {})}>
          {visible.map((t) => (
            <D4Tag key={t.id} tag={t} />
          ))}
          {hidden ? (
            <span className="d4-meta">
              +{hidden}
              <span className="d4-sr"> tags</span>
            </span>
          ) : null}
          {tagsAddSlot}
        </div>
      ) : null}

      <div className="d4-deal-foot">
        {ownerSlot || (!visible.length && tagsAddSlot) ? (
          <div className="d4-deal-own" {...STOP}>
            {ownerSlot}
            {/* Sem tags, o "+" fica ao lado do responsável (como no card atual). */}
            {!visible.length ? tagsAddSlot : null}
          </div>
        ) : null}
        {moveMenuSlot ? <div className="d4-deal-move" {...STOP}>{moveMenuSlot}</div> : null}
      </div>

      {showInboundSignal ? <AwaitingReplyFooter unreadCount={unread} className="d4-deal-awaiting" /> : null}
    </a>
  )
})

/** Gatilho do popover de tags no card D4 (o botão de fora tem o clique). */
export function DealCardD4TagsTrigger({ hasTags }: { hasTags: boolean }) {
  const label = hasTags ? "Gerenciar tags" : "Adicionar tag"
  return (
    <span className="d4-btn" data-variant="icon" title={label}>
      <IconPlus aria-hidden="true" />
      <span className="d4-sr">{label}</span>
    </span>
  )
}
