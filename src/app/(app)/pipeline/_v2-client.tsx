"use client";

import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { isDeniedError } from "@/lib/load-error";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  DragDropContext,
  Draggable,
  Droppable,
  type DroppableProvided,
  type DropResult,
} from "@hello-pangea/dnd";

import {
  IconAntenna,
  IconArrowsExchange,
  IconCheckbox,
  IconChevronDown,
  IconDotsVertical,
  IconDownload,
  IconMenu2,
  IconPencil,
  IconPlus,
  IconSettings,
  IconTrophy,
  IconUpload,
  IconDots,
  IconEye,
  IconHelpCircle,
} from "@tabler/icons-react";
import { cn, ownerLabel } from "@/lib/utils";
import {
  pathForPipelineView,
  writePipelineViewPreference,
} from "@/lib/pipeline-view-preference";
import {
  normalizeSearchQuery,
} from "@/lib/search-query";

import { AppLoading } from "@/components/crm/app-loading";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PipelineHeader } from "@/components/crm/pipeline-header";
import { PageTourButton, startPageTour } from "@/features/product-tour";
import { KanbanColumn } from "@/components/crm/kanban-column";
import { DealCard } from "@/components/crm/deal-card";
import { DealCardD4, DealCardD4TagsTrigger } from "@/components/crm/deal-card-d4";
import { D4MenuPopup, D4OwnerEmptyPill, D4OwnerPill, D4State, type D4MenuItem, type D4StageTone } from "@/components/crm/d4";
import { formatBrlD4, formatBrlWholeD4 } from "@/components/crm/d4/format";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { d4DragStyle } from "@/lib/d4-drag-style";
import { DealStageD4 } from "@/components/crm/deal-slots-d4";
import { ApiError } from "@/lib/api";
import { BoardNoResultsD4, boardHasNoResults } from "@/components/pipeline/board-no-results-d4";
import { D4FichaButton } from "@/components/crm/d4/d4-ficha";
import { DealTagsD4 } from "@/features/pipeline-v2/extras/deal-tags-d4";
import { DealTagsDraftD4 } from "@/features/pipeline-v2/extras/deal-tags-draft-d4";
import { useCreateIntent } from "@/hooks/use-create-intent";
import { ScrollMap } from "@/components/crm/scroll-map";
import {
  CardFieldsButtonD4,
  CardFieldsPopoverD4,
  SavedFiltersButtonD4,
  useD4CardFields,
} from "@/features/pipeline-v2/extras/pipeline-bar-tools-d4";
import { ScrollMapVertical } from "@/components/crm/scroll-map-vertical";
import { DealDetailPanel, type DealDetail } from "@/components/crm/deal-detail-panel";
import { KeepPeekPanel } from "@/features/keeps/keep-peek-panel";
import { pickTrackedAttribution } from "@/components/crm/tracked-info-section";
import { DealProductsSection, DealQuotasSection } from "@/components/pipeline/deal-detail/sidebar";
import { DealCompaniesSection } from "@/components/pipeline/deal-detail/deal-companies-section";
import { CallHistoryList } from "@/features/softphone/components/call-history-list";
import { ActivitiesPanel } from "@/components/pipeline/deal-workspace/panels/activities";
import { ConversationThreadSkeleton } from "@/components/crm/conversation-skeleton";
import { ConversationChatHost } from "@/features/inbox-v2/extras/conversation-chat-host";
import { WhatsappCallChip } from "@/components/inbox/whatsapp-call-chip";
import { ContactEditDialog } from "@/components/crm/contact-edit-dialog";
import { FieldConfigPanel } from "@/components/crm/fields/field-config-panel";
import { Chip } from "@/components/crm/chip";
import { TagChip } from "@/components/crm/tag-chip";
import { UserAvatar } from "@/components/crm/user-avatar";

import {
  stageTotalValue,
  toKanbanColumns,
  type KanbanColumnView,
} from "@/features/pipeline-v2/adapters";
import {
  useImportExportBump,
} from "@/features/pipeline-v2/import-export";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { ImportExportModal } from "./_import-export-modal";
import { pageActionsMenuTriggerClass } from "@/components/crm/page-toolbar";
import { avatarInitials } from "@/features/inbox-v2/adapters";
import { useContactSidebar } from "@/features/inbox-v2/hooks";
import {
  useStableBoardStages,
  useDealDetail,
  useKanbanBoard,
  useEntityViewers,
  useMoveDeal,
  usePipelineRealtime,
  usePipelineUrlSync,
  usePipelineLossReasons,
  usePipelines,
  useTeamUsers,
  type MoveVars,
} from "@/features/pipeline-v2/hooks";
import { boardColumnLoadMore } from "@/features/pipeline-v2/board-column-paging";
import { useBoardTotalChip } from "@/features/pipeline-v2/board-total-chip";
import { DealViewersStack } from "@/components/crm/deal-viewers-stack";
import { dealDetailKey } from "@/features/pipeline-v2/hooks/use-deal-detail";
import { stableDealIdForEffects } from "@/features/pipeline-v2/deal-deep-link-gate";
import {
  filtersForVisibleStages,
  visibleBoardStages,
} from "@/features/pipeline-v2/stage-visibility";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchBoardDealIds, updateDeal } from "@/features/pipeline-v2/api";
import { createContact } from "@/features/directory-v2/api";
import { personNameFromDealTitle, sanitizeContactName } from "@/lib/display-name";
import { useCan, useMyPermissions } from "@/hooks/use-my-permissions";
import { useViewerScopeSync } from "@/hooks/use-viewer-scope-sync";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useStuckTimeout } from "@/hooks/use-stuck-timeout";
import { RequirePermission } from "@/components/auth/require-permission";
import { BulkActionsBar } from "@/components/pipeline/bulk-actions-bar";
import { StageUndoToast } from "@/components/pipeline/stage-undo-toast";
import type { BulkScopeContext } from "@/components/pipeline/bulk-edit-fields-dialog";
import { LossReasonDialog } from "@/components/pipeline/loss-reason-dialog";
import type {
  BoardDealDto,
  BoardSortParam,
  BoardStageDto,
  StatusFilter,
} from "@/features/pipeline-v2/api";
import {
  AddDealDialog,
  AssigneePopover,
  DealActionsMenu,
  DealCardTagsTrigger,
  DealNotesTab,
  DealTimelineTab,
  InlineEditText,
  MOVE_TO_STAGE_MENU_MAX_HEIGHT,
  MoveToStageMenu,
  usePipelineMoveStages,
  PipelineSwitcher,
  StagePicker,
  TagsPopover,
  WinButton,
  DealChatBindingHost,
  DealChatEmptyState,
} from "@/features/pipeline-v2/extras";
import { PipelineChannelsModal } from "@/features/pipeline-v2/extras/pipeline-channels-modal";
import { computePopoverPosition } from "@/features/pipeline-v2/extras/use-portal-popover";
import { ContactTagsPopover } from "@/features/inbox-v2/extras/contact-tags-popover";
import { CountUpNumber } from "@/components/crm/count-up";
import { PipelineSearchFilterBar } from "@/components/pipeline/kanban-filters/v2/search-filter-bar";
import { PipelinePeriodCalendar } from "@/components/pipeline/kanban-filters/pipeline-period-calendar";
import {
  filtersNeedOptions,
  useFilterOptions,
} from "@/components/pipeline/kanban-filters/use-filter-options";
import { useKanbanFilters } from "@/components/pipeline/kanban-filters/use-kanban-filters";
import { usePipelineSearchSort } from "@/components/pipeline/kanban-filters/use-pipeline-search-sort";
import {
  isEmptyFilters,
  type AdvancedDealFilters,
} from "@/components/pipeline/kanban-filters/types";
import { d4LayoutRect, d4PortalZoom, d4Viewport } from "@/lib/ui-variant";

/**
 * Modelo Kommo: ganho/perdido são ESTÁGIOS fixos no fim do funil (não
 * mais um filtro por aba). O board sempre carrega com status "ALL" —
 * deals fechados vivem nas colunas Ganho/Perdido e os abertos nas demais
 * (Deal.status é sincronizado pelo backend ao mover entre colunas).
 */
const BOARD_STATUS: StatusFilter = "ALL";

/**
 * Props opcionais — usadas para reaproveitar o Kanban dentro do
 * segmento `/v2/*` (injeta o NavRailV2 com hrefs novos). Sem nada
 * passado, mantém o `<NavRail />` legado.
 */
interface KanbanV2ClientPageProps {
  navRail?: React.ReactNode;
  /**
   * Quando informado, o toggle de visão (Pipeline/Lista) do header
   * navega para esta rota ao selecionar "Lista". Usado pelo segmento
   * `/v2/pipeline` (-> `/v2/pipeline/list`). Sem isso, o toggle de
   * lista fica inerte (legado `(v2)/pipeline/kanban-v2`).
   */
  listHref?: string;
  /**
   * `?deal=` já resolvido pelo App Router. Na navegação a partir da lista,
   * `window.location` ainda não tem o parâmetro no primeiro render.
   */
  initialDealId?: string | null;
}

