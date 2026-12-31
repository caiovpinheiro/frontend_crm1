"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import {
  IconActivity,
  IconAdjustmentsHorizontal,
  IconBolt,
  IconArrowsExchange,
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandTelegram,
  IconBrandWhatsapp,
  IconBriefcase,
  IconBuildingCommunity,
  IconCalendarEvent,
  IconCheck,
  IconChecklist,
  IconClipboardList,
  IconCopy,
  IconExternalLink,
  IconKey,
  IconLink,
  IconList,
  IconMail,
  IconMessageCircle,
  IconPhone,
  IconPhoneCall,
  IconPhoneCheck,
  IconPhoneIncoming,
  IconPhoneOutgoing,
  IconDots,
  IconRefresh,
  IconRotateClockwise,
  IconSearch,
  IconSettings,
  IconShieldCheck,
  IconTag,
  IconTestPipe,
  IconUser,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

import { isDeniedError } from "@/lib/load-error";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { CallHistoryList } from "@/features/softphone/components/call-history-list";
import {
  CallsSearchFilterBar,
  type CallsFilterState,
} from "@/features/softphone/components/calls-search-filter-bar";
import { useCallsWidget } from "@/features/softphone/hooks/use-calls-widget";
import {
  getCallsStats,
  listCalls,
  syncCalls,
} from "@/features/softphone/api/extensions";
import type { ListCallsFilters } from "@/features/softphone/api/types";
import { RestrictedScreen } from "@/components/crm/restricted-screen";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { grantsNavPermission } from "@/lib/sidebar-catalog";
import { DataView, DataRow } from "@/components/automations/data-view";
import { ViewToggle, useCardsTableView } from "@/components/automations/view-toggle";
import { PageChrome } from "@/components/crm/page-header";
import { HeaderTabs, SectionHeader } from "@/components/crm/section-header";
import { SearchFilterBar } from "@/components/crm/search-filter-bar";
import { FilterChip } from "@/components/crm/filter-popover";
import { FilterSidebarDialog } from "@/components/crm/filter-sidebar-dialog";
import { D4Period, D4_PERIOD_PRESET_KEYS_90 } from "@/components/crm/d4/d4-period";
import { D4HeaderChips, D4SectionTabs } from "@/components/crm/d4/d4-header-parts";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  PeriodCalendarButton,
  PeriodIsoRangePanel,
  PeriodPresetPanel,
} from "@/components/crm/period-calendar-button";
import { PageActionsMenu } from "@/components/crm/page-toolbar";
import { LIST_PAGE_PANE_CLASS, PaginationGlass } from "@/components/crm/pagination-glass";
import {
  SortableHeader,
  type SortDir,
} from "@/components/crm/sortable-header";
import { EmptyState } from "@/components/crm/empty-state";
import { KpiSquareScroll } from "@/components/crm/kpi-card";
import { PageDemoBanner } from "@/components/crm/page-demo-banner";
import {
  EVENT_CONFIG,
  FALLBACK_CONFIG,
  actorDisplay,
  eventDescription,
  type FeedEvent,
} from "@/components/crm/feed";
import { useActivityFeed } from "@/features/activity-feed/use-activity-feed";
import type { ActivityFeedFilters } from "@/features/activity-feed/api";
import { useActivityStats } from "@/features/activity-feed/use-activity-stats";
import { MOCK_FEED } from "@/features/activity-feed/mock-feed";
import { isPageMockMode, shouldAutoDemoEmpty } from "@/lib/page-mock-mode";
import { cn } from "@/lib/utils";
import { SystemUsageTab } from "@/features/system-usage/system-usage-tab";
import {
  defaultSystemUsagePeriod,
  type SystemUsagePeriodValue,
} from "@/features/system-usage/system-usage-period-filter";
import { SystemUsagePeriodD4 } from "@/features/system-usage/system-usage-period-d4";
import { useTeamUsersQuery } from "@/features/shared/queries/team-users";
import { LogsStatsTab } from "./_stats-tab";
import {
  LogsExportD4,
  LOGS_VERB_D4,
  LogsFeedD4,
  LogsPeriodSegD4,
  type LogRowD4,
  type LogsPeriodKey,
  type LogsTypeChip,
} from "./logs-d4";
import { D4Callout, D4Kpi, D4Menu, D4Select, D4State } from "@/components/crm/d4";
import { dateToIso, presetRange, todayIso } from "@/components/crm/d4/d4-period-presets";
import { systemUsagePeriodFromIso } from "@/features/system-usage/system-usage-period-d4";

const LOGS_SUBTITLE_D4 = "Feed unificado de atividades";

const LOG_TABS = [
  "Eventos",
  "Chamadas",
  "Estatísticas",
  "Uso do sistema",
] as const;

const ENTITY_OPTIONS = [
  { value: "ALL", label: "Todas as entidades" },
  { value: "DEAL", label: "Negócios" },
  { value: "CONTACT", label: "Contatos" },
  { value: "CONVERSATION", label: "Conversas" },
  { value: "MESSAGE", label: "Mensagens" },
  { value: "ACTIVITY", label: "Tarefas" },
  { value: "NOTE", label: "Notas" },
];

const ACTOR_OPTIONS = [
  { value: "ALL", label: "Todos os atores" },
  { value: "HUMAN", label: "Humanos" },
  { value: "AI", label: "Agentes IA" },
  { value: "AUTOMATION", label: "Automações" },
  { value: "INTEGRATION", label: "Integrações" },
  { value: "SYSTEM", label: "Sistema" },
];

const ENTITY_LABEL: Record<string, string> = {
  DEAL: "Negócio",
  CONTACT: "Contato",
  CONVERSATION: "Conversa",
  MESSAGE: "Mensagem",
  ACTIVITY: "Tarefa",
  NOTE: "Nota",
  TAG: "Tag",
};

const ACTOR_BADGE: Record<
  FeedEvent["actorType"] & string,
  { label: string; className: string }
> = {
  HUMAN: {
    label: "Humano",
    className:
      "bg-[var(--color-enterprise-bg)] text-[var(--brand-primary)]",
  },
  AI: {
    label: "IA",
    className: "bg-fuchsia-500/10 text-[var(--color-fuchsia)] dark:text-[var(--color-fuchsia)]",
  },
  AUTOMATION: {
    label: "Automação",
    className: "bg-purple-500/10 text-[var(--color-lavender)] dark:text-[var(--color-lavender)]",
  },
  INTEGRATION: {
    label: "Integração",
    className: "bg-sky-500/10 text-[var(--color-sky)] dark:text-[var(--color-sky)]",
  },
  SYSTEM: {
    label: "Sistema",
    className: "bg-[var(--glass-bg-overlay)] text-[var(--text-muted)]",
  },
};

// 6 colunas: Evento | Detalhe | Entidade | Origem | Responsável | Data.
// minmax(0, fr) + Data fixa: cabe na viewport e trunca o detalhe.
const FEED_GRID =
  "grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.8fr)_6.75rem]";

function endOfInclusiveDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(23, 59, 59, 999);
  return c;
}

/** Detalhe da lista de Eventos: sem timestamp (a coluna Data já mostra data+hora). */
function eventListDetail(ev: FeedEvent): string {
  if (ev.type === "CREATED") return "";
  if (ev.type === "CONTACT_CREATED") {
    return String(
      ev.meta?.name ?? ev.meta?.preview ?? ev.entityLabel ?? "",
    ).trim();
  }
  return eventDescription(ev);
}

type SortColumn = "evento" | "detalhe" | "entidade" | "origem" | "ator" | "data";

function resolveEntityId(ev: FeedEvent): string | null {
  const t = ev.entityType;
  if (t === "DEAL") return ev.dealId ?? ev.entityId ?? null;
  if (t === "CONTACT") return ev.contactId ?? ev.entityId ?? null;
  // Mensagem abre a conversa. O id da mensagem e o do contato não
  // resolvem `?c=` no inbox.
  if (t === "MESSAGE") return ev.conversationId ?? null;
  if (t === "CONVERSATION") return ev.conversationId ?? ev.entityId ?? null;
  return ev.entityId ?? null;
}

async function copyId(id: string) {
  try {
    await navigator.clipboard.writeText(id);
    toast.success("ID copiado", { description: id });
  } catch {
    toast.error("Não foi possível copiar o ID");
  }
}

interface OriginInfo {
  pill: "client" | "agent" | "channel" | null;
  primary: string | null;
  secondary: string | null;
}

const CHANNEL_LABEL: Record<string, string> = {
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  instagram: "Instagram",
  manual: "Manual",
  webhook: "Webhook",
  api: "API",
  automation: "Automação",
};

function resolveChannelLabel(raw: string): string {
  return CHANNEL_LABEL[raw.toLowerCase()] ?? raw;
}

function resolveOrigin(ev: FeedEvent): OriginInfo {
  // Mensagens: direção (cliente enviou / agente enviou)
  if (ev.type === "MESSAGE_RECEIVED") {
    const name = ev.contactName ?? ev.entityLabel ?? null;
    return { pill: "client", primary: name, secondary: null };
  }
  if (
    ev.type === "MESSAGE_SENT" ||
    ev.type === "SCHEDULED_MESSAGE_SENT" ||
    ev.type === "MESSAGE_FAILED" ||
    ev.type === "MESSAGE_READ"
  ) {
    const agent = ev.actorUser?.name ?? ev.actorLabel ?? null;
    const client =
      ev.contactName ??
      (typeof ev.meta?.contactName === "string" ? ev.meta.contactName : null) ??
      ev.entityLabel ??
      null;
    return {
      pill: "agent",
      primary: agent,
      secondary: client ? `Cliente: ${client}` : null,
    };
  }
  // Todos os outros eventos: mostrar canal se disponível no meta
  const rawChannel =
    typeof ev.meta?.channel === "string" ? ev.meta.channel : null;
  if (rawChannel) {
    return { pill: "channel", primary: resolveChannelLabel(rawChannel), secondary: null };
  }
  return { pill: null, primary: null, secondary: null };
}

