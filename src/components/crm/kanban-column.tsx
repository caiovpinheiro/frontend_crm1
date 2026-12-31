"use client"

import { cn } from "@/lib/utils"
import { TooltipGlass } from "@/components/crm/tooltip-glass"
import {
  IconLoader2,
  IconPlus,
  IconSquare,
  IconSquareCheckFilled,
  IconSquareMinus,
} from "@tabler/icons-react"
import type { HTMLAttributes, ReactNode } from "react"
import { memo, useCallback, useRef } from "react"
import { useScrollLoadMore } from "@/hooks/use-scroll-load-more"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { IconCircleX, IconTrophy } from "@tabler/icons-react"
import type { D4StageTone } from "./d4"
import { DealCard, type Deal } from "./deal-card"
import { D4Tip } from "@/components/crm/d4/d4-tip"

export type ColumnColor = "novo" | "quali" | "proposta" | "nego" | "fecha"

/**
 * Estado de seleção em massa por coluna. O checkbox do header marca
 * TODOS os negócios da etapa (servidor), não só os cards já carregados.
 * Seleção parcial fica na vista Lista.
 */
export interface KanbanColumnSelection {
  allSelected: boolean
  someSelected: boolean
  selectedCount: number
  totalInColumn: number
  onToggleAll: () => void
  loading?: boolean
  /**
   * Quando `false`, o checkbox "selecionar todos" do header NÃO é
   * renderizado — alinhando com o "modo seleção" global do kanban.
   * Default: `true` (mantém compat com kanban antigo).
   */
  enabled?: boolean
}

interface KanbanColumnProps {
  title: string
  color: ColumnColor
  /**
   * Cor hex opcional (ex.: `#ec4899`) do backend `stage.color`.
   * Quando fornecida, sobrepõe o preset de `color` na strip do topo
   * e no badge de contagem — devolve identidade por estágio em vez
   * de forçar a paleta fixa de 5 slugs.
   */
  stageColor?: string
  count: number
  total: string
  /** Nova interface: valor da coluna já no formato do protótipo (sem centavos). */
  d4Total?: string
  deals: Deal[]
  onDealClick?: (dealId: string) => void
  onAddDeal?: () => void
  showAddButton?: boolean
  /**
   * Render custom de cada deal — usado pelo `/pipeline/kanban-v2`
   * para envolver cada DealCard num `<Draggable>` do
   * `@hello-pangea/dnd`. Quando ausente, comportamento default
   * (renderiza `<DealCard>` direto).
   */
  renderDeal?: (deal: Deal, index: number) => ReactNode
  /** Ref + handlers aplicados no container scrollavel dos cards (Droppable). */
  dealsContainerRef?: (el: HTMLElement | null) => void
  dealsContainerProps?: HTMLAttributes<HTMLDivElement>
  /** Slot do `provided.placeholder` do react-dnd. */
  placeholderSlot?: ReactNode
  /** Estado de seleção em massa. Sem passar, o checkbox de "selecionar todos" não aparece. */
  selection?: KanbanColumnSelection
  /** Formulário inline de criação de deal — renderizado acima do botão "Adicionar negócio". */
  addFormSlot?: ReactNode
  /**
   * Botão "Carregar mais" ao fim da lista — exibido quando o board pagina
   * (10/coluna) e a etapa tem mais deals no servidor (`hasMore`).
   */
  loadMore?: {
    remaining: number
    loading: boolean
    onClick: () => void
  }
  /**
   * Nova interface (D4): cor da etapa pela posição (1–4) ou ganho/perdido,
   * a mesma da pílula de etapa do card (K06). Sem a D4, ignorado.
   */
  d4Tone?: D4StageTone
  /** Número da etapa no funil, mostrado no cabeçalho da coluna na D4. */
  d4Position?: number
  /** Participação da etapa no valor do funil, em % (D4). */
  d4Share?: number
}

function d4ToneAttr(tone: D4StageTone | undefined): string {
  if (tone === "won" || tone === "lost") return tone
  return String((((tone ?? 1) - 1) % 4 + 4) % 4 + 1)
}

const colorMap: Record<ColumnColor, string> = {
  novo: "var(--col-novo)",
  quali: "var(--col-quali)",
  proposta: "var(--col-proposta)",
  nego: "var(--col-nego)",
  fecha: "var(--col-fecha)",
}