export default function KanbanV2ClientPage({
  navRail,
  listHref,
  initialDealId = null,
}: KanbanV2ClientPageProps = {}) {
  const router = useRouter();
  const { status: sessionStatus, data: session } = useSession();
  const canFetch = sessionStatus !== "unauthenticated";
  // Nova interface (D4): cabeçalho do protótipo (pipeHead + pipeToolbar).
  const d4Ui = useUiD4Active();
  // D4 "Campos do card": linhas escondidas (preferência deste aparelho).
  const cardFields = useD4CardFields();

  useEffect(() => {
    writePipelineViewPreference("kanban");
  }, []);

  const [activeDealId, setActiveDealId] = useState<string | null>(() => {
    if (typeof window === "undefined") return initialDealId;
    return new URL(window.location.href).searchParams.get("deal") ?? initialDealId;
  });

  // Deep-link: negócio aberto em `?deal=<número>`. History API (sem RSC refetch).
  // Interno = CUID; URL = só número. Nunca escrever CUID novo na query.
  const setActiveDeal = useCallback((id: string | null, num?: number | null) => {
    setActiveDealId(id);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (!id) {
      if (!url.searchParams.has("deal")) return;
      url.searchParams.delete("deal");
      window.history.replaceState(window.history.state, "", url.toString());
      return;
    }
    if (num == null) return;
    const urlVal = String(num);
    if (url.searchParams.get("deal") === urlVal) return;
    url.searchParams.set("deal", urlVal);
    window.history.pushState(window.history.state, "", url.toString());
  }, []);

  // URL no primeiro paint do cliente (inbox → ?deal=). useLayoutEffect
  // cobre hydrate SSR sem esperar o frame do useEffect — evita spinner
  // no kanban e depois outro no overlay.
  useLayoutEffect(() => {
    const d = new URL(window.location.href).searchParams.get("deal") ?? initialDealId;
    if (d) setActiveDealId((cur) => cur ?? d);
  }, [initialDealId]);

  // Voltar/avançar do navegador atualiza o negócio aberto.
  useEffect(() => {
    function onPop() {
      setActiveDealId(new URL(window.location.href).searchParams.get("deal"));
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const [addStage, setAddStage] = useState<{ id: string; name: string } | null>(
    null,
  );
  const canChangeStage = useCan("deal:change_stage");
  // D4: "Mover de etapa" e "Trocar responsável" do "⋯" da página do negócio abrem os mesmos
  // menus do cartão azul, com as mesmas permissões do "⋯" do card.
  const canTransferOwner = useCan("deal:transfer_owner");
  const canEditDeal = useCan("deal:edit");
  const [panelStageRequest, setPanelStageRequest] = useState(0);
  const [panelOwnerRequest, setPanelOwnerRequest] = useState(0);
  const {
    filters,
    setFilters,
    patch: patchFilters,
    clear: clearFilters,
    hydrated: filtersHydrated,
  } = useKanbanFilters();
  // Busca (`?q=`) e ordenação (`?sort=`) na URL — link copiável reproduz a
  // visão. Ordenação: `created_*`/`interaction_*` são delegados ao backend
  // (ver `boardSort`), porque ordenar só os deals já carregados (100/coluna)
  // deixava cards presos em páginas posteriores. `name_*` segue client-side
  // (o backend ainda não expõe esses campos como sort).
  const { search, setSearch, sortKey, setSortKey } = usePipelineSearchSort();
  const kebabBtnRef = useRef<HTMLButtonElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const boardWrapperRef = useRef<HTMLDivElement>(null);

  // Kebab menu e modal de import/export
  const [kebabOpen, setKebabOpen] = useState(false);
  const [cardFieldsOpen, setCardFieldsOpen] = useState(false);
  // Celular: a barra do Pipeline mantém o botão "Campos do card".
  const phoneBar = useMediaQuery("(max-width: 760px)");
  const [importExportOpen, setImportExportOpen] = useState<"import" | "export" | null>(null);
  const [channelsModalOpen, setChannelsModalOpen] = useState(false);
  const bump = useImportExportBump();

  const status = BOARD_STATUS;
  const pipelinesQuery = usePipelines(canFetch);
  const pipelines = pipelinesQuery.data;
  // URL `?pipeline=<number>` + LS interno; nunca CUID/slug na query.
  const { pipelineId, setPipelineId } = usePipelineUrlSync(pipelines);

  const boardSort = useMemo<BoardSortParam | undefined>(() => {
    if (sortKey === "created_newest") return { field: "createdAt", direction: "desc" };
    if (sortKey === "created_oldest") return { field: "createdAt", direction: "asc" };
    if (sortKey === "interaction_newest") return { field: "lastInteraction", direction: "desc" };
    if (sortKey === "interaction_oldest") return { field: "lastInteraction", direction: "asc" };
    return undefined;
  }, [sortKey]);

  // ── Filtros server-side (varre todo o pipeline, não só os 100 carregados) ──
  // O GET /board pagina 100 deals/coluna e ignora filtros avançados (origem,
  // tags, datas, etc.). Quando há qualquer critério ativo, trocamos pelo
  // POST /board com `filters` — mesma engine do backend usada na edição em massa.
  const rawSearch = (filters.search ?? search).trim();

  // O que a tela mostra agora. O board só pede ao servidor depois do
  // debounce (`useKanbanBoard` → `mergedFilters`): digitar na busca ou
  // marcar vários critérios seguidos vira um POST só.
  const liveFilters = useMemo(() => {
    const f: AdvancedDealFilters = { ...filters };
    // Só UI (colunas Ganho/Perdido) — não vai ao servidor.
    delete f.showAllStages;
    const q = normalizeSearchQuery(rawSearch);
    if (q) f.search = q;
    else delete f.search;
    return f;
  }, [filters, rawSearch]);

  // Board paginado, filtrado (POST) e "carregar mais" por coluna — todos
  // pela chave do CUID do funil (ver `useKanbanBoard`).
  const {
    appliedFilters: mergedFilters,
    hasServerBoard,
    boardLoadMore,
    boardNormal,
    boardFiltered,
  } = useKanbanBoard({
    pipelineId,
    status,
    sort: boardSort,
    filters: liveFilters,
    // Só depois de ler os filtros da URL: a 1ª requisição já sai filtrada
    // (antes: GET sem filtro no 1º render + POST filtrado logo depois).
    enabled: canFetch && filtersHydrated,
  });
  const board = hasServerBoard ? boardFiltered.data ?? [] : boardNormal.data ?? [];
  // Board + etapas fora do filtro (GET /api/pipelines): com filtro de etapa o
  // board do servidor traz só as filtradas; mover/Perdido precisam de todas.
  const moveStages = usePipelineMoveStages(pipelineId, board);

  usePipelineRealtime(canFetch);
  // "Só os meus": o board tira o negócio de outro responsável por evento.
  useViewerScopeSync(canFetch);

  const moveDeal = useMoveDeal(pipelineId, status);

  // ── Tabulação de motivo da perda ─────────────────────────────────
  // Só pede motivo se a etapa Perdido do funil estiver com tabulação
  // Ativa (pipelines.lossReasonRequired). Cancelar = não move.
  const [pendingLostMove, setPendingLostMove] = useState<MoveVars | null>(null);
  const [stageUndo, setStageUndo] = useState<{
    key: string;
    title: string;
    stageName: string;
    reverse: MoveVars;
  } | null>(null);

  // Key compartilhada com LossReasonDialog / actions-menu / bulk-bar.
  const lossMetaQuery = usePipelineLossReasons(pipelineId, {
    enabled: !!pendingLostMove,
  });
  const moveSeqRef = useRef(0);

  const commitMove = useCallback(
    (vars: MoveVars) => {
      const stageChange = vars.fromStageId !== vars.toStageId;
      let undo: {
        key: string;
        title: string;
        stageName: string;
        reverse: MoveVars;
      } | null = null;
      if (stageChange && !vars.skipSuccessToast) {
        const from = board.find((s) => s.id === vars.fromStageId);
        const fromIndex = from?.deals.findIndex((d) => d.id === vars.dealId) ?? -1;
        const deal = fromIndex >= 0 ? from?.deals[fromIndex] : undefined;
        const stageName =
          moveStages.find((s) => s.id === vars.toStageId)?.name ?? "outra fila";
        undo = {
          key: `${vars.dealId}-${Date.now()}`,
          title: deal?.title?.trim() || "Negócio",
          stageName,
          reverse: {
            dealId: vars.dealId,
            fromStageId: vars.toStageId,
            toStageId: vars.fromStageId,
            toIndex: fromIndex >= 0 ? fromIndex : 0,
            skipSuccessToast: true,
          },
        };
      }
      const seq = ++moveSeqRef.current;
      moveDeal.mutate(stageChange ? { ...vars, skipSuccessToast: true } : vars, {
        onSuccess: () => {
          if (undo && moveSeqRef.current === seq) setStageUndo(undo);
        },
      });
    },
    [board, moveStages, moveDeal],
  );

  const commitMoveRef = useRef(commitMove);
  commitMoveRef.current = commitMove;

  useEffect(() => {
    if (!pendingLostMove) return;
    if (lossMetaQuery.isPending) return;
    if (!lossMetaQuery.data?.lossReasonRequired) {
      commitMoveRef.current(pendingLostMove);
      setPendingLostMove(null);
    }
  }, [pendingLostMove, lossMetaQuery.isPending, lossMetaQuery.data]);

  const requestMove = useCallback(
    (vars: MoveVars) => {
      if (vars.fromStageId !== vars.toStageId && !canChangeStage) {
        toast.error("Sem permissão para mover negócios entre etapas.");
        return;
      }
      const target = moveStages.find((s) => s.id === vars.toStageId);
      // Cross-pipeline: quando o estágio destino não pertence ao board
      // atual, não temos como saber isLost/lossReasonRequired sem uma
      // requisição extra. Deixamos o backend validar (LOST_REASON_REQUIRED
      // → toast de erro) e o operador tenta novamente pelo funil destino.
      if (target?.isLost && vars.fromStageId !== vars.toStageId) {
        setPendingLostMove(vars);
        return;
      }
      commitMove(vars);
    },
    [moveStages, commitMove, canChangeStage],
  );

  const stageUndoRef = useRef(stageUndo);
  stageUndoRef.current = stageUndo;
  const undoStageMove = useCallback(() => {
    const current = stageUndoRef.current;
    if (!current) return;
    setStageUndo(null);
    moveDeal.mutate(current.reverse);
  }, [moveDeal]);

  // ── Seleção em massa (resgatada da versão antiga) ────────────────
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  /**
   * Modo seleção global: quando ativo (via kebab "Selecionar"), todos os
   * cards exibem o checkbox e o conteúdo desloca para a direita. Sair do
   * modo limpa a seleção atual.
   */
  const [selectionMode, setSelectionMode] = useState(false);
  /** Etapas cujo header marcou o recorte inteiro (não só os cards carregados). */
  const [fullySelectedStageIds, setFullySelectedStageIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [selectingStageId, setSelectingStageId] = useState<string | null>(null);
  // Só busca /api/users quando a barra de massa precisa (modo seleção).
  // AssigneePopover/filters carregam sob demanda com a mesma query key.
  const { data: teamUsers = [] } = useTeamUsers(
    canFetch && (selectionMode || selectedIds.size > 0),
  );

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setFullySelectedStageIds((prev) => {
      if (prev.size === 0) return prev;
      const stage = board.find((s) => s.deals.some((d) => d.id === id));
      if (!stage || !prev.has(stage.id)) return prev;
      const next = new Set(prev);
      next.delete(stage.id);
      return next;
    });
  }, [board]);
  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setFullySelectedStageIds(new Set());
  }, []);

  /**
   * Checkbox do header da coluna: busca TODOS os IDs da etapa no
   * servidor (mesmo recorte do board) e marca/desmarca o conjunto.
   * Seleção parcial continua na vista Lista.
   */
  const toggleSelectAllInStage = useCallback(
    async (stageId: string) => {
      if (!pipelineId || selectingStageId) return;
      setSelectingStageId(stageId);
      try {
        const { ids, capped } = await fetchBoardDealIds({
          pipelineId,
          stageId,
          status,
          filters: mergedFilters,
        });
        if (ids.length === 0) {
          toast.error("Nenhum negócio nesta etapa para selecionar.");
          return;
        }
        if (capped) {
          toast.message(
            `Seleção limitada a ${ids.length.toLocaleString("pt-BR")} negócios desta etapa.`,
          );
        }
        let turnedOff = false;
        setSelectedIds((prev) => {
          const allOn = ids.every((id) => prev.has(id));
          turnedOff = allOn;
          const next = new Set(prev);
          if (allOn) {
            for (const id of ids) next.delete(id);
          } else {
            for (const id of ids) next.add(id);
          }
          return next;
        });
        setFullySelectedStageIds((prev) => {
          const next = new Set(prev);
          if (turnedOff) next.delete(stageId);
          else next.add(stageId);
          return next;
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao selecionar a etapa.");
      } finally {
        setSelectingStageId(null);
      }
    },
    [mergedFilters, pipelineId, selectingStageId, status],
  );

  // Limpa a seleção ao trocar de pipeline / recorte — os IDs não
  // batem com outro funil ou filtro.
  useEffect(() => {
    setSelectedIds(new Set());
    setFullySelectedStageIds(new Set());
  }, [pipelineId, status, mergedFilters]);

  const [filterPanelOpen, setFilterPanelOpen] = useState(false);

  // Opções de filtro: só ao abrir o painel (ou com filtro por campo
  // personalizado, cujo chip precisa do rótulo) — não na montagem.
  const filterOptionsQuery = useFilterOptions(
    canFetch && (filterPanelOpen || filtersNeedOptions(filters)),
  );
  const filterOptions = filterOptionsQuery.data ?? null;
  const filterOptionsLoading = filterOptionsQuery.isLoading;

  // Aplica filtros client-side ANTES de virar colunas.
  const filteredBoard = useMemo(() => {
    // Board vindo do POST /board já foi filtrado no servidor (origem, busca,
    // tags, datas, etc.). Filtros só-cliente (ex.: faixa de valor) ainda
    // passam pelo bloco abaixo.
    if (hasServerBoard) {
      const selectedStageIds = filters.stageIds ?? [];
      const scoped =
        selectedStageIds.length > 0
          ? board.filter((stage) => selectedStageIds.includes(stage.id))
          : board;
      const vMin = filters.valueFrom != null ? Number(filters.valueFrom) : null;
      const vMax = filters.valueTo != null ? Number(filters.valueTo) : null;
      const hasValue = vMin !== null || vMax !== null;
      if (!hasValue) return scoped;
      return scoped.map((stage) => {
        const deals = stage.deals.filter((d) => {
          const val = Number(d.value) || 0;
          if (vMin !== null && val < vMin) return false;
          if (vMax !== null && val > vMax) return false;
          return true;
        });
        // O filtro de valor aqui é no cliente: o valor da etapa vira o dos cards.
        return { ...stage, deals, totalCount: deals.length, totalValue: undefined };
      });
    }

    const queries = [filters.search, search]
          .map((v) => (v ?? "").trim().toLowerCase())
          .filter((v) => v.length > 0);
    const hasSearch = queries.length > 0;
    const hasOwner = (filters.ownerIds?.length ?? 0) > 0;
    const hasTag = (filters.tagIds?.length ?? 0) > 0;
    const hasStage = (filters.stageIds?.length ?? 0) > 0;
    const lostReasonSet = (filters.lostReasons?.length ?? 0) > 0
      ? new Set(filters.lostReasons)
      : null;
    const hasLostReason = lostReasonSet !== null;
    const vMin = filters.valueFrom != null ? Number(filters.valueFrom) : null;
    const vMax = filters.valueTo != null ? Number(filters.valueTo) : null;
    const hasValue = vMin !== null || vMax !== null;

    // `showAllStages` só mostra colunas — não filtra cards nem mexe no total.
    const noFilters =
      !hasSearch && !hasOwner && !hasTag && !hasStage && !hasValue && !hasLostReason &&
      isEmptyFilters({ ...filters, showAllStages: undefined });
    // Quando há QUALQUER filtro client-side ativo o `totalCount` que veio
    // do backend (não filtrado) precisa ser sobrescrito pelo número real
    // de deals visíveis — caso contrário o badge da coluna fica preso no
    // total original e parece que o filtro/busca não funcionou.
    const overrideCount = !noFilters;

    const filtered = noFilters
      ? board
      : board
          .filter((stage) => !hasStage || (filters.stageIds ?? []).includes(stage.id))
          .map((stage) => {
            const deals = stage.deals.filter((d) => {
              if (hasOwner || filters.withoutOwner) {
                const id = d.owner?.id;
                const listed = hasOwner && !!id && (filters.ownerIds ?? []).includes(id);
                const unassigned = filters.withoutOwner === true && !id;
                if (!listed && !unassigned) return false;
              }
              if (hasTag) {
                const ids = (d.tags ?? []).map((t) => t.id);
                if (!(filters.tagIds ?? []).some((id) => ids.includes(id))) return false;
              }
              if (hasSearch) {
                const hay = [d.title, d.contact?.name, d.contact?.email, d.contact?.phone]
                  .filter(Boolean).join(" ").toLowerCase();
                if (!queries.every((q) => hay.includes(q))) return false;
              }
              if (hasValue) {
                const val = Number(d.value) || 0;
                if (vMin !== null && val < vMin) return false;
                if (vMax !== null && val > vMax) return false;
              }
              if (lostReasonSet && !(d.lostReason && lostReasonSet.has(d.lostReason))) {
                return false;
              }
              return true;
            });
            return {
              ...stage,
              deals,
              totalCount: overrideCount ? deals.length : stage.totalCount,
            };
          });

    // Ordenação dos cards dentro de cada coluna.
    //
    // `default` / `created_*` / `interaction_*` → não fazem nada aqui:
    //   - `default` mantém a ordem `position asc` que veio do backend.
    //   - `created_newest` / `created_oldest` JÁ vêm ordenados do
    //     servidor (param `sort=createdAt&direction=...` em `useBoard`).
    //   - `interaction_newest` / `interaction_oldest` JÁ vêm ordenados
    //     do servidor (param `sort=lastInteraction&direction=...`),
    //     cobrindo todos os deals da coluna e não só os 100 carregados.
    //
    // `name_*` continua client-side porque o backend ainda não expõe
    // esse campo como sort do board. Limitação conhecida: ordena só os
    // deals carregados na coluna.
    if (
      sortKey === "default" ||
      sortKey === "created_newest" ||
      sortKey === "created_oldest" ||
      sortKey === "interaction_newest" ||
      sortKey === "interaction_oldest"
    ) {
      return filtered;
    }
    return filtered.map((stage) => {
      const deals = [...stage.deals];
      if (sortKey === "name_az") {
        deals.sort((a, b) => (a.title ?? "").localeCompare(b.title ?? "", "pt-BR"));
      } else if (sortKey === "name_za") {
        deals.sort((a, b) => (b.title ?? "").localeCompare(a.title ?? "", "pt-BR"));
      }
      return { ...stage, deals };
    });
  }, [board, filters, search, sortKey, hasServerBoard]);

  // Filtrar stages por stageGrants do usuário (Permissions v2).
  // stageGrants vazio = todas as fases visíveis (sem restrição).
  const { data: myPerms } = useMyPermissions();
  const stageGrantsFiltered = useMemo(() => {
    const stageGrants = myPerms?.stageGrants ?? [];
    if (stageGrants.length === 0) return filteredBoard;
    return filteredBoard.filter((s) => stageGrants.includes(s.id));
  }, [filteredBoard, myPerms?.stageGrants]);

  // Ganho/Perdido ocultos por padrão; o filtro de Etapas os revela.
  // Menus de mover/drawer seguem com o `board` completo.
  const visibleStages = useMemo(
    () => visibleBoardStages(stageGrantsFiltered, filters),
    [stageGrantsFiltered, filters],
  );
  // Escopo server-side (lote "todos do filtro", exportar) = colunas visíveis.
  const visibleScopeFilters = useMemo(
    () => filtersForVisibleStages(mergedFilters, visibleStages, stageGrantsFiltered),
    [mergedFilters, visibleStages, stageGrantsFiltered],
  );

  const columns: KanbanColumnView[] = useMemo(
    () => toKanbanColumns(visibleStages),
    [visibleStages],
  );

  // "Novo negócio" (D4) entra na 1ª coluna; enquanto o board filtrado carrega,
  // usa a 1ª etapa aberta do funil — o botão não some nem faz o cabeçalho pular.
  const newDealStage = useMemo(() => {
    if (columns[0]) return { id: columns[0].stageId, name: columns[0].title };
    const grants = myPerms?.stageGrants ?? [];
    const s = (boardNormal.data ?? []).find(
      (x) => !x.isWon && !x.isLost && (grants.length === 0 || grants.includes(x.id)),
    );
    return s ? { id: s.id, name: s.name } : null;
  }, [columns, boardNormal.data, myPerms?.stageGrants]);

  // ── Contagem total do board ──────────────────────────────────────
  // Soma os `totalCount` das colunas visíveis para o operador não precisar
  // somar etapa por etapa. Com filtro server-side o backend devolve o total
  // real por etapa (groupBy respeitando o filtro), não só os cards carregados.
  const filteredTotal = useMemo(
    () =>
      visibleStages.reduce(
        (acc, s) => acc + (s.totalCount ?? s.deals.length),
        0,
      ),
    [visibleStages],
  );

  // D4 (resumo do protótipo): abertos e valor em aberto das colunas visíveis.
  // Com o `totalValue` de cada etapa aberta (backend #449), o valor é a soma
  // deles. Sem o campo, só aparece quando todas as etapas abertas estão
  // carregadas por inteiro — uma soma parcial dos cards enganaria.
  const d4OpenSummary = useMemo(() => {
    const open = visibleStages.filter((s) => !s.isWon && !s.isLost);
    const count = open.reduce((acc, s) => acc + (s.totalCount ?? s.deals.length), 0);
    const fromServer = open.every((s) => typeof s.totalValue === "number");
    const complete = open.every((s) => s.deals.length >= (s.totalCount ?? s.deals.length));
    const value = fromServer || complete ? open.reduce((acc, s) => acc + stageTotalValue(s), 0) : null;
    return { count, value };
  }, [visibleStages]);

  // Total do funil SEM filtro. Vem do board não filtrado, que o React Query
  // mantém em cache mesmo enquanto o board filtrado está ativo — por isso não
  // custa requisição extra. `null` quando o usuário abriu a página já com
  // filtro e o board cheio nunca foi carregado.
  const pipelineTotalUnfiltered = useMemo(() => {
    const data = boardNormal.data;
    if (!data) return null;
    const grants = myPerms?.stageGrants ?? [];
    const stages =
      grants.length > 0 ? data.filter((s) => grants.includes(s.id)) : data;
    return stages.reduce((acc, s) => acc + (s.totalCount ?? s.deals.length), 0);
  }, [boardNormal.data, myPerms?.stageGrants]);

  // `mergedFilters` e não `filters` + `rawSearch`: é o recorte que o board de
  // fato pediu ao servidor (busca já com debounce e mínimo de caracteres).
  const isFiltering = !isEmptyFilters(mergedFilters);
  const totalsPending = hasServerBoard
    ? boardFiltered.isPending
    : boardNormal.isPending;
  // "Contando…" só sem total nenhum; com cache, o anterior fica na tela.
  const totalChip = useBoardTotalChip({
    pending: totalsPending,
    total: filteredTotal,
    pipelineId,
    status,
  });

  // Contexto para "selecionar todos que batem no filtro" na edição em massa.
  // Permite editar além dos ~100 cards carregados por coluna: o servidor
  // resolve os IDs a partir do mesmo filtro/visibilidade do board.
  const scopeContext = useMemo<BulkScopeContext | undefined>(() => {
    if (!pipelineId) return undefined;
    const boardForScope = visibleStages;
    const pipelineTotal = filteredTotal;
    // Habilita o escopo "etapa" só quando TODA a seleção está numa única etapa.
    let stage: { id: string; name: string; total: number } | null = null;
    if (selectedIds.size > 0) {
      const stagesWithSel = boardForScope.filter((s) =>
        s.deals.some((d) => selectedIds.has(d.id)),
      );
      if (stagesWithSel.length === 1) {
        const s = stagesWithSel[0];
        stage = { id: s.id, name: s.name, total: s.totalCount ?? s.deals.length };
      }
    }
    return { pipelineId, status, filters: visibleScopeFilters, pipelineTotal, stage };
  }, [
    pipelineId,
    visibleStages,
    selectedIds,
    visibleScopeFilters,
    status,
    filteredTotal,
  ]);

  // Lookup ownerId / tags reais por dealId. O `Deal` (v0) que chega no
  // renderDeal só tem `owner.name`, não o `ownerId` nem `tagIds`. Esse
  // map evita ter que estender o tipo Deal só para isso. Usa o board
  // ORIGINAL pra nao perder lookup de cards filtrados (caso slot
  // precise consultar mesmo escondido).
  const dealById = useMemo(() => {
    const map = new Map<string, BoardDealDto>();
    for (const stage of board) {
      for (const d of stage.deals) map.set(d.id, d);
    }
    return map;
  }, [board]);

  const {
    data: dealDetail,
    isError: dealDetailFailed,
    error: dealDetailError,
    refetch: refetchDealDetail,
  } = useDealDetail(activeDealId);
  // D4: edição rápida do contato aberta pelo lápis do bloco Contato (diálogo controlado).
  // Guarda de qual negócio é: trocar de negócio fecha, como na clássica.
  const [contactEditFor, setContactEditFor] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // Troca de funil/status/ordenação/filtro → colunas expandidas voltam a 10.
  const resetBoardLoadMore = boardLoadMore.reset;
  useEffect(() => {
    resetBoardLoadMore();
  }, [pipelineId, status, sortKey, hasServerBoard, mergedFilters, resetBoardLoadMore]);

  const loadMoreColumns = boardLoadMore.loadMore;
  const handleLoadMoreColumn = useCallback(
    (stageId: string) => void loadMoreColumns([stageId]),
    [loadMoreColumns],
  );

  // O card só usa `stages` para o menu "mover para": identidade estável
  // enquanto só os cards mudam (anexar cards, patch SSE) — o `memo` do
  // card não é derrubado pelo array novo do board.
  const stagesForCards = useStableBoardStages(board);

  // Presença "quem está vendo" (estilo Kommo) — chaveada pelo CUID real do
  // deal, pra ambas as janelas baterem na mesma sala. Só liga depois que
  // `?deal=<número>` virou CUID: com `dealDetail?.id` a troca de queryKey
  // (número → CUID) fazia join/leave/join na mesma abertura.
  const stableDealId = stableDealIdForEffects(activeDealId);
  const dealViewers = useEntityViewers("deal", stableDealId);
  const dealViewersSlot = useMemo(
    () => <DealViewersStack viewers={dealViewers} variant="banner" />,
    [dealViewers],
  );

  // Quando dealDetail carrega via lookup por número sequencial (?deal=102),
  // troca activeDealId para o CUID real (mutations usam CUID). Semeia o
  // cache do CUID com o mesmo detail — evita o 2º GET /deals/:cuid e o
  // detail "sumir" por um render (que duplicava presença e POST /read).
  useEffect(() => {
    if (
      dealDetail?.id &&
      activeDealId &&
      /^\d+$/.test(activeDealId) &&
      dealDetail.id !== activeDealId
    ) {
      queryClient.setQueryData(dealDetailKey(dealDetail.id), dealDetail);
      setActiveDealId(dealDetail.id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealDetail?.id]);

  // URL só com número: após detail (ou legado com CUID), replaceState.
  useEffect(() => {
    const num = (dealDetail as { number?: number } | undefined)?.number;
    if (num == null || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const urlVal = String(num);
    if (url.searchParams.get("deal") === urlVal) return;
    url.searchParams.set("deal", urlVal);
    window.history.replaceState(window.history.state, "", url.toString());
  }, [dealDetail]);

  // Etapa do deal aberto: primeiro o card no board (se já carregou na
  // página da coluna); senão o GET /deals/:id. Deep-link `?deal=54113`
  // com sort/página corta o card fora do board — sem este fallback o
  // dropdown de etapa some e o estágio fica estático.
  const detailStage = (
    dealDetail as { stage?: { id?: string; name?: string; pipeline?: { id?: string } } } | undefined
  )?.stage;
  const activeDealStage = useMemo(() => {
    if (!activeDealId) return undefined;
    const realId = dealDetail?.id ?? activeDealId;
    const onBoard = board.find((s) =>
      s.deals.some((d) => d.id === realId || d.id === activeDealId),
    );
    if (onBoard) return onBoard;
    if (detailStage?.id) return board.find((s) => s.id === detailStage.id);
    return undefined;
  }, [activeDealId, board, dealDetail?.id, detailStage?.id]);
  // D4: não lidas na aba "Conversa": o número que o cartão do funil já traz.
  const activeDealUnread = activeDealStage?.deals.find(
    (d) => d.id === dealDetail?.id || d.id === activeDealId,
  )?.unreadCount;
  const activeDealStageName = activeDealStage?.name ?? detailStage?.name;
  const activeDealStageId = activeDealStage?.id ?? detailStage?.id ?? null;
  const stagePickerDealId = dealDetail?.id ?? (activeDealId && !/^\d+$/.test(activeDealId) ? activeDealId : null);

  // Deep-link pode abrir um deal de outro funil (`?pipeline=1` vs funil real).
  useEffect(() => {
    const pipeId = detailStage?.pipeline?.id;
    if (!pipeId || !pipelineId || pipeId === pipelineId) return;
    setPipelineId(pipeId);
  }, [detailStage?.pipeline?.id, pipelineId, setPipelineId]);

  // Seed otimista a partir do card do board — o painel abre no layout final
  // com nome/telefone/etapa já preenchidos, sem esperar GET /deals/:id.
  const boardDealSeed = useMemo(() => {
    if (!activeDealId) return null;
    return dealById.get(activeDealId) ?? null;
  }, [activeDealId, dealById]);

  // Campos personalizados: mesma fonte do contact-aside (inboxLeadPanelFields + dealInboxPanelFields).
  // Prefer contactId do detail; no loading usa o do card do board.
  const dealContactId =
    dealDetail?.contact?.id ?? boardDealSeed?.contact?.id ?? null;
  const { data: dealContact } = useContactSidebar(dealContactId);

  const dealDetailVm: DealDetail | null = useMemo(() => {
    if (dealDetail) {
      // Contato = pessoa; título do deal ("Negócio …") nunca vira nome de contato.
      const contactName =
        sanitizeContactName(dealDetail.contact?.name) ||
        personNameFromDealTitle(dealDetail.title) ||
        "Sem nome";
      const ownerName = dealDetail.owner?.name?.trim() || "Sem responsavel";
      return {
        id: dealDetail.id,
        title: dealDetail.title ?? null,
        number: (dealDetail as { number?: number }).number ?? null,
        contactId: dealDetail.contact?.id ?? null,
        contactNumber: (dealDetail.contact as { number?: number } | null)?.number ?? null,
        contactChannel: dealDetail.contact?.conversations?.[0]?.channel ?? null,
        name: contactName,
        initials: avatarInitials(contactName),
        avatarColor: avatarColorSlugFromName(contactName),
        phone: dealDetail.contact?.phone ?? undefined,
        email: dealDetail.contact?.email ?? null,
        whatsappUsername:
          (dealDetail.contact as { whatsappUsername?: string | null } | null)?.whatsappUsername ?? null,
        contactSource:
          (dealDetail.contact as { source?: string | null } | null)?.source ?? null,
        value: dealDetail.value ?? null,
        online: undefined,
        stage: activeDealStageName,
        pipelineName:
          (dealDetail as { stage?: { pipeline?: { name?: string } } }).stage?.pipeline?.name ?? null,
        owner: {
          initials: avatarInitials(ownerName),
          name: ownerName,
          avatarColor: avatarColorSlugFromName(ownerName),
        },
        status: (dealDetail as { status?: "OPEN" | "WON" | "LOST" }).status ?? null,
        lostReason:
          (dealDetail as { lostReason?: string | null }).lostReason ?? null,
        tracked: pickTrackedAttribution(dealContact),
        createdAt: dealDetail.createdAt ?? null,
        stageEnteredAt: (dealDetail as { stageEnteredAt?: string | null }).stageEnteredAt ?? null,
      };
    }

    // Enquanto a API não responde: monta VM parcial do card do kanban.
    if (!boardDealSeed) return null;
    const contactName =
      sanitizeContactName(boardDealSeed.contact?.name) ||
      personNameFromDealTitle(boardDealSeed.title) ||
      "Sem nome";
    const ownerName = boardDealSeed.owner?.name?.trim() || "Sem responsavel";
    return {
      id: boardDealSeed.id,
      title: boardDealSeed.title ?? null,
      number: boardDealSeed.number ?? null,
      contactId: boardDealSeed.contact?.id ?? null,
      contactNumber: boardDealSeed.contact?.number ?? null,
      name: contactName,
      initials: avatarInitials(contactName),
      avatarColor: avatarColorSlugFromName(contactName),
      phone: boardDealSeed.contact?.phone ?? undefined,
      email: boardDealSeed.contact?.email ?? null,
      whatsappUsername: null,
      contactSource: null,
      value: boardDealSeed.value ?? null,
      online: undefined,
      stage: activeDealStageName,
      pipelineName: pipelines?.find((p) => p.id === pipelineId)?.name ?? null,
      owner: {
        initials: avatarInitials(ownerName),
        name: ownerName,
        avatarColor: avatarColorSlugFromName(ownerName),
      },
      status: (boardDealSeed.status as "OPEN" | "WON" | "LOST" | undefined) ?? null,
      lostReason: boardDealSeed.lostReason ?? null,
      tracked: pickTrackedAttribution(dealContact),
    };
  }, [dealDetail, boardDealSeed, activeDealStageName, pipelines, pipelineId, dealContact]);

  // Negócio SEM contato vinculado: cria um contato com o telefone/email
  // digitado e vincula ao deal (o painel chama isso via customSave do
  // editor inline). Lança o erro de volta pro editor não fechar em falha.
  const handleCreateContactForField = useCallback(
    async (field: "phone" | "email", value: string) => {
      if (!activeDealId) return;
      const v = value.trim();
      if (!v) return;
      try {
        // Nunca gravar "Negócio …" como nome do contato — só o nome da pessoa.
        const name =
          personNameFromDealTitle(dealDetail?.title) ||
          (field === "email" ? "Novo contato" : v);
        const contact = await createContact({
          name,
          ...(field === "phone" ? { phone: v } : { email: v }),
        });
        await updateDeal(activeDealId, { contactId: contact.id });
        queryClient.invalidateQueries({ queryKey: dealDetailKey(activeDealId) });
        queryClient.invalidateQueries({ queryKey: ["pipeline-board"], exact: false });
        queryClient.invalidateQueries({ queryKey: ["contact-sidebar", contact.id] });
        toast.success("Contato criado e vinculado ao negócio.");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Erro ao criar contato.");
        throw e;
      }
    },
    [activeDealId, dealDetail?.title, queryClient],
  );

  // ── Conversa real ligada ao deal ────────────────────────────────
  // Escolhe o ticket ATIVO do contato; so cai na primeira da lista (a mais
  // recente por updatedAt, ja ordenada pelo backend em getDealById) quando
  // todos estao encerrados. A preferencia explicita e necessaria porque
  // `updatedAt` nao mede atividade de mensagem: o `updateMany` que propaga o
  // dono do negocio carimba o mesmo timestamp em todos os tickets, entao a
  // ordem sozinha ja abriu ticket encerrado enquanto o cliente respondia no
  // aberto. O banco garante no maximo um nao-RESOLVED por (org, contato,
  // canal) — indice unico parcial `conversations_active_contact_channel`.
  // Quando o deal nao tem contato vinculado ou nao ha conversa, o binding
  // retorna nodes de "vazio".
  const dealConversations =
    (dealDetail?.contact as
      | {
          conversations?: {
            id: string;
            status?: string | null;
            closedAt?: string | null;
            number?: number | null;
            channel?: string | null;
            lastInboundAt?: string | null;
            assignedTo?: { id: string; name?: string | null } | null;
            departmentId?: string | null;
            department?: {
              id: string;
              name?: string | null;
              requireTabulationOnClose?: boolean;
            } | null;
          }[];
        }
      | null
      | undefined
    )?.conversations ?? [];
  const dealConversation =
    dealConversations.find((c) => c.status !== "RESOLVED") ??
    dealConversations[0] ??
    null;
  const dealConversationId = dealConversation?.id ?? null;
  const dealConversationDepartmentId =
    dealConversation?.departmentId ??
    dealConversation?.department?.id ??
    null;
  const dealConversationRequiresTabulation =
    !!dealConversation?.department?.requireTabulationOnClose;
  const dealContactName =
    sanitizeContactName(dealDetail?.contact?.name) ||
    personNameFromDealTitle(dealDetail?.title) ||
    "Contato";
  const dealChatBindingParams = {
    conversationId: dealConversationId,
    contactId: dealContactId,
    dealId: activeDealId,
  };

  // Reabrir/encerrar pelo chat: o ticket ativo muda no GET do negócio.
  function refreshActiveDealDetail() {
    if (activeDealId) {
      queryClient.invalidateQueries({ queryKey: dealDetailKey(activeDealId) });
    }
  }

  // Marcar como lida ao abrir (POST /read + zerar o contador dos cards do
  // contato no board) é do ConversationChatHost — uma vez por conversa,
  // sem repetir quando o deal troca de número para CUID.

  const boardQuery = hasServerBoard ? boardFiltered : boardNormal;
  const pipelinesEmpty = Array.isArray(pipelines) && pipelines.length === 0;
  // Sem pipelineId a query do board fica disabled. Não esconder o chrome —
  // header fica visível; o loader fica só no body. Timeout/erro soltam o
  // spinner (query idle/`refetchOnMount: false` não tem isError).
  const pipelinesPending =
    sessionStatus === "loading" ||
    (canFetch && !pipelineId && !pipelinesEmpty && !pipelinesQuery.isError);
  const pipelinesStuck = useStuckTimeout(pipelinesPending);
  const waitingForPipeline = pipelinesPending && !pipelinesStuck;

  const boardPending =
    !!pipelineId && columns.length === 0 && !boardQuery.isError && !boardQuery.data;
  const boardStuck = useStuckTimeout(boardPending);
  // D4: filtro ou busca sem nenhum negócio → um aviso com "Limpar filtros" no lugar das colunas.
  const noResultsD4 =
    d4Ui &&
    boardHasNoResults({
      filtering: isFiltering,
      pending: totalsPending,
      failed: boardQuery.isError,
      columnCount: columns.length,
      total: filteredTotal,
    });
  const waitingForBoard = boardPending && !boardStuck;

  const boardIdleUnfetched =
    !boardQuery.data &&
    boardQuery.fetchStatus === "idle" &&
    !boardQuery.isFetched &&
    !boardQuery.isError;

  useLayoutEffect(() => {
    if (!pipelineId || !canFetch || !filtersHydrated) return;
    if (boardIdleUnfetched) void boardQuery.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipelineId, canFetch, filtersHydrated, boardIdleUnfetched]);

  function handleDragEnd(result: DropResult) {
    const { source, destination, draggableId } = result;
    if (!destination) return;
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return;
    }
    requestMove({
      dealId: draggableId,
      fromStageId: source.droppableId,
      toStageId: destination.droppableId,
      toIndex: destination.index,
    });
  }

  // "+" da barra de baixo da nova interface (Criar → Negócio): abre o mesmo
  // formulário de "Novo negócio", na primeira etapa do funil.
  const firstColumn = columns[0];
  useCreateIntent(
    "negocio",
    () => {
      if (firstColumn) setAddStage({ id: firstColumn.stageId, name: firstColumn.title });
    },
    Boolean(firstColumn),
  );

  // D4: resumo do funil em pílula (protótipo, pipeSub); com filtro, tingida e "N de M negócios".
  const summaryItems: React.ReactNode[] = [];
  if (d4Ui) {
    if (totalChip.counting) summaryItems.push("Contando…");
    else if (isFiltering && !totalsPending && pipelineTotalUnfiltered != null && pipelineTotalUnfiltered !== filteredTotal) {
      summaryItems.push(
        <>
          <strong>{filteredTotal.toLocaleString("pt-BR")}</strong> de {pipelineTotalUnfiltered.toLocaleString("pt-BR")}{" "}
          {pipelineTotalUnfiltered === 1 ? "negócio" : "negócios"}
        </>,
      );
      if (d4OpenSummary.value != null) summaryItems.push(<><strong>{formatBrlD4(d4OpenSummary.value)}</strong> no filtro</>);
    } else {
      const n = totalsPending && totalChip.value != null ? totalChip.value : filteredTotal;
      const { count: open, value } = d4OpenSummary;
      summaryItems.push(<><strong>{n.toLocaleString("pt-BR")}</strong> {n === 1 ? "negócio" : "negócios"}</>);
      if (!totalsPending) summaryItems.push(<><strong>{open.toLocaleString("pt-BR")}</strong> {open === 1 ? "aberto" : "abertos"}</>);
      if (!totalsPending && open > 0 && value != null) summaryItems.push(<><strong>{formatBrlD4(value)}</strong> em aberto</>);
    }
  }
  const summaryD4 = d4Ui ? { items: summaryItems, filtered: isFiltering } : undefined;

  // D4: a tela é o único <main> — o quadro e a página do negócio (que abre
  // por cima) ficam dentro dele. A interface atual segue com <div>.
  const KanbanRoot = d4Ui ? "main" : "div";
  return (
    <KanbanRoot className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 p-4" style={{ gridTemplateRows: "1fr" }}>
      {navRail ?? <NavRailSpacer />}
      <div
        ref={boardWrapperRef}
        className="flex h-full min-h-0 min-w-0 flex-col gap-3 overflow-clip"
      >
        <PipelineHeader
          tabsOverride={<></>}
          activeView="kanban"
          summary={summaryD4}
          // Só a nova interface mostra o botão; na atual, "Novo" segue no menu.
          onNewDeal={newDealStage ? () => setAddStage(newDealStage) : undefined}
          onViewChange={(view) => {
            writePipelineViewPreference(view);
            if (view === "kanban") return;
            router.push(
              view === "list" && listHref
                ? listHref
                : pathForPipelineView(view),
            );
          }}
          titleAccessory={
            d4Ui ? (
              <PipelineSwitcher
                variant="d4"
                selectedId={pipelineId}
                onChange={(id) => setPipelineId(id)}
              />
            ) : (
            <div className="flex items-center gap-2">
              <PipelineSwitcher
                variant="icon"
                selectedId={pipelineId}
                onChange={(id) => setPipelineId(id)}
              />
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-display text-[11.5px] font-bold",
                  isFiltering
                    ? "border-[var(--brand-primary)]/30 bg-[var(--color-primary-soft)] text-[var(--brand-primary)]"
                    : "border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-[var(--text-secondary)]",
                )}
                aria-live="polite"
              >
                {totalChip.counting ? (
                  "Contando…"
                ) : totalsPending && totalChip.value != null ? (
                  <>
                    <CountUpNumber value={totalChip.value} className="tabular-nums" />
                    {totalChip.value === 1 ? "negócio" : "negócios"}
                  </>
                ) : isFiltering &&
                  pipelineTotalUnfiltered != null &&
                  pipelineTotalUnfiltered !== filteredTotal ? (
                  <>
                    <CountUpNumber value={filteredTotal} className="tabular-nums" />
                    <span className="font-semibold opacity-70">
                      de {pipelineTotalUnfiltered.toLocaleString("pt-BR")}
                    </span>
                    negócios
                  </>
                ) : (
                  <>
                    <CountUpNumber value={filteredTotal} className="tabular-nums" />
                    {filteredTotal === 1 ? "negócio" : "negócios"}
                  </>
                )}
              </span>
            </div>
            )
          }
          searchSlot={
            <PipelineSearchFilterBar
              search={search}
              onSearch={setSearch}
              filters={filters}
              onApplyFilters={setFilters}
              onClearFilters={clearFilters}
              options={filterOptions}
              optionsLoading={filterOptionsLoading}
              sortKey={sortKey}
              onSortKeyChange={(k) => setSortKey(k)}
              pipelineId={pipelineId}
              boardStages
              matchCount={totalsPending ? null : filteredTotal}
              onFilterPanelOpenChange={setFilterPanelOpen}
              onPickDeal={(deal) => {
                const dest = deal.stage?.pipelineId;
                if (dest && dest !== pipelineId) setPipelineId(dest);
                setActiveDeal(deal.id, deal.number);
              }}
            />
          }
          period={<PipelinePeriodCalendar filters={filters} onPatch={patchFilters} />}
          tools={
            d4Ui ? (
              <>
                <SavedFiltersButtonD4
                  filters={filters}
                  onApply={setFilters}
                  currentUserId={(session?.user as { id?: string } | undefined)?.id}
                />
                {/* no computador fica no ⋯: só o Kanban tem, e as três visões têm o mesmo cabeçalho */}
                {phoneBar ? <CardFieldsButtonD4 off={cardFields.off} onChange={cardFields.setOff} /> : null}
              </>
            ) : undefined
          }
          menuSlot={
            d4Ui ? (
              <D4Tip label="Mais ações do pipeline">
              <button
                ref={kebabBtnRef}
                type="button"
                data-pipeline-kebab-trigger=""
                data-tour="pipeline-actions"
                onClick={() => setKebabOpen((v) => !v)}
                aria-label="Mais ações do pipeline"
                aria-haspopup="menu"
                aria-expanded={kebabOpen}
                className="d4-btn d4-pipe-more"
              >
                <IconDots aria-hidden />
              </button>
              </D4Tip>
            ) : (
            <div className="flex items-center gap-2">
              <PageTourButton tourId="pipeline" />
              <TooltipGlass label="Ordenar, importar e exportar" side="bottom">
                <button
                  ref={kebabBtnRef}
                  type="button"
                  data-pipeline-kebab-trigger=""
                  data-tour="pipeline-actions"
                  onClick={() => setKebabOpen((v) => !v)}
                  aria-label="Ações do pipeline"
                  aria-expanded={kebabOpen}
                  className={cn(
                    pageActionsMenuTriggerClass,
                    kebabOpen && "ring-2 ring-primary/35 brightness-95",
                  )}
                >
                  <IconMenu2 size={18} stroke={2.2} />
                </button>
              </TooltipGlass>
            </div>
            )
          }
        />
        {/* Portal do menu ancorado no botão do header — irmão, não filho do slot. */}
        <PipelineKebabMenu
          open={kebabOpen}
          anchorRef={kebabBtnRef}
          onNewDeal={
            columns.length > 0
              ? () => {
                  setAddStage({ id: columns[0].stageId, name: columns[0].title });
                  setKebabOpen(false);
                }
              : undefined
          }
          onImport={() => { setImportExportOpen("import"); setKebabOpen(false); }}
          onExport={() => { setImportExportOpen("export"); setKebabOpen(false); }}
          onChannels={() => { setChannelsModalOpen(true); setKebabOpen(false); }}
          onSettings={() => { router.push("/settings/pipeline"); setKebabOpen(false); }}
          selectionMode={selectionMode}
          onToggleSelectionMode={() => {
            setSelectionMode((v) => {
              const next = !v;
              if (!next) {
                setSelectedIds(new Set());
                setFullySelectedStageIds(new Set());
              }
              return next;
            });
            setKebabOpen(false);
          }}
          onClose={() => setKebabOpen(false)}
          cardFieldsOff={cardFields.off.length}
          onCardFields={d4Ui && !phoneBar ? () => { setKebabOpen(false); setCardFieldsOpen(true); } : undefined}
          onTour={
            d4Ui
              ? () => {
                  setKebabOpen(false);
                  window.setTimeout(() => startPageTour("pipeline"), 60);
                }
              : undefined
          }
        />

        {d4Ui && !phoneBar ? (
          <CardFieldsPopoverD4
            open={cardFieldsOpen}
            onClose={() => setCardFieldsOpen(false)}
            anchor={kebabBtnRef}
            off={cardFields.off}
            onChange={cardFields.setOff}
          />
        ) : null}

        {!activeDealId && (waitingForPipeline || waitingForBoard) ? (
          <AppLoading variant="inline" className="min-h-0 flex-1" />
        ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div
            ref={boardRef}
            data-tour="pipeline-kanban"
            data-d4-kc-off={d4Ui && cardFields.off.length ? cardFields.off.join(" ") : undefined}
            className={cn("kanban-board-hscroll flex min-h-0 min-w-0 flex-1 gap-3.5 overflow-x-auto overflow-y-hidden", d4Ui && "d4-board")}
          >
            {noResultsD4 ? (
              <BoardNoResultsD4
                onClear={() => {
                  clearFilters();
                  setSearch("");
                }}
              />
            ) : null}
            {(noResultsD4 ? [] : columns).map((col) => {
              // Etapa do board que está na tela (paginado ou filtrado): o
              // restante sai do total do servidor, não da lista carregada.
              const columnMore = boardColumnLoadMore(
                board.find((s) => s.id === col.stageId),
              );
              return (
              <DroppableColumn
                key={col.stageId}
                column={col}
                onDealClick={(id) => {
                  const raw = dealById.get(id);
                  setActiveDeal(id, raw?.number ?? null);
                }}
                dealById={dealById}
                pipelineId={pipelineId}
                statusFilter={status}
                stages={stagesForCards}
                selectedIds={selectedIds}
                selectionMode={selectionMode}
                fullySelected={fullySelectedStageIds.has(col.stageId)}
                selectingAll={selectingStageId === col.stageId}
                onToggleSelect={toggleSelect}
                onToggleSelectAllInColumn={() => void toggleSelectAllInStage(col.stageId)}
                onRequestMove={requestMove}
                onAddDeal={() =>
                  setAddStage({ id: col.stageId, name: col.title })
                }
                canChangeStage={canChangeStage}
                loadMore={
                  columnMore
                    ? {
                        remaining: columnMore.remaining,
                        loading: boardLoadMore.loadingStageIds.has(col.stageId),
                        onClick: () => handleLoadMoreColumn(col.stageId),
                      }
                    : undefined
                }
              />
              );
            })}
            {columns.length === 0 ? (
              d4Ui ? (
                <BoardStateD4
                  loading={!canFetch || totalsPending || pipelinesPending || boardPending}
                  pipelinesFailed={pipelinesQuery.isError}
                  boardFailed={boardQuery.isError && !boardQuery.data}
                  denied={isDeniedError(pipelinesQuery.error) || isDeniedError(boardQuery.error)}
                  onRetry={() => {
                    if (pipelinesQuery.isError) void pipelinesQuery.refetch();
                    else void boardQuery.refetch();
                  }}
                />
              ) : (
                <EmptyBoard canFetch={canFetch} loading={totalsPending} />
              )
            ) : null}
          </div>
          {/* ScrollMap horizontal: só desktop — no mobile a barra inferior atrapalha.
              Nova interface: como no protótipo (.smap), também no celular, logo
              acima da barra de baixo, e sem o mapa vertical. */}
          <ScrollMap
            boardRef={boardRef}
            columnCount={noResultsD4 ? 0 : columns.length}
            className={d4Ui ? "d4-smap" : "max-md:hidden"}
          />
          {d4Ui ? null : <ScrollMapVertical boardRef={boardRef} columnCount={columns.length} />}
          </div>{/* fim relative wrapper */}
        </DragDropContext>
        )}
      </div>

      {importExportOpen && (
        <ImportExportModal
          activeTab={importExportOpen}
          onClose={() => setImportExportOpen(null)}
          bump={bump}
          exportScope={{
            pipelineId,
            filters: visibleScopeFilters,
            status,
            filteredTotal,
            pipelineTotal: pipelineTotalUnfiltered,
          }}
        />
      )}

      {channelsModalOpen && pipelineId && (
        <PipelineChannelsModal
          pipelineId={pipelineId}
          pipelineName={pipelines?.find((p) => p.id === pipelineId)?.name}
          open={channelsModalOpen}
          onClose={() => setChannelsModalOpen(false)}
        />
      )}

      <DealChatBindingHost {...dealChatBindingParams}>
        {({
          effectiveConversationId,
          ensuring,
          pinnedNote,
          connection: dealConnection,
        }) => (
          <>
      <DealDetailPanel
        isOpen={!!activeDealId}
        onClose={() => setActiveDeal(null)}
        deal={dealDetailVm ?? undefined}
        unreadCount={d4Ui ? activeDealUnread : undefined}
        loadError={
          d4Ui && activeDealId && !dealDetailVm && dealDetailFailed
            ? {
                notFound: dealDetailError instanceof ApiError && dealDetailError.status === 404,
                onRetry: () => void refetchDealDetail(),
              }
            : null
        }
        siblingDeals={(dealContact?.deals ?? []).map((item) => ({
          id: item.id,
          number: (item as { number?: number | null }).number ?? null,
          title: item.title,
          stageName: item.stageName ?? null,
          stageColor: (item as { stageColor?: string | null }).stageColor ?? null,
          pipelineName: (item as { pipelineName?: string | null }).pipelineName ?? null,
          status: item.status ?? null,
        }))}
        onSelectDeal={(id, number) => setActiveDeal(id, number ?? null)}
        chatSlot={
          ensuring ? (
            <ConversationThreadSkeleton />
          ) : effectiveConversationId && dealContactId ? (
            <ConversationChatHost
              key={effectiveConversationId}
              conversationId={effectiveConversationId}
              conversation={
                dealConversation?.id === effectiveConversationId
                  ? {
                      status: dealConversation.status ?? null,
                      number: dealConversation.number ?? null,
                      closedAt: dealConversation.closedAt ?? null,
                      lastInboundAt: dealConversation.lastInboundAt ?? null,
                      assignedToId: dealConversation.assignedTo?.id ?? null,
                      assignedToName: dealConversation.assignedTo?.name ?? null,
                    }
                  : { status: "OPEN" }
              }
              contact={{
                id: dealContactId,
                name: dealContactName,
                phone: dealDetailVm?.phone ?? null,
                channel: dealConversation?.channel ?? null,
              }}
              dealId={dealDetail?.id ?? activeDealId}
              pipelineId={pipelineId}
              departmentId={dealConversationDepartmentId}
              requireTabulationOnClose={dealConversationRequiresTabulation}
              showTabs={false}
              d4={d4Ui}
              d4HeadInline
              headerActionsSlot={
                <>
                  {/* Quem mais está neste negócio — ao lado do botão de ligação. */}
                  {dealViewersSlot}
                  <WhatsappCallChip
                    conversationId={effectiveConversationId}
                    channel={
                      dealConversation?.id === effectiveConversationId
                        ? (dealConversation.channel ?? null)
                        : null
                    }
                    contactName={dealContactName}
                    variant="cta"
                    onlyWhenGranted
                  />
                </>
              }
              onConversationReopened={refreshActiveDealDetail}
              onResolved={refreshActiveDealDetail}
            />
          ) : (
            <DealChatEmptyState contactName={!dealContactId ? null : dealContactName === "Contato" ? "o contato" : dealContactName} />
          )
        }
        stageRibbonSlot={
          stagePickerDealId && activeDealStageId ? (
            <div className="flex items-center gap-1">
              {board.map((s, idx) => {
                const currentIdx = board.findIndex(
                  (b) => b.id === activeDealStageId,
                );
                const done = idx < currentIdx;
                const active = s.id === activeDealStageId;
                return (
                  <span
                    key={s.id}
                    className="flex-1 truncate rounded-full border px-2 py-1.5 font-display text-[10px] font-bold uppercase tracking-[0.06em]"
                    style={
                      active
                        ? {
                            background: "var(--brand-primary)",
                            color: "#fff",
                            borderColor: "var(--brand-primary-dark)",
                            boxShadow: "0 4px 12px rgba(91,111,245,0.35)",
                          }
                        : done
                          ? {
                              background: "var(--color-success-bg)",
                              color: "var(--color-success-text)",
                              borderColor: "rgba(16,185,129,0.25)",
                            }
                          : {
                              background: "var(--glass-bg)",
                              color: "var(--text-muted)",
                              borderColor: "var(--glass-border)",
                            }
                    }
                  >
                    {s.name}
                  </span>
                );
              })}
            </div>
          ) : undefined
        }
        stageDropdownSlot={
          stagePickerDealId && activeDealStageId ? (
            <StagePicker
              dealId={stagePickerDealId}
              currentStageId={activeDealStageId}
              pipelineId={pipelineId}
              statusFilter={status}
              onRequestMove={requestMove}
            >
              {({ onSelectStage, isPending, canMove }) =>
                d4Ui ? (
                  <DealStageD4
                    stages={board}
                    currentStageId={activeDealStageId}
                    currentPipelineId={pipelineId}
                    isPending={isPending}
                    canMove={canMove}
                    onSelect={onSelectStage}
                    openRequest={panelStageRequest}
                    stageEnteredAt={dealDetailVm?.stageEnteredAt}
                  />
                ) : (
                  <StageDropdown
                    stages={board}
                    currentStageId={activeDealStageId}
                    currentPipelineId={pipelineId}
                    isPending={isPending}
                    canMove={canMove}
                    onSelect={onSelectStage}
                  />
                )
              }
            </StagePicker>
          ) : undefined
        }
        funnelSegments={board.map((s) => ({
          id: s.id,
          name: s.name,
          color: s.color ?? "var(--brand-primary)",
          position: s.position,
          isWon: s.isWon,
          isLost: s.isLost,
          winProbability: s.winProbability,
        }))}
        winButtonSlot={
          activeDealId ? (
            <WinButton
              dealId={activeDealId}
              currentStatus={dealDetail?.status ?? "OPEN"}
              pipelineId={pipelineId}
              statusFilter={status}
              trigger={
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-display text-xs font-semibold text-white transition-transform hover:-translate-y-0.5"
                  style={{
                    background:
                      dealDetail?.status === "WON"
                        ? "var(--text-muted)"
                        : "var(--color-success)",
                    boxShadow: "0 4px 14px rgba(16,185,129,0.30)",
                  }}
                >
                  <IconTrophy size={14} />
                  {dealDetail?.status === "WON" ? "Reabrir" : "Ganhar"}
                </span>
              }
            />
          ) : undefined
        }
        contactEditSlot={
          activeDealId && dealContactId ? (
            d4Ui ? (
              <>
                <D4FichaButton label="Editar contato" onClick={() => setContactEditFor(activeDealId)}>
                  <IconPencil aria-hidden />
                </D4FichaButton>
                <ContactEditDialog
                  contactId={dealContactId}
                  open={contactEditFor === activeDealId}
                  onOpenChange={(open) => setContactEditFor(open ? activeDealId : null)}
                  initial={{
                    name: dealDetail?.contact?.name ?? "",
                    email: dealDetail?.contact?.email ?? null,
                    phone: dealDetail?.contact?.phone ?? null,
                  }}
                  onSaved={() => {
                    queryClient.invalidateQueries({ queryKey: dealDetailKey(activeDealId) });
                    queryClient.invalidateQueries({ queryKey: ["pipeline-board"], exact: false });
                  }}
                />
              </>
            ) : (
            <ContactEditDialog
              contactId={dealContactId}
              initial={{
                name: dealDetail?.contact?.name ?? "",
                email: dealDetail?.contact?.email ?? null,
                phone: dealDetail?.contact?.phone ?? null,
              }}
              onSaved={() => {
                queryClient.invalidateQueries({ queryKey: dealDetailKey(activeDealId) });
                queryClient.invalidateQueries({ queryKey: ["pipeline-board"], exact: false });
              }}
            />
            )
          ) : undefined
        }
        deleteSlot={undefined}
        moreActionsSlot={
          activeDealId ? (
            <PanelMoreActions
              dealId={activeDealId}
              currentStatus={dealDetail?.status ?? "OPEN"}
              pipelineId={pipelineId}
              statusFilter={status}
              dealTitle={dealDetail?.title ?? null}
              lossSummary={dealSummary(dealDetail)}
              onDeleted={() => setActiveDeal(null)}
              onMoveStage={
                canChangeStage && stagePickerDealId && activeDealStageId
                  ? () => setPanelStageRequest((n) => n + 1)
                  : undefined
              }
              onChangeOwner={
                canTransferOwner || (canEditDeal && !dealDetail?.owner?.id)
                  ? () => setPanelOwnerRequest((n) => n + 1)
                  : undefined
              }
            />
          ) : undefined
        }
        ownerSlot={
          activeDealId ? (
            <AssigneePopover
              dealId={activeDealId}
              currentOwnerId={dealDetail?.owner?.id ?? null}
              currentOwnerName={dealDetail?.owner?.name ?? null}
              pipelineId={pipelineId}
              statusFilter={status}
              openRequest={d4Ui ? panelOwnerRequest : undefined}
              trigger={
                d4Ui ? (
                  dealDetail?.owner?.name ? (
                    <D4OwnerPill
                      trigger
                      name={ownerLabel(dealDetail.owner.name, dealDetail.owner.type) || dealDetail.owner.name}
                      imageUrl={dealDetail.owner.avatarUrl ?? null}
                    />
                  ) : (
                    <D4OwnerEmptyPill />
                  )
                ) : dealDetail?.owner?.name ? (
                  // Responsável (agente) no header do aside: mesmo padrão do
                  // card do kanban — UserAvatar (gradiente/foto/iniciais) + nome.
                  <span
                    className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] py-px pl-px pr-2 transition-colors hover:border-[var(--brand-primary)]/40 hover:bg-[var(--glass-bg-base)]"
                    title={dealDetail.owner.name}
                  >
                    <UserAvatar
                      name={dealDetail.owner.name}
                      imageUrl={dealDetail.owner.avatarUrl ?? null}
                      size={22}
                    />
                    <span className="min-w-0 truncate font-display text-[11px] font-semibold text-[var(--text-secondary)]">
                      {dealDetail.owner.name}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex cursor-pointer items-center rounded-full px-2.5 py-1 font-display text-[11px] font-semibold transition-opacity hover:opacity-75">
                    + Responsável
                  </span>
                )
              }
            />
          ) : undefined
        }
        // sourceSlot removido (DD5): antes tentava persistir Deal.source,
        // mas esse campo nao existe no schema (backend silenciosamente
        // ignorava o PUT). A row "Origem" foi movida pro cabecalho fixo
        // do DealDetailPanel usando Contact.source nativo via
        // InlineNativeEditor.
        customFieldsSlot={(() => {
          // Contact fields: filtrados por showInInboxLeadPanel (inalterado).
          // Deal fields: agora usa dealPanelFields do deal detail (filtrados por
          // showInDealPanel) para separar as configurações de visibilidade do inbox.
          const contactFields = dealContact?.inboxLeadPanelFields ?? [];
          const dealPanelFields = (dealDetail as { dealPanelFields?: import("@/features/pipeline-v2/api/deals").DealPanelField[] } | null)?.dealPanelFields ?? [];
          const seen = new Set<string>();
          type CFEntry = { fieldId: string; label?: string; name?: string; value: string | null; type: string; options?: string[]; highlightRules?: unknown[] | null; highlight?: { severity: string; label: string } | null; _et: "contact" | "deal"; _eid: string };
          const tagged: CFEntry[] = [
            ...contactFields.map((f) => ({ ...f, _et: "contact" as const, _eid: dealContactId ?? "" })),
            ...dealPanelFields.map((f) => ({ ...f, _et: "deal" as const, _eid: activeDealId ?? "" })),
          ];
          return tagged
            .filter((f) => {
              if (seen.has(f.fieldId)) return false;
              seen.add(f.fieldId);
              return true;
            })
            .map((f) => ({
              fieldId: f.fieldId,
              label: f.label || f.name || f.fieldId,
              value: f.value,
              type: f.type,
              options: f.options ?? [],
              entityType: f._et,
              entityId: f._eid,
              highlightRules: f.highlightRules ?? null,
              highlight: f.highlight ?? null,
              // Obrigatório: só quando a API devolver (ponto de backend).
              required: (f as { required?: boolean }).required === true,
            }));
        })()}
        connection={dealConnection}
        tabContentOverride={{
          keeps: <KeepPeekPanel />,
          ...(activeDealId
            ? {
                notas: (
                  <DealNotesTab
                    dealId={activeDealId}
                    notes={dealDetail?.notes ?? null}
                    pipelineId={pipelineId}
                    statusFilter={status}
                    pinnedNote={pinnedNote}
                    dealTitle={dealDetail?.title}
                  />
                ),
                timeline: <DealTimelineTab dealId={activeDealId} />,
                atividades: (
                  <div className="flex-1 overflow-auto">
                    <ActivitiesPanel
                      dealId={activeDealId}
                      contactId={dealContactId}
                      contactName={dealDetail?.contact?.name ?? null}
                      dealTitle={dealDetail?.title ?? null}
                    />
                  </div>
                ),
                chamadas: (
                  <div className="flex-1 overflow-auto p-4">
                    <CallHistoryList
                      embedded
                      contactId={dealContactId ?? undefined}
                    />
                  </div>
                ),
              }
            : {}),
        }}
        productsSlot={
          activeDealId ? (
            <div className={cn("flex flex-col", d4Ui ? "gap-3.5" : "gap-3")}>
              <DealProductsSection dealId={activeDealId} compact />
              <DealQuotasSection dealId={activeDealId} />
              <DealCompaniesSection dealId={activeDealId} />
            </div>
          ) : null
        }
        onCreateContactForField={handleCreateContactForField}
        tagsSlot={
          activeDealId ? (() => {
            const allTags = dealDetail?.tags ?? [];
            // D4: mesma peça da ficha do contato (até 2 etiquetas, "+N" e o botão que abre a lista).
            if (d4Ui) return <DealTagsD4 board dealId={activeDealId} currentTags={allTags} />;
            // Sem chip "+N": as demais tags aparecem em "Selecionadas",
            // dentro do popover de gerenciar tags.
            const MAX_VISIBLE = 2;
            const visibleTags = allTags.slice(0, MAX_VISIBLE);
            return (
              // "+" ancorado no canto direito (ml-auto): as chips ficam com
              // toda a largura restante da linha antes de truncar.
              <div className="flex w-full min-w-0 flex-nowrap items-center gap-1.5">
                {visibleTags.map((t) => (
                  <TooltipGlass key={t.id} label={t.name} side="top">
                    <TagChip
                      name={t.name}
                      color={t.color}
                      className="max-w-[9.5rem] min-w-0 shrink"
                    />
                  </TooltipGlass>
                ))}
                <span className="ml-auto shrink-0 pl-1">
                  <TagsPopover
                    dealId={activeDealId}
                    currentTags={allTags}
                    pipelineId={pipelineId}
                    statusFilter={status}
                    trigger={
                      <span className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-dashed border-white/35 px-2.5 py-0.5 font-display text-[11px] font-semibold text-white/70 transition-colors hover:border-white hover:text-white">
                        <IconPlus size={10} />
                        {allTags.length === 0 ? "Adicionar" : ""}
                      </span>
                    }
                  />
                </span>
              </div>
            );
          })() : undefined
        }
        contactFieldConfigSlot={
          <RequirePermission permission="settings:custom_fields">
            <FieldConfigPanel entities={["contact"]} context="deal_panel_v2" />
          </RequirePermission>
        }
        dealFieldConfigSlot={
          <RequirePermission permission="settings:custom_fields">
            <FieldConfigPanel entities={["deal"]} context="deal_panel_v2" />
          </RequirePermission>
        }
        contactTagsSlot={
          // DD9: tags do contato (Contact.tags) ao lado de Telefone/Email
          // no FieldCard "Dados de Contato". Separado de tagsSlot (Deal.tags
          // — fica no header da sidebar). dealDetail.contact.tags ja vem
          // serializado no detailInclude do backend.
          dealDetailVm?.contactId ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {(dealDetail?.contact?.tags ?? []).map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 font-display text-[10.5px] font-semibold"
                  style={{
                    background: `${t.color ?? "#5b6ff5"}22`,
                    color: t.color ?? "var(--brand-primary)",
                    border: `1px solid ${t.color ?? "#5b6ff5"}44`,
                  }}
                >
                  {t.name}
                </span>
              ))}
              <ContactTagsPopover
                contactId={dealDetailVm.contactId}
                currentTags={dealDetail?.contact?.tags ?? []}
                triggerVariant="icon"
              />
            </div>
          ) : null
        }
      />
          </>
        )}
      </DealChatBindingHost>

      <AddDealDialog
        open={!!addStage}
        onOpenChange={(o) => {
          if (!o) setAddStage(null);
        }}
        stages={board.map((s) => ({ id: s.id, name: s.name }))}
        defaultStageId={addStage?.id ?? null}
        pipelineId={pipelineId}
        statusFilter={status}
      />

      {/* Tabulação do motivo da perda — abre sempre que um deal vai
          para o estágio Perdido (drag, menu do card ou drawer). */}
      <LossReasonDialog
        open={!!pendingLostMove && !!lossMetaQuery.data?.lossReasonRequired}
        onOpenChange={(o) => {
          if (!o) setPendingLostMove(null);
        }}
        pipelineId={pipelineId}
        // NÃO usar `moveDeal.isPending` aqui: é a mesma mutation usada na
        // reabertura do lead, então um move anterior ainda em voo deixava o
        // "Confirmar perda" desabilitado mesmo com o motivo já selecionado.
        // O diálogo fecha no onConfirm, então não há risco de duplo submit.
        title="Mover para Perdido"
        description="Informe o motivo da perda para concluir a movimentação."
        // Resumo do negócio no topo da janela (só a nova interface mostra).
        summary={lostDealSummary(board, pendingLostMove?.dealId)}
        onConfirm={(reason) => {
          if (!pendingLostMove) return;
          commitMove({ ...pendingLostMove, lostReason: reason });
          setPendingLostMove(null);
        }}
      />

      {stageUndo &&
        typeof document !== "undefined" &&
        createPortal(
          <StageUndoToast
            key={stageUndo.key}
            title={stageUndo.title}
            stageName={stageUndo.stageName}
            onUndo={undoStageMove}
            onDismiss={() =>
              setStageUndo((current) => (current?.key === stageUndo.key ? null : current))
            }
          />,
          document.body,
        )}

      {pipelineId ? (
        <BulkActionsBar
          selectedCount={selectedIds.size}
          selectedIds={selectedIds}
          onClear={clearSelection}
          pipelineId={pipelineId}
          stages={moveStages.map((s) => ({
            id: s.id,
            name: s.name,
            color: s.color ?? undefined,
            isLost: s.isLost,
          }))}
          users={teamUsers.map((u) => ({
            id: u.id,
            name: u.name,
            avatarUrl: u.avatarUrl,
            systemOnline: u.systemOnline,
            lastSeenAt: u.lastSeenAt,
          }))}
          scopeContext={scopeContext}
        />
      ) : null}
    </KanbanRoot>
  );
}

