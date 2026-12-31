"use client";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { apiUrl } from "@/lib/api";
import {
  compareMessageActivity,
  messageActivityTimestamp,
} from "@/lib/message-activity-sort";
import {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
  type ComponentProps,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconArrowLeft,
  IconBriefcase as Briefcase,
  IconDots,
  IconEye,
  IconEyeOff,
  IconLayoutSidebarRight,
  IconMessageCircleOff,
  IconRoute,
  IconRouteOff,
  IconUserOff,
  IconMessageOff as MessageSquareOff,
  IconMessages as MessagesIcon,
  IconPin as Pin,
  IconPinFilled as PinFilled,
  IconPlus as Plus,
  IconRefresh,
  IconX as X,
} from "@tabler/icons-react";

import type { BoardStage } from "@/components/pipeline/kanban-board";
import type { BoardDeal } from "@/components/pipeline/kanban-types";
import { AppLoading } from "@/components/crm/app-loading";
import { ConversationPaneSkeleton } from "@/components/crm/conversation-skeleton";
import { useDealDetail, useEntityViewers, useStageUrlSync } from "@/features/pipeline-v2/hooks";
import { stableDealIdForEffects } from "@/features/pipeline-v2/deal-deep-link-gate";
import { DealViewersStack } from "@/components/crm/deal-viewers-stack";
import { dealDetailKey } from "@/features/pipeline-v2/hooks/use-deal-detail";
import { StageRibbon } from "@/components/sales-hub/stage-ribbon";
import { flowStageToneD4 } from "@/components/sales-hub/deal-queue-item-d4";
import { D4OwnerEmptyPill, D4OwnerPill, D4State } from "@/components/crm/d4";
import { useCan } from "@/hooks/use-my-permissions";
import { AssigneePopover } from "@/features/pipeline-v2/extras/assignee-popover";
import { D4GridResizer } from "@/components/crm/d4/d4-grid-resizer";
import { DealActionsMenu } from "@/features/pipeline-v2/extras/actions-menu";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { formatBrlD4 } from "@/components/crm/d4/format";
import { HubDealStageD4 } from "@/components/crm/deal-slots-d4";
import { DealTagsD4 } from "@/features/pipeline-v2/extras/deal-tags-d4";
import {
  DealQueue,
  DealQueueSortMenu,
  type DealQueueSortMode,
} from "@/components/sales-hub/deal-queue";
import { SalesHubChat } from "@/components/sales-hub/sales-hub-chat";
import { HubStageDropdown } from "@/components/sales-hub/deal-actions";
import { ContactConversationMetaD4 } from "@/components/pipeline/contact-conversation-meta-d4";
import { DealCompaniesSection } from "@/components/pipeline/deal-detail/deal-companies-section";
import {
  DealProductsSection,
  DealQuotasSection,
} from "@/components/pipeline/deal-detail/sidebar";
import { useHideChatEvents } from "@/components/crm/chat-timeline/hide-events";
import {
  conversationHasCallingHint,
  WhatsappCallChip,
} from "@/components/inbox/whatsapp-call-chip";
import { TagsPopover } from "@/features/pipeline-v2/extras";
import { TagChip } from "@/components/crm/tag-chip";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import {
  DealDetailPanel,
  type DealDetail,
} from "@/components/crm/deal-detail-panel";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TooltipHost } from "@/components/ui/tooltip";
import { useMobileChatChrome } from "@/hooks/use-mobile-chat-chrome";
import {
  cn,
  dealNumericValue,
  formatCurrency,
  pipelineDealMatchesSearch,
} from "@/lib/utils";

const ASIDE_PINNED_KEY = "crm:saleshub:aside-pinned:v1";

function isAnsweredDeal(deal: { lastMessage?: { direction?: string | null } | null }): boolean {
  return String(deal.lastMessage?.direction ?? "").toLowerCase() === "out";
}

/**
 * Quem ainda espera fica acima, na ordem escolhida.
 * Quem já foi respondido fica no fim — a resposta mais nova desce mais.
 */
function compareQueueDeals(
  a: { lastMessage?: { createdAt?: string | null; direction?: string | null } | null },
  b: { lastMessage?: { createdAt?: string | null; direction?: string | null } | null },
  order: "asc" | "desc",
): number {
  const aAnswered = isAnsweredDeal(a);
  const bAnswered = isAnsweredDeal(b);
  if (aAnswered !== bAnswered) return aAnswered ? 1 : -1;
  return compareMessageActivity(
    messageActivityTimestamp(a.lastMessage?.createdAt),
    messageActivityTimestamp(b.lastMessage?.createdAt),
    aAnswered ? "asc" : order,
  );
}

function readAsidePinned(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ASIDE_PINNED_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * ConversationItem mínimo que o SalesHub precisa pra resolver a conversa
 * ativa a partir do `contactId` do deal selecionado.
 *
 * Inclui `assignedToId` porque o `TransferPopover` do Composer (mesmo do
 * Inbox) destaca o responsável atual, e `lastInboundAt` porque é o
 * fallback da janela de 24h da Meta quando o backend não devolve o
 * objeto `session` junto das mensagens.
 */
type ConversationRow = {
  id: string;
  number?: number | null;
  channel: string;
  status: string;
  updatedAt: string;
  lastInboundAt?: string | null;
  assignedToId: string | null;
  assignedTo?: { id: string; name: string; email?: string | null } | null;
  departmentId?: string | null;
  department?: { id: string; requireTabulationOnClose?: boolean } | null;
  tags?: { id?: string; name: string; color: string }[] | null;
};

async function fetchContactConversations(
  contactId: string,
): Promise<ConversationRow[]> {
  const res = await fetch(apiUrl(`/api/conversations?contactId=${contactId}&perPage=10`));
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.items)
    ? data.items
    : Array.isArray(data)
      ? data
      : [];
}

/** Mesma escolha do Kanban: ticket aberto primeiro, senão o mais recente. */
function pickActiveConversation(
  rows: ConversationRow[],
  pickedId: string | null,
): ConversationRow | null {
  if (rows.length === 0) return null;
  if (pickedId) {
    const picked = rows.find((c) => c.id === pickedId);
    if (picked) return picked;
  }
  return rows.find((c) => c.status !== "RESOLVED") ?? rows[0] ?? null;
}

type DealConversationSource = {
  id: string;
  number?: number | null;
  channel?: string | null;
  status?: string | null;
  updatedAt?: string;
  lastInboundAt?: string | null;
  assignedTo?: { id: string; name: string; email?: string | null } | null;
  departmentId?: string | null;
  department?: { id: string; requireTabulationOnClose?: boolean } | null;
};

function conversationFromDeal(c: DealConversationSource): ConversationRow {
  return {
    id: c.id,
    number: c.number ?? null,
    channel: c.channel ?? "",
    status: c.status ?? "OPEN",
    updatedAt: c.updatedAt ?? "",
    lastInboundAt: c.lastInboundAt ?? null,
    assignedToId: c.assignedTo?.id ?? null,
    assignedTo: c.assignedTo ?? null,
    departmentId: c.departmentId ?? c.department?.id ?? null,
    department: c.department ?? null,
  };
}