// ── Nova interface (D4): linhas da aba Eventos ─────────────────────────────

const ENTITY_ICON_D4: Record<string, LogRowD4["entityIcon"]> = {
  DEAL: IconBriefcase,
  CONTACT: IconUser,
  CONVERSATION: IconMessageCircle,
  MESSAGE: IconMail,
  ACTIVITY: IconChecklist,
  NOTE: IconClipboardList,
  TAG: IconTag,
};

const ENTITY_LINK_D4: Record<string, string> = {
  DEAL: "Abrir negócio",
  CONTACT: "Abrir contato",
  CONVERSATION: "Abrir conversa",
  MESSAGE: "Abrir conversa",
  ACTIVITY: "Abrir tarefa",
};

const LOGS_TYPE_PENDING = "Dado pendente: ainda não dá para filtrar os eventos por este tipo.";

/**
 * Chips de tipo na ordem do protótipo (Todos, Negócios, Conversas, Ligações, Contatos,
 * Automações, Configurações, Acesso). Os que a API não filtra ficam desligados; os tipos que só o
 * CRM tem (Mensagens, Tarefas, Notas) vêm depois.
 */
function logsTypeChipsD4(counts: Record<string, number> | null): LogsTypeChip[] {
  const n = (k: string) => (counts ? (counts[k] ?? 0) : null);
  return [
    { value: "ALL", label: "Todos", icon: IconList },
    { value: "DEAL", label: "Negócios", icon: IconBriefcase, count: n("DEAL") },
    { value: "CONVERSATION", label: "Conversas", icon: IconMessageCircle, count: n("CONVERSATION") },
    { value: "__calls", label: "Ligações", icon: IconPhone, pending: LOGS_TYPE_PENDING },
    { value: "CONTACT", label: "Contatos", icon: IconUsers, count: n("CONTACT") },
    { value: "__auto", label: "Automações", icon: IconBolt, pending: LOGS_TYPE_PENDING },
    { value: "__config", label: "Configurações", icon: IconSettings, pending: LOGS_TYPE_PENDING },
    { value: "__access", label: "Acesso", icon: IconKey, pending: LOGS_TYPE_PENDING },
    { value: "MESSAGE", label: "Mensagens", icon: IconMail, count: n("MESSAGE") },
    { value: "ACTIVITY", label: "Tarefas", icon: IconChecklist, count: n("ACTIVITY") },
    { value: "NOTE", label: "Notas", icon: IconClipboardList, count: n("NOTE") },
  ];
}

const LOGS_PERIOD_TEXT: Record<LogsPeriodKey, string> = {
  today: "hoje",
  yesterday: "ontem",
  last_7: "nos últimos 7 dias",
  last_30: "nos últimos 30 dias",
};

function toLogRowD4(ev: FeedEvent): LogRowD4 {
  const cfg = EVENT_CONFIG[ev.type] ?? FALLBACK_CONFIG;
  const actor = actorDisplay(ev);
  const origin = resolveOrigin(ev);
  const entityId = resolveEntityId(ev);
  const t = ev.entityType ?? null;
  const href = t && entityId ? entityHref(t, entityId) : null;
  const d = parseISO(ev.occurredAt);
  const actorNorm = (actor.label ?? "").trim().toLowerCase();
  const entityLabel =
    ev.entityLabel && ev.entityLabel.trim().toLowerCase() !== actorNorm ? ev.entityLabel : null;
  const change =
    ev.field && (ev.oldValue || ev.newValue)
      ? { field: ev.field, before: ev.oldValue ?? "vazio", after: ev.newValue ?? "vazio" }
      : null;
  const originText = [origin.primary, origin.secondary].filter(Boolean).join(" · ") || null;
  return {
    id: ev.id,
    occurredAt: ev.occurredAt,
    time: format(d, "HH:mm"),
    when: format(d, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }),
    actor: {
      label: actor.label,
      sublabel: actor.sublabel,
      kind: actor.type,
      avatarUrl: ev.actorUser?.avatarUrl ?? null,
      seed: ev.actorUser?.id ?? ev.actorUserId ?? actor.label,
    },
    label: cfg.label,
    verb: LOGS_VERB_D4[ev.type] ?? null,
    entityType: t ? (ENTITY_LABEL[t] ?? t) : null,
    entityLabel,
    entityIcon: (t && ENTITY_ICON_D4[t]) || IconActivity,
    origin: originText,
    detail: eventListDetail(ev),
    change,
    href,
    hrefLabel: t ? (ENTITY_LINK_D4[t] ?? null) : null,
    entityId,
    danger: ev.type.endsWith("_FAILED"),
  };
}

/** Qual atalho de período vale agora (nenhum quando o período é livre). */
function logsPeriodKeyOf(v: SystemUsagePeriodValue): LogsPeriodKey | null {
  const from = dateToIso(v.range.from);
  const to = dateToIso(v.range.to);
  const today = todayIso();
  for (const k of ["today", "yesterday", "last_7", "last_30"] as const) {
    const r = presetRange(k, today);
    if (r.from === from && r.to === to) return k;
  }
  return null;
}

/** Na D4 a página fica dentro de um `<main>` (marco da página); a clássica não muda. */
function LogsMainD4({ on, children }: { on: boolean; children: React.ReactNode }) {
  return on ? <main className="flex min-h-0 min-w-0 flex-col">{children}</main> : <>{children}</>;
}

