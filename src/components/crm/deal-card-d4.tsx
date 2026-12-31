"use client"

import { memo } from "react"
import {
  IconBrandWhatsapp,
  IconCalendarEvent,
  IconCheckbox,
  IconMail,
  IconPhone,
  IconPlayerPause,
  IconPlus,
  IconSettingsAutomation,
  IconCircleCheck,
  IconCircleX,
  IconCalendarPlus,
} from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { useJustArrived } from "@/lib/just-arrived"
import { summarizeSendError } from "@/lib/meta-error-catalog"
import { StatusTicks } from "@/components/crm/status-ticks"
import { D4Tip } from "@/components/crm/d4/d4-tip"
import { d4FieldPlainText, d4FieldTypeIcon, d4ParseBool } from "@/components/crm/d4/d4-field-value"
import { TooltipGlass } from "@/components/crm/tooltip-glass"
import {
  D4Avatar,
  D4ChannelIcon,
  D4DealBadges,
  D4ProductValue,
  D4Tag,
  D4UnreadCount,
  daysSinceD4,
  formatCalendarDateD4,
  formatDueD4,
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
 * Ordem (protótipo, `dealCard` em d4-b.js): contato em destaque e título,
 * "#N" e data à direita; selos; prévia da última mensagem; produto · valor;
 * tags com o "+"; responsável. A etapa é a coluna; "Mover de etapa" fica no
 * menu "⋯".
 */
interface DealCardD4Props {
  deal: Deal
  /**
   * Prazo da etapa para "parado", em dias (board `stages[].rottingDays`). Com
   * ele, o selo "Parado há N d" só aparece quando o negócio está há N dias ou
   * mais na etapa, N ≥ o prazo.
   */
  stageRottingDays?: number
  /** Tags com a cor cadastrada (até 2 à vista e "+N", K11). */
  tags?: readonly D4TagItem[]
  onClick?: () => void
  /** Botão do popover de tags (o `+`). */
  tagsAddSlot?: React.ReactNode
  /** Popover do responsável (K07). */
  ownerSlot?: React.ReactNode
  /** Menu "Mover de etapa" (aberto pelo "⋯"; sem pílula à vista no card). */
  moveMenuSlot?: React.ReactNode
  /** Menu "⋯ Mais ações" (K15), no canto do topo. */
  moreSlot?: React.ReactNode
  isSelected?: boolean
  onToggleSelect?: () => void
  selectionMode?: boolean
}

/** Ícone da próxima ação por tipo (protótipo, `TYPE_IC` em d4-b.js). */
const NEXT_ICON: Record<string, typeof IconCheckbox> = {
  MEETING: IconCalendarEvent,
  CALL: IconPhone,
  EMAIL: IconMail,
  WHATSAPP: IconBrandWhatsapp,
  TASK: IconCheckbox,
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
  stageRottingDays,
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

  const status = (deal.status ?? "OPEN").toUpperCase()
  const title = deal.title?.trim() || deal.subtitle
  const created = deal.createdAt ? formatCalendarDateD4(deal.createdAt) : ""
  const { visible, hidden } = splitTagsD4(tags)
  const msg = deal.message
  const msgTime = msg ? (msg.at ? formatMessageTimeD4(msg.at) : msg.time) : ""
  const open = status === "OPEN"
  // Próxima ação (backend #449): com a tarefa, título e prazo. Sem tarefa
  // (`null`, ou backend antigo sem o campo) a linha não aparece — no DEV quase
  // todo negócio está sem tarefa e a faixa "Sem próxima ação" em cada card
  // virava ruído (pedido do dono, 22/12/2026). Ganho e perdido não têm
  // próxima ação (o selo fecha o card).
  const next = open ? deal.nextActivity : undefined
  // Campos do card: até 2, na ordem que o board mandar, só os que têm valor.
  const cardChips = (deal.cardFields ?? [])
    .map((f) => {
      const text = d4FieldPlainText(f.type, f.value)
      if (!text) return null
      const bool = (f.type ?? "").toUpperCase() === "BOOLEAN" ? d4ParseBool(f.value) : null
      const icon = bool === true ? <IconCircleCheck aria-hidden="true" /> : bool === false ? <IconCircleX aria-hidden="true" /> : d4FieldTypeIcon(f.type)
      return { fieldId: f.fieldId, label: f.label, text, icon }
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .slice(0, 2)
  const overdue = open && (!!deal.hasOverdueActivity || !!next?.overdue)
  const NextIcon = next ? (NEXT_ICON[next.type?.toUpperCase()] ?? IconCheckbox) : IconCheckbox
  const nextWhen = next ? formatDueD4(next.dueAt, next.overdue) : ""
  // Dias na etapa (backend #449, `stageEnteredAt`). Sem a data, nada aparece.
  const stageDays = open ? daysSinceD4(deal.stageEnteredAt) : null
  // "Parado há N d" (K08). Protótipo: "Parado há N dias nesta etapa" (`stale`,
  // N = dias na etapa). Com o dado real: o backend marca `isRotting` quando o
  // negócio não é atualizado há `rottingDays` da etapa (pelo `updatedAt`), e
  // a contagem é a dos dias na etapa — então o selo só aparece com os dias na
  // etapa também no prazo (senão saía "Parado há 1 d"). Etapa sem prazo
  // (`rottingDays` 0) não marca parado. Sem a data de entrada, não aparece.
  const rotLimit = stageRottingDays
  const staleDays =
    open &&
    deal.isRotting &&
    stageDays &&
    (rotLimit === undefined || (rotLimit > 0 && stageDays >= rotLimit))
      ? stageDays
      : null
  const auto = deal.automationRun ?? null
  const autoPaused = auto?.status?.toUpperCase() === "PAUSED"
  const autoStep =
    auto && auto.stepIndex != null && auto.stepCount > 0 ? `passo ${auto.stepIndex}/${auto.stepCount}` : ""
  const badges = staleDays != null || overdue || status === "WON" || status === "LOST"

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

      {/* Protótipo (d4-b.js dealCard, card compacto de altura padrão): cada
          linha tem altura fixa e o que sobra fica acima do rodapé. */}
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
        </div>
        <span className="d4-deal-num">
          <span className="d4-deal-n">{deal.dealNumber}</span>
          {created ? <span className="d4-meta">{created}</span> : null}
        </span>
        {moreSlot ? <div className="d4-deal-more" {...STOP_MORE}>{moreSlot}</div> : null}
      </div>

      {/* Protótipo (`kcStatus`): alertas e automação dividem uma linha. */}
      {badges || auto ? (
        <div className="d4-kc-st">
          {badges ? (
            <D4DealBadges
              status={{
                staleDays,
                overdue,
                won: status === "WON",
                wonAt: status === "WON" ? (deal.closedAt ?? null) : undefined,
                lostReason: status === "LOST" ? (deal.lostReason ?? null) : undefined,
              }}
            />
          ) : null}
          {auto ? (
            <p className="d4-kc-auto" data-paused={autoPaused ? "" : undefined}>
              {autoPaused ? <IconPlayerPause aria-hidden="true" /> : <IconSettingsAutomation aria-hidden="true" />}
              <span className="d4-sr">Automação: </span>
              <span className="d4-kc-auto-t" title={auto.automationName}>{auto.automationName}</span>
              {autoPaused || autoStep ? (
                <span className="d4-meta">{autoPaused ? "pausada" : autoStep}</span>
              ) : null}
            </p>
          ) : null}
        </div>
      ) : null}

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
      ) : null}

      {/* K13: produto · valor, sempre ("Sem produto" / "Sem valor"). */}
      <D4ProductValue product={deal.productName} value={deal.value ?? null} />

      {/* Próxima ação (protótipo, `nextChip`): título e prazo da tarefa; sem
          tarefa, "Sem próxima ação" como no protótipo (`.b-next-none`). */}
      {next ? (
        <div className="d4-kc-next">
          <span className="d4-kc-next-ic" data-d4-tone={next.overdue ? "danger" : undefined} aria-hidden="true">
            <NextIcon />
          </span>
          <span className="d4-kc-next-t">
            <span className="d4-sr">Próxima ação: </span>
            <span title={next.title}>{next.title}</span>
            {nextWhen ? <span className="d4-meta">{nextWhen}</span> : null}
          </span>
        </div>
      ) : open ? (
        <div className="d4-kc-next" data-none="">
          <span className="d4-kc-next-ic" aria-hidden="true">
            <IconCalendarPlus />
          </span>
          <span className="d4-kc-next-t">
            <span className="d4-kc-next-none">Sem próxima ação</span>
          </span>
        </div>
      ) : null}

      {/* Campos do card (protótipo `D4F.cardFields`, `.f1-chips`): os 2 primeiros campos marcados com valor.
          Ponto de backend: o board ainda não manda `cardFields`; sem eles a linha não aparece. */}
      {cardChips.length > 0 ? (
        <div className="d4-kc-flds">
          {cardChips.map((c) => (
            <span key={c.fieldId} className="d4-kc-fld" title={`${c.label}: ${c.text}`}>
              {c.icon}
              <span className="d4-kc-fld-k">{c.label}:</span>
              <span className="d4-kc-fld-v">{c.text}</span>
            </span>
          ))}
        </div>
      ) : null}

      {/* K11: até 2 tags e "+N", com o "+" sempre na linha. */}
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

      <div className="d4-deal-foot">
        {ownerSlot ? (
          <div className="d4-deal-own" {...STOP}>
            {ownerSlot}
          </div>
        ) : null}
        {stageDays ? <span className="d4-meta d4-deal-days">{stageDays} d na etapa</span> : null}
      </div>

      {/* "Mover de etapa" abre pelo menu "⋯" (protótipo): o menu de etapas
          se ancora aqui, sem pílula à vista no card. */}
      {moveMenuSlot ? <div className="d4-deal-move" {...STOP}>{moveMenuSlot}</div> : null}

      {/* Sem a faixa "aguardando resposta" (decisão do dono, 16/12/2026): como no
          protótipo, quem espera resposta aparece pela bolinha azul na prévia. */}
    </a>
  )
})

/** Gatilho do popover de tags no card D4 (o botão de fora tem o clique). */
export function DealCardD4TagsTrigger({ hasTags }: { hasTags: boolean }) {
  const label = hasTags ? "Gerenciar tags" : "Adicionar tag"
  return (
    <D4Tip>
      <span className="d4-btn" data-variant="icon" title={label}>
        <IconPlus aria-hidden="true" />
        <span className="d4-sr">{label}</span>
      </span>
    </D4Tip>
  )
}
