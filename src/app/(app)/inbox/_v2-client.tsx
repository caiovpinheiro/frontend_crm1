"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-permission";
import { useCan, useMyPermissions } from "@/hooks/use-my-permissions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import dynamic from "next/dynamic";
import { NavRail } from "@/components/crm/nav-rail";
import { ConversationColumn, firstVisibleConversationId } from "@/components/crm/conversation-column";
import { KeepPeekPanel } from "@/features/keeps/keep-peek-panel";

const FavoritesPanel = dynamic(
  () =>
    import("@/components/crm/favorites-panel").then((m) => ({
      default: m.FavoritesPanel,
    })),
  { ssr: false },
);
// ChatArea + "digitando…" (SSE typing do agente/visitante) — o hook de
// typing fica no wrapper para não re-renderizar a página a cada evento.
const ChatAreaWithTyping = dynamic(
  () =>
    import("@/features/inbox-v2/extras/chat-area-with-typing").then((m) => ({
      default: m.ChatAreaWithTyping,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-0 flex-1 bg-[var(--glass-bg-base)]" />
    ),
  },
);
import {
  InboxPeriodCalendar,
  isInboxPeriodActive,
} from "@/features/inbox-v2/extras/inbox-period-calendar";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { IconBuilding, IconCircleCheck, IconLayoutSidebarRight } from "@tabler/icons-react";
import { D4Badge, D4ChannelChip } from "@/components/crm/d4";
import { ConversationResolveButton } from "@/features/inbox-v2/extras/conversation-resolve-button";
import { ComposerAutomationsButtonD4 } from "@/features/inbox-v2/extras/composer-automations-d4";
import { SignatureMenuRow } from "@/features/inbox-v2/extras/composer/signature-menu-row";
import {
  ColumnResizer,
  setGridVar,
  useStoredWidth,
} from "@/components/crm/column-resizer";
import {
  INBOX_ASIDE_DRAG,
  INBOX_LIST_DRAG,
  resolveInboxPanelWidths,
  resolveInboxD4TabletListWidth,
  resolveInboxTabletListWidth,
} from "@/features/inbox-v2/inbox-panel-widths";
import { useMediaQuery, useViewportLayout } from "@/hooks/use-media-query";
import { useLayoutViewportWidth, useNavRailWidth } from "@/hooks/use-viewport-width";
import { useStableCallback } from "@/hooks/use-stable-callback";
import { useViewerScopeSync } from "@/hooks/use-viewer-scope-sync";

import { toChatContact, toContactAside } from "@/features/inbox-v2/adapters";
import {
  useConversationFeatures,
  useContactSidebar,
  useInboxRealtime,
  useInboxSafetyPoll,
  useMarkConversationRead,
  useMarkConversationReadIfUnread,
  useMessages,
  useInboxSoundMuted,
} from "@/features/inbox-v2/hooks";
import { useInboxActiveConversation } from "@/features/inbox-v2/hooks/use-inbox-active-conversation";
import { useInboxAutoOpen } from "@/features/inbox-v2/hooks/use-inbox-auto-open";
import { useInboxActiveConversationSync } from "@/features/inbox-v2/hooks/use-inbox-active-conversation-sync";
import { useInboxBulkActions } from "@/features/inbox-v2/hooks/use-inbox-bulk-actions";
import { useInboxConversationList } from "@/features/inbox-v2/hooks/use-inbox-conversation-list";
import { useInboxConversationReopen } from "@/features/inbox-v2/hooks/use-inbox-conversation-reopen";
import { useInboxFirstDeal } from "@/features/inbox-v2/hooks/use-inbox-first-deal";
import { useLoadedNotesCount } from "@/features/pipeline-v2/hooks/use-loaded-notes-count";
import { useInboxHeaderCollapse } from "@/features/inbox-v2/hooks/use-inbox-header-collapse";
import { useInboxMessageActions } from "@/features/inbox-v2/hooks/use-inbox-message-actions";
import { useInboxNoteActions } from "@/features/inbox-v2/hooks/use-inbox-note-actions";
import { useInboxMessageBubbles } from "@/features/inbox-v2/hooks/use-inbox-message-bubbles";
import { useInboxMobilePane } from "@/features/inbox-v2/hooks/use-inbox-mobile-pane";
import { useInboxOutboundChannel } from "@/features/inbox-v2/hooks/use-inbox-outbound-channel";
import { useInboxQueueRefresh } from "@/features/inbox-v2/hooks/use-inbox-queue-refresh";
import { useInboxSelection } from "@/features/inbox-v2/hooks/use-inbox-selection";
import { useInboxVisibleTabs } from "@/features/inbox-v2/hooks/use-inbox-visible-tabs";
import {
  AssigneePopover,
  AssumeConversationButtonD4,
  ConversationActionsMenu,
  ConversationTimelineTab,
  InboxFilterButton,
  TransferPopover,
  WhatsappTemplatePickerModal,
  whatsappTemplateToPending,
  type PendingTemplate,
} from "@/features/inbox-v2/extras";
import { useUserRole } from "@/hooks/use-user-role";
import {
  InboxSearchFilterBar,
  clearInboxChipFilters,
  hasInboxChipFilters,
} from "@/features/inbox-v2/extras/filter-panel";
import { PageTourButton } from "@/features/product-tour";
import {
  isSessionClosedError,
  SESSION_CLOSED_TOAST,
} from "@/features/inbox-v2/extras/channel-switch-confirm";
import {
  INBOX_SELECT_ALL_BLOCKED_MESSAGE,
  type ConversationListRow,
} from "@/features/inbox-v2/api";
import type { ProductSendMark } from "@/features/inbox-v2/extras/composer/types";
import { inboxQueueTabFor, pickVisibleInboxTab, rowBelongsToAnyInboxTab } from "@/features/inbox-v2/inbox-queue-tab";
import { toInboxListCards } from "@/features/inbox-v2/inbox-list-order";
import {
  isInboxTab,
  serializeInboxTabs,
  toggleInboxTab,
  useInboxFilterUrlState,
} from "@/features/inbox-v2/hooks/use-inbox-filters-url-sync";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { CallHistoryList } from "@/features/softphone/components/call-history-list";
import { DealCallButton } from "@/features/softphone/components/deal-call-button";
import {
  conversationHasCallingHint,
  WhatsappCallChip,
} from "@/components/inbox/whatsapp-call-chip";
import { ActivitiesPanel } from "@/components/pipeline/deal-workspace/panels/activities";
import { DealNotesTab } from "@/features/pipeline-v2/extras";

import { InboxComposer } from "./_components/inbox-composer";
import { InboxContactAside } from "./_components/inbox-contact-aside";
import {
  InboxBulkActionsBar,
  InboxBulkResolveDialogs,
  InboxColumnMoreMenu,
  InboxListMenuD4,
} from "./_components/inbox-list-controls";
import { EmptyAside, EmptyChatArea, NoDealTab } from "./_components/inbox-placeholders";
import { InboxShell } from "./_components/inbox-shell";
import { D4Tip } from "@/components/crm/d4/d4-tip";

/**
 * Props opcionais — usadas para reaproveitar o chat dentro de um shell
 * diferente (ex.: segmento real `/v2/inbox` que injeta o `<NavRailV2 />`
 * com hrefs novos). Sem nada passado, o componente mantém o comportamento
 * legado: renderiza o `<NavRail />` antigo internamente.
 */
/** Lista vazia estável (sem conversa carregada): não refaz as bolhas a cada render. */
const NO_MESSAGES: never[] = [];
/** D4: painel do negócio fixado ("1") ou não ("0") ao trocar de conversa. */
const D4_ASIDE_PIN_KEY = "crm-d4-inbox-aside-pin";

interface InboxV2ClientPageProps {
  /** Override do trilho de navegação (1ª coluna). */
  navRail?: React.ReactNode;
  /**
   * Metadados do cabeçalho de página opcional, renderizado ACIMA das
   * colunas (estilo "Caixa de entrada" do DS de referência). Quando
   * presente, a busca e o filtro sobem para este header (pílula à
   * direita, calendário nas actions) e somem da coluna de conversas. Quando
   * ausente, mantém o layout legado de linha única (busca/filtro na
   * própria coluna) — usado por `(v2)/inbox-v2`.
   */
  pageHeader?: {
    icon: React.ReactNode;
    title: string;
  };
  /** Query do request (SSR) — hidrata aba/filtros no 1º render. */
  urlQuery?: string;
}

export default function InboxV2ClientPage({
  navRail,
  pageHeader,
  urlQuery,
}: InboxV2ClientPageProps = {}) {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();
  // Cookie do tenant já autentica o GET. Não espera o NextAuth hidratar.
  const canFetchInbox = sessionStatus !== "unauthenticated";
  // Faixas: celular (< 768) painel único; tablet (768–1023) lista + conversa
  // com o contato em gaveta; desktop (>= 1024) três colunas.
  const viewportLayout = useViewportLayout();
  // Nova interface (D4): o protótipo esconde o painel do negócio abaixo de
  // 1280 px e o abre por cima da conversa — aqui, a mesma gaveta do tablet.
  const d4Ui = useUiD4Active();
  const d4Below1280 = useMediaQuery("(max-width: 1279px)");
  const layout =
    d4Ui && viewportLayout === "desktop" && d4Below1280 ? "tablet" : viewportLayout;
  const isDesktop = layout === "desktop";
  const isTablet = layout === "tablet";
  const { data: myPermissions } = useMyPermissions();
  const sessionRole = (session?.user as { role?: string } | undefined)?.role;
  const { isSuperAdmin } = useUserRole();
  const canSkipAutomations = isSuperAdmin || sessionRole === "ADMIN";

  // ── Largura das colunas ───────────────────────────────────────
  // Padrão proporcional à tela; só vira px fixo quando a pessoa arrasta o
  // resizer (guardado em localStorage). Ver `resolveInboxPanelWidths`.
  const [storedConvWidth, setConvWidth] = useStoredWidth("inbox-v2:conv-width");
  const [storedAsideWidth, setAsideWidth] = useStoredWidth("inbox-v2:aside-width");
  const viewportWidth = useLayoutViewportWidth();
  const navRailWidth = useNavRailWidth();

  // ── Estado de UI local ─────────────────────────────────────────
  // Aba, busca e filtros vivem na URL (`?tab=&q=&owner=…`) — o link da barra
  // de endereço reproduz a visão no F5, no compartilhamento e no Voltar. Sem
  // query, cai no localStorage (última visão do operador) e default
  // "esperando" (Aguardando).
  const {
    tab,
    setTab,
    replaceTab,
    tabHydrated,
    filters,
    setFilters,
    filtersHydrated,
    search: searchInput,
    setSearch: setSearchInput,
  } = useInboxFilterUrlState(urlQuery);
  const visibleTabs = useInboxVisibleTabs({
    sessionRole,
    myPermissions,
    tab,
    setTab,
    tabHydrated,
  });

  const [activeId, setActiveId] = useState<string | null>(null);
  // D4: conversa que a tela abriu sozinha ao entrar. Enquanto a pessoa não age
  // nela, não é lida nem vai para a URL (`useInboxAutoOpen`).
  const [autoOpenedId, setAutoOpenedId] = useState<string | null>(null);
  const passiveConversation = activeId !== null && activeId === autoOpenedId;
  // Rascunho do composer vive no `InboxComposer` (FE-1): digitar não
  // re-renderiza a página.
  const [templateOpen, setTemplateOpen] = useState(false);
  // "Buscar na conversa" do kebab abre a busca inline do ChatArea.
  const searchControlRef = useRef<{ open: () => void } | null>(null);
  // Template escolhido no modal (sessão expirada) → abre o painel no Composer.
  const [externalTemplate, setExternalTemplate] = useState<PendingTemplate | null>(null);
  // Sem conversa ativa, força o aside a ficar colapsado — evita a "faixa
  // fantasma" branca à direita no F5 (aside visível mas sem contato pra
  // exibir). Assim que o operador seleciona uma conversa, respeita a
  // preferência do usuário (`asideCollapsed`).
  const [asideCollapsed, setAsideCollapsed] = useState(false);
  // D4 (protótipo `ix-pin`): painel do negócio fixado continua aberto ao trocar de
  // conversa (o comportamento de sempre); desafixado, fecha na troca. Só no aparelho.
  // O botão só aparece no painel (montado no cliente), então ler a preferência já no início não diverge do SSR.
  const [d4AsidePinned, setD4AsidePinned] = useState(() => {
    try {
      return typeof window === "undefined" || window.localStorage.getItem(D4_ASIDE_PIN_KEY) !== "0";
    } catch {
      return true; // armazenamento indisponível: fica fixado
    }
  });
  const toggleD4AsidePin = useCallback(() => {
    setD4AsidePinned((v) => {
      try {
        window.localStorage.setItem(D4_ASIDE_PIN_KEY, v ? "0" : "1");
      } catch {
        /* armazenamento indisponível */
      }
      return !v;
    });
  }, []);

  const { headerCollapsed, setHeaderCollapsed, headerHydrated } =
    useInboxHeaderCollapse();

  // ── Seleção múltipla + ações em massa (encerrar/reabrir) ────────
  const { confirm: confirmDialog, dialog: confirmDialogNode } = useConfirm();
  // Nova interface (D4): lista, cabeçalho e painéis do protótipo (`vInbox`) —
  // `d4Ui` vem do topo (também decide a gaveta abaixo de 1280 px).
  const [d4PeriodRequest, setD4PeriodRequest] = useState(0);
  const d4ListMoreRef = useRef<HTMLButtonElement | null>(null);
  // Os dois `useCan` precisam ser chamados sempre: com `||` o segundo era
  // pulado quando o primeiro virava true (authz carregou), mudando a
  // contagem de hooks entre renders e derrubando o inbox.
  const canReassignOthers = useCan("conversation:reassign_others");
  const canTransferConversation = useCan("conversation:transfer");
  const canBulkAssign = canReassignOthers || canTransferConversation;
  const {
    selectionMode,
    setSelectionMode,
    selectedIds,
    setSelectedIds,
    selectAllFilter,
    selectAllBlocked,
    setSelectAllFilter,
    exitSelectionMode,
    toggleSelectOne,
  } = useInboxSelection(tab, filters);

  const [mobilePaneTab, setMobilePaneTab] = useInboxMobilePane(activeId);

  // ── Dados ───────────────────────────────────────────────────────
  const {
    listData,
    hasNextPage,
    isFetchingNextPage,
    isPlaceholderData,
    handleLoadMore,
    listBootstrapping,
    rows,
    tabCounts,
    filterTotal,
    listError,
  } = useInboxConversationList({
    tab,
    filters,
    canFetchInbox,
    tabHydrated,
    filtersHydrated,
    sessionStatus,
  });

  const {
    stickyRow,
    setStickyRow,
    pinnedFromSearch,
    setPinnedFromSearch,
    displayRows,
    foundActiveRow,
    conversationApiId,
    activeRow,
    closeActiveConversation,
    urlHydrated,
  } = useInboxActiveConversation({
    activeId,
    setActiveId,
    rows,
    listData,
    visibleTabs,
    tab,
    replaceTab,
    passive: passiveConversation,
  });
  const activeContactId = activeRow?.contact?.id ?? null;

  // Se não há conversa ativa, o aside não tem o que mostrar — força
  // colapso pra evitar o "vazio branco" que dá sensação de fantasma no
  // F5. Toggle manual continua funcionando quando há activeRow.
  const effectiveAsideCollapsed = asideCollapsed || !activeRow;
  // Tablet: o contato é uma gaveta sobre a conversa, fechada por padrão e
  // fechada de novo ao trocar de conversa.
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  useEffect(() => {
    setTabletDrawerOpen(false);
  }, [activeId]);
  // D4 desafixado: o painel do negócio fecha ao trocar de conversa (não ao abrir a primeira).
  const d4PinPrevId = useRef<string | null>(null);
  useEffect(() => {
    const prev = d4PinPrevId.current;
    d4PinPrevId.current = activeId;
    if (d4Ui && !d4AsidePinned && prev && activeId && prev !== activeId) setAsideCollapsed(true);
  }, [activeId, d4Ui, d4AsidePinned]);
  const panelWidths = resolveInboxPanelWidths({
    viewport: viewportWidth,
    storedList: storedConvWidth,
    storedAside: storedAsideWidth,
    asideCollapsed: effectiveAsideCollapsed,
    navRail: navRailWidth,
    d4: d4Ui,
  });
  const convWidth = isTablet
    ? d4Ui
      ? resolveInboxD4TabletListWidth(viewportWidth, navRailWidth)
      : resolveInboxTabletListWidth(viewportWidth, navRailWidth)
    : panelWidths.list;
  // Largura do painel mesmo recolhido (o grid usa 0 quando recolhido).
  const asideWidth = resolveInboxPanelWidths({
    viewport: viewportWidth,
    storedList: storedConvWidth,
    storedAside: storedAsideWidth,
    asideCollapsed: false,
    navRail: navRailWidth,
    d4: d4Ui,
  }).aside;

  // Arrasto: a mesma conta das larguras acima, escrita direto na grade. As duas
  // colunas mudam juntas porque uma cede à outra quando a conversa fica no mínimo.
  const dragWidths = (drag: { list?: number; aside?: number } | null, handle: HTMLElement) => {
    const w = drag
      ? resolveInboxPanelWidths({
          viewport: viewportWidth,
          storedList: drag.list ?? storedConvWidth,
          storedAside: drag.aside ?? storedAsideWidth,
          asideCollapsed: effectiveAsideCollapsed,
          navRail: navRailWidth,
          d4: d4Ui,
        })
      : null;
    if (!isTablet) setGridVar(handle, "--rs-list", w?.list ?? null);
    setGridVar(handle, "--rs-aside", w?.aside ?? null);
  };
  const onListLive = (px: number | null, handle: HTMLElement) =>
    dragWidths(px === null ? null : { list: px }, handle);
  const onAsideLive = (px: number | null, handle: HTMLElement) =>
    dragWidths(px === null ? null : { aside: px }, handle);

  const {
    data: messagesData,
    fetchOlder,
    hasOlder,
    hasOlderTickets,
    isFetchingOlder,
    isPending: messagesPending,
    isError: messagesFailed,
    isFetching: messagesFetching,
    refetch: refetchMessages,
    error: messagesErrorObj,
  } = useMessages(conversationApiId);
  const messages = messagesData?.messages ?? NO_MESSAGES;
  const sessionInfo = messagesData?.session;
  // Nota interna (fixar/editar/excluir): só a nova interface recebe — a clássica segue sem.
  const noteActions = useInboxNoteActions(conversationApiId, messagesData);

  const { data: contactDetail } = useContactSidebar(activeContactId);

  // Marcar como lida: ao abrir, só com não lidas no cache (voltar a uma
  // conversa já lida não manda POST /read); mensagem recebida com a
  // conversa aberta marca sempre (visto azul na Meta).
  const markReadIfUnread = useMarkConversationReadIfUnread();
  const { mutate: markReadOnInbound } = useMarkConversationRead();
  const handleOpenConversationInbound = useCallback(
    (id: string) => markReadOnInbound(id),
    [markReadOnInbound],
  );

  // ── Realtime ────────────────────────────────────────────────────
  // Só após prefs (tab/filtros) — evita invalidate lista+counts no
  // connect enquanto a query key ainda está mudando no hydrate.
  useInboxRealtime({
    activeConversationId: conversationApiId,
    currentUserId: session?.user?.id ?? null,
    enabled: canFetchInbox && tabHydrated && filtersHydrated,
    // Mensagem recebida com a conversa aberta: marca como lida (visto azul).
    onOpenConversationInbound: handleOpenConversationInbound,
    passive: passiveConversation,
  });
  // Escopo "só as minhas": o cache da lista tira a conversa transferida a
  // outro agente por evento, sem refetch.
  useViewerScopeSync(canFetchInbox);
  // SSE fora (ou parado) com a aba visível: lista + contadores a cada 90s.
  useInboxSafetyPoll(canFetchInbox && tabHydrated && filtersHydrated);

  const handleReopenNewConversation = useInboxConversationReopen(setActiveId, setTab);

  function handleFollowedUp(id: string) {
    setStickyRow((prev) =>
      prev?.id === id
        ? {
            ...prev,
            status: "OPEN",
            closedAt: null,
            followUpAt: new Date().toISOString(),
          }
        : prev,
    );
    setTab(["resolvidos"]);
  }

  // ── Mutations ───────────────────────────────────────────────────
  const contactName = activeRow?.contact?.name ?? "";
  const {
    sendMessage,
    bulkAction,
    pinDurationDialog,
    favoritesOpen,
    setFavoritesOpen,
    replyTo,
    setReplyTo,
    handleReactMessage,
    handlePinMessage,
    handleUnpinMessage,
    handleFavoriteMessage,
    handleReplyMessage,
  } = useInboxMessageActions(conversationApiId, contactName);
  const { features: convFeatures } = useConversationFeatures();

  useInboxActiveConversationSync({
    activeId,
    setActiveId,
    conversationApiId,
    sessionInfo,
    messagesErrorObj,
  });

  const { inboxRefreshing, refreshInboxQueue } = useInboxQueueRefresh({
    tab,
    canFetchInbox,
    tabHydrated,
    filtersHydrated,
  });

  const {
    bulkTabulationOpen,
    bulkTabulationDeptId,
    bulkTabulationUserId,
    bulkConfirmOpen,
    executeBulkResolve,
    handleBulkAction,
    handleBulkTabulationOpenChange,
    handleBulkConfirmOpenChange,
    handleBulkReassignQueued,
    handleBulkReassignPersisted,
  } = useInboxBulkActions({
    bulkAction,
    selectedIds,
    selectAllFilter,
    exitSelectionMode,
    filterTotal,
    tab,
    setTab,
    filters,
    displayRows,
    sessionUserId: session?.user?.id ?? null,
    canSkipAutomations,
    refreshInboxQueue,
  });

  const {
    isWebchat,
    whatsappChannels,
    conversationChannelId,
    lastMessageChannelId,
    customerChannelId,
    selectedChannelId,
    setSelectedChannelId,
    effectiveProvider,
    sessionExpiredEffective,
    composerDisabled,
    composerPlaceholder,
  } = useInboxOutboundChannel({
    canFetchInbox,
    conversationApiId,
    messagesData,
    activeRow,
  });

  const conversationCards = useMemo(
    () =>
      toInboxListCards(displayRows, { tab, activeId }),
    [displayRows, activeId, tab],
  );
  // D4: ao entrar sem conversa na URL, abre a primeira à vista (sem marcar lida).
  const { engage: engageConversation } = useInboxAutoOpen({
    enabled: d4Ui && layout !== "mobile",
    ready:
      urlHydrated && tabHydrated && filtersHydrated && Boolean(listData) && !isPlaceholderData,
    activeId,
    setActiveId,
    autoOpenedId,
    setAutoOpenedId,
    firstId: () => firstVisibleConversationId(conversationCards, tab),
    listVersion: conversationCards,
    markReadIfUnread,
  });

  // Identidade estável: vai para cada linha `memo` da coluna.
  const handleSelect = useStableCallback((id: string) => {
    if (pinnedFromSearch && pinnedFromSearch.id !== id) setPinnedFromSearch(null);
    if (id === activeId) {
      engageConversation();
      return;
    }
    setActiveId(id);
    // Só com não lidas: voltar a uma conversa já lida não manda POST /read.
    markReadIfUnread(id);
    setReplyTo(null);
  });

  function handlePickSearchConversation(row: ConversationListRow) {
    setPinnedFromSearch(row);
    setStickyRow(row);
    const queue = pickVisibleInboxTab(inboxQueueTabFor(row), visibleTabs);
    if (
      queue &&
      !tab.includes("todos") &&
      !rowBelongsToAnyInboxTab(row, tab)
    ) {
      setTab([queue]);
    }
    if (row.id !== activeId) {
      setActiveId(row.id);
      markReadIfUnread(row.id);
      setReplyTo(null);
    } else {
      engageConversation();
    }
    setSearchInput("");
    setMobilePaneTab("chat");
  }

  // O `InboxComposer` limpa o rascunho quando isto resolve.
  async function handleSend(value: string, productMark?: ProductSendMark) {
    if (!conversationApiId) return;
    try {
      const data = await sendMessage.mutateAsync({
        content: value,
        // Marca do produto: só quando o rascunho veio do clique no produto.
        ...(productMark ?? {}),
        ...(replyTo ? { replyToId: replyTo.id } : {}),
        // Só envia override quando o canal escolhido difere do canal
        // atual da conversa — caminho rápido no backend (sem round-trip
        // extra de validação) e nenhum efeito visível pro agente que
        // não trocou de canal.
        ...(selectedChannelId && selectedChannelId !== conversationChannelId
          ? { channelId: selectedChannelId }
          : {}),
      });
      setReplyTo(null);
      // Conversa estava encerrada e o envio reabriu como NOVO ticket:
      // troca o chat ativo para o id novo (regra "reabrir = novo id").
      if (data.reopenedConversationId) {
        handleReopenNewConversation(data.reopenedConversationId);
      }
    } catch (err) {
      // Corrida: a sessão de 24h expirou enquanto o agente digitava (o
      // backend bloqueia com 409 antes de criar a mensagem). Em vez do
      // toast genérico, mostra o aviso de sessão e abre o fluxo de template.
      if (isSessionClosedError(err)) {
        toast.error(SESSION_CLOSED_TOAST, {
          action: { label: "Usar Template", onClick: () => setTemplateOpen(true) },
        });
        setTemplateOpen(true);
      } else {
        toast.error((err as Error)?.message || "Falha ao enviar");
      }
      throw err;
    }
  }

  async function handleSendNote(value: string) {
    if (!conversationApiId) return;
    try {
      await sendMessage.mutateAsync({ content: value, asNote: true });
    } catch (err) {
      toast.error((err as Error)?.message || "Falha ao salvar nota");
      throw err;
    }
  }

  // ── Adapters → tipos do v0 ─────────────────────────────────────
  const { messageBubbles, pinnedMessagesPreview } = useInboxMessageBubbles(
    messagesData,
    messages,
    contactName,
  );
  const chatContact = activeRow ? toChatContact(activeRow) : null;
  const contactAsideView = activeRow
    ? toContactAside(contactDetail, activeRow, messagesData?.channel ?? null)
    : null;

  // ── Stage pills no header do chat — placeholder até integrar com pipeline real
  // (Fase 9 conecta no /api/pipelines/:id/board e usa deriveStagePills).
  const stagePillsView = useMemo<
    { label: string; status: "done" | "active" | "pending" }[]
  >(() => [], []);

  const navRailNode = navRail ?? <NavRail />;

  // Com header de página, busca à direita no header (slot `center`); período nas actions.
  const searchInHeader = !!pageHeader;

  const inboxPeriodNode = (
    <InboxPeriodCalendar filters={filters} onChange={setFilters} />
  );

  const inboxSearchFilterNode = (
    <InboxSearchFilterBar
      search={searchInput}
      onSearch={setSearchInput}
      filters={filters}
      onChangeFilters={setFilters}
      onPickConversation={handlePickSearchConversation}
    />
  );

  const inboxSearchFilterWithPeriodNode = (
    <InboxSearchFilterBar
      search={searchInput}
      onSearch={setSearchInput}
      filters={filters}
      onChangeFilters={setFilters}
      onPickConversation={handlePickSearchConversation}
      period={inboxPeriodNode}
      trailing={<PageTourButton tourId="inbox" />}
    />
  );

  // Variante compacta para a barra mobile (Voltar | busca | Chat/Negócio).
  // Instância separada — estado de busca/filtros vive no pai; não montar
  // junto com `inboxSearchFilterNode` na mesma branch visual.
  const compactInboxSearchFilterNode = (
    <InboxSearchFilterBar
      search={searchInput}
      onSearch={setSearchInput}
      filters={filters}
      onChangeFilters={setFilters}
      onPickConversation={handlePickSearchConversation}
      placeholder="Buscar..."
      className={cn(
        "min-w-0",
        "[&_input]:h-8 [&_input]:pl-7 [&_input]:pr-8 [&_input]:text-[10px] [&_input]:leading-none [&_input]:shadow-none",
        "[&>svg]:left-2 [&>svg]:size-[13px]",
        // w-auto libera espaço para o badge de contagem de filtros ativos
        "[&_button]:right-0.5 [&_button]:h-6 [&_button]:min-w-6 [&_button]:w-auto [&_button]:gap-0 [&_button]:px-1",
        "[&_button_svg]:size-[13px]",
      )}
    />
  );

  // Aviso sonoro por mensagem recebida — o botão só (des)liga a preferência
  // (persistida no localStorage). O ping em si toca no useInboxRealtime.
  const [soundMuted, setSoundMuted] = useInboxSoundMuted();

  // Slots do card (responsável) por conversa, reaproveitados enquanto os
  // dados do slot não mudam: com o slot recriado a cada render, o `memo`
  // das linhas da coluna não segurava nada.
  const cardSlotCache = useRef(
    new Map<string, { key: string; slots: { assigneeSlot: React.ReactNode } }>(),
  );
  const renderCardSlots = useCallback(
    (c: (typeof conversationCards)[number]) => {
      const key = [
        c.assignee ?? "",
        c.assigneeId ?? "",
        c.assigneeAvatarUrl ?? "",
        c.assigneeType ?? "",
        d4Ui ? "d4" : "",
      ].join("|");
      const hit = cardSlotCache.current.get(c.id);
      if (hit && hit.key === key) return hit.slots;
      const slots = {
        assigneeSlot: (
          <RequirePermission
            permission="conversation:reassign_others"
            fallback={
              <AssigneePopover
                conversationId={c.id}
                currentAssigneeName={c.assignee}
                currentAssigneeId={c.assigneeId ?? null}
                currentAssigneeImageUrl={c.assigneeAvatarUrl ?? null}
                currentAssigneeType={c.assigneeType ?? null}
                variant={d4Ui ? "d4" : undefined}
                disabled
              />
            }
          >
            <AssigneePopover
              conversationId={c.id}
              currentAssigneeName={c.assignee}
              currentAssigneeId={c.assigneeId ?? null}
              currentAssigneeImageUrl={c.assigneeAvatarUrl ?? null}
              currentAssigneeType={c.assigneeType ?? null}
              variant={d4Ui ? "d4" : undefined}
            />
          </RequirePermission>
        ),
      };
      cardSlotCache.current.set(c.id, { key, slots });
      return slots;
    },
    [d4Ui],
  );

  // D4: faixa de título da página, com o resumo (contagens que a API manda por fila) e o Atualizar.
  const d4Count = (id: string) => (tabCounts?.[id as keyof typeof tabCounts] as number | undefined) ?? 0;
  const d4Header =
    d4Ui && pageHeader
      ? {
          title: "Inbox",
          summary: tabCounts
            ? { entrada: d4Count("entrada"), esperando: d4Count("esperando"), erro: d4Count("erro") }
            : undefined,
          onRefresh: () => {
            void refreshInboxQueue();
          },
          refreshing: inboxRefreshing,
        }
      : undefined;

  const conversationColumnNode = (
    <ConversationColumn
      conversations={conversationCards}
      activeConversationId={
        foundActiveRow?.id ?? stickyRow?.id ?? activeId ?? undefined
      }
      onSelectConversation={handleSelect}
      searchValue={searchInput}
      onSearchChange={setSearchInput}
      hideSearch={searchInHeader}
      scrollToTopKey={pinnedFromSearch?.id}
      // Sem PageHeader, o filtro permanece ao lado do status. No Inbox ele
      // sobe junto da busca, como botão irmão (fora do input).
      d4Empty={
        d4Ui
          ? {
              failure: listError ? { error: listError, onRetry: () => void refreshInboxQueue() } : null,
              query: searchInput,
              filtered: hasInboxChipFilters(filters) || isInboxPeriodActive(filters),
              onClearSearch: () => setSearchInput(""),
              onClearFilters: () =>
                setFilters((f) => ({
                  ...clearInboxChipFilters(f),
                  lastMessageFrom: undefined,
                  lastMessageTo: undefined,
                  createdFrom: undefined,
                  createdTo: undefined,
                })),
            }
          : undefined
      }
      d4Tools={
        d4Ui ? (
          <InboxSearchFilterBar
            variant="d4"
            placeholder="Buscar conversas"
            matchTotal={isPlaceholderData ? undefined : filterTotal}
            search={searchInput}
            onSearch={setSearchInput}
            filters={filters}
            onChangeFilters={setFilters}
            onPickConversation={handlePickSearchConversation}
            trailing={
              <span className="d4-ix-more-wrap">
                <InboxListMenuD4
                  triggerRef={d4ListMoreRef}
                  soundMuted={soundMuted}
                  setSoundMuted={setSoundMuted}
                  selectionMode={selectionMode}
                  onEnterSelectionMode={() => setSelectionMode(true)}
                  onExitSelectionMode={exitSelectionMode}
                  onOpenPeriod={() => setD4PeriodRequest((n) => n + 1)}
                  periodActive={isInboxPeriodActive(filters)}
                />
                <InboxPeriodCalendar
                  filters={filters}
                  onChange={setFilters}
                  openRequest={d4PeriodRequest}
                  anchorOnly
                  onClosed={() => d4ListMoreRef.current?.focus()}
                />
              </span>
            }
          />
        ) : undefined
      }
      filterSlot={
        <>
          {!d4Ui ? (
            <InboxColumnMoreMenu
              soundMuted={soundMuted}
              setSoundMuted={setSoundMuted}
              selectionMode={selectionMode}
              onEnterSelectionMode={() => setSelectionMode(true)}
              onExitSelectionMode={exitSelectionMode}
            />
          ) : null}
          {!searchInHeader && !d4Ui && (
            <InboxFilterButton value={filters} onChange={setFilters} />
          )}
          {confirmDialogNode}
          <InboxBulkResolveDialogs
            tabulationOpen={bulkTabulationOpen}
            onTabulationOpenChange={handleBulkTabulationOpenChange}
            departmentId={bulkTabulationDeptId}
            userId={bulkTabulationUserId}
            confirmOpen={bulkConfirmOpen}
            onConfirmOpenChange={handleBulkConfirmOpenChange}
            submitting={bulkAction.isPending}
            canSkipAutomations={canSkipAutomations}
            onResolve={executeBulkResolve}
          />
        </>
      }
      selectionMode={selectionMode}
      selectedIds={selectedIds}
      onToggleSelectOne={toggleSelectOne}
      onSelectAllChange={(ids) => {
        setSelectAllFilter(false);
        setSelectedIds(new Set(ids));
      }}
      // O total do servidor não conhece estes filtros: conta só as carregadas.
      totalCount={selectAllBlocked ? undefined : filterTotal}
      selectAllNotice={selectAllBlocked ? INBOX_SELECT_ALL_BLOCKED_MESSAGE : undefined}
      selectAllFilter={selectAllFilter}
      onSelectAllFilterChange={(v) => {
        setSelectAllFilter(v);
        // Ao ativar, marca todas as carregadas (mantém o master check ✓).
        if (v) setSelectedIds(new Set(conversationCards.map((c) => c.id)));
      }}
      bulkActionsSlot={
        <InboxBulkActionsBar
          selectedIds={selectedIds}
          selectAllFilter={selectAllFilter}
          pending={bulkAction.isPending}
          canBulkAssign={canBulkAssign}
          filterTotal={filterTotal}
          tab={serializeInboxTabs(tab)}
          filters={filters}
          onBulkAction={handleBulkAction}
          onReassignQueued={handleBulkReassignQueued}
          onReassignPersisted={handleBulkReassignPersisted}
          onExitSelectionMode={exitSelectionMode}
        />
      }
      tabsOverride={visibleTabs.map((t) => {
        const count = listBootstrapping
          ? undefined
          : tabCounts?.[t.id];
        return {
          id: t.id,
          label: t.label,
          description: t.description,
          group: t.group,
          groupLabel: t.groupLabel,
          groupTone: t.groupTone,
          count,
          title: t.title,
        };
      })}
      selectedTabIds={tab}
      onToggleTab={(id) => {
        if (isInboxTab(id)) setTab((current) => toggleInboxTab(current, id));
      }}
      activeTabIndex={visibleTabs.findIndex((t) => t.id === tab[0])}
      onRefresh={() => {
        void refreshInboxQueue();
      }}
      isRefreshing={inboxRefreshing}
      resizerSlot={
        isDesktop ? (
          <ColumnResizer
            value={convWidth}
            onChange={setConvWidth}
            onLive={onListLive}
            className={d4Ui ? "d4-ix-rs" : undefined}
            min={INBOX_LIST_DRAG.min}
            max={INBOX_LIST_DRAG.max}
          />
        ) : undefined
      }
      onLoadMore={handleLoadMore}
      hasMore={hasNextPage && !isPlaceholderData}
      isLoadingMore={isFetchingNextPage}
      isLoading={listBootstrapping}
      className="h-full min-h-0"
      renderCardSlots={renderCardSlots}
    />
  );

  // Tags da conversa ativa — até 2 chips + "+N" para o restante.
  const activeTags = activeRow?.tags ?? [];

  // ── Funil do primeiro deal ──────────────────────────────────────
  const firstDealState = useInboxFirstDeal({
    contactAsideView,
    effectiveAsideCollapsed,
    canFetchInbox,
  });
  const {
    firstDeal,
    firstDealId,
    firstDealDetail,
    firstDealPipelineId,
    firstDealPipelineName,
    firstDealStageName,
  } = firstDealState;

  // ── Slots das abas do card da conversa ──────────────────────────
  // Notas/Timeline/Tarefas sao escopados ao 1o negocio do contato
  // (mesmo padrao do DealDetailPanel). Sem negocio vinculado, mostra
  // um placeholder amigavel.
  const dealNotes =
    (firstDealDetail as { notes?: string | null } | undefined)?.notes ?? null;
  const notesCount = useLoadedNotesCount(firstDealId);
  const notesSlot = firstDealId ? (
    <DealNotesTab
      dealId={firstDealId}
      notes={dealNotes}
      pipelineId={firstDealPipelineId}
      dealTitle={firstDeal?.title}
    />
  ) : (
    <NoDealTab message={d4Ui ? "Vincule um negócio a este contato para registrar notas." : "Vincule um negocio a este contato para registrar notas."} />
  );
  // Timeline da CONVERSA (nao do deal) — sempre disponivel quando ha
  // conversa ativa, mesmo sem deal vinculado. Ver AGENT.md "ID de
  // conversa + logs + gatilho".
  const timelineSlot = conversationApiId ? (
    <ConversationTimelineTab conversationId={conversationApiId} />
  ) : (
    <NoDealTab message="Selecione uma conversa para ver a timeline." />
  );
  const activitiesSlot = firstDealId ? (
    <div className="flex-1 overflow-auto">
      <ActivitiesPanel
        dealId={firstDealId}
        contactId={activeContactId}
        contactName={
          contactAsideView?.name ?? activeRow?.contact?.name ?? null
        }
        dealTitle={firstDeal?.title ?? null}
      />
    </div>
  ) : (
    <NoDealTab message={d4Ui ? "Vincule um negócio a este contato para registrar tarefas." : "Vincule um negocio a este contato para registrar tarefas."} />
  );
  // IB8: aba "Chamadas" no topo do inbox, igual ao DealDetailPanel. Lista
  // os logs de telefonia do contato ativo. Usamos `activeContactId` (nao
  // o dealId) porque o historico de chamadas e' por contato.
  const callsSlot = activeContactId ? (
    <div className="flex-1 overflow-auto p-4">
      <CallHistoryList embedded contactId={activeContactId} />
    </div>
  ) : null;

  // D4: "Transferir conversa" no ⋯ do cabeçalho abre o mesmo popover do composer.
  const [d4TransferRequest, setD4TransferRequest] = useState(0);
  const [d4ResolveRequest, setD4ResolveRequest] = useState(0);
  const markResolvedLocally = (id: string) => {
    setStickyRow((prev) =>
      prev?.id === id
        ? {
            ...prev,
            status: "RESOLVED",
            closedAt: new Date().toISOString(),
          }
        : prev,
    );
  };

  // D4: linha abaixo do nome (protótipo `ix-who`): canal, Nº da conversa,
  // departamento como selo neutro e "Encerrada" (decisão do dono, item d).
  const d4ClosedAt = activeRow?.closedAt ? new Date(activeRow.closedAt) : null;
  // Protótipo: depois do canal, a empresa do contato em cinza (GET /api/contacts/:id → company).
  const d4CompanyName =
    (contactDetail as { company?: { name?: string | null } | null } | undefined)?.company?.name?.trim() || null;
  const d4ConversationSub =
    d4Ui && activeRow ? (
      <>
        {chatContact?.channel ?? activeRow.channel ? (
          <D4ChannelChip channel={String(chatContact?.channel ?? activeRow.channel)} />
        ) : null}
        {d4CompanyName ? (
          <span className="d4-ix-co" title={d4CompanyName}>
            {d4CompanyName}
          </span>
        ) : null}
        {activeRow.number != null ? (
          <span className="d4-ix-num" title={`Conversa Nº ${activeRow.number}`}>
            Nº {activeRow.number}
          </span>
        ) : null}
        {activeRow.department?.name ? (
          <D4Badge icon={<IconBuilding aria-hidden />}>
            <span className="d4-sr">Departamento: </span>
            <span title={activeRow.department.name}>{activeRow.department.name}</span>
          </D4Badge>
        ) : null}
        {activeRow.status === "RESOLVED" ? (
          <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
            <span
              title={
                d4ClosedAt && !Number.isNaN(d4ClosedAt.getTime())
                  ? `Encerrada em ${d4ClosedAt.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
                  : undefined
              }
            >
              Encerrada
            </span>
          </D4Badge>
        ) : null}
      </>
    ) : null;

  const chatNode =
    chatContact && activeRow ? (
      <ChatAreaWithTyping
        typingSelfId={session?.user?.id ?? null}
        contact={chatContact}
        messages={messageBubbles}
        stages={stagePillsView}
        showSessionAlert={sessionExpiredEffective}
        channelProvider={effectiveProvider}
        connection={messagesData?.channel ?? null}
        connections={messagesData?.channels}
        conversationNumber={activeRow?.number ?? null}
        conversationId={activeRow.id}
        onLoadOlder={fetchOlder}
        hasOlder={hasOlder}
        hasOlderTickets={hasOlderTickets}
        isLoadingOlder={isFetchingOlder}
        messagesLoading={(messagesPending || messagesFetching) && !messagesData}
        messagesError={messagesFailed && !messagesData}
        onRetryMessages={() => void refetchMessages()}
        conversationResolved={activeRow?.status === "RESOLVED"}
        conversationClosedAt={activeRow?.closedAt ?? null}
        onUseTemplate={() => setTemplateOpen(true)}
        onReactMessage={handleReactMessage}
        onPinMessage={handlePinMessage}
        onFavoriteMessage={handleFavoriteMessage}
        pinnedMessages={pinnedMessagesPreview}
        onUnpinMessage={handleUnpinMessage}
        onReplyMessage={handleReplyMessage}
        onPinNote={d4Ui ? noteActions.onPinNote : undefined}
        onEditNote={d4Ui ? noteActions.onEditNote : undefined}
        onDeleteNote={d4Ui ? noteActions.onDeleteNote : undefined}
        pinnedNote={d4Ui ? noteActions.pinnedNote : undefined}
        searchControlRef={searchControlRef}
        d4={
          d4Ui
            ? {
                sub: d4ConversationSub,
                // Celular com a folha do negócio aberta: Voltar fecha a folha primeiro (protótipo).
                onBack:
                  layout === "mobile"
                    ? () => (mobilePaneTab === "negocio" ? setMobilePaneTab("chat") : closeActiveConversation())
                    : undefined,
              }
            : null
        }
        headerActionsSlot={
          <>
            {d4Ui ? (
              <>
                <AssumeConversationButtonD4 conversationId={conversationApiId} assigneeType={activeRow.assignedTo?.type ?? null} />
                <RequirePermission
                  permission="conversation:reassign_others"
                  fallback={
                    <AssigneePopover
                      variant="d4-head"
                      conversationId={activeRow.id}
                      currentAssigneeName={activeRow.assignedTo?.name ?? undefined}
                      currentAssigneeId={activeRow.assignedToId ?? activeRow.assignedTo?.id ?? null}
                      currentAssigneeImageUrl={activeRow.assignedTo?.avatarUrl ?? null}
                      currentAssigneeType={activeRow.assignedTo?.type ?? null}
                      disabled
                    />
                  }
                >
                  <AssigneePopover
                    variant="d4-head"
                    conversationId={activeRow.id}
                    currentAssigneeName={activeRow.assignedTo?.name ?? undefined}
                    currentAssigneeId={activeRow.assignedToId ?? activeRow.assignedTo?.id ?? null}
                    currentAssigneeImageUrl={activeRow.assignedTo?.avatarUrl ?? null}
                    currentAssigneeType={activeRow.assignedTo?.type ?? null}
                  />
                </RequirePermission>
                <ConversationResolveButton
                  variant="d4"
                  openRequest={d4ResolveRequest}
                  conversationId={conversationApiId}
                  isResolved={activeRow.status === "RESOLVED"}
                  departmentId={activeRow.departmentId ?? activeRow.department?.id ?? null}
                  assignedToId={activeRow.assignedToId ?? null}
                  requireTabulationOnClose={activeRow.department?.requireTabulationOnClose ?? false}
                  onReopenNewConversation={handleReopenNewConversation}
                  onResolved={markResolvedLocally}
                  onFollowedUp={handleFollowedUp}
                  contactId={activeContactId}
                  contactName={contactAsideView?.name ?? activeRow.contact?.name ?? null}
                  dealId={firstDealId}
                  disabled={sendMessage.isPending}
                />
                {/* Protótipo (d4-jobs.js, "hd"): no celular a engrenagem das automações fica no cabeçalho. */}
                {layout === "mobile" && activeContactId ? (
                  <ComposerAutomationsButtonD4
                    head
                    contactId={activeContactId}
                    contactName={contactAsideView?.name ?? activeRow.contact?.name ?? null}
                    conversationId={conversationApiId}
                    dealId={firstDealId}
                  />
                ) : null}
              </>
            ) : null}
            <WhatsappCallChip
              conversationId={activeRow.id}
              channel={activeRow.channel}
              variant="cta"
              hasCalling={tab.includes("ligar") || conversationHasCallingHint(activeRow)}
              contactName={
                contactAsideView?.name ?? activeRow.contact?.name ?? null
              }
            />
            <ConversationActionsMenu
              variant={d4Ui ? "d4" : undefined}
              onTransfer={d4Ui ? () => setD4TransferRequest((n) => n + 1) : undefined}
              onToggleResolve={d4Ui ? () => setD4ResolveRequest((n) => n + 1) : undefined}
              d4Footer={
                d4Ui ? (
                  <SignatureMenuRow
                    agentName={(session?.user?.name ?? "").trim()}
                    signatureAllowed={convFeatures.agentSignatureEnabled}
                    signatureEditable={convFeatures.agentSignatureEditable}
                  />
                ) : undefined
              }
              conversationId={conversationApiId}
              conversationNumber={activeRow?.number}
              contactId={activeContactId}
              isResolved={activeRow.status === "RESOLVED"}
              assigneeName={activeRow.assignedTo?.name ?? null}
              assigneeType={activeRow.assignedTo?.type ?? null}
              aiHandoffContext={{
                deals: (contactAsideView?.deals ?? []).map((d) => ({
                  pipelineId: d.pipelineId ?? firstDealPipelineId,
                  stageId: d.stageId ?? firstDeal?.stageId,
                  pipelineName: d.pipelineName ?? firstDealPipelineName,
                  stageName: d.stageName ?? firstDealStageName,
                })),
                departmentName: activeRow.department?.name ?? null,
              }}
              onSearchInConversation={() => searchControlRef.current?.open()}
              onOpenFavorites={() => setFavoritesOpen(true)}
              dealId={firstDealId}
              onDepartmentChanged={(dept) => {
                setStickyRow((prev) =>
                  prev
                    ? {
                        ...prev,
                        departmentId: dept.id,
                        department: {
                          id: dept.id,
                          name: dept.name,
                          requireTabulationOnClose: dept.requireTabulationOnClose,
                        },
                      }
                    : prev,
                );
              }}
            />
            {d4Ui ? (
              <RequirePermission permission="conversation:transfer">
                <span className="d4-ix-xfer">
                  <TransferPopover
                    hideTrigger
                    openRequest={d4TransferRequest}
                    conversationId={conversationApiId}
                    currentAssigneeId={activeRow.assignedToId ?? activeRow.assignedTo?.id ?? null}
                    currentDepartmentId={activeRow.departmentId ?? activeRow.department?.id ?? null}
                  />
                </span>
              </RequirePermission>
            ) : null}
            {d4Ui ? (
              <D4Tip label={firstDealId ? "Detalhes do negócio" : "Detalhes do contato"}>
              <button
                type="button"
                className="d4-btn d4-ix-side"
                aria-expanded={
                  layout === "mobile"
                    ? false
                    : isTablet
                      ? tabletDrawerOpen
                      : !effectiveAsideCollapsed
                }
                onClick={() =>
                  layout === "mobile"
                    ? setMobilePaneTab("negocio")
                    : isTablet
                      ? setTabletDrawerOpen((v) => !v)
                      : setAsideCollapsed((v) => !v)
                }
              >
                <IconLayoutSidebarRight aria-hidden="true" />
                <span className="d4-ix-side-x">{firstDealId ? "Negócio" : "Contato"}</span>
                <span className="d4-sr"> (painel lateral)</span>
              </button>
            </D4Tip>
            ) : null}
          </>
        }
        composerSlot={
          <InboxComposer
            variant={d4Ui ? "d4" : undefined}
            conversationId={conversationApiId}
            onSend={handleSend}
            onSendNote={handleSendNote}
            sending={sendMessage.isPending}
            disabled={composerDisabled}
            placeholder={composerPlaceholder}
            isResolved={activeRow.status === "RESOLVED"}
            hideResolveButton={d4Ui}
            contactId={activeContactId}
            contactName={
              contactAsideView?.name ??
              activeRow.contact?.name ??
              null
            }
            dealId={firstDealId}
            dealTitle={firstDeal?.title ?? null}
            deals={(contactAsideView?.deals ?? []).map((d) => ({
              id: d.id,
              title: d.title,
            }))}
            externalTemplate={externalTemplate}
            onExternalTemplateConsumed={() => setExternalTemplate(null)}
            onRequestTemplate={() => setTemplateOpen(true)}
            sessionExpired={sessionExpiredEffective}
            signatureAllowed={convFeatures.agentSignatureEnabled}
            signatureEditable={convFeatures.agentSignatureEditable}
            availableChannels={whatsappChannels}
            whatsappFeatures={!isWebchat}
            attachmentsEnabled={!isWebchat}
            selectedChannelId={selectedChannelId}
            conversationChannelId={conversationChannelId}
            lastMessageChannelId={lastMessageChannelId}
            customerChannelId={customerChannelId}
            onSelectChannel={setSelectedChannelId}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            departmentId={activeRow.departmentId ?? activeRow.department?.id ?? null}
            assignedToId={activeRow.assignedToId ?? null}
            requireTabulationOnClose={
              activeRow.department?.requireTabulationOnClose ?? false
            }
            onReopenNewConversation={handleReopenNewConversation}
            onResolved={markResolvedLocally}
            onFollowedUp={handleFollowedUp}
            conversationNumber={d4Ui ? null : (activeRow?.number ?? null)}
            enableCallPermission={
              activeRow.channel === "whatsapp" || activeRow.channel === "meta"
            }
            transferSlot={
              <RequirePermission permission="conversation:transfer">
                <TransferPopover
                  variant="composer"
                  conversationId={conversationApiId}
                  currentAssigneeId={
                    activeRow.assignedToId ?? activeRow.assignedTo?.id ?? null
                  }
                  currentDepartmentId={
                    activeRow.departmentId ?? activeRow.department?.id ?? null
                  }
                />
              </RequirePermission>
            }
          />
        }
        // D4: sem botão flutuante de ligar (como no Pipeline); "Ligar" fica nas ações rápidas do painel.
        floatingCallSlot={
          !d4Ui && (isDesktop || isTablet) ? (
            <DealCallButton
              fab
              dealId={firstDealId}
              phone={chatContact?.phone || null}
              contactId={activeContactId ?? undefined}
            />
          ) : null
        }
        notesSlot={notesSlot}
        notesCount={notesCount}
        activitiesSlot={activitiesSlot}
        timelineSlot={timelineSlot}
        callsSlot={callsSlot}
        keepsSlot={<KeepPeekPanel />}
      />
    ) : (
      <EmptyChatArea d4={d4Ui} />
    );

  const asideNode =
    contactAsideView && activeRow ? (
      <InboxContactAside
        contactAsideView={contactAsideView}
        firstDeal={firstDealState}
        conversationId={conversationApiId}
        conversationAssigneeId={activeRow?.assignedToId ?? activeRow?.assignedTo?.id ?? null}
        confirmDialog={confirmDialog}
        conversationTags={activeTags}
        contactId={activeContactId}
        contactTags={contactDetail?.tags}
        collapsed={isTablet ? false : effectiveAsideCollapsed}
        onToggleCollapse={() =>
          // D4 no celular: o Fechar do painel fecha a folha do negócio (volta à conversa).
          d4Ui && layout === "mobile"
            ? setMobilePaneTab("chat")
            : isTablet
              ? setTabletDrawerOpen(false)
              : setAsideCollapsed((v) => !v)
        }
        conversationChannel={activeRow.channel}
        d4Pin={d4Ui && layout !== "mobile" ? { pinned: d4AsidePinned, onToggle: toggleD4AsidePin } : undefined}
      />
    ) : (
      <EmptyAside />
    );

  const templateModalNode = (
    <WhatsappTemplatePickerModal
      open={templateOpen}
      onClose={() => setTemplateOpen(false)}
      conversationId={conversationApiId}
      channelId={selectedChannelId}
      contactName={contactName || null}
      onPick={(tpl) => {
        setExternalTemplate(whatsappTemplateToPending(tpl));
        setTemplateOpen(false);
      }}
    />
  );

  // Picker de duração do "Fixar" (24h/7d/30d) + painel "Mensagens
  // favoritas" — self-contained, plugados nos 4 pontos de retorno
  // (mobile/desktop × com/sem pageHeader) junto do templateModalNode.
  const extraDialogsNode = (
    <>
      {pinDurationDialog}
      {noteActions.dialog}
      <FavoritesPanel
        open={favoritesOpen}
        onOpenChange={setFavoritesOpen}
        conversationId={conversationApiId}
      />
    </>
  );

  const mobileCallButton = (
    <DealCallButton
      dealId={firstDealId}
      phone={chatContact?.phone || null}
      contactId={activeContactId ?? undefined}
    />
  );

  return (
    <InboxShell
      d4Header={d4Header}
      pageHeader={pageHeader}
      layout={layout}
      navRail={navRailNode}
      hasActiveConversation={!!activeId}
      onCloseConversation={closeActiveConversation}
      headerCollapsed={headerCollapsed}
      headerHydrated={headerHydrated}
      setHeaderCollapsed={setHeaderCollapsed}
      mobilePaneTab={mobilePaneTab}
      setMobilePaneTab={setMobilePaneTab}
      conversationColumn={conversationColumnNode}
      chat={
        d4Ui ? (
          // Clicar na conversa ou começar a escrever conta como ação da pessoa.
          <div className="contents" onClickCapture={engageConversation} onInputCapture={engageConversation}>
            {chatNode}
          </div>
        ) : (
          chatNode
        )
      }
      aside={asideNode}
      asideCollapsed={effectiveAsideCollapsed}
      convWidth={convWidth}
      asideWidth={asideWidth}
      setAsideWidth={setAsideWidth}
      onAsideLive={onAsideLive}
      asideMinWidth={INBOX_ASIDE_DRAG.min}
      asideMaxWidth={INBOX_ASIDE_DRAG.max}
      tabletDrawerOpen={tabletDrawerOpen}
      onTabletDrawerChange={setTabletDrawerOpen}
      period={inboxPeriodNode}
      searchFilter={inboxSearchFilterNode}
      searchFilterWithPeriod={inboxSearchFilterWithPeriodNode}
      compactSearchFilter={compactInboxSearchFilterNode}
      mobileCallButton={mobileCallButton}
      templateModal={templateModalNode}
      extraDialogs={extraDialogsNode}
    />
  );
}