export default function LogsClientPage() {
  const { ready, isManagerUp } = useUserRole();
  const d4 = useUiD4Active();
  const permsQuery = useMyPermissions();
  const canOpen =
    isManagerUp || grantsNavPermission(permsQuery.data?.permissions, "nav:logs");
  const accessReady = ready && (isManagerUp || permsQuery.isFetched);
  const { status: sessionStatus } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState(0);
  const [view, setView] = useCardsTableView();
  const isFeed = activeTab === 0;
  const isCalls = activeTab === 1;
  const isStats = activeTab === 2;
  const isUsage = activeTab === 3;

  // Filtro de período da aba "Uso do sistema" (30d default).
  const [usagePeriod, setUsagePeriod] = React.useState<SystemUsagePeriodValue>(
    () => defaultSystemUsagePeriod(),
  );

  // Aba Chamadas (histórico movido do ícone da nav rail para dentro de Logs).
  const callsWidget = useCallsWidget(sessionStatus !== "unauthenticated");
  const queryClient = useQueryClient();
  const callsSyncMutation = useMutation({
    mutationFn: syncCalls,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["calls"] });
      if (res?.reason === "no_api4com_token") return;
      const total = (res?.created ?? 0) + (res?.updated ?? 0);
      if (total > 0) {
        toast.success(
          `Chamadas sincronizadas (${res.created} nova(s), ${res.updated} atualizada(s)).`,
        );
      }
    },
    onError: () => {
      toast.error("Não foi possível sincronizar as chamadas agora.");
    },
  });
  const [callsSearch, setCallsSearch] = React.useState<string>("");
  const [callsSearchDebounced, setCallsSearchDebounced] = React.useState<string>("");
  const [callsFilters, setCallsFilters] = React.useState<CallsFilterState>({});
  const [callsPage, setCallsPage] = React.useState<number>(1);
  const [callsSortBy, setCallsSortBy] = React.useState<
    ListCallsFilters["sortBy"]
  >("startedAt");
  const [callsSortDir, setCallsSortDir] = React.useState<
    ListCallsFilters["sortDir"]
  >("desc");
  React.useEffect(() => {
    const t = setTimeout(() => setCallsSearchDebounced(callsSearch.trim()), 300);
    return () => clearTimeout(t);
  }, [callsSearch]);
  // Reset da paginação quando busca/filtros mudam.
  React.useEffect(() => {
    setCallsPage(1);
  }, [
    callsSearchDebounced,
    callsFilters.direction,
    callsFilters.status,
    callsFilters.dateFrom,
    callsFilters.dateTo,
  ]);

  const callsListFilters = React.useMemo<ListCallsFilters>(
    () => ({
      page: callsPage,
      perPage: 25,
      search: callsSearchDebounced || undefined,
      direction: callsFilters.direction,
      status: callsFilters.status,
      dateFrom: callsFilters.dateFrom,
      dateTo: callsFilters.dateTo,
      sortBy: callsSortBy,
      sortDir: callsSortDir,
    }),
    [
      callsPage,
      callsSearchDebounced,
      callsFilters,
      callsSortBy,
      callsSortDir,
    ],
  );

  // Total de chamadas para o contador da aba — mesma queryKey da lista, então
  // o cache é compartilhado com o CallHistoryList (sem fetch duplicado).
  const { data: callsData } = useQuery({
    queryKey: ["calls", callsListFilters],
    queryFn: () => listCalls(callsListFilters),
    enabled: callsWidget.enabled === true,
  });
  const callsTotal = callsData?.total;

  // Mini-dash da aba Chamadas — respeita busca/período (não filtra por direção
  // ou status, pois é justamente o breakdown desses eixos).
  const callsStatsFilters = React.useMemo(
    () => ({
      search: callsSearchDebounced || undefined,
      dateFrom: callsFilters.dateFrom,
      dateTo: callsFilters.dateTo,
    }),
    [callsSearchDebounced, callsFilters.dateFrom, callsFilters.dateTo],
  );
  const { data: callsStats } = useQuery({
    queryKey: ["calls-stats", callsStatsFilters],
    queryFn: () => getCallsStats(callsStatsFilters),
    enabled: callsWidget.enabled === true && isCalls,
  });

  // Sincronização é manual via menu de ações (não dispara toast ao abrir a aba).

  const [entity, setEntity] = React.useState<string>("ALL");
  const [actor, setActor] = React.useState<string>("ALL");
  const [q, setQ] = React.useState<string>("");
  const [qDebounced, setQDebounced] = React.useState<string>("");
  const [demo, setDemo] = React.useState<boolean>(false);
  const [limit, setLimit] = React.useState<number>(25);
  const [page, setPage] = React.useState(1);
  const [cursors, setCursors] = React.useState<(string | null)[]>([null]);
  const [feedPeriod, setFeedPeriod] = React.useState<SystemUsagePeriodValue>(
    () => defaultSystemUsagePeriod(),
  );
  const [stagePipelineId, setStagePipelineId] = React.useState<string | null>(null);
  const [stageFrom, setStageFrom] = React.useState<string[]>([]);
  const [stageTo, setStageTo] = React.useState<string[]>([]);
  const [ownerUserIds, setOwnerUserIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    const t = setTimeout(() => setQDebounced(q), 350);
    return () => clearTimeout(t);
  }, [q]);

  const filters = React.useMemo<ActivityFeedFilters>(
    () => ({
      entityType: entity === "ALL" ? undefined : [entity],
      actorType: actor === "ALL" ? undefined : [actor],
      q: qDebounced || undefined,
      dateFrom: feedPeriod.range.from
        ? feedPeriod.range.from.toISOString()
        : undefined,
      dateTo: feedPeriod.range.to
        ? endOfInclusiveDay(feedPeriod.range.to).toISOString()
        : undefined,
      stagePipelineId: stagePipelineId || undefined,
      stageFrom: stageFrom.length ? stageFrom : undefined,
      stageTo: stageTo.length ? stageTo : undefined,
      actorUserIds: ownerUserIds.length ? ownerUserIds : undefined,
      limit,
    }),
    [entity, actor, qDebounced, feedPeriod, stagePipelineId, stageFrom, stageTo, ownerUserIds, limit],
  );

  const filterKey = React.useMemo(
    () =>
      JSON.stringify({
        entityType: filters.entityType,
        actorType: filters.actorType,
        q: filters.q,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        stagePipelineId: filters.stagePipelineId,
        stageFrom: filters.stageFrom,
        stageTo: filters.stageTo,
        actorUserIds: filters.actorUserIds,
      }),
    [filters],
  );

  React.useEffect(() => {
    setPage(1);
    setCursors([null]);
  }, [filterKey, limit]);

  const cursor = cursors[page - 1] ?? null;
  const { data, isLoading, isError, isLoadingError, error, refetch: refetchFeed } = useActivityFeed(filters, cursor);

  const realItems = data?.items ?? [];
  const nextCursor = data?.nextCursor ?? null;

  React.useEffect(() => {
    if (!nextCursor) return;
    setCursors((prev) => {
      if (prev[page] === nextCursor) return prev;
      const next = prev.slice(0, page);
      next[page] = nextCursor;
      return next;
    });
  }, [nextCursor, page]);

  const hasFilters =
    entity !== "ALL" ||
    actor !== "ALL" ||
    Boolean(q) ||
    feedPeriod.preset !== "30d" ||
    Boolean(stagePipelineId) ||
    stageFrom.length > 0 ||
    stageTo.length > 0 ||
    ownerUserIds.length > 0;

  // Modo demonstração: ativo manualmente OU automaticamente quando não há
  // eventos reais e nenhum filtro aplicado (para visualizar todos os tipos).
  // Na D4 a demonstração automática só vale em desenvolvimento/prévia (`isPageMockMode`); em produção a
  // lista vazia mostra o estado vazio. O "Modo demonstração" manual (⋯) continua nas duas interfaces.
  const isDemo =
    demo ||
    ((!d4 || isPageMockMode()) &&
      shouldAutoDemoEmpty({
        realCount: realItems.length,
        hasFilters,
        isLoading,
        isError,
      }));

  const mockItems = React.useMemo(() => {
    const start = (page - 1) * limit;
    return MOCK_FEED.slice(start, start + limit);
  }, [page, limit]);

  const allItems = isDemo ? mockItems : realItems;
  const demoHasNext = isDemo && page * limit < MOCK_FEED.length;
  const canNextPage = isDemo ? demoHasNext : Boolean(nextCursor);

  const [sort, setSort] = React.useState<{ column: SortColumn; dir: Exclude<SortDir, null> }>(
    { column: "data", dir: "desc" },
  );

  const isDefaultSort = sort.column === "data" && sort.dir === "desc";

  const sortedFlat = React.useMemo(() => {
    if (isDefaultSort) return allItems;
    const arr = [...allItems];
    const dir = sort.dir === "asc" ? 1 : -1;
    const getKey = (ev: FeedEvent): string => {
      if (sort.column === "evento")
        return (EVENT_CONFIG[ev.type]?.label ?? ev.type).toLowerCase();
      if (sort.column === "detalhe") return eventListDetail(ev).toLowerCase();
      if (sort.column === "entidade")
        return [
          ENTITY_LABEL[ev.entityType ?? ""] ?? ev.entityType ?? "",
          ev.entityLabel ?? "",
        ]
          .join(" ")
          .toLowerCase();
      if (sort.column === "origem") {
        const o = resolveOrigin(ev);
        return [o.pill ?? "", o.primary ?? ""].join(" ").toLowerCase();
      }
      if (sort.column === "ator")
        return (actorDisplay(ev).label ?? "").toLowerCase();
      return ev.occurredAt;
    };
    arr.sort((a, b) => {
      const ka = getKey(a);
      const kb = getKey(b);
      if (sort.column === "data") {
        return (
          (new Date(ka).getTime() - new Date(kb).getTime()) * dir
        );
      }
      return ka.localeCompare(kb, "pt-BR") * dir;
    });
    return arr;
  }, [allItems, sort, isDefaultSort]);

  const toggleSort = (column: SortColumn) => {
    setSort((prev) =>
      prev.column === column
        ? { column, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { column, dir: column === "data" ? "desc" : "asc" },
    );
  };

  const statsRange = React.useMemo(
    () => ({
      dateFrom: feedPeriod.range.from
        ? feedPeriod.range.from.toISOString()
        : undefined,
      dateTo: feedPeriod.range.to
        ? endOfInclusiveDay(feedPeriod.range.to).toISOString()
        : undefined,
    }),
    [feedPeriod],
  );

  // Estatísticas só devem carregar quando a aba correspondente estiver ativa.
  const statsQuery = useActivityStats(isStats || (d4 && isFeed), statsRange);
  const stats = statsQuery.data;

  const feedBooting =
    isFeed && isLoading && realItems.length === 0 && !isError && !isDemo;
  const [feedChromeReady, setFeedChromeReady] = React.useState(false);
  React.useEffect(() => {
    if (!feedBooting) setFeedChromeReady(true);
  }, [feedBooting]);

  // Nova interface (D4), aba Eventos: linhas resolvidas, pessoas e período do segmentado.
  const d4Feed = d4 && isFeed;
  // O corte do CSS do cabeçalho D4: até aqui os filtros de cada aba ficam na linha de baixo.
  const phone = useMediaQuery("(max-width: 760px)");
  const { data: d4People = [] } = useTeamUsersQuery(d4Feed);
  const d4Rows = React.useMemo(() => (d4Feed ? allItems.map(toLogRowD4) : []), [d4Feed, allItems]);
  const d4PeriodKey = logsPeriodKeyOf(feedPeriod);
  const [d4PeriodOpen, setD4PeriodOpen] = React.useState(false);
  const [d4FiltersOpen, setD4FiltersOpen] = React.useState(false);
  // Resumo do protótipo: total do período pelas estatísticas da API (sem os outros filtros).
  const d4OnlyPeriod =
    entity === "ALL" && actor === "ALL" && !q && !stagePipelineId && !stageFrom.length && !stageTo.length && !ownerUserIds.length;
  // Total do período (mesma conta do subtítulo); some quando não há total confiável na tela.
  const d4PeriodSummary =
    stats && !isDemo && d4OnlyPeriod
      ? `${stats.totals.total.toLocaleString("pt-BR")} ${stats.totals.total === 1 ? "evento" : "eventos"} ${d4PeriodKey ? LOGS_PERIOD_TEXT[d4PeriodKey] : "no período"}`
      : undefined;
  const d4Subtitle = LOGS_SUBTITLE_D4 + (d4PeriodSummary ? ` · ${d4PeriodSummary}` : "");
  const d4Types = logsTypeChipsD4(stats && !isDemo ? stats.totals.byEntityType : null);
  const d4MenuWrapRef = React.useRef<HTMLSpanElement>(null);
  const clearFeedFilters = () => {
    setEntity("ALL");
    setActor("ALL");
    setQ("");
    setFeedPeriod(defaultSystemUsagePeriod());
    setStagePipelineId(null);
    setStageFrom([]);
    setStageTo([]);
    setOwnerUserIds([]);
  };

  const callsOn = callsWidget.enabled === true;
  const d4Tabs = LOG_TABS.map((label, index) => ({
    key: String(index),
    label,
    badge: index === 1 && typeof callsTotal === "number" ? callsTotal : undefined,
  }));
  const d4Person = (
    <D4Select
      className={phone ? "d4-k1-lg-who" : undefined}
      aria-label="Pessoa"
      value={ownerUserIds.length === 1 ? ownerUserIds[0] : ownerUserIds.length > 1 ? "__many" : ""}
      onValueChange={(v) => {
        // "Automações e sistema" é o filtro Ator: abre onde ele fica.
        if (v === "__sys") setD4FiltersOpen(true);
        else if (v !== "__many") setOwnerUserIds(v ? [v] : []);
      }}
      options={[
        { value: "", label: "Todas as pessoas" },
        ...(ownerUserIds.length > 1 ? [{ value: "__many", label: `${ownerUserIds.length} pessoas` }] : []),
        ...[...d4People]
          .sort((a, b) => (a.name || "").localeCompare(b.name || "", "pt-BR"))
          .map((u) => ({ value: u.id, label: u.name || "Sem nome" })),
        { value: "__sys", label: "Automações e sistema", description: "Veja em Mais filtros › Ator" },
        { value: "__ext", label: "Contatos", disabled: true, description: "Dado pendente: ainda não dá para filtrar os eventos feitos por contatos." },
      ]}
    />
  );
  const d4FeedSearch = (
    <FeedSearchFilterBar
      d4Placeholder={phone ? "Buscar por pessoa ou contato" : "Pessoa ou contato…"}
      d4FiltersOpen={d4FiltersOpen}
      onD4FiltersOpenChange={setD4FiltersOpen}
      d4AfterSearch={
        phone ? (
          <>
            <LogsPeriodSegD4
              value={d4PeriodKey}
              onChange={(k) => setFeedPeriod(systemUsagePeriodFromIso(presetRange(k, todayIso())))}
            />
            {d4Person}
          </>
        ) : undefined
      }
      search={q}
      onSearch={setQ}
      entity={entity}
      onEntityChange={setEntity}
      actor={actor}
      onActorChange={setActor}
      stagePipelineId={stagePipelineId}
      onStagePipelineChange={setStagePipelineId}
      stageFrom={stageFrom}
      onStageFromChange={setStageFrom}
      stageTo={stageTo}
      onStageToChange={setStageTo}
      ownerUserIds={ownerUserIds}
      onOwnerUserIdsChange={setOwnerUserIds}
    />
  );
  const d4CallsSearch = (
    <CallsSearchFilterBar search={callsSearch} onSearch={setCallsSearch} filters={callsFilters} onFiltersChange={setCallsFilters} />
  );
  const d4PeriodPicker = isUsage ? (
    <SystemUsagePeriodD4 key="usage" required value={usagePeriod} onChange={setUsagePeriod} />
  ) : isCalls ? (
    <D4Period
      key="calls"
      className="d4-fbtn"
      presets={D4_PERIOD_PRESET_KEYS_90}
      value={{ from: callsFilters.dateFrom ?? "", to: callsFilters.dateTo ?? "" }}
      onChange={({ from, to }) => setCallsFilters((prev) => ({ ...prev, dateFrom: from || undefined, dateTo: to || undefined }))}
    />
  ) : (
    <SystemUsagePeriodD4 key="feed" value={feedPeriod} onChange={setFeedPeriod} />
  );

  if (accessReady && !canOpen) return <RestrictedScreen />;

  // Na D4 a primeira abertura já mostra o título e o desenho de carregamento da lista (LogsFeedD4).
  if (!d4 && feedBooting && !feedChromeReady) {
    return (
      <div className="v2-screen grid min-w-0 grid-cols-[var(--nav-rail-w,72px)_1fr] gap-3 overflow-hidden p-3 sm:gap-4 sm:p-4">
        <NavRailSpacer />
        <main
          className="flex min-h-0 min-w-0 flex-1 flex-col"
          aria-busy="true"
          aria-label="Carregando logs"
        />
      </div>
    );
  }

  return (
    <div className="v2-screen grid min-w-0 grid-cols-[var(--nav-rail-w,72px)_1fr] gap-3 overflow-hidden p-3 sm:gap-4 sm:p-4">
      <NavRailSpacer />

      <LogsMainD4 on={d4}>
      <PageChrome
        className="min-h-0"
        header={
        <SectionHeader
          icon={ClipboardList}
          title="Logs"
          search={!d4 && (isFeed || (isCalls && callsWidget.enabled === true))}
          searchSlot={
            isFeed ? (
              <FeedSearchFilterBar
                search={q}
                onSearch={setQ}
                entity={entity}
                onEntityChange={setEntity}
                actor={actor}
                onActorChange={setActor}
                stagePipelineId={stagePipelineId}
                onStagePipelineChange={setStagePipelineId}
                stageFrom={stageFrom}
                onStageFromChange={setStageFrom}
                stageTo={stageTo}
                onStageToChange={setStageTo}
                ownerUserIds={ownerUserIds}
                onOwnerUserIdsChange={setOwnerUserIds}
              />
            ) : isCalls && callsWidget.enabled === true ? (
              <CallsSearchFilterBar
                search={callsSearch}
                onSearch={setCallsSearch}
                filters={callsFilters}
                onFiltersChange={setCallsFilters}
              />
            ) : undefined
          }
          period={
            d4 ? undefined : isFeed || isStats ? (
              <PeriodCalendarButton active={feedPeriod.preset !== "30d"}>
                <PeriodPresetPanel value={feedPeriod} onChange={setFeedPeriod} />
              </PeriodCalendarButton>
            ) : isUsage ? (
              <PeriodCalendarButton active={usagePeriod.preset !== "30d"}>
                <PeriodPresetPanel value={usagePeriod} onChange={setUsagePeriod} />
              </PeriodCalendarButton>
            ) : isCalls && callsWidget.enabled === true ? (
              <PeriodCalendarButton
                active={!!(callsFilters.dateFrom || callsFilters.dateTo)}
              >
                <PeriodIsoRangePanel
                  from={callsFilters.dateFrom ?? ""}
                  to={callsFilters.dateTo ?? ""}
                  onChange={({ from, to }) =>
                    setCallsFilters((prev) => ({
                      ...prev,
                      dateFrom: from || undefined,
                      dateTo: to || undefined,
                    }))
                  }
                  allowClear
                />
              </PeriodCalendarButton>
            ) : undefined
          }
          actions={
            <>
              {isFeed || isCalls || isUsage ? (
                <ViewToggle value={view} onChange={setView} />
              ) : null}
              <HeaderTabs
                tabs={LOG_TABS.map((label, index) => ({
                  key: String(index),
                  label,
                  badge: index === 1 && typeof callsTotal === "number" ? callsTotal : undefined,
                }))}
                value={String(activeTab)}
                onChange={(v) => setActiveTab(Number(v))}
              />
            </>
          }
          d4Slots={{
            // O topo é o mesmo nas quatro abas; no celular os filtros de cada aba ficam na linha de baixo.
            className: "d4-k1-ph",
            standard: {
              phoneGap: 16,
              phoneSubtitle: d4Feed ? d4Subtitle : LOGS_SUBTITLE_D4,
              summary: d4Feed && d4PeriodSummary ? { items: [d4PeriodSummary] } : undefined,
              ...(phone
                ? null
                : {
                    search: d4Feed ? d4FeedSearch : isCalls && callsOn ? d4CallsSearch : null,
                    filters: (
                      <>
                        {isCalls && !callsOn ? null : d4PeriodPicker}
                        {d4Feed ? d4Person : null}
                      </>
                    ),
                    shortcuts: d4Feed ? (
                      <D4HeaderChips
                        label="Tipo de evento"
                        options={d4Types
                          .filter((t) => !t.pending)
                          .map((t) => ({ id: t.value, label: t.label, icon: t.icon, count: t.value === "ALL" ? undefined : (t.count ?? undefined) }))}
                        value={entity}
                        onChange={setEntity}
                      />
                    ) : null,
                    // A lista tem uma forma só (d4-lista.css): sem "Cartões | Lista", que aqui dava o mesmo resultado.
                    views: null,
                    refresh: isCalls && callsOn
                      ? {
                          label: "Sincronizar",
                          onRefresh: () => callsSyncMutation.mutate(),
                          refreshing: callsSyncMutation.isPending,
                          status: "Sincronizando…",
                        }
                      : undefined,
                  }),
              primary: d4Feed ? <LogsExportD4 summary={d4PeriodSummary} /> : undefined,
              menu: d4Feed ? (
                <span ref={d4MenuWrapRef} className="d4-k1-menuwrap">
                  <D4Menu
                    label="Mais ações de logs"
                    tip
                    menuLabel="Ações de logs"
                    icon={IconDots}
                    align="end"
                    items={[
                      ...(phone ? [{ label: "Período personalizado", icon: IconCalendarEvent, onSelect: () => setD4PeriodOpen(true) }] : []),
                      { label: "Mais filtros", icon: IconAdjustmentsHorizontal, description: "Ator, responsáveis e fase do funil", separated: phone, onSelect: () => setD4FiltersOpen(true) },
                      { label: "Limpar filtros", icon: IconX, disabled: !hasFilters, onSelect: clearFeedFilters },
                      { label: "Modo demonstração", icon: IconTestPipe, checked: demo, separated: true, onSelect: () => setDemo((d) => !d) },
                      // tipos sem filtro na API: no celular são pílulas desligadas; no computador ficam aqui
                      ...(phone
                        ? []
                        : d4Types.filter((t) => t.pending).map((t) => ({ group: "Tipo de evento", label: t.label, icon: t.icon, disabled: true, pending: t.pending }))),
                    ]}
                  />
                  {phone ? (
                    <D4Period
                      anchorOnly
                      open={d4PeriodOpen}
                      onOpenChange={(next) => {
                        setD4PeriodOpen(next);
                        if (!next) d4MenuWrapRef.current?.querySelector("button")?.focus();
                      }}
                      presets={D4_PERIOD_PRESET_KEYS_90}
                      reset="last_30"
                      value={{ from: dateToIso(feedPeriod.range.from), to: dateToIso(feedPeriod.range.to) }}
                      onChange={(next) => setFeedPeriod(systemUsagePeriodFromIso(next))}
                    />
                  ) : null}
                </span>
              ) : isCalls && callsOn ? (
                // Mesmas ações do menu clássico de Chamadas, no menu D4 e com o mesmo ⋯ de Eventos.
                <D4Menu
                  label="Mais ações de chamadas"
                  tip
                  menuLabel="Ações de chamadas"
                  icon={IconDots}
                  align="end"
                  items={[
                    ...(phone
                      ? [
                          {
                            label: callsSyncMutation.isPending ? "Sincronizando…" : "Sincronizar",
                            icon: IconRefresh,
                            emphasis: true,
                            loading: callsSyncMutation.isPending,
                            onSelect: () => callsSyncMutation.mutate(),
                          },
                        ]
                      : []),
                    {
                      label: "Configurações",
                      icon: IconSettings,
                      separated: phone,
                      onSelect: () => router.push("/widgets?configure=calls_history"),
                    },
                  ]}
                />
              ) : undefined,
              tabs: phone ? (
                <HeaderTabs tabs={d4Tabs} value={String(activeTab)} onChange={(v) => setActiveTab(Number(v))} />
              ) : (
                <D4SectionTabs
                  label="Seções de Logs"
                  idPrefix="d4-lg-t-"
                  tabs={d4Tabs.map((t) => ({ id: t.key, label: t.label, count: t.badge?.toLocaleString("pt-BR") }))}
                  value={String(activeTab)}
                  onChange={(v) => setActiveTab(Number(v))}
                />
              ),
            },
          }}
          menu={isFeed || (isCalls && callsWidget.enabled === true)}
          menuSlot={
            isFeed ? (
              <FeedActionsMenu
                demo={demo}
                onToggleDemo={() => setDemo((d) => !d)}
                hasFilters={hasFilters}
                onClearFilters={() => {
                  setEntity("ALL");
                  setActor("ALL");
                  setQ("");
                  setFeedPeriod(defaultSystemUsagePeriod());
                  setStagePipelineId(null);
                  setStageFrom([]);
                  setStageTo([]);
                  setOwnerUserIds([]);
                }}
              />
            ) : isCalls && callsWidget.enabled === true ? (
              <CallsActionsMenu
                syncing={callsSyncMutation.isPending}
                onSync={() => callsSyncMutation.mutate()}
                onSettings={() => router.push("/widgets?configure=calls_history")}
              />
            ) : undefined
          }
        />
        }
        bodyClassName="gap-2 sm:gap-2.5"
      >
        <div data-d4-part={d4 ? "sbody" : undefined} className="contents">

        {phone && d4 && !isFeed && (!isCalls || callsOn) ? (
          <div className="d4-k1-lg-tools">
            <div className={`d4-k1-lg-bar d4-k1-lg-tabbar${isCalls ? "" : " d4-k1-lg-perwide"}`}>
              {isCalls ? d4CallsSearch : null}
              {d4PeriodPicker}
            </div>
          </div>
        ) : null}

        {d4Feed ? (
          <LogsFeedD4
            rows={d4Rows}
            loading={isLoading && allItems.length === 0 && !isError}
            denied={isLoadingError && !isDemo && isDeniedError(error)}
            error={isError && !isDemo}
            onRetry={() => void refetchFeed()}
            scope={
              <D4Callout tone="info" icon={IconShieldCheck} title="Você vê os eventos de toda a organização">
                Negócios, contatos, conversas, mensagens, tarefas e notas, com quem fez cada mudança e de onde ela veio.
              </D4Callout>
            }
            demoBanner={
              isDemo ? (
                <D4Callout tone="info" title="Modo demonstração">
                  Dados de exemplo — um evento de cada tipo para visualizar as variações visuais. Os eventos reais
                  aparecerão aqui assim que ocorrerem.
                </D4Callout>
              ) : null
            }
            searchBar={phone ? d4FeedSearch : undefined}
            filtering={hasFilters}
            query={qDebounced.trim()}
            onClearFilters={clearFeedFilters}
            types={d4Types}
            type={entity}
            onType={setEntity}
            page={page}
            canPrev={page > 1}
            canNext={canNextPage}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
            perPage={limit}
            onPerPage={setLimit}
            onCopyId={(id) => void copyId(id)}
            onCopyLink={(href) => void copyEntityLink(href)}
          />
        ) : isFeed ? (
          <>
            <FeedMiniDash items={allItems} />

            {isDemo && (
              <PageDemoBanner>
                Dados de exemplo — um evento de cada tipo para visualizar as
                variações visuais. Os eventos reais aparecerão aqui assim que
                ocorrerem.
              </PageDemoBanner>
            )}

            <div className={LIST_PAGE_PANE_CLASS}>
            {isLoading && allItems.length === 0 && !isError ? (
              <div className="min-h-[12rem]" aria-busy="true" aria-label="Carregando eventos" />
            ) : isError && !isDemo ? (
              <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--color-danger)]/20 bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] p-6 text-center font-body text-[13px] text-[var(--color-danger-text)]">
                Não foi possível carregar o feed.
              </div>
            ) : allItems.length === 0 ? (
              <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] backdrop-blur-md shadow-[var(--glass-shadow)]">
                <EmptyState
                  icon={<IconClipboardList size={28} />}
                  title="Nenhum evento encontrado"
                  description={
                    hasFilters
                      ? "Sem resultados para os filtros atuais."
                      : "Os eventos da operação aparecerão aqui."
                  }
                />
              </div>
            ) : (
              <DataView
                view={view}
                fitViewport
                columnClass={`grid ${FEED_GRID} min-w-0 items-center gap-2.5 [&>*]:min-w-0 [&>*]:overflow-hidden`}
                className="min-w-0 !gap-1.5"
                header={
                  <>
                    <SortableHeader
                      label="Evento"
                      sort={sort.column === "evento" ? sort.dir : null}
                      onSort={() => toggleSort("evento")}
                    />
                    <SortableHeader
                      label="Detalhe"
                      sort={sort.column === "detalhe" ? sort.dir : null}
                      onSort={() => toggleSort("detalhe")}
                    />
                    <SortableHeader
                      label="Entidade"
                      sort={sort.column === "entidade" ? sort.dir : null}
                      onSort={() => toggleSort("entidade")}
                    />
                    <SortableHeader
                      label="Origem"
                      sort={sort.column === "origem" ? sort.dir : null}
                      onSort={() => toggleSort("origem")}
                    />
                    <SortableHeader
                      label="Responsável"
                      sort={sort.column === "ator" ? sort.dir : null}
                      onSort={() => toggleSort("ator")}
                    />
                    <SortableHeader
                      label="Data"
                      sort={sort.column === "data" ? sort.dir : null}
                      onSort={() => toggleSort("data")}
                      align="right"
                    />
                  </>
                }
              >
                  {sortedFlat.map((ev) => (
                    <EventCard key={ev.id} event={ev} />
                  ))}
              </DataView>
            )}

            {!isLoading && !isError && allItems.length > 0 && (
              <PaginationGlass
                label={`${allItems.length} eventos · página ${page}`}
                page={page}
                canPrev={page > 1}
                canNext={canNextPage}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => p + 1)}
                perPage={limit}
                onPerPageChange={setLimit}
              />
            )}
            </div>
          </>
        ) : isUsage ? (
          <SystemUsageTab view={view} range={usagePeriod.range} />
        ) : isCalls ? (
          callsWidget.isLoading ? (
            <div className="min-h-0 flex-1" aria-busy="true" aria-label="Carregando chamadas" />
          ) : callsWidget.enabled !== true ? (
            <CallsNotEnabledState />
          ) : (
            // D4: sem encolher — o que passa da tela rola e respeita a folga da barra do celular.
            <div className={d4 ? "flex flex-[1_0_auto] flex-col gap-3" : "flex min-h-0 flex-1 flex-col gap-3"}>
              {d4 ? <CallsKpisD4 stats={callsStats} /> : <CallsMiniDash stats={callsStats} />}
              <CallHistoryList
                view={view}
                emptySlot={
                  d4 ? (
                    <div className="d4-scard">
                      <D4State icon={IconPhone} title="Nenhuma chamada encontrada" text="Sem chamadas para os filtros selecionados." />
                    </div>
                  ) : undefined
                }
                groupByDay
                filters={callsListFilters}
                onFiltersChange={(f) => {
                  if (f.page !== undefined) setCallsPage(f.page);
                  if (f.sortBy !== undefined) setCallsSortBy(f.sortBy);
                  if (f.sortDir !== undefined) setCallsSortDir(f.sortDir);
                }}
              />
            </div>
          )
        ) : (
          <LogsStatsTab query={statsQuery} d4={d4} />
        )}
        </div>
      </PageChrome>
      </LogsMainD4>
    </div>
  );
}