const colorBgMap: Record<ColumnColor, string> = {
  novo:     "color-mix(in srgb, var(--col-novo) 10%, transparent)",
  quali:    "color-mix(in srgb, var(--col-quali) 10%, transparent)",
  proposta: "color-mix(in srgb, var(--col-proposta) 10%, transparent)",
  nego:     "color-mix(in srgb, var(--col-nego) 10%, transparent)",
  fecha:    "color-mix(in srgb, var(--col-fecha) 10%, transparent)",
}

/**
 * Caminho sem `renderDeal`: callback por card estável (`useCallback` no
 * id) para o `memo(DealCard)` não ser derrotado por uma arrow nova a
 * cada render da coluna.
 */
const DefaultDealItem = memo(function DefaultDealItem({
  deal,
  onDealClick,
}: {
  deal: Deal
  onDealClick?: (dealId: string) => void
}) {
  const handleClick = useCallback(() => onDealClick?.(deal.id), [onDealClick, deal.id])
  return <DealCard deal={deal} onClick={handleClick} />
})

/**
 * `memo`: com `deals`/`selection`/`renderDeal`/`dealsContainerProps`
 * estáveis (o `DroppableColumn` do pipeline memoiza cada um), a coluna
 * inteira — header + N `<Draggable>` — deixa de renderizar quando só
 * outro estado da página mudou.
 */