function SalesHubChatEmptyState({
  title,
  subtitle,
  d4Icon,
}: {
  title: string;
  subtitle: string;
  /** Nova interface: estado do protótipo (`stateView`) com este ícone. */
  d4Icon?: typeof IconRoute;
}) {
  if (d4Icon) {
    return (
      <div className="d4-fl-empty">
        <D4State icon={d4Icon} title={title} text={subtitle} />
      </div>
    );
  }
  // Surface neutra usando tokens do tema — `bg-white` virava placa
  // branca destoante em dark mode. Agora segue o background do app.
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[var(--color-chat-bg)] p-8">
      <MessageSquareOff
        className="size-7 text-[var(--text-muted)]"
        strokeWidth={1.5}
      />
      <p className="font-display text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
        {title}
      </p>
      <p className="max-w-xs text-center text-[13px] text-[var(--text-muted)]">
        {subtitle}
      </p>
    </div>
  );
}

type StatusFilter = "OPEN" | "WON" | "LOST" | "ALL";

/**
 * Props do Sales Hub.
 *
 * Modo controlado (obrigatório no host `/saleshub`): `activeDealId` +
 * `onActiveDealChange` espelham `useDealDeepLink` (`?deal=`). O host
 * também passa `detailDeal` (VM do `DealDetailPanel` na coluna CRM).
 * Busca/filtros vêm do header (`PipelineSearchFilterBar` no host);
 * a fila só expõe ordenação local (`sortMode`).
 */
export type SalesHubViewProps = {
  pipelineId: string;
  stages: BoardStage[];
  /**
   * Etapas da fila/stepper (Ganho/Perdido ocultos por padrão). Ausente =
   * `stages`. O painel do negócio segue com `stages` (mover p/ Ganho etc.).
   */
  queueStages?: BoardStage[];
  /**
   * Status ativo no topo da página (Abertos/Ganhos/Perdidos/Todos).
   * Usado para montar a queryKey correta do board e permitir que o
   * DealCrmPanel faça update otimista no cache quando o quick-move
   * é disparado.
   */
  statusFilter?: StatusFilter;
  filter?: "mine" | "urgent" | "vip" | null;
  currentUserId?: string;
  /** Busca curta client-side (host usa server search quando ≥2 chars). */
  searchQuery?: string;
  filterAgent?: string;
  filterStage?: string;
  filterMsg?: "all" | "unread" | "no-reply";
  filterOverdue?: boolean;
  /** Abre o `DealWorkspace` (ex.: link “deal completo” na fila). */
  onOpenFullDeal?: (dealId: string) => void;
  sortMode: DealQueueSortMode;
  onSortModeChange: (mode: DealQueueSortMode) => void;
  /** Recarrega a página do board e reposiciona a fila sem limpar filtros. */
  onRefreshQueue?: () => void;
  queueRefreshing?: boolean;
  /**
   * Paginação de rede da fila (board normal, sem filtros server-side):
   * `queueHasMore` sinaliza que alguma etapa tem mais deals no servidor;
   * `onQueueLoadMore` expande +50 na etapa focada (ou em todas, se Todos).
   */
  queueHasMore?: boolean;
  queueLoadingMore?: boolean;
  onQueueLoadMore?: (stageId?: string | null) => void;
  /** Board ainda sem dados — fila mostra skeleton, não "Nenhum deal". */
  queueBoardPending?: boolean;
  /** Falha ao carregar o board da fila (nova interface mostra o erro). */
  queueLoadError?: boolean;
  /** Seleção controlada pelo host (`useDealDeepLink` em `/saleshub`). */
  activeDealId: string | null;
  onActiveDealChange: (dealId: string | null, dealNumber?: number | null) => void;
  /** VM do DealDetailPanel (coluna CRM inline). */
  detailDeal?: DealDetail | null;
  /** Só D4: a leitura do negócio do link falhou (excluído, sem acesso). */
  dealMissing?: boolean;
  /**
   * Campos personalizados (contato + negócio) — mesma carga do kanban
   * (`customFieldsSlot` no DealDetailPanel). Sem isso, crmOnly só mostra
   * nativos de contato e omite "Informações do Negócio".
   */
  customFieldsSlot?: ComponentProps<typeof DealDetailPanel>["customFieldsSlot"];
  contactFieldConfigSlot?: ReactNode;
  dealFieldConfigSlot?: ReactNode;
};