/** Nova interface: os mesmos 4 números do mini-dash, nos cartões de indicador do Dashboard D4. */
function CallsKpisD4({ stats }: { stats: CallsStatsSnapshot | undefined }) {
  const s = {
    total: stats?.total ?? 0,
    inbound: stats?.inbound ?? 0,
    outbound: stats?.outbound ?? 0,
    answered: stats?.answered ?? 0,
    completed: stats?.completed ?? 0,
  };
  const pct = (n: number) => (s.total > 0 ? Math.round((n / s.total) * 100) : 0);
  const n = (v: number) => v.toLocaleString("pt-BR");
  return (
    <div className="d4-dz-kpi-grid" data-cols="4" role="group" aria-label="Indicadores de chamadas">
      <D4Kpi icon={<IconPhoneOutgoing aria-hidden />} label="Ligações feitas" value={n(s.outbound)} />
      <D4Kpi icon={<IconPhoneIncoming aria-hidden />} tone="success" label="Ligações recebidas" value={n(s.inbound)} />
      <D4Kpi icon={<IconPhoneCall aria-hidden />} tone="warning" label="Atendidas" value={n(s.answered)} hint={`${pct(s.answered)}% do total`} />
      <D4Kpi icon={<IconPhoneCheck aria-hidden />} tone="info" label="Completadas" value={n(s.completed)} hint={`${pct(s.completed)}% do total`} />
    </div>
  );
}