// ─────────────────────────────────────────────────────────────────
// StageDropdown — dropdown glass para troca de fase na sidebar.
// Reusa o estilo de PipelineSwitcher / AssigneePopover.
// ─────────────────────────────────────────────────────────────────

function lostDealSummary(stages: Parameters<typeof toKanbanColumns>[0], dealId: string | undefined) {
  return dealSummary(dealId ? stages.flatMap((stage) => stage.deals).find((d) => d.id === dealId) : undefined);
}

function dealSummary(
  deal: { title: string; value?: unknown; contact?: { name?: string | null } | null } | null | undefined,
) {
  if (!deal) return null;
  const value = Number(deal.value);
  return {
    title: deal.title,
    subtitle: deal.contact?.name ?? undefined,
    value: Number.isFinite(value) ? formatBrlD4(value) : undefined,
  };
}

function StageDropdown({
  stages,
  currentStageId,
  currentPipelineId,
  isPending,
  canMove = true,
  onSelect,
}: {
  stages: BoardStageDto[];
  currentStageId: string | null;
  currentPipelineId: string | null;
  isPending: boolean;
  canMove?: boolean;
  onSelect: (stageId: string, toPipelineId?: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const current = stages.find((s) => s.id === currentStageId);
  const disabled = isPending || !canMove;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (ref.current?.contains(target)) return;
      const menu = document.getElementById("pipeline-stage-dropdown-menu");
      if (menu?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Portal + fixed: evita clip por overflow-hidden do painel; ancora a
  // direita do trigger quando o menu vazaria da viewport.
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const b = d4LayoutRect(triggerRef.current);
    const vw = d4Viewport().width;
    const longest = stages.reduce((n, s) => Math.max(n, s.name.length), 0);
    // Largura suficiente para nomes longos (+ espaco p/ badge "Atual")
    const menuWidth = Math.min(
      Math.max(240, longest * 9 + 72),
      Math.min(340, vw - 16),
    );
    const wouldOverflow = b.left + menuWidth > vw - 8;
    const left = wouldOverflow ? Math.max(8, b.right - menuWidth) : b.left;
    setPos({ top: b.bottom + 6, left, width: menuWidth });
  }, [open, stages]);

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        title={canMove ? undefined : "Sem permissão para mover entre etapas"}
        onClick={() => {
          if (!canMove) return;
          setOpen((v) => !v);
        }}
        className={cn(
          "flex max-w-[min(100%,14rem)] items-center gap-1.5 font-display text-[15px] font-bold text-[var(--text-primary)] transition-opacity hover:opacity-70 disabled:opacity-50",
          isPending && "cursor-wait",
          !canMove && "cursor-default hover:opacity-100",
        )}
      >
        <span
          className="inline-block h-2 w-2 shrink-0 rounded-full"
          style={{ background: current?.color ?? "var(--brand-primary)" }}
        />
        <span className="truncate">{current?.name ?? "Selecionar fase"}</span>
        <IconChevronDown
          size={14}
          className={cn(
            "shrink-0 text-[var(--text-muted)] transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          // Opaco real (bg-white / dark solid) — mesmo criterio do inbox:
          // evita translucidez sobre o kanban (DD2 - jun/26).
          <div
            id="pipeline-stage-dropdown-menu"
            style={{ ...d4PortalZoom(), position: "fixed", top: pos.top, left: pos.left, width: pos.width }}
            className="z-(--z-popover) overflow-hidden rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-white py-1 shadow-[0_8px_24px_rgba(15,20,40,0.14)] v2-dark:bg-[#1a1f2e] v2-dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
          >
            <MoveToStageMenu
              stages={stages}
              currentStageId={currentStageId}
              currentPipelineId={currentPipelineId}
              isPending={isPending}
              onSelect={(stageId, toPipeId) => {
                onSelect(stageId, toPipeId);
                setOpen(false);
              }}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("pt-BR");
  } catch {
    return iso;
  }
}

// ────────────────���────────────────────────────────────────────────
// Coluna drop-friendly: re-renderiza a KanbanColumn original com
// uma área Droppable em cima dos cards.
// ─────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────
// CardMoveMenu — botão "Mover" no rodapé do card que abre um menu de
// fases (alternativa ao drag-and-drop, útil no mobile/touch). Reusa o
// StagePicker (useMoveDeal) para a mutação com update otimista.
// ─────────────────────────────────────────────────────────────────
function CardMoveMenu({
  dealId,
  currentStageId,
  pipelineId,
  statusFilter,
  stages,
  onRequestMove,
  d4 = false,
  openRequest = 0,
  stageEnteredAt,
}: {
  d4?: boolean;
  /** D4: entrada na etapa atual (ISO), para "atual · N d". */
  stageEnteredAt?: string | null;
  /** D4: cada incremento abre o menu (item "Mover de etapa" do "⋯"). */
  openRequest?: number;
  dealId: string;
  currentStageId: string;
  pipelineId: string | null;
  statusFilter: StatusFilter;
  stages: BoardStageDto[];
  onRequestMove?: (vars: {
    dealId: string;
    fromStageId: string;
    toStageId: string;
    toPipelineId?: string | null;
  }) => void;
}) {
  return (
    <StagePicker
      dealId={dealId}
      currentStageId={currentStageId}
      pipelineId={pipelineId}
      statusFilter={statusFilter}
      onRequestMove={onRequestMove}
    >
      {({ onSelectStage, isPending }) => (
        <CardMoveDropdown
          stages={stages}
          currentStageId={currentStageId}
          currentPipelineId={pipelineId}
          isPending={isPending}
          onSelect={onSelectStage}
          d4={d4}
          openRequest={openRequest}
          stageEnteredAt={stageEnteredAt}
        />
      )}
    </StagePicker>
  );
}

/** Cor da pílula de etapa na D4: 1–4 pela ordem das etapas abertas; ganho e perdido à parte. */
function d4StageTone(stages: BoardStageDto[], stageId: string): D4StageTone {
  const st = stages.find((x) => x.id === stageId);
  if (st?.isWon) return "won";
  if (st?.isLost) return "lost";
  const open = stages.filter((x) => !x.isWon && !x.isLost);
  const i = open.findIndex((x) => x.id === stageId);
  return i >= 0 ? i + 1 : 1;
}

function CardMoveDropdown({
  stages,
  currentStageId,
  currentPipelineId,
  isPending,
  onSelect,
  d4 = false,
  openRequest = 0,
  stageEnteredAt,
}: {
  /** D4: entrada na etapa atual (ISO), para "atual · N d". */
  stageEnteredAt?: string | null;
  /** D4: cada incremento abre o menu, ancorado no canto do card. */
  openRequest?: number;
  stages: BoardStageDto[];
  currentStageId: string;
  currentPipelineId: string | null;
  isPending: boolean;
  onSelect: (stageId: string, toPipelineId?: string | null) => void;
  /** Gatilho da nova interface (pílula da etapa). */
  d4?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    right?: number;
    left?: number;
    top?: number;
    bottom?: number;
  } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Fecha ao clicar fora — verifica tanto o botão quanto o menu no portal
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (
        !btnRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Nova interface: teclado. Ao abrir, o foco entra na lista (o menu está num
  // portal no fim do <body>, fora da ordem do Tab); Esc fecha e devolve o
  // foco à pílula da etapa.
  useEffect(() => {
    if (!d4 || !open) return;
    // Protótipo: o foco vai para "Buscar etapa".
    menuRef.current?.querySelector<HTMLElement>("input, button:not(:disabled)")?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      // O menu abre pelo "⋯" do card: o foco volta para ele.
      btnRef.current
        ?.closest(".d4-deal")
        ?.querySelector<HTMLElement>(".d4-deal-more button")
        ?.focus();
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [d4, open]);

  // D4: o item "Mover de etapa" do "⋯" pede a abertura.
  const lastRequest = useRef(openRequest);
  useEffect(() => {
    if (openRequest === lastRequest.current) return;
    lastRequest.current = openRequest;
    handleOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRequest]);

  function handleOpen(force = false) {
    if (!btnRef.current) return;
    if (d4) {
      // Protótipo (moveMenu): abaixo do "⋯" do card, pela borda esquerda;
      // sobe se não couber embaixo e não sai da tela pelos lados.
      const anchor =
        btnRef.current.closest(".d4-deal")?.querySelector<HTMLElement>(".d4-deal-more button") ??
        btnRef.current;
      const r = d4LayoutRect(anchor);
      const vp = d4Viewport();
      const w = Math.min(340, vp.width - 16);
      const left = Math.max(8, Math.min(r.left + w > vp.width - 8 ? r.right - w : r.left, vp.width - w - 8));
      const below = vp.height - r.bottom;
      setCoords(
        below < 360 && r.top > below
          ? { left, bottom: vp.height - r.top + 6 }
          : { left, top: r.bottom + 6 },
      );
      setOpen((v) => (force ? true : !v));
      return;
    }
    const rect = btnRef.current.getBoundingClientRect();
    // Alinhado à direita do botão. Abre para cima (padrão: botão fica no
    // rodapé do card) e só desce quando falta espaço acima — evita o menu
    // cortado no topo da tela. A rolagem fica só na lista interna.
    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp =
      spaceAbove >= MOVE_TO_STAGE_MENU_MAX_HEIGHT || spaceAbove >= spaceBelow;
    const right = Math.max(8, window.innerWidth - rect.right);
    setCoords(
      openUp
        ? { right, bottom: window.innerHeight - rect.top + 6 }
        : { right, top: rect.bottom + 6 },
    );
    setOpen((v) => (force ? true : !v));
  }

  const menu = open && coords && typeof document !== "undefined"
    ? createPortal(
        <div
          ref={menuRef}
          style={{
            ...d4PortalZoom(),
            position: "fixed",
            top: coords.top,
            bottom: coords.bottom,
            right: coords.right,
            left: coords.left,
            zIndex: "var(--z-popover)",
          }}
          className={
            d4
              ? "d4-menu d4-mv-pop"
              : "min-w-[220px] max-w-[320px] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--dropdown-solid-bg)] py-1 shadow-[0_8px_24px_rgba(15,20,40,0.18)]"
          }
          role={d4 ? "dialog" : undefined}
          aria-label={d4 ? "Mover de etapa" : undefined}
        >
          <MoveToStageMenu
            stages={stages}
            currentStageId={currentStageId}
            currentPipelineId={currentPipelineId}
            isPending={isPending}
            variant={d4 ? "d4" : undefined}
            stageEnteredAt={stageEnteredAt}
            header={
              d4 ? undefined : (
                <div className="px-3 py-1.5 font-display text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Mover para
                </div>
              )
            }
            onSelect={(stageId, toPipeId) => {
              onSelect(stageId, toPipeId);
              setOpen(false);
            }}
          />
        </div>,
        document.body,
      )
    : null;

  if (d4) {
    // Nova interface (protótipo): sem pílula no card; o item "Mover de etapa"
    // do "⋯" abre o menu, ancorado neste ponto (canto de cima do card).
    return (
      <>
        <button
          ref={btnRef}
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          disabled={isPending}
          className="d4-deal-move-anchor"
        />
        {menu}
      </>
    );
  }

  return (
    <>
      <TooltipGlass label="Mover de fase" side="top">
        <button
          ref={btnRef}
          type="button"
          disabled={isPending}
          aria-label="Mover de fase"
          onClick={() => handleOpen()}
          // Espelha o botão de transferência de conversa (inbox): pílula
          // ciano sólida, para a ação não passar despercebida no rodapé.
          className="touch-target-40 flex size-7 items-center justify-center rounded-full bg-cyan-500 text-white shadow-[0_2px_8px_rgba(6,182,212,0.35)] transition-all hover:bg-cyan-600 disabled:cursor-wait disabled:opacity-50"
        >
          <IconArrowsExchange size={15} stroke={2.2} />
        </button>
      </TooltipGlass>
      {menu}
    </>
  );
}

type DroppableColumnProps = {
  column: KanbanColumnView;
  onDealClick: (id: string) => void;
  dealById: Map<string, BoardDealDto>;
  pipelineId: string | null;
  statusFilter: StatusFilter;
  onAddDeal?: () => void;
  stages: BoardStageDto[];
  selectedIds: Set<string>;
  selectionMode: boolean;
  fullySelected: boolean;
  selectingAll: boolean;
  onToggleSelect: (id: string) => void;
  onToggleSelectAllInColumn: () => void;
  onRequestMove?: (vars: {
    dealId: string;
    fromStageId: string;
    toStageId: string;
    toPipelineId?: string | null;
  }) => void;
  canChangeStage: boolean;
  loadMore?: { remaining: number; loading: boolean; onClick: () => void };
};

type BoardDeal = KanbanColumnView["deals"][number];

function DroppableColumn(props: DroppableColumnProps) {
  const { column, canChangeStage } = props;
  return (
    <Droppable droppableId={column.stageId} isDropDisabled={!canChangeStage}>
      {(provided, snapshot) => (
        <DroppableColumnBody
          {...props}
          provided={provided}
          isDraggingOver={snapshot.isDraggingOver}
        />
      )}
    </Droppable>
  );
}

/**
 * Corpo da coluna como componente (e não inline no render-prop do
 * `Droppable`) para poder usar hooks: `selection`, `dealsContainerProps`,
 * `loadMore` e `renderDeal` saem memoizados e o `memo(KanbanColumn)`
 * consegue pular o render quando só outro estado da página mudou.
 * Callbacks que o pai passa inline (`onDealClick`, `onAddDeal`,
 * `onToggleSelectAllInColumn`, `loadMore.onClick`) viram refs — a
 * identidade fica estável e a função chamada é sempre a mais recente.
 */
function DroppableColumnBody({
  column,
  onDealClick,
  dealById,
  pipelineId,
  statusFilter,
  onAddDeal,
  stages,
  selectedIds,
  selectionMode,
  fullySelected,
  selectingAll,
  onToggleSelect,
  onToggleSelectAllInColumn,
  onRequestMove,
  canChangeStage,
  loadMore,
  provided,
  isDraggingOver,
}: DroppableColumnProps & {
  provided: DroppableProvided;
  isDraggingOver: boolean;
}) {
  const selectedInColumnCount = useMemo(
    () => column.deals.reduce((acc, d) => acc + (selectedIds.has(d.id) ? 1 : 0), 0),
    [column.deals, selectedIds],
  );
  const totalInColumn = column.count;
  const allSelected = fullySelected && totalInColumn > 0;
  const someSelected = allSelected || selectedInColumnCount > 0;
  const selectedCount = allSelected ? totalInColumn : selectedInColumnCount;
  const d4Ui = useUiD4Active();
  // Nova interface (D4): cor e número da etapa no cabeçalho da coluna.
  const d4Tone = useMemo(() => d4StageTone(stages, column.stageId), [stages, column.stageId]);
  const d4Position = useMemo(() => {
    const i = stages.findIndex((st) => st.id === column.stageId);
    return i >= 0 ? i + 1 : undefined;
  }, [stages, column.stageId]);
  // Participação da etapa no valor do funil (protótipo: "22% do valor do funil").
  const d4Share = useMemo(() => {
    const all = stages.reduce((acc, st) => acc + stageTotalValue(st), 0);
    return all > 0 ? Math.round((column.totalValue / all) * 100) : 0;
  }, [stages, column.totalValue]);

  const onDealClickRef = useRef(onDealClick);
  const onAddDealRef = useRef(onAddDeal);
  const onToggleAllRef = useRef(onToggleSelectAllInColumn);
  const loadMoreClickRef = useRef(loadMore?.onClick);
  useLayoutEffect(() => {
    onDealClickRef.current = onDealClick;
    onAddDealRef.current = onAddDeal;
    onToggleAllRef.current = onToggleSelectAllInColumn;
    loadMoreClickRef.current = loadMore?.onClick;
  });
  const handleDealClick = useCallback((id: string) => onDealClickRef.current(id), []);
  const handleAddDeal = useCallback(() => onAddDealRef.current?.(), []);
  const handleToggleAll = useCallback(() => onToggleAllRef.current(), []);
  const handleLoadMore = useCallback(() => loadMoreClickRef.current?.(), []);

  const selection = useMemo(
    () => ({
      allSelected,
      someSelected,
      selectedCount,
      totalInColumn,
      onToggleAll: handleToggleAll,
      loading: selectingAll,
      enabled: selectionMode && canChangeStage,
    }),
    [
      allSelected,
      someSelected,
      selectedCount,
      totalInColumn,
      handleToggleAll,
      selectingAll,
      selectionMode,
      canChangeStage,
    ],
  );

  const loadMoreRemaining = loadMore?.remaining;
  const loadMoreLoading = loadMore?.loading;
  const stableLoadMore = useMemo(
    () =>
      loadMoreRemaining != null && loadMoreLoading != null
        ? { remaining: loadMoreRemaining, loading: loadMoreLoading, onClick: handleLoadMore }
        : undefined,
    [loadMoreRemaining, loadMoreLoading, handleLoadMore],
  );

  // `provided.droppableProps`/`innerRef`/`placeholder` já vêm memoizados
  // da lib; só o `style` de "arrastando por cima" muda durante o drag.
  const dealsContainerProps = useMemo(
    () => ({
      ...provided.droppableProps,
      "aria-label": `Coluna ${column.title}`,
      style: isDraggingOver
        ? {
            background: "rgba(91,111,245,0.05)",
            borderRadius: "var(--radius-lg)",
          }
        : undefined,
    }),
    [provided.droppableProps, column.title, isDraggingOver],
  );

  const stageId = column.stageId;
  const renderDeal = useCallback(
    (deal: BoardDeal, index: number) => (
      <Draggable
        key={deal.id}
        draggableId={deal.id}
        index={index}
        isDragDisabled={!canChangeStage}
      >
        {(dragProvided, dragSnapshot) => {
          const node = (
            <div
              ref={dragProvided.innerRef}
              {...dragProvided.draggableProps}
              {...dragProvided.dragHandleProps}
              // Nova interface: a alça de arrastar com nome curto; sem ele o
              // leitor de tela lê o card inteiro duas vezes. O card tem botões
              // dentro, então não pode ser role="button" (controle dentro de
              // controle): vira grupo "cartão arrastável". tabIndex, a
              // descrição de teclado da lib e o arrastar (mouse e espaço/setas)
              // ficam como estão.
              aria-label={d4Ui ? `Arrastar negócio ${deal.dealNumber} — ${deal.name}` : undefined}
              role={d4Ui && dragProvided.dragHandleProps ? "group" : dragProvided.dragHandleProps?.role}
              aria-roledescription={d4Ui && dragProvided.dragHandleProps ? "cartão arrastável" : undefined}
              style={{
                ...d4DragStyle(dragProvided.draggableProps.style, { detached: true }),
                opacity: dragSnapshot.isDragging ? 0.9 : 1,
                cursor: canChangeStage ? undefined : "default",
              }}
            >
              <BoardDealCard
                deal={deal}
                raw={dealById.get(deal.id)}
                stageId={stageId}
                pipelineId={pipelineId}
                statusFilter={statusFilter}
                stages={stages}
                isSelected={selectedIds.has(deal.id)}
                selectionMode={selectionMode}
                onDealClick={handleDealClick}
                onToggleSelect={onToggleSelect}
                onRequestMove={onRequestMove}
              />
            </div>
          );
          // Enquanto arrasta, renderizamos o card num portal pro
          // <body>. Os ancestrais do Kanban usam backdrop-blur/
          // transform (glass), que criam um containing block novo e
          // quebram o `position: fixed` que a lib aplica ao item
          // arrastado — sem o portal, o card "some"/salta pra fora da
          // tela. Portar pro body (sem ancestral transformado) faz o
          // ghost seguir o cursor normalmente.
          return dragSnapshot.isDragging && typeof document !== "undefined"
            ? createPortal(node, document.body)
            : node;
        }}
      </Draggable>
    ),
    [
      d4Ui,
      canChangeStage,
      dealById,
      stageId,
      pipelineId,
      statusFilter,
      stages,
      selectedIds,
      selectionMode,
      handleDealClick,
      onToggleSelect,
      onRequestMove,
    ],
  );

  return (
    <KanbanColumn
      title={column.title}
      color={column.color}
      stageColor={column.stageColor}
      count={column.count}
      total={column.total}
      deals={column.deals}
      onDealClick={handleDealClick}
      onAddDeal={handleAddDeal}
      selection={selection}
      dealsContainerRef={provided.innerRef}
      loadMore={stableLoadMore}
      dealsContainerProps={dealsContainerProps}
      placeholderSlot={provided.placeholder}
      renderDeal={renderDeal}
      d4Tone={d4Tone}
      d4Position={d4Position}
      d4Share={d4Share}
      d4Total={formatBrlWholeD4(column.totalValue)}
    />
  );
}

/**
 * "⋯" do painel do negócio: na nova interface (D4) usa o menu "Mais ações"
 * do protótipo (mesmos itens e ordem do card, K15); na atual, o de sempre.
 */
function PanelMoreActions({
  dealId,
  currentStatus,
  pipelineId,
  statusFilter,
  dealTitle,
  lossSummary,
  onDeleted,
  onMoveStage,
  onChangeOwner,
}: {
  dealId: string;
  currentStatus: string;
  pipelineId: string | null;
  statusFilter: StatusFilter;
  dealTitle: string | null;
  lossSummary: ReturnType<typeof dealSummary>;
  onDeleted: () => void;
  /** Só D4; sem eles (sem permissão), o item não aparece. */
  onMoveStage?: () => void;
  onChangeOwner?: () => void;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <DealActionsMenu
        variant="d4"
        dealId={dealId}
        currentStatus={currentStatus}
        pipelineId={pipelineId}
        statusFilter={statusFilter}
        onDeleted={onDeleted}
        onMoveStage={onMoveStage}
        onChangeOwner={onChangeOwner}
        lossSummary={lossSummary}
        ariaLabel={dealTitle ? `Mais ações de ${dealTitle}` : "Mais ações"}
        trigger={
          <span className="d4-btn" data-variant="icon" title="Mais ações">
            <IconDots aria-hidden />
          </span>
        }
      />
    );
  }
  return (
    <DealActionsMenu
      dealId={dealId}
      currentStatus={currentStatus}
      pipelineId={pipelineId}
      statusFilter={statusFilter}
      onDeleted={onDeleted}
      trigger={
        <TooltipGlass label="Mais opções" side="left">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white/80 transition-all hover:bg-white/20 hover:text-white hover:border-white/35"
          >
            <IconDotsVertical size={14} />
          </span>
        </TooltipGlass>
      }
    />
  );
}

const EMPTY_TAGS: NonNullable<BoardDealDto["tags"]> = [];

/**
 * Card do board com slots (tags, responsável, mover de fase) e callbacks
 * por `dealId`. `memo`: só renderiza quando o próprio deal, sua seleção
 * ou o contexto do funil mudam — o `deal` vem cacheado por DTO de
 * `toDealCard`, então patches SSE em outros cards não passam por aqui.
 */
const BoardDealCard = memo(function BoardDealCard({
  deal,
  raw,
  stageId,
  pipelineId,
  statusFilter,
  stages,
  isSelected,
  selectionMode,
  onDealClick,
  onToggleSelect,
  onRequestMove,
}: {
  deal: BoardDeal;
  raw: BoardDealDto | undefined;
  stageId: string;
  pipelineId: string | null;
  statusFilter: StatusFilter;
  stages: BoardStageDto[];
  isSelected: boolean;
  selectionMode: boolean;
  onDealClick: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onRequestMove?: DroppableColumnProps["onRequestMove"];
}) {
  const dealId = deal.id;
  const handleClick = useCallback(() => onDealClick(dealId), [onDealClick, dealId]);
  const handleToggleSelect = useCallback(() => onToggleSelect(dealId), [onToggleSelect, dealId]);
  const allTags = raw?.tags ?? EMPTY_TAGS;
  const d4 = useUiD4Active();
  // D4: "Mover de etapa" do "⋯" abre o menu de etapas do card.
  const [moveRequest, setMoveRequest] = useState(0);
  const requestMoveMenu = useCallback(() => setMoveRequest((n) => n + 1), []);
  const [ownerRequest, setOwnerRequest] = useState(0);
  const requestOwnerMenu = useCallback(() => setOwnerRequest((n) => n + 1), []);
  // Mesma regra do AssigneePopover: trocar dono exige transfer_owner; sem
  // dono, deal:edit basta para assumir.
  const canTransferOwner = useCan("deal:transfer_owner");
  const canEditDeal = useCan("deal:edit");
  const canChangeOwner = canTransferOwner || (canEditDeal && !raw?.owner?.id);
  if (d4) {
    const ownerName = ownerLabel(raw?.owner?.name, raw?.owner?.type);
    // Prazo "parado" da etapa (rottingDays do board), para o selo "Parado há N d".
    const stageRottingDays = stages.find((st) => st.id === stageId)?.rottingDays;
    return (
      <DealCardD4
        deal={deal}
        stageRottingDays={stageRottingDays}
        tags={allTags}
        onClick={handleClick}
        isSelected={isSelected}
        selectionMode={selectionMode}
        onToggleSelect={handleToggleSelect}
        tagsAddSlot={
          <DealTagsDraftD4
            dealId={dealId}
            currentTags={allTags}
            pipelineId={pipelineId}
            statusFilter={statusFilter}
            trigger={<DealCardD4TagsTrigger hasTags={allTags.length > 0} />}
          />
        }
        ownerSlot={
          <AssigneePopover
            dealId={dealId}
            currentOwnerId={raw?.owner?.id ?? null}
            currentOwnerName={ownerName || null}
            pipelineId={pipelineId}
            statusFilter={statusFilter}
            openRequest={ownerRequest}
            trigger={
              raw?.owner?.name ? (
                <D4OwnerPill
                  trigger
                  name={ownerName || raw.owner.name}
                  imageUrl={raw.owner.avatarUrl ?? null}
                />
              ) : (
                <D4OwnerEmptyPill />
              )
            }
          />
        }
        moveMenuSlot={
          <CardMoveMenu
            dealId={dealId}
            currentStageId={stageId}
            pipelineId={pipelineId}
            statusFilter={statusFilter}
            stages={stages}
            onRequestMove={onRequestMove}
            d4
            openRequest={moveRequest}
            stageEnteredAt={raw?.stageEnteredAt}
          />
        }
        moreSlot={
          <DealActionsMenu
            variant="d4"
            dealId={dealId}
            currentStatus={raw?.status ?? "OPEN"}
            pipelineId={pipelineId}
            statusFilter={statusFilter}
            onOpen={handleClick}
            onMoveStage={requestMoveMenu}
            onChangeOwner={canChangeOwner ? requestOwnerMenu : undefined}
            ariaLabel={`Mais ações de ${raw?.title?.trim() || deal.name}`}
            lossSummary={dealSummary(raw)}
            trigger={
              <span className="d4-btn" data-variant="icon" title="Mais ações">
                <IconDots aria-hidden />
              </span>
            }
          />
        }
      />
    );
  }
  // Excedente não vira mais chip "+N": a lista completa (e a remoção)
  // vive na seção "Selecionadas" do popover "Gerenciar tags".
  const MAX_VISIBLE = 2;
  const visibleTags = allTags.slice(0, MAX_VISIBLE);
  const tagsSlot =
    allTags.length === 0 ? undefined : (
      <>
        {visibleTags.map((t) => (
          // Linha única: chips truncam (max-w + min-w-0)
          // e o trigger fica shrink-0 na mesma linha.
          <TooltipGlass key={t.id} label={t.name} side="top">
            <TagChip
              name={t.name}
              color={t.color}
              className="max-w-[9.5rem] min-w-0 shrink"
            />
          </TooltipGlass>
        ))}
      </>
    );
  return (
    <DealCard
      deal={deal}
      onClick={handleClick}
      isSelected={isSelected}
      selectionMode={selectionMode}
      onToggleSelect={handleToggleSelect}
      tagsSlot={tagsSlot}
      tagsAddSlot={
        <TagsPopover
          dealId={dealId}
          currentTags={allTags}
          pipelineId={pipelineId}
          statusFilter={statusFilter}
          trigger={<DealCardTagsTrigger hasTags={allTags.length > 0} />}
        />
      }
      ownerSlot={
        <AssigneePopover
          dealId={dealId}
          currentOwnerId={raw?.owner?.id ?? null}
          currentOwnerName={ownerLabel(raw?.owner?.name, raw?.owner?.type) || null}
          pipelineId={pipelineId}
          statusFilter={statusFilter}
          trigger={
            raw?.owner?.name ? (
              // Owner: UserAvatar (padrão do agente — gradiente
              // do brand + foto do perfil; iniciais como fallback).
              <span
                className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] py-px pl-px pr-2 transition-colors hover:border-[var(--brand-primary)]/40 hover:bg-[var(--glass-bg-base)]"
                title={ownerLabel(raw.owner.name, raw.owner.type)}
              >
                <UserAvatar
                  name={raw.owner.name}
                  imageUrl={raw.owner.avatarUrl ?? null}
                  size={22}
                />
                <span className="min-w-0 truncate font-display text-[10.5px] font-semibold text-[var(--text-secondary)]">
                  {ownerLabel(raw.owner.name, raw.owner.type)}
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
      moveMenuSlot={
        <CardMoveMenu
          dealId={dealId}
          currentStageId={stageId}
          pipelineId={pipelineId}
          statusFilter={statusFilter}
          stages={stages}
          onRequestMove={onRequestMove}
        />
      }
    />
  );
});

function EmptyBoard({ canFetch, loading = false }: { canFetch: boolean; loading?: boolean }) {
  // Enquanto o board (filtrado ou não) carrega, só "Carregando": antes o aviso
  // de funil sem etapas piscava a cada filtro aplicado.
  const busy = loading || !canFetch;
  return (
    <div
      className="grid w-full place-items-center rounded-[var(--radius-xl)] border border-dashed border-[var(--glass-border)] bg-[var(--glass-bg)] p-12 text-center backdrop-blur-md"
      role={busy ? "status" : undefined}
    >
      <div>
        <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
          {busy ? "Carregando o funil…" : "Selecione um pipeline"}
        </h2>
        {busy ? null : (
          <p className="mt-1 max-w-sm text-[12.5px] text-[var(--text-muted)]">
            O funil ativo não retornou etapas. Confira a configuração em
            Configurações › Pipeline.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Corpo do Kanban sem colunas na nova interface: carregando, falha (funis ou
 * board, com "Tentar de novo") ou funil sem etapas. A interface atual segue
 * com o `EmptyBoard`, que não separa falha de funil vazio.
 */
function BoardStateD4({
  loading,
  pipelinesFailed,
  boardFailed,
  denied,
  onRetry,
}: {
  loading: boolean;
  pipelinesFailed: boolean;
  boardFailed: boolean;
  /** O servidor respondeu 403 aos funis ou ao quadro. */
  denied: boolean;
  onRetry: () => void;
}) {
  if (denied && (pipelinesFailed || boardFailed)) return <D4DeniedState to="ao Pipeline" />;
  if (pipelinesFailed || boardFailed) {
    return (
      <D4State
        kind="error"
        title={pipelinesFailed ? "Não foi possível carregar os funis" : "Não foi possível carregar o funil"}
        text="Verifique a conexão e tente de novo."
        actions={
          <button type="button" className="d4-btn d4-btn-primary" onClick={onRetry}>
            Tentar de novo
          </button>
        }
      />
    );
  }
  if (loading) {
    return (
      <div role="status" className="contents">
        <D4State kind="loading" title="Carregando o funil…" />
      </div>
    );
  }
  return (
    <D4State
      kind="empty"
      title="Este funil ainda não tem etapas"
      text="Crie as etapas em Configurações › Pipeline."
      actions={
        <Link href="/settings/pipeline" className="d4-btn">
          Abrir configurações do funil
        </Link>
      }
    />
  );
}

// ───────────────────────────────────────────────������────��───────────
// Helper: nome → slug de cor do v0 (av-blue, av-orange, ...).
// O novo DealDetailPanel usa `av-${avatarColor}` direto no className,
// então precisamos retornar um dos slugs definidos em globals-v2.css.
// ──────────────────────────────────��─���────────────────────────────

const AVATAR_SLUGS = [
  "green",
  "blue",
  "orange",
  "purple",
  "pink",
  "coral",
  "teal",
  "mint",
  "gray",
] as const;

function avatarColorSlugFromName(name: string | null | undefined): string {
  const safe = (name ?? "").trim();
  if (!safe) return "gray";
  let sum = 0;
  for (let i = 0; i < safe.length; i += 1) sum += safe.charCodeAt(i);
  return AVATAR_SLUGS[sum % AVATAR_SLUGS.length];
}

// ─── PipelineKebabMenu ─────────────────────────────────────���──────

interface PipelineKebabMenuProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  onNewDeal?: () => void;
  onImport: () => void;
  onExport: () => void;
  onChannels: () => void;
  onSettings: () => void;
  selectionMode: boolean;
  onToggleSelectionMode: () => void;
  onClose: () => void;
  /** Nova interface (D4): o tour sai do "?" do cabeçalho e entra aqui. */
  onTour?: () => void;
  /** Nova interface (D4), no computador: abre a janela "Campos do card". */
  onCardFields?: () => void;
  /** Quantas linhas do card estão escondidas (a janela mostra quais). */
  cardFieldsOff?: number;
}

function PipelineKebabMenu(props: PipelineKebabMenuProps) {
  const d4 = useUiD4Active();
  return d4 ? <PipelineKebabMenuD4 {...props} /> : <PipelineKebabMenuClassic {...props} />;
}

/** Âncora visível do kebab (`data-pipeline-kebab-trigger`): um só botão à vista no cabeçalho. */
function visibleKebabTrigger(fallback: React.RefObject<HTMLButtonElement | null>): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>("[data-pipeline-kebab-trigger]");
  for (const el of Array.from(nodes)) {
    if (el.offsetParent !== null) return el;
  }
  return fallback.current;
}

/**
 * Nova interface (D4): o ⋯ do Kanban no menu do protótipo (`[data-b=pipe-actions]`, 248 px, itens de 44):
 * Adicionar negócio · Selecionar… · Dados (Importar planilha, Exportar CSV) · Canais do funil · Configurar pipeline.
 * Mesmas ações e permissões do menu da interface atual; o tour fica por último.
 */
function PipelineKebabMenuD4({
  open,
  anchorRef,
  onNewDeal,
  onImport,
  onExport,
  onChannels,
  onSettings,
  selectionMode,
  onToggleSelectionMode,
  onClose,
  onTour,
  onCardFields,
  cardFieldsOff = 0,
}: PipelineKebabMenuProps) {
  const canImport = useCan("deal:import");
  const canExport = useCan("deal:export");
  const anchor = useMemo<React.RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        return typeof document === "undefined" ? null : visibleKebabTrigger(anchorRef);
      },
    }),
    [anchorRef],
  );
  if (!open) return null;
  const items: D4MenuItem[] = [
    ...(onNewDeal ? [{ label: "Adicionar negócio", icon: IconPlus, onSelect: onNewDeal }] : []),
    { label: selectionMode ? "Sair da seleção" : "Selecionar…", icon: IconCheckbox, onSelect: onToggleSelectionMode },
    ...(onCardFields
      ? [{
          label: "Campos do card",
          icon: IconEye,
          onSelect: onCardFields,
          description: cardFieldsOff ? `${cardFieldsOff} ${cardFieldsOff === 1 ? "oculto" : "ocultos"}` : undefined,
        }]
      : []),
    ...(canImport ? [{ label: "Importar planilha", icon: IconUpload, onSelect: onImport, group: "Dados" }] : []),
    ...(canExport ? [{ label: "Exportar CSV", icon: IconDownload, onSelect: onExport, group: "Dados" }] : []),
    { label: "Canais do funil", icon: IconAntenna, onSelect: onChannels, separated: true },
    { label: "Configurar pipeline", icon: IconSettings, onSelect: onSettings },
    ...(onTour ? [{ label: "Fazer tour desta página", icon: IconHelpCircle, onSelect: onTour, separated: true }] : []),
  ];
  return (
    <D4MenuPopup
      anchor={anchor}
      align="end"
      label="Mais ações do funil"
      items={items}
      onClose={(refocus) => {
        onClose();
        if (refocus) anchor.current?.focus();
      }}
    />
  );
}

function PipelineKebabMenuClassic({
  open,
  anchorRef,
  onNewDeal,
  onImport,
  onExport,
  onChannels,
  onSettings,
  selectionMode,
  onToggleSelectionMode,
  onClose,
  onTour,
}: PipelineKebabMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  // Âncora visível do kebab (`data-pipeline-kebab-trigger`) — um único botão
  // no PageHeader; o lookup por data-attr cobre re-renders e portal.
  const resolveAnchor = useCallback((): HTMLElement | null => {
    const nodes = document.querySelectorAll<HTMLElement>(
      "[data-pipeline-kebab-trigger]",
    );
    for (const el of Array.from(nodes)) {
      if (el.offsetParent !== null) return el;
    }
    return anchorRef.current;
  }, [anchorRef]);

  // useLayoutEffect: mede o anchor antes do paint para não piscar em (0,0).
  useLayoutEffect(() => {
    if (!open) {
      setRect(null);
      return;
    }
    function updateRect() {
      const el = resolveAnchor();
      if (el) setRect(d4LayoutRect(el));
    }
    updateRect();
    window.addEventListener("scroll", updateRect, true);
    window.addEventListener("resize", updateRect);
    return () => {
      window.removeEventListener("scroll", updateRect, true);
      window.removeEventListener("resize", updateRect);
    };
  }, [open, resolveAnchor]);

  useEffect(() => {
    if (!open) return;
    const fn = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!document.contains(t)) return;
      const anchor = resolveAnchor();
      if (
        menuRef.current &&
        !menuRef.current.contains(t) &&
        anchor &&
        !anchor.contains(t)
      ) {
        onClose();
      }
    };
    document.addEventListener("mousedown", fn, true);
    return () => document.removeEventListener("mousedown", fn, true);
  }, [open, onClose, resolveAnchor]);

  if (!open || !rect) return null;

  // Altura disponível no viewport — menu rola internamente se passar disso.
  const margin = 8;
  const viewportH =
    typeof window !== "undefined" ? d4Viewport().height : 800;
  const spaceBelow = viewportH - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const idealH = 420;
  const preferBelow = spaceBelow >= Math.min(240, idealH) || spaceBelow >= spaceAbove;
  const available = preferBelow ? spaceBelow : spaceAbove;
  const maxHeight = Math.max(160, Math.min(idealH, available));
  const { left } = computePopoverPosition(rect, maxHeight, 208, margin);
  const top = preferBelow
    ? rect.bottom + 4
    : Math.max(margin, rect.top - maxHeight - 4);

  return createPortal(
    <div
      ref={menuRef}
      style={{ ...d4PortalZoom(), top, left, maxHeight }}
      className="scrollbar-thin fixed z-[60] w-52 overflow-y-auto overscroll-contain rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] shadow-[0_8px_28px_rgba(15,23,42,0.13)] [-webkit-overflow-scrolling:touch] v2-dark:shadow-[0_8px_28px_rgba(0,0,0,0.55)]"
    >
      {onNewDeal && (
        <>
          <button
            type="button"
            onClick={onNewDeal}
            className="flex w-full items-center gap-2.5 px-3 pb-2 pt-3 text-left font-display text-[12.5px] font-bold text-[var(--brand-primary)] transition-colors hover:bg-[var(--brand-primary)]/8"
          >
            <IconPlus size={14} stroke={2.6} className="shrink-0" />
            Adicionar negócio
          </button>
          <div className="mx-3 my-1 h-px bg-[var(--glass-border-subtle)]" />
        </>
      )}

      {/* Seção: seleção */}
      <button
        type="button"
        onClick={onToggleSelectionMode}
        className={cn(
          "flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-semibold transition-colors",
          selectionMode
            ? "bg-[var(--brand-primary)]/8 text-[var(--brand-primary)]"
            : "text-[var(--text-secondary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]",
        )}
      >
        <IconCheckbox size={13} className="shrink-0" />
        {selectionMode ? "Sair da seleção" : "Selecionar..."}
      </button>

      <div className="mx-3 my-1.5 h-px bg-[var(--glass-border-subtle)]" />

      {/* Seção: dados */}
      <div className="px-3 pb-1 pt-1">
        <p className="font-display text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Dados
        </p>
      </div>
      <RequirePermission permission="deal:import">
        <button
          type="button"
          onClick={onImport}
          className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]"
        >
          <IconUpload size={13} className="shrink-0" />
          Importar CSV
        </button>
      </RequirePermission>
      <RequirePermission permission="deal:export">
        <button
          type="button"
          onClick={onExport}
          className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]"
        >
          <IconDownload size={13} className="shrink-0" />
          Exportar CSV
        </button>
      </RequirePermission>

      <div className="mx-3 my-1.5 h-px bg-[var(--glass-border-subtle)]" />

      {/* Seção: pipeline */}
      <button
        type="button"
        onClick={onChannels}
        className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]"
      >
        <IconAntenna size={13} className="shrink-0" />
        Canais do funil
      </button>
      <button
        type="button"
        onClick={onSettings}
        className="flex w-full items-center gap-2.5 px-3 py-2 pb-3 text-left font-display text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]"
      >
        <IconSettings size={13} className="shrink-0" />
        Configurar pipeline
      </button>
      {onTour ? (
        <>
          <div className="mx-3 my-1.5 h-px bg-[var(--glass-border-subtle)]" />
          <button
            type="button"
            onClick={onTour}
            className="flex w-full items-center gap-2.5 px-3 py-2 pb-3 text-left font-display text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]"
          >
            <IconHelpCircle size={13} className="shrink-0" />
            Fazer tour desta página
          </button>
        </>
      ) : null}
    </div>,
    document.body,
  );
}