export function SalesHubView({
  pipelineId,
  stages,
  queueStages: queueStagesProp,
  statusFilter = "OPEN",
  filter,
  currentUserId,
  searchQuery = "",
  filterAgent = "all",
  filterStage = "all",
  filterMsg = "all",
  filterOverdue = false,
  onOpenFullDeal,
  sortMode,
  onSortModeChange,
  onRefreshQueue,
  queueRefreshing = false,
  queueHasMore,
  queueLoadingMore,
  queueBoardPending = false,
  queueLoadError = false,
  onQueueLoadMore,
  activeDealId,
  onActiveDealChange,
  dealMissing = false,
  detailDeal = null,
  customFieldsSlot,
  contactFieldConfigSlot,
  dealFieldConfigSlot,
}: SalesHubViewProps) {
  const d4 = useUiD4Active();
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  /** Só sobe em troca explícita de etapa (ribbon/atalho) — limpa a fila. */
  const [stageSwitchToken, setStageSwitchToken] = useState(0);
  const selectedStageIdRef = useRef<string | null>(null);
  // "Buscar na conversa" do kebab → busca inline do ChatArea.
  const chatSearchRef = useRef<{ open: () => void } | null>(null);

  const setStageFromUrl = useCallback((id: string | null) => {
    selectedStageIdRef.current = id;
    setSelectedStageId(id);
  }, []);

  const queueStages = queueStagesProp ?? stages;

  // "Fulano está neste negócio" — mesma presença do Kanban (`_v2-client`).
  // Só entra na sala com o CUID: `?deal=<número>` virando CUID faria
  // join/leave/join na mesma abertura.
  const dealViewers = useEntityViewers("deal", stableDealIdForEffects(activeDealId));

  const { hydrated: stageHydrated } = useStageUrlSync(
    queueStages,
    selectedStageId,
    setStageFromUrl,
    pipelineId,
  );
  const stageRestorePending = !stageHydrated && queueStages.length > 0;

  // Etapa focada saiu da fila (ex.: desligou "Exibir todas as fases" com
  // Ganho focado) → volta para "Todas".
  useEffect(() => {
    if (!stageHydrated || !selectedStageId || queueStages.length === 0) return;
    if (queueStages.some((s) => s.id === selectedStageId)) return;
    selectedStageIdRef.current = null;
    setSelectedStageId(null);
  }, [stageHydrated, selectedStageId, queueStages]);
  const chromePending = queueBoardPending || stageRestorePending;
  const [recentlyMovedDealId, setRecentlyMovedDealId] = useState<string | null>(
    null,
  );
  const [detailsOpen, setDetailsOpen] = useState(false);
  // D4: "Mover de etapa" e "Trocar responsável" do menu do negócio abrem os seletores do cartão azul.
  const [stageMenuRequest, setStageMenuRequest] = useState(0);
  const [ownerMenuRequest, setOwnerMenuRequest] = useState(0);
  const canTransferOwner = useCan("deal:transfer_owner");
  const canEditDeal = useCan("deal:edit");
  const [asidePinned, setAsidePinned] = useState(false);

  const [pickedConversationId, setPickedConversationId] = useState<
    string | null
  >(null);
  const [convListOpen, setConvListOpen] = useState(false);

  useEffect(() => {
    setAsidePinned(readAsidePinned());
  }, []);

  const toggleAsidePinned = useCallback(() => {
    setAsidePinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ASIDE_PINNED_KEY, next ? "1" : "0");
      } catch {
        /* ignore quota / private mode */
      }
      return next;
    });
  }, []);

  /**
   * Experimento UX: ao sair do painel de chat pela borda direita, abre a
   * coluna CRM inline (DealDetailPanel — negócios + contatos), comprimindo
   * o chat. Saída à esquerda (fila) ou vertical não abre. `mouseleave` já
   * ignora filhos; o threshold evita flicker ao cruzar bordas / portais.
   */
  const CHAT_RIGHT_LEAVE_PX = 28;
  const handleChatPaneMouseLeave = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (!activeDealId || detailsOpen) return;
      const related = e.relatedTarget;
      if (related instanceof Node && e.currentTarget.contains(related)) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const leavingRight = e.clientX >= rect.right - CHAT_RIGHT_LEAVE_PX;
      if (!leavingRight) return;

      setDetailsOpen(true);
    },
    [activeDealId, detailsOpen],
  );

  /** Fecha a aside CRM ao sair com o mouse, salvo se estiver pinada. */
  const ASIDE_LEAVE_CLOSE_MS = 150;
  const asideLeaveCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const clearAsideLeaveCloseTimer = useCallback(() => {
    if (asideLeaveCloseTimerRef.current != null) {
      clearTimeout(asideLeaveCloseTimerRef.current);
      asideLeaveCloseTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAsideLeaveCloseTimer(), [clearAsideLeaveCloseTimer]);

  const handleAsideMouseEnter = useCallback(() => {
    clearAsideLeaveCloseTimer();
  }, [clearAsideLeaveCloseTimer]);

  const handleAsideMouseLeave = useCallback(
    (e: ReactMouseEvent<HTMLElement>) => {
      if (asidePinned) return;
      const related = e.relatedTarget;
      if (related instanceof Node && e.currentTarget.contains(related)) return;
      // Dropdowns/tooltips portaled (Radix) ainda "pertencem" à aside.
      if (
        related instanceof Element &&
        related.closest("[data-radix-portal], [data-radix-popper-content-wrapper]")
      ) {
        return;
      }

      clearAsideLeaveCloseTimer();
      asideLeaveCloseTimerRef.current = setTimeout(() => {
        asideLeaveCloseTimerRef.current = null;
        setDetailsOpen(false);
      }, ASIDE_LEAVE_CLOSE_MS);
    },
    [asidePinned, clearAsideLeaveCloseTimer],
  );

  useEffect(() => {
    setPickedConversationId(null);
  }, [activeDealId]);

  // Troca de deal (card → chat): fecha a aside CRM, salvo se estiver pinada.
  const prevActiveDealIdRef = useRef<string | null>(activeDealId);
  useEffect(() => {
    if (prevActiveDealIdRef.current === activeDealId) return;
    prevActiveDealIdRef.current = activeDealId;
    if (!asidePinned) setDetailsOpen(false);
  }, [activeDealId, asidePinned]);

  // Deep-link / seleção externa: se o deal ativo está em outra etapa, foca a aba.
  // Em "Todos" o deal já aparece na fila — focar a etapa dele aqui faria o
  // clique em "Todos" (que abre o 1º deal) saltar para a primeira etapa.
  // Roda uma vez por deal: o board refaz `stages` a cada refetch e, sem
  // isso, a fila voltava para a etapa do deal aberto ao clicar em outra.
  const stageFocusedForDealRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeDealId) {
      stageFocusedForDealRef.current = null;
      return;
    }
    if (stageFocusedForDealRef.current === activeDealId) return;
    if (selectedStageIdRef.current === null) {
      stageFocusedForDealRef.current = activeDealId;
      return;
    }
    const stage = queueStages.find((s) =>
      s.deals.some(
        (d) => d.id === activeDealId || String(d.number) === activeDealId,
      ),
    );
    if (!stage) return;
    stageFocusedForDealRef.current = activeDealId;
    if (selectedStageId !== stage.id) {
      selectedStageIdRef.current = stage.id;
      setSelectedStageId(stage.id);
    }
    // Só reage a mudança de deal (não a selectedStageId) pra não loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDealId, queueStages]);

  const filteredStages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hasAny =
      filter ||
      q ||
      filterAgent !== "all" ||
      filterStage !== "all" ||
      filterMsg !== "all" ||
      filterOverdue;
    if (!hasAny) return queueStages;

    const stagesSource =
      filterStage !== "all"
        ? queueStages.filter((s) => s.id === filterStage)
        : queueStages;

    return stagesSource.map((s) => ({
      ...s,
      deals: s.deals.filter((d) => {
        if (filter === "mine" && d.owner?.id !== currentUserId) return false;
        if (filter === "urgent" && !(d.priority === "HIGH" || d.isRotting))
          return false;
        if (
          filter === "vip" &&
          !d.tags?.some((t) => t.name.toLowerCase() === "vip")
        )
          return false;

        if (filterAgent === "none" && d.owner) return false;
        if (
          filterAgent !== "all" &&
          filterAgent !== "none" &&
          d.owner?.id !== filterAgent
        )
          return false;

        if (filterMsg === "unread" && !(d.unreadCount && d.unreadCount > 0))
          return false;
        if (filterMsg === "no-reply" && d.lastMessage?.direction !== "in")
          return false;

        if (filterOverdue && !d.hasOverdueActivity) return false;

        if (q) {
          return pipelineDealMatchesSearch(searchQuery, {
            title: d.title,
            contactName: d.contact?.name,
            contactEmail: d.contact?.email,
            contactPhone: d.contact?.phone,
            ownerName: d.owner?.name,
            productName: d.productName,
            tagNames: d.tags?.map((t) => t.name),
            dealNumber: d.number,
          });
        }

        return true;
      }),
    }));
  }, [
    queueStages,
    filter,
    currentUserId,
    searchQuery,
    filterAgent,
    filterStage,
    filterMsg,
    filterOverdue,
  ]);

  const sortedDeals = useMemo(() => {
    const source = selectedStageId
      ? filteredStages.filter((s) => s.id === selectedStageId)
      : filteredStages;

    const flat: (BoardDeal & { stageId: string })[] = source.flatMap((s) =>
      s.deals.map((d) => ({ ...d, stageId: s.id })),
    );

    // Horário da última mensagem, não a criação do lead.
    // Quem já foi respondido (última mensagem outbound) fica abaixo de
    // quem ainda espera — responder manda o card para baixo.
    const order = sortMode === "message_old" ? "asc" : "desc";
    return flat.sort((a, b) => compareQueueDeals(a, b, order));
  }, [filteredStages, selectedStageId, sortMode]);

  // Com o board paginado (50/etapa), `deals.length` sub-reporta — usa o
  // total real da etapa quando o backend o envia.
  const totalDeals = filteredStages.reduce(
    (sum, s) => sum + (s.totalCount ?? s.deals.length),
    0,
  );

  const activeDeal =
    sortedDeals.find(
      (d) =>
        d.id === activeDealId ||
        (activeDealId != null && String(d.number) === activeDealId),
    ) ??
    stages
      .flatMap((s) => s.deals.map((d) => ({ ...d, stageId: s.id })))
      .find(
        (d) =>
          d.id === activeDealId ||
          (activeDealId != null && String(d.number) === activeDealId),
      ) ??
    null;
  const { hideEvents, toggleHideEvents } = useHideChatEvents();

  useMobileChatChrome(!!activeDealId);
  // Nova interface: aberto por link (`?deal=`), o negócio pode não estar nesta página do funil (ainda carregando,
  // outro funil, filtro). As barras do app já saíram; sem isto o celular ficava na fila, sem barra nem voltar.
  const dealOnScreen = Boolean(activeDeal) || (d4 && Boolean(activeDealId));

  // A lista da caixa (`GET /api/conversations`) aplica visibilidade de
  // inbox e pode vir vazia mesmo com o negócio aberto no funil. O Kanban
  // lê os tickets em `GET /api/deals/:id` (contact.conversations). O Flow
  // usa essa mesma lista e só cai na caixa quando o detalhe não traz nada.
  const activeContactId =
    activeDeal?.contact?.id ?? detailDeal?.contactId ?? null;
  const { data: dealForChat, isLoading: dealChatLoading } = useDealDetail(
    activeDealId ?? null,
  );
  const dealConversations = useMemo(() => {
    const list =
      (
        dealForChat?.contact as
          | { conversations?: DealConversationSource[] }
          | null
          | undefined
      )?.conversations ?? [];
    return list.map(conversationFromDeal);
  }, [dealForChat]);
  const { data: inboxConversations = [], isLoading: inboxConversationsLoading } =
    useQuery({
      queryKey: ["saleshub-contact-conversations", activeContactId],
      queryFn: () => fetchContactConversations(activeContactId!),
      enabled: !!activeContactId && dealConversations.length === 0 && !dealChatLoading,
      staleTime: 30_000,
    });
  const contactConversations =
    dealConversations.length > 0 ? dealConversations : inboxConversations;
  const conversationsLoading =
    (!!activeDealId && dealChatLoading && !dealForChat) ||
    (dealConversations.length === 0 && inboxConversationsLoading);
  const activeConversation = useMemo(
    () => pickActiveConversation(contactConversations, pickedConversationId),
    [contactConversations, pickedConversationId],
  );

  const queryClient = useQueryClient();

  // Reabrir (envio em conversa encerrada / menu "+") gera um ticket novo:
  // aponta o hub pro id novo e recarrega a lista de conversas do contato.
  const handleConversationReopened = useCallback(
    (newConversationId: string) => {
      setPickedConversationId(newConversationId);
      queryClient.invalidateQueries({
        queryKey: ["saleshub-contact-conversations", activeContactId],
      });
      if (activeDealId) {
        queryClient.invalidateQueries({ queryKey: dealDetailKey(activeDealId) });
      }
    },
    [activeContactId, activeDealId, queryClient],
  );

  // Encerrar (Composer ou kebab do host) — o card/lista do contato muda de
  // status; recarrega a lista de conversas do contato.
  function handleConversationResolved() {
    queryClient.invalidateQueries({
      queryKey: ["saleshub-contact-conversations", activeContactId],
    });
  }

  const resolveDealNumber = useCallback(
    (dealId: string) => {
      const d = stages
        .flatMap((s) => s.deals)
        .find((x) => x.id === dealId);
      return d?.number ?? null;
    },
    [stages],
  );

  const handleSelectDeal = useCallback(
    (dealId: string) => {
      onActiveDealChange(dealId, resolveDealNumber(dealId));
    },
    [onActiveDealChange, resolveDealNumber],
  );

  const handleSelectStage = useCallback((stageId: string | null) => {
    if (selectedStageIdRef.current === stageId) return;
    selectedStageIdRef.current = stageId;
    setSelectedStageId(stageId);
    setStageSwitchToken((t) => t + 1);
  }, []);

  const handleDeselectDeal = useCallback(() => {
    onActiveDealChange(null);
  }, [onActiveDealChange]);

  const handleDealMoved = useCallback((dealId: string) => {
    // Highlight visual por 1.5s pra sinalizar o "salto" entre etapas.
    setRecentlyMovedDealId(dealId);
    const t = setTimeout(() => setRecentlyMovedDealId(null), 1500);
    return () => clearTimeout(t);
  }, []);

  const ribbonScrollRef = useRef<HTMLDivElement>(null);

  const funnelStages = useMemo(
    () =>
      filteredStages.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        // Com board paginado (50/etapa) `deals.length` sub-reporta — usa o
        // total real da etapa quando o backend o envia.
        count: s.totalCount ?? s.deals.length,
        d4Tone: flowStageToneD4(stages, s.id),
      })),
    [filteredStages, stages],
  );

  /** Header da fila — espelha o header de coluna do kanban CRM. */
  const queueStageHeader = useMemo(() => {
    if (selectedStageId) {
      const stage = filteredStages.find((s) => s.id === selectedStageId);
      if (stage) {
        return {
          name: stage.name,
          color: stage.color || "var(--brand-primary)",
          // Com board paginado (50/etapa) `deals.length` sub-reporta — usa o
          // total real da etapa quando o backend o envia.
          count: stage.totalCount ?? stage.deals.length,
          totalValue: stage.deals.reduce(
            (sum, d) => sum + dealNumericValue(d.value),
            0,
          ),
        };
      }
    }
    return {
      name: "Todos",
      color: "var(--brand-primary)",
      count: totalDeals,
      totalValue: filteredStages.reduce(
        (sum, s) =>
          sum +
          s.deals.reduce((a, d) => a + dealNumericValue(d.value), 0),
        0,
      ),
    };
  }, [filteredStages, selectedStageId, totalDeals]);

  // Restante da etapa visível (ou soma em Todos). Badge 874 + 6 cards
  // no DOM = ainda há página no servidor, mesmo se `hasMore` vier false.
  const queueRemaining = useMemo(() => {
    const source = selectedStageId
      ? filteredStages.filter((s) => s.id === selectedStageId)
      : filteredStages;
    return source.reduce((sum, s) => {
      const total = s.totalCount ?? s.deals.length;
      return sum + Math.max(0, total - s.deals.length);
    }, 0);
  }, [filteredStages, selectedStageId]);
  const canLoadMoreServer = Boolean(queueHasMore) && queueRemaining > 0;

  // ────────────────────────────────────────────────────────────────────
  // Navegacao por teclado — faz o Sales Hub ser 100% navegavel sem sair
  // da tela:
  //   ↑ / ↓  →  navega entre cards da Fila (seleciona o deal anterior/proximo)
  //   ← / →  →  navega entre etapas do funil (filtra a Fila)
  //   Esc    →  deseleciona o deal ativo (volta ao estado inicial)
  //
  // Ignora a key se o foco estiver em input/textarea/contenteditable pra
  // nao conflitar com a busca da fila ou com a digitacao no Composer.
  // Root do container marcado com ref + tabIndex=-1 pra garantir foco
  // programatico quando o usuario clica em qualquer area do hub.
  // ────────────────────────────────────────────────────────────────────
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function isEditableTarget(t: EventTarget | null): boolean {
      if (!t || !(t instanceof HTMLElement)) return false;
      const tag = t.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (t.isContentEditable) return true;
      return false;
    }

    function onKey(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return;
      // Protege contra navegacao quando o hub nao esta no viewport.
      if (!rootRef.current) return;

      if (e.key === "Escape") {
        if (detailsOpen) {
          e.preventDefault();
          setDetailsOpen(false);
          return;
        }
        if (activeDealId) {
          e.preventDefault();
          handleDeselectDeal();
        }
        return;
      }

      // ↑ / ↓ — navega entre cards da fila
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (sortedDeals.length === 0) return;
        e.preventDefault();
        const curIdx = sortedDeals.findIndex((d) => d.id === activeDealId);
        const step = e.key === "ArrowDown" ? 1 : -1;
        const nextIdx =
          curIdx < 0
            ? e.key === "ArrowDown"
              ? 0
              : sortedDeals.length - 1
            : Math.max(0, Math.min(sortedDeals.length - 1, curIdx + step));
        const nextDeal = sortedDeals[nextIdx];
        if (nextDeal) handleSelectDeal(nextDeal.id);
        return;
      }

      // ← / → — navega entre etapas do funil.
      // Inclui a opcao "Todas" (id=null) como posicao 0; as etapas em
      // `filteredStages` ocupam posicoes 1..N. Mantem a selecao ciclica
      // dentro desse intervalo.
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const ids: (string | null)[] = [null, ...filteredStages.map((s) => s.id)];
        const curIdx = ids.findIndex((id) => id === selectedStageId);
        const step = e.key === "ArrowRight" ? 1 : -1;
        const nextIdx = Math.max(0, Math.min(ids.length - 1, curIdx + step));
        if (nextIdx === curIdx) return;
        e.preventDefault();
        handleSelectStage(ids[nextIdx] ?? null);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    activeDealId,
    detailsOpen,
    handleDeselectDeal,
    handleSelectDeal,
    handleSelectStage,
    sortedDeals,
    filteredStages,
    selectedStageId,
  ]);

  const hubChromeCompact = false;

  // Board/etapa ainda sem dados: UM loading na área de conteúdo. Desenhar o
  // ribbon e o header da fila aqui pintava "Todos 0" / "…" — preview falso do
  // layout final. Os gates que alimentam `chromePending` são todos limitados
  // (snapshot, erro ou hold de 50ms), então isto nunca fica preso.
  if (chromePending) {
    return <AppLoading variant="inline" className="h-full min-h-0 flex-1" />;
  }

  return (
    // Root transparente: deixa o mesh lavanda do v2-screen aparecer
    // (mesmo contraste coluna/card do kanban). Estrutura split preservada.
    <div
      ref={rootRef}
      className="relative flex h-full flex-col bg-transparent"
      tabIndex={-1}
    >
      {d4 ? (
        // Protótipo `.b-fl-rib`: só as etapas; total, ordenação e atualizar ficam no topo da fila.
        <div className="d4-fl-bar">
          <StageRibbon
            stages={funnelStages}
            selectedStageId={selectedStageId}
            onSelectStage={handleSelectStage}
            totalDeals={totalDeals}
            scrollerRef={ribbonScrollRef}
            d4
            selectedValue={formatBrlD4(queueStageHeader.totalValue)}
          />
        </div>
      ) : (
        <StageRibbon
          stages={funnelStages}
          selectedStageId={selectedStageId}
          onSelectStage={handleSelectStage}
          totalDeals={totalDeals}
          compact={hubChromeCompact}
          scrollerRef={ribbonScrollRef}
        />
      )}

      <div
        className={cn(
          "relative min-h-0 flex-1 overflow-hidden",
          // Grid estável (evita flex↔grid) + transition de colunas ao
          // abrir/fechar chat ou aside — sem thrash nos cards da fila.
          // Sempre split no desktop (fila ~300px + chat): evita cards
          // “gigantes” na 1ª abertura / sem deal selecionado.
          "grid grid-cols-1 grid-rows-[minmax(0,1fr)] gap-3 md:grid-rows-1 md:transition-[grid-template-columns] md:duration-[720ms] md:ease-[cubic-bezier(0.22,1,0.36,1)] md:motion-reduce:transition-none",
          // 3 tracks sempre no md p/ interpolar grid-template-columns no
          // open/close do aside sem thrash. A 3ª fechada é `minmax(0px,0px)`
          // e não `0fr`: track de tipo diferente da aberta não interpola —
          // o browser anima discreto e a coluna salta na metade do tempo.
          // Aberta é 360px fixo (mesma largura fixa do aside) para que o
          // fechamento só clipe a coluna, sem re-layoutar o CRM inteiro.
          // Entrada e saída: mesma curva, um pouco mais lenta/fluida que o
          // drawer global (500ms / power3.out).
          //
          // Tablet (768–1023 px): só 2 tracks — fila (mín. 300px, nunca
          // espremida) + conversa. O CRM do negócio não ganha track (300 +
          // 360 não cabem e o chat ia a ~0): vira gaveta sobre a conversa
          // (ver `<aside>` abaixo). A partir de `lg` volta o grid de 3 tracks.
          "md:grid-cols-[minmax(300px,34%)_minmax(0,1fr)]",
          detailsOpen && activeDeal
            ? "lg:grid-cols-[300px_minmax(0,1fr)_minmax(360px,360px)]"
            : "lg:grid-cols-[300px_minmax(0,1fr)_minmax(0px,0px)]",
          d4 && "d4-fl-main",
        )}
        data-panel={d4 && detailsOpen && activeDeal ? "" : undefined}
      >
        {/* Coluna 1 — Fila: superfície igual `KanbanColumn`
            (`glass-bg` semitransparente sobre lavanda + cards `glass-bg-strong`). */}
        <div
          className={cn(
            d4
              ? "d4-flq-col flex min-h-0 flex-col"
              : "flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--glass-border-subtle)] bg-[var(--glass-bg)] shadow-[var(--glass-shadow-sm)] backdrop-blur-md",
            dealOnScreen
              ? "hidden min-w-0 md:flex"
              : "min-w-0",
          )}
          aria-busy={d4 && queueRefreshing ? true : undefined}
        >
          {d4 ? (
            // Protótipo `.b-fl-qhead` + `.b-fl-qtools`: "Todos 12" e o total; embaixo, ordenação e atualizar.
            <>
              <header className="d4-flq-head">
                <h2 className="d4-flq-title">{queueStageHeader.name}</h2>
                <span className="d4-count">{queueStageHeader.count}</span>
                <p className="d4-flq-sum" title={`Valor total em ${queueStageHeader.name}`}>
                  <span className="d4-sr">Total em {queueStageHeader.name}: </span>
                  {formatBrlD4(queueStageHeader.totalValue)}
                </p>
              </header>
              <div className="d4-flq-tools">
                <DealQueueSortMenu sortMode={sortMode} onSortModeChange={onSortModeChange} fullWidth />
                {onRefreshQueue ? (
                  <D4Tip>
                    <button
                      type="button"
                      className="d4-btn d4-flq-ref"
                      data-variant="ghost"
                      aria-label={queueRefreshing ? "Sincronizando fila…" : "Atualizar fila"}
                      title={queueRefreshing ? "Sincronizando fila…" : "Atualizar fila"}
                      onClick={onRefreshQueue}
                      disabled={queueRefreshing}
                    >
                      <IconRefresh aria-hidden className={queueRefreshing ? "animate-spin" : undefined} />
                    </button>
                  </D4Tip>
                ) : null}
              </div>
            </>
          ) : (
          <header className="relative shrink-0 border-b border-[var(--glass-border-subtle)] bg-[var(--glass-bg-strong)] px-3 py-2.5 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <h3 className="min-w-0 truncate font-display text-[14px] font-bold tracking-tight text-[var(--text-primary)]">
                  {queueStageHeader.name}
                </h3>
                <span
                  className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 font-display text-[11px] font-bold text-white"
                  style={{ background: queueStageHeader.color }}
                >
                  {queueStageHeader.count}
                </span>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <DealQueueSortMenu
                  sortMode={sortMode}
                  onSortModeChange={onSortModeChange}
                  fullWidth
                />
              </div>
              {onRefreshQueue ? (
                <TooltipGlass
                  label={queueRefreshing ? "Sincronizando fila…" : "Atualizar fila"}
                  side="bottom"
                >
                  <button
                    type="button"
                    aria-label={queueRefreshing ? "Sincronizando fila" : "Atualizar fila"}
                    onClick={onRefreshQueue}
                    disabled={queueRefreshing}
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)] disabled:opacity-100",
                      queueRefreshing &&
                        "border-[var(--brand-primary)]/40 text-[var(--brand-primary)]",
                    )}
                  >
                    <IconRefresh
                      className={cn("size-3.5", queueRefreshing && "animate-spin")}
                      strokeWidth={2.2}
                      aria-hidden
                    />
                  </button>
                </TooltipGlass>
              ) : null}
            </div>
            <div
              className="mt-1.5 h-[2px] w-full rounded-full opacity-90"
              style={{ backgroundColor: queueStageHeader.color }}
              aria-hidden
            />
            <p className="mt-1.5 text-[11px] tabular-nums text-[var(--text-muted)]">
              {formatCurrency(queueStageHeader.totalValue)}
            </p>
          </header>
          )}

          <DealQueue
            deals={sortedDeals}
            // Menu "Mover" do card: TODAS as etapas do funil. A fila pode
            // estar filtrada (ex.: só Perdido) — passar `filteredStages`
            // deixava o menu só com a etapa atual, sem para onde mover.
            stages={stages}
            activeDealId={activeDealId}
            onSelectDeal={handleSelectDeal}
            onDeselect={handleDeselectDeal}
            recentlyMovedDealId={recentlyMovedDealId}
            sortMode={sortMode}
            hasMoreServer={canLoadMoreServer}
            remainingCount={queueRemaining}
            loadingMore={queueLoadingMore}
            isLoading={chromePending}
            loadError={queueLoadError}
            onRetry={onRefreshQueue}
            onLoadMore={() => onQueueLoadMore?.(selectedStageId)}
            selectedStageId={selectedStageId}
            stageSwitchToken={stageSwitchToken}
            pipelineId={pipelineId}
            statusFilter={statusFilter}
            onMoved={handleDealMoved}
            onOpenFullDeal={onOpenFullDeal}
          />
        </div>

        {/* D4: alça entre a fila e a conversa (protótipo `d4-rs.js`, 280–560; a conversa fica com 400 px ou mais). */}
        {d4 ? (
          <D4GridResizer k="flq" side="end" min={280} max={560} col=".d4-flq-col" chat=".d4-fl-chat" label="Redimensionar fila de negócios" />
        ) : null}

        {/* Coluna 2 — Chat. Sem deal: empty state (fila continua ~300px).
            Com deal: conversa; com CRM: [fila | chat | aside].
            No mobile, detalhes abertos escondem o chat p/ a aside ocupar a tela. */}
        <div
          onMouseLeave={handleChatPaneMouseLeave}
          className={cn(
            d4
              ? "d4-fl-chat flex min-h-0 min-w-0 flex-col overflow-hidden"
              : "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--glass-border-subtle)] bg-[var(--glass-bg)] shadow-[var(--glass-shadow-sm)] backdrop-blur-md",
            // Mobile: sem deal a fila ocupa a tela; com deal o chat entra.
            !dealOnScreen && "hidden md:flex",
            detailsOpen && activeDeal && "max-md:hidden",
          )}
        >
          {/* D4: no celular o Voltar fica no cabeçalho da conversa (protótipo `.b-fl-back`). */}
          {activeDeal && d4 ? null : activeDeal ? (
            <div className="flex shrink-0 items-center gap-1 border-b border-[var(--glass-border-subtle)] bg-[var(--glass-bg)] px-2 py-1.5 md:hidden">
              <button
                type="button"
                onClick={handleDeselectDeal}
                className="flex shrink-0 items-center gap-1 rounded-[var(--radius-md)] px-1.5 py-1 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"
              >
                <IconArrowLeft size={14} stroke={2} />
                Voltar
              </button>
              <span className="min-w-0 truncate text-[12px] text-[var(--text-muted)]">
                {activeDeal.contact?.name ?? activeDeal.title ?? ""}
              </span>
            </div>
          ) : null}
          {d4 && activeDealId && (dealMissing || !activeContactId || conversationsLoading || !activeConversation) ? (
            // Celular: sem o cabeçalho da conversa (carregando, sem contato, sem conversa), o Voltar fica aqui.
            <div className="d4-fl-solo md:hidden">
              <button type="button" className="d4-btn" data-variant="ghost" onClick={handleDeselectDeal}>
                <IconArrowLeft aria-hidden />
                <span>Voltar ao funil</span>
              </button>
            </div>
          ) : null}
          {!activeDealId ? (
            <SalesHubChatEmptyState
              title="Selecione um negócio"
              subtitle="Escolha um card na fila à esquerda para abrir a conversa."
              d4Icon={d4 ? IconRoute : undefined}
            />
          ) : d4 && dealMissing && !activeDeal ? (
            <SalesHubChatEmptyState
              title="Não foi possível abrir este negócio"
              subtitle="Ele pode ter sido excluído, ou você não tem acesso a ele."
              d4Icon={IconRouteOff}
            />
          ) : !activeDeal && !detailDeal ? (
            <ConversationPaneSkeleton />
          ) : !activeContactId ? (
            <SalesHubChatEmptyState
              title={d4 ? "Negócio sem contato" : "Deal sem contato"}
              subtitle={
                d4
                  ? "Este negócio não tem contato vinculado. Vincule um contato para iniciar a conversa."
                  : "Este deal nao tem contato vinculado — atribua um contato para iniciar a conversa."
              }
              d4Icon={d4 ? IconUserOff : undefined}
            />
          ) : conversationsLoading ? (
            <ConversationPaneSkeleton />
          ) : !activeConversation ? (
            <SalesHubChatEmptyState
              title="Sem conversa aberta"
              subtitle={`${activeDeal?.contact?.name ?? detailDeal?.name ?? "Este contato"} ainda ${d4 ? "não" : "nao"} tem nenhuma conversa. Abra uma nova a partir do Inbox.`}
              d4Icon={d4 ? IconMessageCircleOff : undefined}
            />
          ) : (
            <SalesHubChat
              key={activeConversation.id}
              conversationId={activeConversation.id}
              conversationStatus={activeConversation.status}
              lastInboundAt={activeConversation.lastInboundAt ?? null}
              contactId={activeContactId}
              contactName={
                activeDeal?.contact?.name ??
                activeDeal?.title ??
                detailDeal?.name ??
                ""
              }
              contactPhone={
                activeDeal?.contact?.phone ?? detailDeal?.phone ?? null
              }
              contactChannel={
                activeConversation.channel ?? activeDeal?.channel ?? null
              }
              dealId={activeDeal?.id ?? activeDealId ?? ""}
              pipelineId={pipelineId}
              assignedToId={activeConversation.assignedToId ?? null}
              assignedToName={activeConversation.assignedTo?.name ?? null}
              d4={d4}
              departmentId={
                activeConversation.departmentId ??
                activeConversation.department?.id ??
                null
              }
              requireTabulationOnClose={
                activeConversation.department?.requireTabulationOnClose ?? false
              }
              onConversationReopened={handleConversationReopened}
              onResolved={handleConversationResolved}
              searchControlRef={chatSearchRef}
              d4OnBack={d4 ? handleDeselectDeal : undefined}
              dealTitle={activeDeal?.title}
              d4UnreadCount={d4 ? activeDeal?.unreadCount : undefined}
              d4HeadContext={d4 ? (activeDeal?.title ?? detailDeal?.name ?? null) : null}
              d4MenuLead={
                // D4: "Ocultar eventos" já está no ⋯ (mesmo hook); aqui só "Conversas do contato".
                d4 && contactConversations.length > 1
                  ? (close) => (
                      <button
                        type="button"
                        role="menuitem"
                        aria-haspopup="dialog"
                        className="d4-menu-item"
                        onClick={() => {
                          close();
                          setConvListOpen(true);
                        }}
                      >
                        <MessagesIcon aria-hidden />
                        <span>Conversas do contato</span>
                      </button>
                    )
                  : undefined
              }
              d4HeaderTrailingSlot={
                // Sem o negócio nesta página do funil não há painel para abrir: o botão fica à vista, desligado.
                d4 ? (
                  <button
                    type="button"
                    className="d4-btn d4-ix-side"
                    aria-pressed={detailsOpen && !!activeDeal}
                    disabled={!activeDeal}
                    title={activeDeal ? "Detalhes do negócio" : "Este negócio não está na fila aberta. Abra pelo Kanban ou pela Lista para ver os detalhes."}
                    onClick={() => setDetailsOpen((v) => !v)}
                  >
                    <IconLayoutSidebarRight aria-hidden />
                    <span className="d4-ix-side-x">Negócio</span>
                    <span className="d4-sr"> (detalhes do negócio)</span>
                  </button>
                ) : null
              }
              headerActionsSlot={
                <>
                  {/* D4: "Ocultar eventos" fica só no ⋯ da conversa (protótipo `cv-menu`). */}
                  {d4 ? null : (
                  <TooltipHost
                    label={hideEvents ? "Mostrar eventos" : "Ocultar eventos"}
                    side="bottom"
                  >
                    <button
                      type="button"
                      aria-label={hideEvents ? "Mostrar eventos" : "Ocultar eventos"}
                      aria-pressed={hideEvents}
                      onClick={toggleHideEvents}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full transition-colors",
                        hideEvents
                          ? "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]",
                      )}
                    >
                      {hideEvents ? (
                        <IconEyeOff className="size-4" strokeWidth={1.7} />
                      ) : (
                        <IconEye className="size-4" strokeWidth={1.7} />
                      )}
                    </button>
                  </TooltipHost>
                  )}
                  {/* Quem mais está neste negócio — ao lado do botão de ligação. */}
                  <DealViewersStack viewers={dealViewers} variant="banner" />
                  <WhatsappCallChip
                    conversationId={activeConversation.id}
                    channel={
                      activeConversation.channel ?? activeDeal?.channel ?? null
                    }
                    hasCalling={conversationHasCallingHint(activeConversation)}
                    contactName={
                      activeDeal?.contact?.name ??
                      activeDeal?.title ??
                      detailDeal?.name ??
                      ""
                    }
                  />
                  {/* D4: "Conversas do contato" vai para o ⋯ da conversa. */}
                  {d4 ? null : contactConversations.length > 1 ? (
                    <TooltipHost label="Conversas do contato" side="bottom">
                      <button
                        type="button"
                        aria-label="Conversas do contato"
                        onClick={() => setConvListOpen(true)}
                        className="flex size-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--brand-primary)]"
                      >
                        <MessagesIcon className="size-4" strokeWidth={1.7} />
                      </button>
                    </TooltipHost>
                  ) : null}
                  {d4 ? null : (
                  <TooltipHost label="Detalhes do negócio" side="bottom">
                    <button
                      type="button"
                      aria-label="Detalhes do negócio"
                      aria-pressed={detailsOpen}
                      onClick={() => setDetailsOpen((v) => !v)}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full transition-colors",
                        detailsOpen
                          ? "bg-[var(--color-enterprise-bg)] text-[var(--brand-primary)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--brand-primary)]",
                      )}
                    >
                      <Briefcase className="size-4" strokeWidth={1.7} />
                    </button>
                  </TooltipHost>
                  )}
                </>
              }
            />
          )}
        </div>

        {/* Coluna 3 — CRM inline (DealDetailPanel crmOnly): comprime o chat,
            sem Sheet/scrim. Abre via briefcase ou mouse leave na borda direita.
            Mantida montada com deal ativo p/ slide-out (track 0 + transform)
            antes do colapso; no mobile some do fluxo quando fechada. */}
        {/* D4: alça entre a conversa e os detalhes (320–560), só com o painel aberto. */}
        {d4 && activeDeal && detailsOpen ? (
          <D4GridResizer k="flp" side="start" min={320} max={560} col=".d4-fl-aside" chat=".d4-fl-chat" label="Redimensionar detalhes do negócio" onMouseEnter={handleAsideMouseEnter} onMouseLeave={handleAsideMouseLeave} />
        ) : null}
        {activeDeal ? (
          <aside
            className={cn(
              d4
                ? "d4-fl-aside min-h-0 min-w-0 flex-col overflow-hidden"
                : "min-h-0 min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] border bg-[var(--glass-bg-modal)] backdrop-blur-md",
              // Mesmos tokens da gaveta de Configurações: desliza 100px,
              // abre com power3.out e fecha mais curto. `border-color`
              // e `box-shadow` ficam FORA da lista de transição: repintar
              // sombra a cada frame de um painel com backdrop-blur é o que
              // mais custa aqui, e a troca instantânea some no movimento.
              // Largura fixa em vez de `min-width` animada: a coluna que
              // encolhe passa a só clipar o painel, sem reflow do CRM.
              // Só `transform` (sem opacity): ease-out no fade esvaziava o
              // painel no começo da saída e deixava o container “fantasma”.
              "md:w-[360px] md:shrink-0",
              // Tablet: gaveta sobre a conversa (sem track próprio).
              "md:max-lg:absolute md:max-lg:inset-y-0 md:max-lg:right-0 md:max-lg:z-30 md:max-lg:w-[min(360px,92%)]",
              "md:transition-transform md:duration-[720ms] md:ease-[cubic-bezier(0.22,1,0.36,1)] md:motion-reduce:transition-none",
              detailsOpen
                ? "flex border-[var(--glass-border-subtle)] shadow-[var(--glass-shadow-sm)] md:translate-x-0 md:max-lg:shadow-[0_12px_32px_rgba(15,23,42,0.28)]"
                : "pointer-events-none hidden border-transparent shadow-none md:flex md:translate-x-[100px] md:max-lg:translate-x-[110%]",
            )}
            aria-label="Detalhes do negócio"
            aria-hidden={!detailsOpen}
            // D4: fechado, continua montado para a animação; nada dentro recebe foco nem é lido.
            inert={d4 && !detailsOpen ? true : undefined}
            onMouseEnter={handleAsideMouseEnter}
            onMouseLeave={handleAsideMouseLeave}
          >
            {/* Sem chrome branco: pin/X vão no hero azul do DealDetailPanel. */}
            <div className={d4 ? "min-h-0 flex-1 overflow-hidden" : "min-h-0 flex-1 overflow-hidden bg-[var(--glass-bg)]"}>
              <DealDetailPanel
                crmOnly
                isOpen={detailsOpen}
                onClose={() => setDetailsOpen(false)}
                deal={detailDeal}
                funnelSegments={stages.map((s) => ({
                  id: s.id,
                  name: s.name,
                  color: s.color || "var(--brand-primary)",
                  position: s.position,
                  isWon: s.isWon,
                  isLost: s.isLost,
                  winProbability: s.winProbability,
                }))}
                stageDropdownSlot={
                  activeDeal.stageId ? (
                    d4 ? (
                    <HubDealStageD4
                      dealId={activeDeal.id}
                      currentStageId={activeDeal.stageId}
                      stages={stages}
                      pipelineId={pipelineId}
                      statusFilter={statusFilter}
                      openRequest={stageMenuRequest}
                      stageEnteredAt={activeDeal.stageEnteredAt}
                    />
                    ) : (
                    <HubStageDropdown
                      dealId={activeDeal.id}
                      currentStageId={activeDeal.stageId}
                      stages={stages}
                      pipelineId={pipelineId}
                      statusFilter={statusFilter}
                    />
                    )
                  ) : undefined
                }
                productsSlot={
                  <div className={cn("flex flex-col", d4 ? "gap-3.5" : "gap-3")}>
                    <DealProductsSection dealId={activeDeal.id} compact />
                    <DealQuotasSection dealId={activeDeal.id} />
                    <DealCompaniesSection dealId={activeDeal.id} />
                  </div>
                }
                // Paridade com o aside do Kanban: chips + "+" no canto
                // direito, para gerenciar tags sem sair do Flow.
                tagsSlot={(() => {
                  const allTags = activeDeal.tags ?? [];
                  // D4: mesma peça da ficha do contato (até 2 etiquetas, "+N" e o botão que abre a lista).
                  if (d4) return <DealTagsD4 board dealId={activeDeal.id} currentTags={allTags} />;
                  return (
                    <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5">
                      {allTags.slice(0, 2).map((t) => (
                        <TooltipGlass key={t.id} label={t.name} side="top">
                          <TagChip
                            name={t.name}
                            color={t.color}
                            className="min-w-0 max-w-full shrink"
                          />
                        </TooltipGlass>
                      ))}
                      <span className="ml-auto shrink-0 pl-1">
                        <TagsPopover
                          dealId={activeDeal.id}
                          currentTags={allTags}
                          pipelineId={pipelineId}
                          statusFilter={statusFilter}
                          trigger={
                            <span className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-dashed border-white/35 px-2.5 py-0.5 font-display text-[11px] font-semibold text-white/70 transition-colors hover:border-white hover:text-white">
                              <Plus size={10} />
                              {allTags.length === 0 ? "Adicionar" : ""}
                            </span>
                          }
                        />
                      </span>
                    </div>
                  );
                })()}
                customFieldsSlot={customFieldsSlot}
                // D4 (protótipo `[data-b=deal-owner]`): responsável no cartão azul do painel, como na página do negócio.
                ownerSlot={
                  d4 ? (
                    <AssigneePopover
                      dealId={activeDeal.id}
                      currentOwnerId={activeDeal.owner?.id ?? null}
                      currentOwnerName={activeDeal.owner?.name ?? null}
                      pipelineId={pipelineId}
                      statusFilter={statusFilter}
                      openRequest={ownerMenuRequest}
                      trigger={
                        activeDeal.owner?.name ? (
                          <D4OwnerPill
                            trigger
                            name={activeDeal.owner.name}
                            imageUrl={activeDeal.owner.avatarUrl ?? null}
                          />
                        ) : (
                          <D4OwnerEmptyPill />
                        )
                      }
                    />
                  ) : undefined
                }
                contactFieldConfigSlot={contactFieldConfigSlot}
                dealFieldConfigSlot={dealFieldConfigSlot}
                headerActionsSlot={
                  d4 ? (
                    <>
                      {/* Protótipo `[data-b=deal-menu]`: o menu do negócio no painel do Flow, com
                          "Marcar como ganho/perdido" (o Flow não tem botões Ganho/Perdido soltos). */}
                      <DealActionsMenu
                        variant="d4"
                        dealId={activeDeal.id}
                        currentStatus={activeDeal.status ?? "OPEN"}
                        pipelineId={pipelineId}
                        statusFilter={statusFilter}
                        onOpen={onOpenFullDeal ? () => onOpenFullDeal(activeDeal.id) : undefined}
                        onMoveStage={activeDeal.stageId ? () => setStageMenuRequest((n) => n + 1) : undefined}
                        onChangeOwner={canTransferOwner || (canEditDeal && !activeDeal.owner?.id) ? () => setOwnerMenuRequest((n) => n + 1) : undefined}
                        ariaLabel={`Mais ações do negócio ${activeDeal.title ?? ""}`.trim()}
                        trigger={
                          <D4Tip>
                            <span className="d4-btn" data-variant="icon" title="Mais ações">
                              <IconDots aria-hidden />
                            </span>
                          </D4Tip>
                        }
                      />
                      <button
                        type="button"
                        className="d4-btn"
                        data-variant="icon"
                        aria-pressed={asidePinned}
                        aria-label={asidePinned ? "Desafixar painel" : "Fixar painel"}
                        title={
                          asidePinned
                            ? "Desafixar painel (fecha ao trocar de negócio)"
                            : "Fixar painel (permanece ao trocar de negócio)"
                        }
                        onClick={toggleAsidePinned}
                      >
                        {asidePinned ? <PinFilled aria-hidden /> : <Pin aria-hidden />}
                      </button>
                      <D4Tip>
                        <button
                          type="button"
                          className="d4-btn"
                          data-variant="icon"
                          aria-label="Fechar"
                          title="Fechar"
                          onClick={() => setDetailsOpen(false)}
                        >
                          <X aria-hidden />
                        </button>
                      </D4Tip>
                    </>
                  ) : (
                  <>
                    <TooltipHost
                      label={
                        asidePinned
                          ? "Desafixar painel (fecha ao trocar de deal)"
                          : "Fixar painel (permanece ao trocar de deal)"
                      }
                      side="bottom"
                    >
                      <button
                        type="button"
                        aria-label={
                          asidePinned ? "Desafixar painel" : "Fixar painel"
                        }
                        aria-pressed={asidePinned}
                        onClick={toggleAsidePinned}
                        className={cn(
                          "flex size-8 items-center justify-center rounded-[var(--radius-md)] transition-colors",
                          asidePinned
                            ? "bg-sky-400/20 text-sky-300"
                            : "text-sky-300/90 hover:bg-white/10 hover:text-sky-200",
                        )}
                      >
                        {asidePinned ? (
                          <PinFilled className="size-4" strokeWidth={1.7} />
                        ) : (
                          <Pin className="size-4" strokeWidth={1.7} />
                        )}
                      </button>
                    </TooltipHost>
                    <button
                      type="button"
                      aria-label="Fechar"
                      onClick={() => setDetailsOpen(false)}
                      className="flex size-8 items-center justify-center rounded-[var(--radius-md)] text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="size-4" />
                    </button>
                  </>
                  )
                }
              />
            </div>
          </aside>
        ) : null}
      </div>

      <Dialog open={convListOpen} onOpenChange={setConvListOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Conversas do contato</DialogTitle>
          </DialogHeader>
          {d4 ? <DialogClose /> : null}
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {contactConversations.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={cn(
                    "w-full rounded-[var(--radius-md)] px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--glass-bg-strong)]",
                    c.id === activeConversation?.id &&
                      "bg-[var(--color-enterprise-bg)] font-medium text-[var(--brand-primary)]",
                  )}
                  onClick={() => {
                    setPickedConversationId(c.id);
                    setConvListOpen(false);
                  }}
                >
                  <span className="font-medium capitalize">{c.channel}</span>
                  {d4 ? (
                    <ContactConversationMetaD4 status={c.status} updatedAt={c.updatedAt} />
                  ) : (
                    <>
                      <span className="text-[var(--text-muted)]">
                        {" "}
                        · {c.status}
                      </span>
                      <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                        {new Date(c.updatedAt).toLocaleString("pt-BR")}
                      </span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
