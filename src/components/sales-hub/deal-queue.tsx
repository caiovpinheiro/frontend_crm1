"use client";

/**
 * DealQueue — Fila unificada de deals (Sales Hub).
 * ───────────────────────────────────────────────────────────────
 * Os itens da fila são o MESMO `DealCard` do kanban do `/pipeline`
 * (`components/crm/deal-card`), alimentado pelo mesmo adapter
 * (`toDealCard`). Antes a fila desenhava um card próprio, minimalista,
 * que destoava visualmente dos cards de negócio.
 *
 * Seleção = deal em foco no chat (`isSelected`). Expandir/recolher o
 * chrome do card é independente: 1º clique seleciona + amplia; 2º clique
 * no mesmo card reduz o chrome sem fechar o chat. Tags/responsável usam
 * os popovers do kanban; demais campos CRM ficam no DealDetailPanel.
 */

import { useRef, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  IconArrowsUpDown as ArrowUpDown,
  IconCheck as Check,
  IconChevronDown as ChevronDown,
  IconInbox,
  IconSortAscending,
  IconSortDescending,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { useScrollLoadMore } from "@/hooks/use-scroll-load-more";
import type { BoardDeal } from "@/components/pipeline/kanban-types";
import type { BoardStage } from "@/components/pipeline/kanban-board";
import { SUBTLE_SPRING } from "@/lib/design-system";
import { AppLoading } from "@/components/crm/app-loading";
import { Chip } from "@/components/crm/chip";
import { DealCard } from "@/components/crm/deal-card";
import { TagChip } from "@/components/crm/tag-chip";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { UserAvatar } from "@/components/crm/user-avatar";
import { DealMoveStageButton } from "@/components/sales-hub/deal-actions";
import { toDealCard } from "@/features/pipeline-v2/adapters";
import { DealQueueItemD4 } from "@/components/sales-hub/deal-queue-item-d4";
import { D4State } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import type { BoardDealDto } from "@/features/pipeline-v2/api";
import {
  AssigneePopover,
  DealCardTagsTrigger,
  TagsPopover,
} from "@/features/pipeline-v2/extras";
import { TooltipHost } from "@/components/ui/tooltip";
import {
  computePopoverPosition,
  usePortalPopover,
} from "@/features/pipeline-v2/extras/use-portal-popover";
import { d4PortalZoom } from "@/lib/ui-variant";

type StatusFilter = "OPEN" | "WON" | "LOST" | "ALL";
export type DealQueueSortMode = "message_new" | "message_old";

const SORT_LABELS: Record<DealQueueSortMode, string> = {
  message_new: "Mensagens mais recentes primeiro",
  message_old: "Mensagens mais antigas primeiro",
};

/** D4 (linha das etapas): rótulo curto no botão; o menu traz o nome inteiro. */
const SORT_SHORT: Record<DealQueueSortMode, string> = {
  message_new: "Mais recentes",
  message_old: "Mais antigas",
};

/** Largura do menu "Ordenar" na nova interface (protótipo `.b-pop`: até 340px). */
const SORT_MENU_W = 340;

const SORT_HINTS: Record<DealQueueSortMode, string> = {
  message_new: "Quem falta responder fica no topo. Respondidos descem.",
  message_old: "Quem espera há mais tempo fica no topo. Respondidos vão para o fim.",
};

/** Filtro local da fila (nome, e-mail, telefone, título do negócio). */
export function filterDealsForQueueSearch(
  deals: (BoardDeal & { stageId: string })[],
  q: string,
): (BoardDeal & { stageId: string })[] {
  const t = q.trim().toLowerCase();
  if (!t) return deals;
  return deals.filter((d) => {
    const name = (d.contact?.name ?? d.title).toLowerCase();
    return (
      name.includes(t) ||
      (d.contact?.email ?? "").toLowerCase().includes(t) ||
      (d.contact?.phone ?? "").toLowerCase().includes(t) ||
      d.title.toLowerCase().includes(t)
    );
  });
}

/**
 * Dropdown de ordenação da fila (Pipeline Ágil).
 * `iconOnly` — botão quadrado só com ícone (ex.: ao lado da busca na coluna).
 * `compact` — rótulo curto no header (linha das etapas na D4; legado na atual); ignorado se `iconOnly`.
 */
export function DealQueueSortMenu({
  sortMode,
  onSortModeChange,
  compact = false,
  iconOnly = false,
  fullWidth = false,
}: {
  sortMode: DealQueueSortMode;
  onSortModeChange: (mode: DealQueueSortMode) => void;
  compact?: boolean;
  iconOnly?: boolean;
  /** Botão na largura da fila, com o nome da ordenação visível. */
  fullWidth?: boolean;
}) {
  const { open, rect, triggerRef, popoverRef, toggle, close } =
    usePortalPopover();
  const d4 = useUiD4Active();
  // D4: menu na largura do protótipo; a medida real evita sair da tela (o botão fica no canto direito da linha).
  const position = d4 ? computePopoverPosition(rect, 180, SORT_MENU_W) : computePopoverPosition(rect, 300, 160);

  useEffect(() => {
    if (!open) return;
    if (d4) popoverRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (d4) {
        e.preventDefault();
        triggerRef.current?.focus();
      }
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, close, d4]);

  if (d4) {
    // Nova interface (protótipo `b-fl-sort`): botão secundário com o nome da
    // ordenação e o menu D4 com a explicação de cada uma.
    const SortIcon = sortMode === "message_new" ? IconSortDescending : IconSortAscending;
    return (
      <div className="d4-flq-sortw" data-compact={compact ? "" : undefined}>
        <button
          ref={triggerRef}
          type="button"
          className="d4-btn d4-flq-sort"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Ordenar: ${SORT_LABELS[sortMode]}`}
          title={compact ? SORT_LABELS[sortMode] : undefined}
        >
          <SortIcon aria-hidden />
          <span>{compact ? SORT_SHORT[sortMode] : SORT_LABELS[sortMode]}</span>
          <ChevronDown aria-hidden />
        </button>
        {open && rect && typeof document !== "undefined"
          ? createPortal(
              <div
                ref={popoverRef}
                role="menu"
                aria-label="Ordenar"
                className="d4-menu"
                style={{
                  ...d4PortalZoom(),
                  position: "fixed",
                  top: position.top,
                  left: position.left,
                  width: SORT_MENU_W,
                  zIndex: "var(--z-popover)",
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <p className="d4-pop-h" role="presentation">
                  Ordenar
                </p>
                {(Object.keys(SORT_LABELS) as DealQueueSortMode[]).map((mode) => {
                  const isActive = mode === sortMode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActive}
                      className="d4-menu-item"
                      onClick={() => {
                        onSortModeChange(mode);
                        close();
                        triggerRef.current?.focus();
                      }}
                    >
                      <span className="d4-menu-t">
                        <span>{SORT_LABELS[mode]}</span>
                        <span className="d4-menu-d">{SORT_HINTS[mode]}</span>
                      </span>
                      {isActive ? <Check aria-hidden className="d4-flq-check" /> : null}
                    </button>
                  );
                })}
              </div>,
              document.body,
            )
          : null}
      </div>
    );
  }

  return (
    <div className={cn("relative shrink-0", fullWidth && "w-full min-w-0")}>
      <TooltipHost
        label={`Ordenar — ${SORT_LABELS[sortMode]}`}
        side="top"
        triggerClassName={fullWidth ? "flex w-full min-w-0" : undefined}
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={toggle}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Ordenar fila: ${SORT_LABELS[sortMode]}`}
          className={cn(
            "inline-flex items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] font-semibold tracking-tight text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-strong)]",
            fullWidth
              ? "h-8 w-full min-w-0 justify-between gap-1.5 overflow-hidden px-2.5 text-[12px]"
              : iconOnly
                ? "size-8 shrink-0 p-0"
                : cn(
                    compact
                      ? "gap-1 px-2 py-1 text-[10px]"
                      : "gap-1.5 px-2.5 py-1.5 text-[12px]",
                  ),
            open &&
              "border-[var(--brand-primary)]/40 ring-[3px] ring-[var(--brand-primary)]/15",
          )}
        >
          <ArrowUpDown
            className={cn(
              "shrink-0 text-[var(--text-muted)]",
              iconOnly && !fullWidth ? "size-3.5" : compact ? "size-3" : "size-3.5",
            )}
            strokeWidth={2.2}
          />
          {!iconOnly || fullWidth ? (
            <>
              <span
                className={cn(
                  "truncate text-left",
                  fullWidth
                    ? "min-w-0 flex-1"
                    : compact
                      ? "max-w-[120px] sm:max-w-[160px]"
                      : "max-w-[160px] sm:max-w-[200px]",
                )}
              >
                {SORT_LABELS[sortMode]}
              </span>
              <ChevronDown
                className={cn(
                  "size-3 shrink-0 text-[var(--text-muted)] transition-transform",
                  open && "rotate-180",
                )}
                strokeWidth={2.5}
              />
            </>
          ) : null}
        </button>
      </TooltipHost>
      {open && rect && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="listbox"
              className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-white shadow-[0_12px_32px_rgba(15,23,42,0.18)] v2-dark:bg-[#1a1f2e] v2-dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
              style={{
                ...d4PortalZoom(),
                position: "fixed",
                top: position.top,
                left: position.left,
                width: 300,
                zIndex: "var(--z-popover)",
              }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="border-b border-[var(--glass-border-subtle)] px-3 py-2 font-display text-[10px] font-bold uppercase tracking-[0.09em] text-[var(--text-muted)]">
                Ordenar
              </div>
              {(Object.keys(SORT_LABELS) as DealQueueSortMode[]).map((mode) => {
                const isActive = mode === sortMode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      onSortModeChange(mode);
                      close();
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left font-display text-[12px] font-semibold transition-colors",
                      isActive
                        ? "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block leading-snug">{SORT_LABELS[mode]}</span>
                      <span className="mt-0.5 block text-[10px] font-medium text-[var(--text-muted)]">
                        {SORT_HINTS[mode]}
                      </span>
                    </span>
                    <Check
                      className={cn(
                        "size-3.5 shrink-0",
                        isActive
                          ? "text-[var(--brand-primary)]"
                          : "text-transparent",
                      )}
                      strokeWidth={2.6}
                    />
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

type DealQueueProps = {
  deals: (BoardDeal & { stageId: string })[];
  stages: BoardStage[];
  activeDealId: string | null;
  onSelectDeal: (dealId: string) => void;
  /**
   * Fecha o deal em foco (chat). O 2º clique no card agora só recolhe
   * o chrome; quem chama `onDeselect` é o botão Fechar / atalhos do host.
   */
  onDeselect?: () => void;
  /**
   * ID do deal recém-movido. Renderizado com highlight sutil por
   * ~1.5s pra ajudar o operador a localizar visualmente o card que
   * "pulou" de etapa quando o quick-move é disparado dos botões.
   */
  recentlyMovedDealId?: string | null;
  /** Quando muda, a fila volta ao topo para a nova ordem ficar visível. */
  sortMode?: DealQueueSortMode;
  /**
   * Paginação de rede (board em 50/etapa): true quando alguma etapa
   * ainda tem deals no servidor. Esgotada a janela local, o sentinel
   * dispara `onLoadMore` em vez de só crescer a janela.
   */
  hasMoreServer?: boolean;
  /** Cards que ainda faltam no servidor (totalCount − loaded). */
  remainingCount?: number;
  loadingMore?: boolean;
  /** Board sem dados ainda — skeleton em vez de "Nenhum deal encontrado". */
  isLoading?: boolean;
  /** Falha ao carregar o board (nova interface: erro com "Tentar de novo"). */
  loadError?: boolean;
  onRetry?: () => void;
  onLoadMore?: () => void;
  /**
   * Etapa filtrada (`null` = Todos). Quando muda, a fila volta ao topo
   * e o auto-select do primeiro lead não dispara scrollIntoView.
   */
  selectedStageId?: string | null;
  /**
   * Incrementado só em troca explícita de etapa (ribbon / atalho).
   * Dispara limpeza → cards novos; sync automático de etapa não usa.
   */
  stageSwitchToken?: number;
  /** Mantidos na API pública (host / SalesHubView); CRM vive na Sheet. */
  pipelineId: string;
  statusFilter?: StatusFilter;
  onMoved?: (dealId: string) => void;
  onOpenFullDeal?: (dealId: string) => void;
};

// ── Item da fila ────────────────────────────────────────────────
// Wrapper fino em volta do `DealCard` real do kanban: adiciona só a
// animação de entrada/saída da fila e o realce de "recém-movido".
// Unread fica no próprio DealCard (mesmo visual Kanban + Flow).
function DealQueueItem({
  deal,
  stages,
  isActive,
  isExpanded,
  onToggle,
  wasRecentlyMoved,
  pipelineId,
  statusFilter = "OPEN",
  onMoved,
  /** Troca de etapa: só fade, sem y — evita flash “sujo” na remount. */
  softEnter = false,
}: {
  deal: BoardDeal & { stageId: string };
  stages: BoardStage[];
  isActive: boolean;
  isExpanded: boolean;
  onToggle: (dealId: string) => void;
  wasRecentlyMoved: boolean;
  pipelineId: string;
  statusFilter?: StatusFilter;
  onMoved?: (dealId: string) => void;
  softEnter?: boolean;
}) {
  const vm = toDealCard(deal as unknown as BoardDealDto);
  const allTags = deal.tags ?? [];
  // Excedente não vira mais chip "+N": a lista completa (e a remoção) vive
  // no popover "Gerenciar tags", na seção "Selecionadas".
  const MAX_VISIBLE = 2;
  const visibleTags = allTags.slice(0, MAX_VISIBLE);

  // Sem `layout` / popLayout: ao abrir o chat a coluna estreita e o
  // layout animation da fila brigava com height do card (jank).

  return (
    <motion.div
      initial={softEnter ? { opacity: 0 } : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={softEnter ? undefined : { opacity: 0 }}
      transition={
        softEnter
          ? { duration: 0.18, ease: [0.32, 0.72, 0, 1] }
          : SUBTLE_SPRING
      }
      className={cn(
        "relative rounded-xl",
        wasRecentlyMoved && !isActive && "ring-2 ring-[var(--brand-primary)]/25",
      )}
    >
      <DealCard
        deal={vm}
        isSelected={isActive}
        compact={isActive && !isExpanded}
        onClick={() => onToggle(deal.id)}
        // Flow: uma linha só (nowrap). Nunca `two-col` — grid cria 2 linhas e infla o card.
        tagsWrap={false}
        // Com tags: chips + `+` no canto direito. Sem tags: + ao lado
        // do responsável (tagsAddSlot).
        tagsSlot={
          allTags.length > 0 ? (
            <>
              {visibleTags.map((t) => (
                <TooltipGlass key={t.id} label={t.name} side="top">
                  <TagChip
                    name={t.name}
                    color={t.color}
                    className="max-w-[9.5rem] min-w-0 shrink"
                  />
                </TooltipGlass>
              ))}
            </>
          ) : undefined
        }
        tagsAddSlot={
          <TagsPopover
            dealId={deal.id}
            currentTags={allTags}
            pipelineId={pipelineId}
            statusFilter={statusFilter}
            trigger={<DealCardTagsTrigger hasTags={allTags.length > 0} />}
          />
        }
        // Mesmo padrão do kanban: AssigneePopover + pill / avatar+nome.
        ownerSlot={
          <AssigneePopover
            dealId={deal.id}
            currentOwnerId={deal.owner?.id ?? null}
            currentOwnerName={deal.owner?.name ?? null}
            pipelineId={pipelineId}
            statusFilter={statusFilter}
            trigger={
              deal.owner?.name ? (
                <span
                  className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] py-px pl-px pr-2 transition-colors hover:border-[var(--brand-primary)]/40 hover:bg-[var(--glass-bg-base)]"
                  title={deal.owner.name}
                >
                  <UserAvatar
                    name={deal.owner.name}
                    imageUrl={deal.owner.avatarUrl ?? null}
                    size={22}
                  />
                  <span className="min-w-0 truncate font-display text-[10.5px] font-semibold text-[var(--text-secondary)]">
                    {deal.owner.name}
                  </span>
                </span>
              ) : (
                <Chip
                  variant="ghost"
                  className="cursor-pointer whitespace-nowrap transition-colors hover:text-[var(--brand-primary)]"
                >
                  +Responsável
                </Chip>
              )
            }
          />
        }
        // Mover de fase por card (igual kanban) — antes vivia no header
        // da fila e só agia sobre o deal ativo.
        moveMenuSlot={
          <DealMoveStageButton
            deal={deal}
            stages={stages}
            pipelineId={pipelineId}
            statusFilter={statusFilter}
            onMoved={onMoved}
          />
        }
      />
    </motion.div>
  );
}

// ── Main Queue ───────────────────────────────────────────────────

export function DealQueue({
  deals,
  stages,
  activeDealId,
  onSelectDeal,
  recentlyMovedDealId,
  sortMode,
  hasMoreServer = false,
  remainingCount = 0,
  loadingMore = false,
  isLoading = false,
  loadError = false,
  onRetry,
  onLoadMore,
  selectedStageId,
  stageSwitchToken = 0,
  pipelineId,
  statusFilter = "OPEN",
  onMoved,
  onOpenFullDeal,
}: DealQueueProps) {
  const d4 = useUiD4Active();
  // Mantem o card ativo sempre visivel na fila — quando a selecao
  // muda, rola suave pro card novo ficar no viewport.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<string, HTMLElement>());
  // Troca de etapa auto-seleciona o 1º lead (ordem do board, não a
  // fila ordenada). scrollIntoView nesse caso pula pro card — às vezes
  // o último após sort. Skip uma vez e mostra o topo.
  const skipScrollIntoViewRef = useRef(false);
  // Chrome expandido do card — separado do deal em foco no chat.
  const [expandedDealId, setExpandedDealId] = useState<string | null>(
    () => activeDealId,
  );
  const prevActiveDealIdRef = useRef<string | null>(activeDealId);
  // Token “commitado” na UI — enquanto divergir do prop, fila fica limpa
  // (síncrono no render; sem 1 frame de cards antigos).
  const [renderedSwitchToken, setRenderedSwitchToken] = useState(stageSwitchToken);
  const [softEnterWave, setSoftEnterWave] = useState(false);
  const isStageSwitching = renderedSwitchToken !== stageSwitchToken;
  const stageListKey = `${selectedStageId ?? "all"}:${renderedSwitchToken}`;

  // Novo deal selecionado (ou limpo via X): sincroniza expansão.
  // Não forçar expand em todo render — o 2º clique só recolhe o chrome.
  useEffect(() => {
    if (activeDealId === prevActiveDealIdRef.current) return;
    prevActiveDealIdRef.current = activeDealId;
    setExpandedDealId(activeDealId);
  }, [activeDealId]);

  const handleToggleDeal = (dealId: string) => {
    if (activeDealId !== dealId) {
      onSelectDeal(dealId);
      setExpandedDealId(dealId);
      return;
    }
    // Mesmo deal com chat aberto: amplia ↔ reduz o card (chat permanece).
    setExpandedDealId((cur) => (cur === dealId ? null : dealId));
  };

  // Troca de ordenação: lista do topo (ordem nova), sem pular pro deal ativo.
  useEffect(() => {
    if (sortMode === undefined) return;
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [sortMode]);

  // Troca de etapa / Todos (ribbon): topo da fila; não scrollIntoView no auto-select.
  useEffect(() => {
    if (selectedStageId === undefined) return;
    skipScrollIntoViewRef.current = true;
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
    queueMicrotask(() => {
      skipScrollIntoViewRef.current = false;
    });
  }, [selectedStageId]);

  // Só limpa→recarrega em troca explícita (token), não no sync automático.
  useEffect(() => {
    if (!isStageSwitching) return;

    skipScrollIntoViewRef.current = true;
    setSoftEnterWave(true);
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;

    const showTimer = window.setTimeout(() => {
      setRenderedSwitchToken(stageSwitchToken);
      if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
      queueMicrotask(() => {
        skipScrollIntoViewRef.current = false;
      });
    }, 70);

    const softTimer = window.setTimeout(() => {
      setSoftEnterWave(false);
    }, 320);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(softTimer);
    };
  }, [isStageSwitching, stageSwitchToken]);

  useEffect(() => {
    if (!activeDealId) return;
    if (skipScrollIntoViewRef.current) {
      skipScrollIntoViewRef.current = false;
      if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
      return;
    }
    const el = itemRefs.current.get(activeDealId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [activeDealId]);

  const visibleDeals = isStageSwitching ? [] : deals;

  // Windowing: monta no DOM só o início da fila e cresce +60 quando o
  // sentinel entra no viewport. Vale para o que JÁ veio carregado de uma
  // vez (board filtrado traz centenas de cards) — evita montar tudo junto.
  // Página pedida à rede não passa pela janela: entra inteira na tela,
  // como na coluna do kanban (ver `requestNetworkPage`).
  const QUEUE_PAGE = 60;
  const [renderLimit, setRenderLimit] = useState(QUEUE_PAGE);
  const lastNetworkLoadAtCountRef = useRef(-1);
  // Troca de etapa/ordenação já rola pro topo — a janela volta ao início.
  useEffect(() => {
    setRenderLimit(QUEUE_PAGE);
    lastNetworkLoadAtCountRef.current = -1;
  }, [stageListKey, sortMode]);
  // Deep-link/navegação por teclado: garante que o deal ativo esteja
  // dentro da janela renderizada (senão o scrollIntoView não tem alvo).
  const activeIdx = activeDealId
    ? deals.findIndex((d) => d.id === activeDealId)
    : -1;
  // Janela acompanha a seleção (deep-link / teclado), não o índice depois
  // que uma mensagem reposiciona o card — senão a fila monta centenas de
  // cards e o scroll salta.
  const selectionAnchorRef = useRef<{ id: string | null; index: number }>({
    id: null,
    index: -1,
  });
  const sortSeenRef = useRef(sortMode);
  if (sortSeenRef.current !== sortMode) {
    sortSeenRef.current = sortMode;
    selectionAnchorRef.current = { id: activeDealId, index: -1 };
  } else if (selectionAnchorRef.current.id !== activeDealId) {
    selectionAnchorRef.current = { id: activeDealId, index: activeIdx };
  } else if (selectionAnchorRef.current.index < 0 && activeIdx >= 0) {
    selectionAnchorRef.current = { id: activeDealId, index: activeIdx };
  }
  const anchorIndex =
    selectionAnchorRef.current.id === activeDealId
      ? selectionAnchorRef.current.index
      : -1;
  const effectiveLimit = Math.max(renderLimit, anchorIndex + 1);
  const windowSlice = visibleDeals.slice(0, effectiveLimit);
  // Resposta tira o card da janela do topo (ele passa a ser o mais recente).
  // Mantém o deal aberto no fim do que está na tela, para ele "ir para baixo".
  const activeFellBelowWindow =
    !!activeDealId && activeIdx >= effectiveLimit
      ? visibleDeals[activeIdx]
      : undefined;
  const windowedDeals =
    activeFellBelowWindow &&
    !windowSlice.some((d) => d.id === activeFellBelowWindow.id)
      ? [...windowSlice, activeFellBelowWindow]
      : windowSlice;
  // O card aberto saiu da janela do topo. Rola até ele no fim da lista
  // visível UMA vez, quando ele cai — não a cada card que entra na fila ou
  // janela que cresce: isso puxava a rolagem para o fim sem o usuário pedir
  // (e, com a sentinela de volta à tela, encadeava a janela seguinte).
  const fellBelowId = activeFellBelowWindow?.id ?? null;
  useEffect(() => {
    if (!fellBelowId) return;
    const el = itemRefs.current.get(fellBelowId);
    el?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [fellBelowId]);
  const hasMoreToRender = visibleDeals.length > effectiveLimit;
  // Dois níveis: 1º janela local (+60); depois rede (uma página por etapa).
  // Só se pede rede com a janela esgotada; a partir daí o teto sai, senão a
  // página que chega (30 cards) ficava escondida atrás da janela até outro
  // gesto — rolar não trazia nada e o botão sumia e voltava.
  const requestNetworkPage = () => {
    setRenderLimit(Number.MAX_SAFE_INTEGER);
    onLoadMore?.();
  };
  // Um pedido por gesto de rolagem (`useScrollLoadMore`): a sentinela que
  // continua visível depois de uma página NÃO encadeia a seguinte — isso
  // virava rajada de requisições com o botão piscando "Carregando…".
  const showQueueSentinel = hasMoreToRender || hasMoreServer;
  const visibleCount = visibleDeals.length;
  const loadMoreStep = () => {
    if (hasMoreToRender) {
      setRenderLimit((n) => n + QUEUE_PAGE);
      return;
    }
    if (!hasMoreServer || loadingMore) return;
    // Página que não acrescentou card visível (filtro local): só o botão insiste.
    if (lastNetworkLoadAtCountRef.current === visibleCount) return;
    lastNetworkLoadAtCountRef.current = visibleCount;
    requestNetworkPage();
  };
  const queueSentinelRef = useScrollLoadMore({
    scrollerRef,
    enabled: showQueueSentinel,
    loading: loadingMore,
    onLoadMore: loadMoreStep,
    marginPx: 400,
    resetKey: `${stageListKey}:${sortMode ?? ""}`,
  });

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-transparent">
      <div
        ref={scrollerRef}
        // pt extra: hover -translate-y do 1º card não clipa no header da fila.
        className={
          d4
            ? "d4-flq-scroll"
            : "scrollbar-thin min-h-0 flex-1 overflow-x-clip overflow-y-auto overscroll-contain px-2 pb-2 pt-3"
        }
      >
        <div
          className={d4 ? "d4-flq-list" : "flex flex-col gap-2"}
          key={stageListKey}
        >
          {isStageSwitching ? (
            <div
              className="flex min-h-[200px] items-center justify-center py-8"
              aria-busy="true"
              aria-label="Carregando etapa"
            >
              <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          ) : (
            <AnimatePresence initial={softEnterWave}>
              {windowedDeals.map((deal) => {
                const isActive = activeDealId === deal.id;
                const isExpanded = expandedDealId === deal.id;
                const wasRecentlyMoved = recentlyMovedDealId === deal.id;

                if (d4) {
                  return (
                    <div
                      key={deal.id}
                      ref={(el) => {
                        if (el) itemRefs.current.set(deal.id, el);
                        else itemRefs.current.delete(deal.id);
                      }}
                    >
                      <DealQueueItemD4
                        deal={deal}
                        stages={stages}
                        isActive={isActive}
                        isExpanded={isExpanded}
                        onToggle={handleToggleDeal}
                        wasRecentlyMoved={wasRecentlyMoved}
                        pipelineId={pipelineId}
                        statusFilter={statusFilter}
                        onMoved={onMoved}
                        onOpenFullDeal={onOpenFullDeal}
                      />
                    </div>
                  );
                }
                return (
                  <div
                    key={deal.id}
                    ref={(el) => {
                      if (el) itemRefs.current.set(deal.id, el);
                      else itemRefs.current.delete(deal.id);
                    }}
                  >
                    <DealQueueItem
                      deal={deal}
                      stages={stages}
                      isActive={isActive}
                      isExpanded={isExpanded}
                      onToggle={handleToggleDeal}
                      wasRecentlyMoved={wasRecentlyMoved}
                      pipelineId={pipelineId}
                      statusFilter={statusFilter}
                      onMoved={onMoved}
                      softEnter={softEnterWave}
                    />
                  </div>
                );
              })}
            </AnimatePresence>
          )}
          {!isStageSwitching && showQueueSentinel && (
            <div ref={queueSentinelRef} className="shrink-0 pt-1">
              {hasMoreServer && !hasMoreToRender ? (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => {
                    lastNetworkLoadAtCountRef.current = -1;
                    requestNetworkPage();
                  }}
                  className={
                    d4
                      ? "d4-btn d4-flq-more"
                      : "flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-primary/30 bg-primary/5 py-2 text-[11px] font-medium text-primary transition-colors hover:border-primary/50 hover:bg-primary/10 disabled:opacity-60"
                  }
                >
                  {loadingMore
                    ? "Carregando…"
                    : remainingCount > 0
                      ? `Carregar mais (${remainingCount})`
                      : "Carregar mais"}
                </button>
              ) : (
                <div aria-hidden className="h-8" />
              )}
            </div>
          )}
          {!isStageSwitching && visibleDeals.length === 0 && (
            isLoading ? (
              <AppLoading variant="inline" />
            ) : d4 && loadError ? (
              <D4State
                kind="error"
                title="Não foi possível carregar a fila"
                text="Verifique a conexão e tente de novo."
                headingLevel={3}
                actions={
                  onRetry ? (
                    <button type="button" className="d4-btn d4-btn-primary" onClick={onRetry}>
                      Tentar de novo
                    </button>
                  ) : undefined
                }
              />
            ) : d4 ? (
              <D4State
                icon={IconInbox}
                title="Nenhum negócio encontrado"
                text="Ajuste a busca ou os filtros do funil, ou escolha outra etapa."
                headingLevel={3}
              />
            ) : (
              <p className="px-2 py-8 text-center text-xs text-[var(--text-muted)]">
                Nenhum deal encontrado
              </p>
            )
          )}
        </div>
      </div>
    </div>
  );
}