export const KanbanColumn = memo(function KanbanColumn({
  title,
  color,
  stageColor,
  count,
  total,
  d4Total,
  deals,
  onDealClick,
  onAddDeal,
  renderDeal,
  dealsContainerRef,
  dealsContainerProps,
  placeholderSlot,
  selection,
  addFormSlot,
  loadMore,
  d4Tone,
  d4Position,
  d4Share = 0,
}: KanbanColumnProps) {
  const d4 = useUiD4Active()
  const showSelectAll =
    !!selection &&
    selection.totalInColumn > 0 &&
    selection.enabled !== false

  // Auto-load: sentinel no fim da lista dispara o "Carregar mais" ao
  // entrar no viewport da coluna (200px de margem). O botão manual
  // permanece como fallback. Um pedido por gesto de rolagem
  // (`useScrollLoadMore`): a sentinela que continua visível depois de
  // uma página NÃO encadeia a seguinte — isso virava rajada de
  // requisições com o "Carregando..." piscando.
  const loadMoreOnClickRef = useRef(loadMore?.onClick)
  loadMoreOnClickRef.current = loadMore?.onClick
  const loadMoreLoadingRef = useRef(loadMore?.loading ?? false)
  loadMoreLoadingRef.current = loadMore?.loading ?? false
  const hasLoadMore = !!loadMore && loadMore.remaining > 0
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const dealsContainerRefStable = useRef(dealsContainerRef)
  dealsContainerRefStable.current = dealsContainerRef
  const setDealsEl = useCallback((el: HTMLDivElement | null) => {
    scrollRef.current = el
    dealsContainerRefStable.current?.(el)
  }, [])

  const requestLoadMore = useCallback(() => {
    if (loadMoreLoadingRef.current) return
    loadMoreLoadingRef.current = true
    loadMoreOnClickRef.current?.()
  }, [])

  const sentinelRef = useScrollLoadMore({
    scrollerRef: scrollRef,
    enabled: hasLoadMore,
    loading: loadMore?.loading ?? false,
    onLoadMore: requestLoadMore,
    marginPx: 200,
  })

  // Cor efetiva do estágio: hex do backend > preset. Badge usa
  // color-mix inline para gerar background 15% da cor do estágio
  // (opacidade um pouco maior que o preset 10% p/ melhorar contraste
  // sobre lavanda do mesh).
  const effectiveColor = stageColor ?? colorMap[color]
  const effectiveBg = stageColor
    ? `color-mix(in srgb, ${stageColor} 15%, transparent)`
    : colorBgMap[color]

  if (d4) {
    // Nova interface (D4): mesma lógica, apresentação do protótipo (d4-b.css .b-col).
    const tone = d4ToneAttr(d4Tone)
    return (
      <section aria-label={`Coluna ${title}`} className="kanban-col d4-col" data-si={tone}>
        <header className="d4-col-head">
          <div className="d4-col-top">
            {showSelectAll && selection ? (
              <D4Tip>
                <button
                  type="button"
                  className="d4-btn"
                  data-variant="icon"
                  disabled={selection.loading}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (selection.loading) return
                    selection.onToggleAll()
                  }}
                  aria-label={
                    selection.loading
                      ? "Carregando seleção desta etapa"
                      : selection.allSelected
                        ? "Limpar seleção desta etapa"
                        : "Selecionar todos desta etapa"
                  }
                  aria-pressed={selection.someSelected}
                  aria-busy={selection.loading || undefined}
                  title={
                    selection.allSelected
                      ? `Limpar seleção desta etapa (${selection.selectedCount})`
                      : `Selecionar todos os ${selection.totalInColumn} desta etapa`
                  }
                >
                  {selection.loading ? (
                    <IconLoader2 className="animate-spin" aria-hidden />
                  ) : selection.allSelected ? (
                    <IconSquareCheckFilled aria-hidden />
                  ) : selection.someSelected ? (
                    <IconSquareMinus aria-hidden />
                  ) : (
                    <IconSquare aria-hidden />
                  )}
                </button>
              </D4Tip>
            ) : null}
            <span className="d4-col-ic" aria-hidden="true">
              {tone === "won" ? <IconTrophy /> : tone === "lost" ? <IconCircleX /> : (d4Position ?? tone)}
            </span>
            <h2 className="d4-col-name" title={title}>{title}</h2>
            <span className="d4-count">
              {count}
              <span className="d4-sr"> {count === 1 ? "negócio" : "negócios"}</span>
            </span>
          </div>
          <div className="d4-col-sum">
            <strong>{d4Total ?? total}</strong>
            <span className="d4-meta">
              {d4Share}%<span className="d4-col-sum-x"> do valor do funil</span>
            </span>
          </div>
          <div className="d4-share" aria-hidden="true">
            <span style={{ width: `${Math.max(0, Math.min(100, d4Share))}%` }} />
          </div>
        </header>

        <div {...dealsContainerProps} ref={setDealsEl} className="kanban-scroll d4-col-list">
          {addFormSlot}
          {deals.map((deal, index) =>
            renderDeal ? (
              renderDeal(deal, index)
            ) : (
              <DefaultDealItem key={deal.id} deal={deal} onDealClick={onDealClick} />
            ),
          )}
          {placeholderSlot}
          {count === 0 && deals.length === 0 && !addFormSlot ? (
            <p className="d4-col-empty d4-meta">Nenhum negócio nesta etapa. Arraste um card para cá.</p>
          ) : null}
          {hasLoadMore ? <div ref={sentinelRef} aria-hidden className="d4-col-sentinel" /> : null}
          {loadMore && loadMore.remaining > 0 ? (
            <button
              type="button"
              className="d4-btn d4-col-more"
              disabled={loadMore.loading}
              onClick={requestLoadMore}
            >
              {loadMore.loading ? (
                <>
                  <IconLoader2 className="animate-spin" aria-hidden />
                  <span>Carregando...</span>
                </>
              ) : (
                <span>{`Carregar mais (${loadMore.remaining})`}</span>
              )}
            </button>
          ) : null}
          {onAddDeal && tone !== "won" && tone !== "lost" ? (
            <button
              type="button"
              className="d4-col-add"
              onClick={onAddDeal}
              aria-label={`Adicionar negócio em ${title}`}
            >
              <IconPlus aria-hidden />
              <span>Adicionar negócio</span>
            </button>
          ) : null}
        </div>
      </section>
    )
  }

  return (
    <section
      aria-label={`Coluna ${title}`}
      className="kanban-col flex w-[300px] shrink-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--glass-border-subtle)] bg-[var(--glass-bg)] shadow-[var(--glass-shadow-sm)] backdrop-blur-md"
    >
      {/* Header — reproduz a estrutura do kanban legado (surface forte + border-b) */}
      <header className="relative shrink-0 border-b border-[var(--glass-border-subtle)] bg-[var(--glass-bg-strong)] px-3 py-2.5 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {showSelectAll && selection ? (
            <TooltipGlass
              label={
                selection.allSelected
                  ? `Limpar seleção desta etapa (${selection.selectedCount})`
                  : selection.someSelected
                    ? `Selecionar todos os ${selection.totalInColumn} (já marcados: ${selection.selectedCount})`
                    : `Selecionar todos os ${selection.totalInColumn} desta etapa`
              }
              side="top"
            >
              <button
                type="button"
                disabled={selection.loading}
                onClick={(e) => {
                  e.stopPropagation()
                  if (selection.loading) return
                  selection.onToggleAll()
                }}
                aria-label={
                  selection.loading
                    ? "Carregando seleção desta etapa"
                    : selection.allSelected
                      ? "Limpar seleção desta etapa"
                      : "Selecionar todos desta etapa"
                }
                aria-pressed={selection.someSelected}
                aria-busy={selection.loading || undefined}
                className={cn(
                  "touch-target-40 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--radius-sm)] transition-colors",
                  selection.someSelected
                    ? "text-[var(--brand-primary)] hover:bg-[var(--brand-primary)]/10"
                    : "text-[var(--text-muted)] hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]",
                  selection.loading && "cursor-wait opacity-70",
                )}
              >
                {selection.loading ? (
                  <IconLoader2 size={16} className="animate-spin" />
                ) : selection.allSelected ? (
                  <IconSquareCheckFilled size={16} />
                ) : selection.someSelected ? (
                  <IconSquareMinus size={16} />
                ) : (
                  <IconSquare size={16} />
                )}
              </button>
            </TooltipGlass>
          ) : null}

          <h3 className="font-display text-[14px] font-bold tracking-tight text-[var(--text-primary)]">
            {title}
          </h3>

          {/* Badge de contagem — círculo colorido simples, sem background */}
          <span
            className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-display text-[11px] font-bold text-white"
            style={{ background: effectiveColor }}
          >
            {count}
          </span>
          </div>

          <TooltipGlass label="Adicionar negócio" side="top">
            <button
              type="button"
              onClick={onAddDeal}
              className="touch-target-40 flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:text-white"
              onMouseEnter={(e) => {
                const btn = e.currentTarget
                btn.style.background = effectiveColor
                btn.style.color = "#fff"
              }}
              onMouseLeave={(e) => {
                const btn = e.currentTarget
                btn.style.background = ""
                btn.style.color = ""
              }}
            >
              <IconPlus size={15} />
            </button>
          </TooltipGlass>
        </div>

        {/* Faixa de cor — abaixo do título (igual ao legado) */}
        {effectiveColor ? (
          <div
            className="mt-1.5 h-[2px] w-full rounded-full opacity-90"
            style={{ backgroundColor: effectiveColor }}
            aria-hidden
          />
        ) : null}

        {/* Total */}
        <p className="mt-1.5 text-[11px] tabular-nums text-[var(--text-muted)]">{total}</p>
      </header>

      {/* Deals — container respeita Droppable (ref + props do react-dnd).
          min-h-0 e' OBRIGATORIO: este e' o no onde o scroll-Y precisa
          ativar. Sem min-h-0, flex-1 em flex-col calcula min-content
          (= soma dos filhos) e estoura. Com min-h-0, ele respeita o
          espaco restante e o overflow-y-auto passa a funcionar. */}
      <div
        {...dealsContainerProps}
        ref={setDealsEl}
        // pt extra: hover -translate-y do 1º card não clipa no header da coluna.
        // overflow-x-hidden (não clip): IO reconhece o scrollport Y com
        // mais consistência do que overflow-x-clip em alguns browsers.
        className="kanban-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-x-hidden overflow-y-auto px-2 pb-2 pt-3"
      >
        {/* Formulário inline de criação — renderizado no TOPO da fase,
            acima dos cards. Disparado pelo "+" no header da coluna. */}
        {addFormSlot}

        {deals.map((deal, index) =>
          renderDeal ? (
            renderDeal(deal, index)
          ) : (
            <DefaultDealItem key={deal.id} deal={deal} onDealClick={onDealClick} />
          ),
        )}
        {placeholderSlot}

        {hasLoadMore ? (
          <div ref={sentinelRef} aria-hidden className="h-px shrink-0" />
        ) : null}

        {loadMore && loadMore.remaining > 0 ? (
          <button
            type="button"
            disabled={loadMore.loading}
            onClick={requestLoadMore}
            className="mt-0.5 flex shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-dashed border-[var(--brand-primary)]/30 bg-[var(--brand-primary)]/5 py-2 text-[11px] font-medium text-[var(--brand-primary)] transition-colors hover:border-[var(--brand-primary)]/50 hover:bg-[var(--brand-primary)]/10 disabled:opacity-60"
          >
            {loadMore.loading ? (
              <>
                <IconLoader2 size={13} className="animate-spin" aria-hidden />
                Carregando...
              </>
            ) : (
              `Carregar mais (${loadMore.remaining})`
            )}
          </button>
        ) : null}
      </div>
    </section>
  )
})