// Mini-dash de chamadas — 4 KPIs (feitas, recebidas, atendidas %, completadas %)
type CallsStatsSnapshot = {
  total: number;
  inbound: number;
  outbound: number;
  answered: number;
  completed: number;
};

function CallsMiniDash({ stats }: { stats: CallsStatsSnapshot | undefined }) {
  // Campo ausente vira 0 (a prévia devolve um objeto genérico para /api/calls/stats e a aba quebrava).
  const s = {
    total: stats?.total ?? 0,
    inbound: stats?.inbound ?? 0,
    outbound: stats?.outbound ?? 0,
    answered: stats?.answered ?? 0,
    completed: stats?.completed ?? 0,
  };
  const pct = (n: number) =>
    s.total > 0 ? Math.round((n / s.total) * 100) : 0;

  const cards: {
    key: string;
    label: string;
    shortLabel: string;
    value: number;
    percent?: number;
    accent: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: "outbound",
      label: "Ligações feitas",
      shortLabel: "Feitas",
      value: s.outbound,
      accent: "var(--brand-primary)",
      icon: <IconPhoneOutgoing size={16} />,
    },
    {
      key: "inbound",
      label: "Ligações recebidas",
      shortLabel: "Recebidas",
      value: s.inbound,
      accent: "var(--color-success)",
      icon: <IconPhoneIncoming size={16} />,
    },
    {
      key: "answered",
      label: "Atendidas",
      shortLabel: "Atendidas",
      value: s.answered,
      percent: pct(s.answered),
      accent: "var(--color-warning)",
      icon: <IconPhoneCall size={16} />,
    },
    {
      key: "completed",
      label: "Completadas",
      shortLabel: "Completadas",
      value: s.completed,
      percent: pct(s.completed),
      accent: "var(--brand-secondary, #a78bfa)",
      icon: <IconPhoneCheck size={16} />,
    },
  ];

  return (
    <>
      <KpiSquareScroll
        items={cards.map((c) => ({
          key: c.key,
          label: c.shortLabel,
          value: c.value.toLocaleString("pt-BR"),
          icon: c.icon,
          accent: c.accent,
          percent: c.percent,
        }))}
      />
      <div className="hidden gap-3 sm:grid-cols-2 lg:grid lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.key}
            className="flex items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-4 py-3 shadow-[var(--glass-shadow-sm)] backdrop-blur-md"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `color-mix(in srgb, ${c.accent} 14%, transparent)`,
                color: c.accent,
              }}
            >
              {c.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-display text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
                {c.label}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-[22px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
                  {c.value.toLocaleString("pt-BR")}
                </span>
                {c.percent !== undefined && (
                  <span
                    className="font-display text-[12px] font-bold tabular-nums"
                    style={{ color: c.accent }}
                  >
                    {c.percent}%
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function CallsNotEnabledState() {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <section className="d4-scard">
        <D4State
          icon={IconPhone}
          title="Módulo de Telefonia não habilitado"
          text="O histórico de chamadas, o softphone integrado e o botão de ligar nos cards fazem parte do widget de Telefonia. Ative-o na Central de Widgets para liberar esta área."
          actions={
            <Link href="/widgets" className="d4-btn d4-btn-primary">
              Ir para a Central de Widgets
            </Link>
          }
        />
      </section>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] p-12 text-center shadow-[var(--glass-shadow-sm)] backdrop-blur-md">
      <IconPhone size={36} className="text-[var(--text-muted)]" />
      <p className="font-display text-[16px] font-bold text-[var(--text-primary)]">
        Módulo de Telefonia não habilitado
      </p>
      <p className="max-w-md font-body text-[13px] text-[var(--text-muted)]">
        O histórico de chamadas, o softphone integrado e o botão de ligar nos
        cards fazem parte do widget de Telefonia. Ative-o na Central de Widgets
        para liberar esta área.
      </p>
      <Link
        href="/widgets"
        className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 py-2 font-display text-[13px] font-bold text-white transition-all hover:-translate-y-px"
      >
        Ir para a Central de Widgets
      </Link>
    </div>
  );
}

function EventCard({ event }: { event: FeedEvent }) {
  const cfg = EVENT_CONFIG[event.type] ?? FALLBACK_CONFIG;
  const Icon = cfg.Icon;
  const detail = eventListDetail(event);
  const actor = actorDisplay(event);
  const badge = ACTOR_BADGE[actor.type] ?? ACTOR_BADGE.SYSTEM;

  // Evita duplicar o nome do contato: quando o rótulo da entidade é o
  // mesmo do ator (ex.: "Mensagem recebida" → entidade e ator são o
  // contato), mostramos só o TIPO da entidade na coluna Entidade.
  const actorNorm = (actor.label ?? "").trim().toLowerCase();
  const entityLabelText =
    event.entityLabel && event.entityLabel.trim().toLowerCase() !== actorNorm
      ? event.entityLabel
      : null;

  const entityId = resolveEntityId(event);
  const origin = resolveOrigin(event);

  return (
    <DataRow className="!py-2">
      {/* Coluna: Evento */}
      <div className="flex min-w-0 items-center gap-2 overflow-hidden">
        <span
          className={`flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ${cfg.ring} ${cfg.bg}`}
        >
          <Icon size={13} />
        </span>
        <span className="truncate font-display text-[13px] font-semibold text-[var(--text-primary)]">
          {cfg.label}
        </span>
      </div>

      {/* Coluna: Detalhe */}
      {/* O detalhe pode trazer horários formatados no fuso local (servidor ≠ navegador). */}
      <span suppressHydrationWarning className="min-w-0 truncate font-display text-[12.5px] text-[var(--text-secondary)]" title={detail || undefined}>
        {detail || "—"}
      </span>

      {/* Coluna: Entidade — pill clicável (quando há link) + copy ID + copy link */}
      <div className="min-w-0">
        <EntityCell
          entityType={event.entityType ?? null}
          entityLabel={entityLabelText}
          entityId={entityId}
        />
      </div>

      {/* Coluna: Origem — canal em pill com ícone dedicado (WhatsApp, IG, etc.) */}
      <div className="min-w-0">
        <OriginCell origin={origin} />
      </div>

      {/* Coluna: Responsável */}
      <div className="min-w-0">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-display text-[11px] font-semibold ${badge.className}`}
        >
          {actor.label}
        </span>
      </div>

      {/* Coluna: Data */}
      <div className="min-w-0 text-right">
        <EventDate iso={event.occurredAt} />
      </div>
    </DataRow>
  );
}

// ── Célula de Entidade ──────────────────────────────────────────────────────
// Padrão: pill do tipo + nome truncável. Quando há link canônico (DEAL,
// CONTACT, CONVERSATION, MESSAGE) a pill vira Link e ganha um botão de
// "copiar link" ao lado do "copiar ID".

function entityHref(entityType: string | null, entityId: string): string | null {
  if (!entityType || !entityId) return null;
  switch (entityType) {
    case "DEAL":
      return `/pipeline?deal=${encodeURIComponent(entityId)}`;
    case "CONTACT":
      return `/contacts/${entityId}`;
    case "CONVERSATION":
    case "MESSAGE":
      return `/inbox?c=${encodeURIComponent(entityId)}`;
    case "ACTIVITY":
      return `/activities/${entityId}`;
    default:
      return null;
  }
}

const ENTITY_PILL_STYLE: Record<
  string,
  { className: string; icon: React.ReactNode }
> = {
  DEAL: {
    className:
      "bg-[color-mix(in_srgb,var(--brand-primary)_14%,transparent)] text-[var(--brand-primary-dark)]",
    icon: <IconBriefcase size={11} />,
  },
  CONTACT: {
    className:
      "bg-[color-mix(in_srgb,var(--color-info)_14%,transparent)] text-[var(--color-info)]",
    icon: <IconUsers size={11} />,
  },
  CONVERSATION: {
    className:
      "bg-[color-mix(in_srgb,var(--color-success)_14%,transparent)] text-[var(--color-success)]",
    icon: <IconMessageCircle size={11} />,
  },
  MESSAGE: {
    className:
      "bg-[color-mix(in_srgb,var(--color-success)_14%,transparent)] text-[var(--color-success)]",
    icon: <IconMessageCircle size={11} />,
  },
  ACTIVITY: {
    className:
      "bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)] text-[var(--color-warning)]",
    icon: <IconChecklist size={11} />,
  },
  NOTE: {
    className: "bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)]",
    icon: <IconClipboardList size={11} />,
  },
  TAG: {
    className: "bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)]",
    icon: null,
  },
};

async function copyEntityLink(path: string) {
  try {
    const url = new URL(path, window.location.origin).toString();
    await navigator.clipboard.writeText(url);
    toast.success("Link copiado", { description: url });
  } catch {
    toast.error("Não foi possível copiar o link");
  }
}

function EntityCell({
  entityType,
  entityLabel,
  entityId,
}: {
  entityType: string | null;
  entityLabel: string | null;
  entityId: string | null;
}) {
  if (!entityType && !entityLabel) {
    return (
      <span className="font-display text-[12.5px] text-[var(--text-muted)]">
        —
      </span>
    );
  }

  const style = (entityType && ENTITY_PILL_STYLE[entityType]) || {
    className: "bg-[var(--glass-bg-overlay)] text-[var(--text-muted)]",
    icon: null as React.ReactNode,
  };
  const label = entityType ? ENTITY_LABEL[entityType] ?? entityType : null;
  const href = entityType && entityId ? entityHref(entityType, entityId) : null;

  const pill = (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.04em] transition-transform",
        style.className,
        href && "hover:-translate-y-px hover:brightness-95",
      )}
    >
      {style.icon}
      {label}
      {href && <IconExternalLink size={9} className="opacity-70" />}
    </span>
  );

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {href ? (
        <Link
          href={href}
          title={`Abrir ${label?.toLowerCase()}`}
          className="shrink-0"
        >
          {pill}
        </Link>
      ) : (
        pill
      )}
      {entityLabel && (
        <span className="min-w-0 truncate font-display text-[12.5px] text-[var(--text-secondary)]">
          {entityLabel}
        </span>
      )}
      {entityId && (
        <D4Tip>
          <button
            type="button"
            onClick={() => void copyId(entityId)}
            title={`Copiar ID: ${entityId}`}
            className="inline-flex shrink-0 items-center rounded p-0.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-secondary)]"
          >
            <IconCopy size={11} />
          </button>
        </D4Tip>
      )}
      {href && (
        <D4Tip>
          <button
            type="button"
            onClick={() => void copyEntityLink(href)}
            title="Copiar link"
            className="inline-flex shrink-0 items-center rounded p-0.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--brand-primary)]"
          >
            <IconLink size={11} />
          </button>
        </D4Tip>
      )}
    </div>
  );
}

// ── Célula de Origem ────────────────────────────────────────────────────────
// Pill com ícone dedicado por canal (WhatsApp, IG, Facebook, etc). Para
// mensagens (cliente/agente) mantém a pill neutra existente.

const CHANNEL_STYLE: Record<
  string,
  { icon: React.ReactNode; className: string }
> = {
  whatsapp: {
    icon: <IconBrandWhatsapp size={11} />,
    className:
      "bg-[color-mix(in_srgb,#25D366_16%,transparent)] text-[#128C4A]",
  },
  instagram: {
    icon: <IconBrandInstagram size={11} />,
    className:
      "bg-[color-mix(in_srgb,#DD2A7B_14%,transparent)] text-[#C13584]",
  },
  facebook: {
    icon: <IconBrandFacebook size={11} />,
    className:
      "bg-[color-mix(in_srgb,#1877F2_14%,transparent)] text-[#1877F2]",
  },
  telegram: {
    icon: <IconBrandTelegram size={11} />,
    className:
      "bg-[color-mix(in_srgb,#0088CC_14%,transparent)] text-[#0088CC]",
  },
  email: {
    icon: <IconMail size={11} />,
    className:
      "bg-[color-mix(in_srgb,var(--color-info)_14%,transparent)] text-[var(--color-info)]",
  },
  webhook: {
    icon: <IconActivity size={11} />,
    className: "bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)]",
  },
  api: {
    icon: <IconActivity size={11} />,
    className: "bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)]",
  },
  manual: {
    icon: null,
    className: "bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)]",
  },
  automation: {
    icon: <IconActivity size={11} />,
    className:
      "bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)] text-[var(--color-warning)]",
  },
};

function OriginCell({ origin }: { origin: OriginInfo }) {
  if (!origin.pill) {
    return (
      <span className="font-display text-[12.5px] text-[var(--text-muted)]">
        —
      </span>
    );
  }

  let pillNode: React.ReactNode = null;
  if (origin.pill === "client") {
    pillNode = (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-display text-[10px] font-bold bg-[color-mix(in_srgb,var(--color-info)_14%,transparent)] text-[var(--color-info)]">
        Cliente
      </span>
    );
  } else if (origin.pill === "agent") {
    pillNode = (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-display text-[10px] font-bold bg-[color-mix(in_srgb,var(--color-success)_14%,transparent)] text-[var(--color-success)]">
        Agente
      </span>
    );
  } else {
    const key = (origin.primary ?? "").toLowerCase();
    const style = CHANNEL_STYLE[key] ?? {
      icon: <IconActivity size={11} />,
      className: "bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)]",
    };
    pillNode = (
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-display text-[10px] font-bold",
          style.className,
        )}
      >
        {style.icon}
        {origin.primary}
      </span>
    );
  }

  return (
    <div
      className="flex min-w-0 items-center gap-1.5"
      title={origin.secondary ?? undefined}
    >
      {pillNode}
      {origin.pill !== "channel" && origin.primary && (
        <span className="min-w-0 truncate font-display text-[12.5px] text-[var(--text-secondary)]">
          {origin.primary}
        </span>
      )}
      {origin.secondary && (
        <span className="min-w-0 truncate font-display text-[11px] text-[var(--text-muted)]">
          {origin.secondary}
        </span>
      )}
    </div>
  );
}

// ── Mini-dash de Eventos ────────────────────────────────────────────────────
// Mesmo padrão do mini-dash de Chamadas: 4 KPIs derivados do lote carregado.

function FeedMiniDash({ items }: { items: FeedEvent[] }) {
  const stats = React.useMemo(() => {
    let messages = 0;
    let conversations = 0;
    let deals = 0;
    for (const ev of items) {
      const t = ev.entityType;
      if (t === "MESSAGE") messages++;
      else if (t === "CONVERSATION") conversations++;
      else if (t === "DEAL") deals++;
    }
    return { total: items.length, messages, conversations, deals };
  }, [items]);

  const cards: {
    key: string;
    label: string;
    shortLabel: string;
    value: number;
    accent: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: "total",
      label: "Total de eventos",
      shortLabel: "Eventos",
      value: stats.total,
      accent: "var(--brand-primary)",
      icon: <IconActivity size={14} />,
    },
    {
      key: "messages",
      label: "Mensagens",
      shortLabel: "Mensagens",
      value: stats.messages,
      accent: "var(--color-success)",
      icon: <IconMessageCircle size={14} />,
    },
    {
      key: "conversations",
      label: "Conversas",
      shortLabel: "Conversas",
      value: stats.conversations,
      accent: "var(--color-info)",
      icon: <IconUsers size={14} />,
    },
    {
      key: "deals",
      label: "Negócios",
      shortLabel: "Negócios",
      value: stats.deals,
      accent: "var(--brand-secondary, #a78bfa)",
      icon: <IconBriefcase size={14} />,
    },
  ];

  return (
    <>
      <KpiSquareScroll
        items={cards.map((c) => ({
          key: c.key,
          label: c.shortLabel,
          value: c.value.toLocaleString("pt-BR"),
          icon: c.icon,
          accent: c.accent,
        }))}
      />
      <div className="hidden gap-2 sm:grid-cols-2 lg:grid lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.key}
            className="flex items-center gap-2.5 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-3 py-2 shadow-[var(--glass-shadow-sm)] backdrop-blur-md"
          >
            <span
              className="flex size-7 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `color-mix(in srgb, ${c.accent} 14%, transparent)`,
                color: c.accent,
              }}
            >
              {c.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-display text-[11px] font-semibold text-[var(--text-muted)]">
                {c.label}
              </div>
              <div className="font-display text-lg font-bold leading-none tabular-nums text-[var(--text-primary)]">
                {c.value.toLocaleString("pt-BR")}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function EventDate({ iso }: { iso: string }) {
  const d = parseISO(iso);
  return (
    // O servidor formata no fuso dele e o navegador no do usuário: o texto pode
    // diferir na hidratação; vale o do navegador.
    <span suppressHydrationWarning className="font-display tabular-nums text-[12.5px] text-[var(--text-muted)]">
      {format(d, "dd/MM/yyyy HH:mm", { locale: ptBR })}
    </span>
  );
}

// ── Feed: busca + modal de filtros (tópicos na lateral, como o dashboard) ──

type PipelineWithStagesLite = {
  id: string;
  name: string;
  stages: { id: string; name: string }[];
};

function usePipelinesLite(enabled: boolean) {
  return useQuery<PipelineWithStagesLite[]>({
    queryKey: ["logs-pipelines-lite"],
    queryFn: async () => {
      const res = await fetch("/api/pipelines");
      if (!res.ok) throw new Error("Falha ao carregar pipelines");
      return res.json();
    },
    enabled,
    staleTime: 60_000,
  });
}

function FeedSearchFilterBar({
  search,
  onSearch,
  entity,
  onEntityChange,
  actor,
  onActorChange,
  stagePipelineId,
  onStagePipelineChange,
  stageFrom,
  onStageFromChange,
  stageTo,
  onStageToChange,
  ownerUserIds,
  onOwnerUserIdsChange,
  d4Placeholder,
  d4AfterSearch,
  d4FiltersOpen,
  onD4FiltersOpenChange,
}: {
  /** Só D4: a janela de filtros abre pelo ⋯ da tela (sem botão Filtrar na barra). */
  d4FiltersOpen?: boolean;
  onD4FiltersOpenChange?: (open: boolean) => void;
  /** Só D4: texto da busca e controles entre a busca e o Filtrar (período, pessoa). */
  d4Placeholder?: string;
  d4AfterSearch?: React.ReactNode;
  search: string;
  onSearch: (v: string) => void;
  entity: string;
  onEntityChange: (v: string) => void;
  actor: string;
  onActorChange: (v: string) => void;
  stagePipelineId: string | null;
  onStagePipelineChange: (v: string | null) => void;
  stageFrom: string[];
  onStageFromChange: (v: string[]) => void;
  stageTo: string[];
  onStageToChange: (v: string[]) => void;
  ownerUserIds: string[];
  onOwnerUserIdsChange: (v: string[]) => void;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [ownOpen, setOwnOpen] = React.useState(false);
  const controlled = d4FiltersOpen !== undefined;
  const open = controlled ? d4FiltersOpen : ownOpen;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => {
    const next = typeof v === "function" ? v(open) : v;
    if (controlled) onD4FiltersOpenChange?.(next);
    else setOwnOpen(next);
  };

  const stageTransitionActive =
    Boolean(stagePipelineId) || stageFrom.length > 0 || stageTo.length > 0;

  const activeCount =
    (entity !== "ALL" ? 1 : 0) +
    (actor !== "ALL" ? 1 : 0) +
    (ownerUserIds.length > 0 ? 1 : 0) +
    (stageTransitionActive ? 1 : 0);

  const { data: teamUsers = [], isLoading: usersLoading } = useTeamUsersQuery(open);
  const ownerOptions = React.useMemo(
    () =>
      [...teamUsers].sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", "pt-BR"),
      ),
    [teamUsers],
  );

  const { data: pipelines = [] } = usePipelinesLite(open);
  const currentPipeline = React.useMemo(
    () => pipelines.find((p) => p.id === stagePipelineId) ?? null,
    [pipelines, stagePipelineId],
  );

  const toggleStageId = (
    current: string[],
    id: string,
    setter: (v: string[]) => void,
  ) => {
    if (current.includes(id)) setter(current.filter((x) => x !== id));
    else setter([...current, id]);
  };

  function clearAll() {
    onEntityChange("ALL");
    onActorChange("ALL");
    onOwnerUserIdsChange([]);
    onStagePipelineChange(null);
    onStageFromChange([]);
    onStageToChange([]);
  }

  return (
    <div ref={ref} className="relative w-full">
      <SearchFilterBar
        value={search}
        onChange={onSearch}
        placeholder={d4Placeholder ?? "Pesquisar e filtrar eventos..."}
        ariaLabel={d4Placeholder ? "Buscar por pessoa ou contato" : "Buscar e filtrar eventos"}
        afterSearch={d4AfterSearch}
        withFilter={!controlled}
        filterOpen={open}
        activeCount={activeCount}
        onFilterClick={() => setOpen((o) => !o)}
        onClearChips={clearAll}
        chips={[
          ...(entity !== "ALL"
            ? [{ id: "entity", title: "Entidade", count: 1, onRemove: () => onEntityChange("ALL") }]
            : []),
          ...(actor !== "ALL"
            ? [{ id: "actor", title: "Ator", count: 1, onRemove: () => onActorChange("ALL") }]
            : []),
          ...(ownerUserIds.length
            ? [{
                id: "owner",
                title: "Responsável",
                count: ownerUserIds.length,
                onRemove: () => onOwnerUserIdsChange([]),
              }]
            : []),
          ...(stagePipelineId
            ? [{ id: "funil", title: "Funil", count: 1, onRemove: () => onStagePipelineChange(null) }]
            : []),
          ...(stageFrom.length
            ? [{ id: "from", title: "De", count: stageFrom.length, onRemove: () => onStageFromChange([]) }]
            : []),
          ...(stageTo.length
            ? [{ id: "to", title: "Para", count: stageTo.length, onRemove: () => onStageToChange([]) }]
            : []),
        ]}
      />

      <FilterSidebarDialog
        open={open}
        onClose={() => setOpen(false)}
        onClear={clearAll}
        clearDisabled={activeCount === 0}
        ariaLabel="Filtros de eventos"
        groups={[
          {
            id: "entidade",
            label: "Entidade",
            hint: "Tipo do evento",
            icon: IconBuildingCommunity,
            count: entity !== "ALL" ? 1 : 0,
            onClear: () => onEntityChange("ALL"),
            body: (
              <div className="flex flex-wrap gap-2">
                {ENTITY_OPTIONS.map((opt) => (
                  <FilterChip
                    key={opt.value}
                    tone="fill"
                    selected={entity === opt.value}
                    onClick={() => onEntityChange(opt.value)}
                  >
                    {opt.label}
                  </FilterChip>
                ))}
              </div>
            ),
          },
          {
            id: "ator",
            label: "Ator",
            hint: "Quem fez o evento",
            icon: IconUsers,
            count: actor !== "ALL" ? 1 : 0,
            onClear: () => onActorChange("ALL"),
            body: (
              <div className="flex flex-wrap gap-2">
                {ACTOR_OPTIONS.map((opt) => (
                  <FilterChip
                    key={opt.value}
                    tone="fill"
                    selected={actor === opt.value}
                    onClick={() => onActorChange(opt.value)}
                  >
                    {opt.label}
                  </FilterChip>
                ))}
              </div>
            ),
          },
          {
            id: "responsavel",
            label: "Responsável",
            hint: "Eventos dessa pessoa",
            icon: IconUser,
            count: ownerUserIds.length,
            onClear: () => onOwnerUserIdsChange([]),
            body: (
              <div className="flex flex-wrap gap-2">
                <FilterChip
                  tone="fill"
                  selected={ownerUserIds.length === 0}
                  onClick={() => onOwnerUserIdsChange([])}
                >
                  Todos os responsáveis
                </FilterChip>
                {usersLoading ? (
                  <p className="w-full text-sm italic text-muted-foreground">Carregando…</p>
                ) : ownerOptions.length === 0 ? (
                  <p className="w-full text-sm italic text-muted-foreground">Nenhum usuário</p>
                ) : (
                  ownerOptions.map((user) => (
                    <FilterChip
                      key={user.id}
                      tone="fill"
                      selected={ownerUserIds.includes(user.id)}
                      onClick={() => toggleStageId(ownerUserIds, user.id, onOwnerUserIdsChange)}
                    >
                      {user.name || "Sem nome"}
                    </FilterChip>
                  ))
                )}
              </div>
            ),
          },
          {
            id: "fase",
            label: "Fase",
            hint: "Mudança de fase no funil",
            icon: IconArrowsExchange,
            count: stageTransitionActive ? 1 : 0,
            onClear: () => {
              onStagePipelineChange(null);
              onStageFromChange([]);
              onStageToChange([]);
            },
            body: (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <FilterChip
                    tone="fill"
                    selected={!stagePipelineId}
                    onClick={() => {
                      onStagePipelineChange(null);
                      onStageFromChange([]);
                      onStageToChange([]);
                    }}
                  >
                    Todos os funis
                  </FilterChip>
                  {pipelines.map((p) => (
                    <FilterChip
                      key={p.id}
                      tone="fill"
                      selected={stagePipelineId === p.id}
                      onClick={() => {
                        onStagePipelineChange(p.id);
                        onStageFromChange([]);
                        onStageToChange([]);
                      }}
                    >
                      {p.name}
                    </FilterChip>
                  ))}
                </div>
                {currentPipeline ? (
                  <>
                    <StagePicker
                      label="De (fase de origem)"
                      hint="Vazio = qualquer fase de origem"
                      stages={currentPipeline.stages}
                      selected={stageFrom}
                      onToggle={(id) => toggleStageId(stageFrom, id, onStageFromChange)}
                      onClear={() => onStageFromChange([])}
                    />
                    <StagePicker
                      label="Para (fase de destino)"
                      hint="Vazio = qualquer fase de destino"
                      stages={currentPipeline.stages}
                      selected={stageTo}
                      onToggle={(id) => toggleStageId(stageTo, id, onStageToChange)}
                      onClear={() => onStageToChange([])}
                    />
                  </>
                ) : pipelines.length > 0 ? (
                  <p className="rounded-xl border border-dashed border-border bg-secondary px-3 py-3 text-sm text-muted-foreground">
                    Selecione um funil para escolher origem e destino.
                  </p>
                ) : null}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

function StagePicker({
  label,
  hint,
  stages,
  selected,
  onToggle,
  onClear,
}: {
  label: string;
  hint: string;
  stages: { id: string; name: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            limpar ({selected.length})
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {stages.map((s) => (
          <FilterChip
            key={s.id}
            tone="fill"
            selected={selected.includes(s.id)}
            onClick={() => onToggle(s.id)}
          >
            {s.name}
          </FilterChip>
        ))}
      </div>
      <p className="mt-1 text-xs italic text-muted-foreground">{hint}</p>
    </div>
  );
}

/** Menu hamburger do Feed — Limpar filtros + Modo demonstração. */
function FeedActionsMenu({
  demo,
  onToggleDemo,
  hasFilters,
  onClearFilters,
}: {
  demo: boolean;
  onToggleDemo: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
}) {
  return (
    <PageActionsMenu
      items={[
        {
          icon: <IconX size={13} />,
          label: "Limpar filtros",
          onClick: onClearFilters,
          disabled: !hasFilters,
          primary: false,
        },
        {
          icon: <IconTestPipe size={13} />,
          label: demo ? "Desativar modo demo" : "Ativar modo demo",
          onClick: onToggleDemo,
          active: demo,
          divider: true,
        },
      ]}
    />
  );
}

/** Menu hamburger padrão Contatos/Empresas — Sincronizar + Configurações. */
function CallsActionsMenu({
  syncing,
  onSync,
  onSettings,
}: {
  syncing: boolean;
  onSync: () => void;
  onSettings: () => void;
}) {
  return (
    <PageActionsMenu
      items={[
        {
          icon: (
            <IconRefresh
              size={13}
              className={syncing ? "animate-spin" : undefined}
            />
          ),
          label: syncing ? "Sincronizando…" : "Sincronizar",
          onClick: onSync,
          disabled: syncing,
          primary: true,
        },
        {
          icon: <IconSettings size={13} />,
          label: "Configurações",
          onClick: onSettings,
          divider: true,
        },
      ]}
    />
  );
}
