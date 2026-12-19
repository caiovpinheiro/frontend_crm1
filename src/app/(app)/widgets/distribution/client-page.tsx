"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  IconAlertTriangle,
  IconArrowsShuffle,
  IconBuilding,
  IconCheck,
  IconChevronDown,
  IconCircleCheck,
  IconClockExclamation,
  IconEye,
  IconEyeOff,
  IconLoader2,
  IconPencil,
  IconPhone,
  IconPlayerPlay,
  IconRefresh,
  IconRotateClockwise,
  IconSearch,
  IconSettings,
  IconTag,
  IconUserCheck,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import { Shuffle } from "lucide-react";
import { toast } from "sonner";

import { AppLoading } from "@/components/crm/app-loading";
import { DropdownGlass } from "@/components/crm/dropdown-glass";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { UserAvatar } from "@/components/crm/user-avatar";
import { AgentStatusDot } from "@/components/crm/agent-status-dot";
import type { AgentOnlineStatus } from "@/components/crm/agent-status";
import {
  SystemPresenceIndicator,
  sortByPresence,
} from "@/components/crm/system-presence-indicator";
import { DistributionIcon } from "@/components/icons/distribution-icon";
import { RestrictedScreen } from "@/components/crm/restricted-screen";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";
import { grantsNavPermission } from "@/lib/sidebar-catalog";
import { DataView, DataRow } from "@/components/automations/data-view";
import { ViewToggle, useCardsTableView, type CardsTableView } from "@/components/automations/view-toggle";
import { PageChrome } from "@/components/crm/page-header";
import { HeaderTabs, SectionHeader } from "@/components/crm/section-header";
import { SearchFilterBar } from "@/components/crm/search-filter-bar";
import { FilterChip } from "@/components/crm/filter-popover";
import { FilterCategoryColumn, FilterColumnsModal } from "@/components/crm/filter-columns-modal";
import {
  PeriodCalendarButton,
  PeriodIsoRangePanel,
} from "@/components/crm/period-calendar-button";
import { PageActionsMenu } from "@/components/crm/page-toolbar";
import { PageDemoBanner } from "@/components/crm/page-demo-banner";
import { Chip } from "@/components/crm/chip";
import { EmptyState } from "@/components/crm/empty-state";
import { LIST_PAGE_PANE_CLASS, LIST_PAGE_STACK_CLASS, PaginationGlass } from "@/components/crm/pagination-glass";
import { ListHScroll } from "@/components/crm/list-hscroll";
import { ListColumnLabel, CARD_SURFACE_CLASS, LIST_ACTIONS_CELL_CLASS, LIST_CARD_ROW_CLASS, LIST_CARD_STACK_CLASS, SortableHeader, type SortDir } from "@/components/crm/sortable-header";
import { ChatAvatar } from "@/components/inbox/chat-avatar";
import { AVATAR_SIZE } from "@/lib/avatar";
import {
  colorForQueueDepartment,
  pendingToQueueItem,
  queueItems,
  sortQueueItems,
  type QueueSortKey,
} from "@/lib/distribution-data";
import { KpiCard, KpiSquareScroll, type KpiTone } from "@/components/crm/kpi-card";
import { FormDialog } from "@/components/ui/form-dialog";
import { cn } from "@/lib/utils";
import { useWidgets } from "@/features/widgets/hooks";
import {
  useDistributionQueueRealtime,
  useDistributionResponsibles,
  PENDING_PAGE_SIZE,
  usePendingDistributions,
  useRedistributeResponsible,
  useRetryPending,
  useSetAgentStatus,
  useSimulateDistribution,
  useUpdateResponsible,
} from "@/features/distribution/hooks";
import {
  DepartmentsDistributionPanel,
  DistributionEnabledToggle,
  DistributionModeToggle,
} from "@/features/distribution/settings-panel";
import {
  BLOCK_REASON_LABELS,
  type DistributionResponsibleDto,
  type DistributionResult,
  type PendingDistributionDto,
  type RedistributeMode,
  type RedistributeQueueScope,
} from "@/features/distribution/types";
import { useDepartments } from "@/features/conversations-settings/hooks/use-departments";
import {
  buildDepartmentWeights,
  formatResponsibleDepartments,
} from "@/features/distribution/department-weights";
import {
  MOCK_DISTRIBUTION_PENDING,
  MOCK_DISTRIBUTION_RESPONSIBLES,
} from "@/features/distribution/mock";
import { CoverageSearchFilterBar } from "@/features/settings/coverage/search-filter-bar";
import { isPageMockMode, shouldAutoDemoEmpty } from "@/lib/page-mock-mode";
import { inboxConversationDeepLink } from "@/features/inbox-v2/hooks/use-inbox-url-sync";
import {
  DIST_BASE_PATH,
  classifyPresence,
  computeDistributionStats,
  filterResponsibles,
  distributionHref,
  hhmm,
  parseLeadsPane,
  parseViewParam,
  resolveSchedulePresenceAlert,
  type DistributionView,
  type PresenceKey,
} from "@/features/distribution/derive";
import {
  DIST_PENDING_TOTAL_KEY,
  DIST_SMART_INSTALLED_KEY,
  SMART_DISTRIBUTION_SLUG,
  useDistributionAccess,
  inboxConversationHref,
  isDevDemoEnv,
  readSessionFlag,
  readSessionInt,
  writeSessionFlag,
  writeSessionInt,
} from "@/features/distribution/access";
import { InlineQueueLimit } from "@/features/distribution/inline-queue-limit";
import { RedistributeDialog } from "@/features/distribution/redistribute-dialog";
import { EditResponsibleDialog } from "@/features/distribution/edit-responsible-dialog";
import { LeadsDistributionView, type LeadsPane } from "./leads-view";

const CoverageBoard = dynamic(
  () =>
    import("@/features/settings/coverage/coverage-board").then((m) => ({
      default: m.CoverageBoard,
    })),
  { ssr: false },
);
const DistributionLogsList = dynamic(
  () => import("./distribution-logs-list"),
  { ssr: false },
);



interface DistributionClientPageProps {
  navRail?: React.ReactNode;
}

export default function DistributionClientPage({
  navRail,
}: DistributionClientPageProps = {}) {
  const { canOpen, accessReady, canFetch, currentUserId, currentUserImage, canManage } =
    useDistributionAccess();

  const widgetsQuery = useWidgets(canFetch);
  const [cachedInstalled, setCachedInstalled] = useState<boolean | null>(null);
  const [cachedPendingTotal, setCachedPendingTotal] = useState<number | null>(null);

  useLayoutEffect(() => {
    setCachedInstalled(readSessionFlag(DIST_SMART_INSTALLED_KEY));
    setCachedPendingTotal(readSessionInt(DIST_PENDING_TOTAL_KEY));
  }, []);

  const widgetFromApi = widgetsQuery.data?.items.find(
    (w) => w.slug === SMART_DISTRIBUTION_SLUG,
  )?.installed;

  useEffect(() => {
    if (widgetFromApi === undefined) return;
    writeSessionFlag(DIST_SMART_INSTALLED_KEY, widgetFromApi);
    setCachedInstalled(widgetFromApi);
  }, [widgetFromApi]);

  // Sem cache: dispara equipe em paralelo com /widgets. Com cache "off":
  // não busca. A fila pending só na aba Fila.
  const queueLive =
    canFetch &&
    (isPageMockMode() ||
      widgetFromApi === true ||
      (widgetFromApi === undefined && cachedInstalled !== false));

  const router = useRouter();
  const searchParams = useSearchParams();
  const viewFromUrl = parseViewParam(searchParams.get("tab"));
  const [view, setView] = useState<DistributionView>(viewFromUrl ?? "team");
  // Só alterna a visualização — não muda motor nem automações.
  const [pageMode, setPageMode] = useState<"smart" | "leads">("smart");
  const leadsPane = parseLeadsPane(searchParams.get("pane"));
  const [leadsSearch, setLeadsSearch] = useState("");
  const [leadsDateFrom, setLeadsDateFrom] = useState("");
  const [leadsDateTo, setLeadsDateTo] = useState("");

  useEffect(() => {
    if (searchParams.get("mode") === "leads") setPageMode("leads");
    else setPageMode("smart");
  }, [searchParams]);

  const changePageMode = (m: "smart" | "leads") => {
    setPageMode(m);
    router.push(
      distributionHref({
        mode: m,
        view: m === "smart" ? view : undefined,
        pane: "consultants",
        current: searchParams,
      }),
    );
  };
  const changeLeadsPane = (pane: LeadsPane) => {
    router.push(
      distributionHref({ mode: "leads", pane, current: searchParams }),
    );
  };

  const respQuery = useDistributionResponsibles(queueLive, {
    poll: view === "team",
  });
  const pendingLive = queueLive && view === "queue";
  const pendingQuery = usePendingDistributions(pendingLive, null, {
    poll: true,
  });
  useDistributionQueueRealtime(queueLive, { pending: view === "queue" });
  const simulateMut = useSimulateDistribution();
  const retryMut = useRetryPending();

  const [editing, setEditing] = useState<DistributionResponsibleDto | null>(null);
  const [redistributing, setRedistributing] =
    useState<DistributionResponsibleDto | null>(null);
  const [simResult, setSimResult] = useState<DistributionResult | null>(null);
  const [deptConfigOpen, setDeptConfigOpen] = useState(false);

  // ── Estado de UI: busca, filtros ──
  const [listView, setListView] = useCardsTableView();
  const [search, setSearch] = useState("");
  const [presence, setPresence] = useState<PresenceKey[]>([]);
  const [eligibility, setEligibility] = useState<("eligible" | "blocked")[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  /** ADMINs ficam ocultos na lista por padrão (não poluem a equipe). */
  const [showAdmins, setShowAdmins] = useState(false);
  const [coverageSearch, setCoverageSearch] = useState("");
  const [coverageDeptIds, setCoverageDeptIds] = useState<string[]>([]);
  const [coverageShowHidden, setCoverageShowHidden] = useState(false);
  const [logDateFrom, setLogDateFrom] = useState("");
  const [logDateTo, setLogDateTo] = useState("");

  const realResponsibles = respQuery.data?.responsibles ?? [];
  const realPending = pendingQuery.data?.pending ?? [];
  const livePendingTotal =
    pendingQuery.data != null
      ? (pendingQuery.data.total ?? realPending.length)
      : cachedPendingTotal;

  useEffect(() => {
    if (pendingQuery.data == null) return;
    const total = pendingQuery.data.total ?? pendingQuery.data.pending.length;
    writeSessionInt(DIST_PENDING_TOTAL_KEY, total);
    setCachedPendingTotal(total);
  }, [pendingQuery.data]);
  // Dados de exemplo (EduIT ilustrativo) SÓ em DEV/mock. Em PRODUÇÃO nunca
  // exibimos dados fictícios: mostramos os dados reais (ou o erro/estado real).
  // `isDevDemoEnv` casa localhost / host de DEV (crm-dev-*) / mock explícito
  // (v0, ?mock=1, NEXT_PUBLIC_MOCK_PAGES) — nunca o host de produção.
  const useDemo =
    isDevDemoEnv() &&
    (isPageMockMode() ||
      shouldAutoDemoEmpty({
        realCount: realResponsibles.length,
        hasFilters: false,
        isLoading:
          (widgetsQuery.isLoading && cachedInstalled !== true && !respQuery.data) ||
          ((isPageMockMode() || queueLive) && respQuery.isLoading),
        isError: !!respQuery.error,
      }) ||
      (widgetsQuery.isFetched && widgetFromApi === false));

  const smartInstalled =
    useDemo ||
    widgetFromApi === true ||
    (widgetFromApi !== false &&
      (cachedInstalled === true || Boolean(respQuery.data)));

  const responsibles = useDemo
    ? MOCK_DISTRIBUTION_RESPONSIBLES.responsibles
    : realResponsibles;
  const pending = useDemo ? MOCK_DISTRIBUTION_PENDING.pending : realPending;
  const pendingTotal = useDemo
    ? (MOCK_DISTRIBUTION_PENDING.total ?? pending.length)
    : (livePendingTotal ?? 0);
  const pendingBadge = useDemo
    ? queueItems.length
    : (livePendingTotal ?? undefined);

  const typeOptions = useMemo(
    () =>
      Array.from(
        new Set(responsibles.map((r) => r.type).filter((t): t is string => !!t)),
      ).sort(),
    [responsibles],
  );

  const adminCount = useMemo(
    () => responsibles.filter((r) => r.role === "ADMIN").length,
    [responsibles],
  );
  const teamListCount = showAdmins
    ? responsibles.length
    : Math.max(0, responsibles.length - adminCount);

  const hasFilters =
    search.trim().length > 0 ||
    presence.length > 0 ||
    eligibility.length > 0 ||
    types.length > 0;

  const filteredResponsibles = useMemo(() => {
    const filtered = filterResponsibles(responsibles, {
      search,
      presence,
      eligibility,
      types,
      showAdmins,
    });
    // Ordena por presença de USO (CRM aberto) — quem está no sistema agora sobe.
    // Não interfere na elegibilidade da Distribuição — é só ordem de exibição.
    return sortByPresence(filtered);
  }, [responsibles, search, presence, eligibility, types, showAdmins]);

  const clearFilters = () => {
    setSearch("");
    setPresence([]);
    setEligibility([]);
    setTypes([]);
  };

  const handleRetry = () => {
    retryMut.mutate(undefined, {
      onSuccess: (res) => {
        writeSessionInt(DIST_PENDING_TOTAL_KEY, res.pending);
        setCachedPendingTotal(res.pending);
        if (res.resolved > 0) {
          toast.success(`${res.resolved} lead(s) distribuído(s).`);
        } else if (res.pending > 0) {
          toast.warning(
            res.skipMessage ||
              "Ainda não há responsável elegível para a fila.",
          );
        } else {
          toast.info("Fila de espera vazia.");
        }
      },
      onError: (e) => toast.error(e.message || "Erro ao reprocessar a fila."),
    });
  };

  const handleTest = () => {
    simulateMut.mutate(undefined, {
      onSuccess: (res) => {
        setSimResult(res);
        if (res.success) {
          toast.success(
            `Distribuição apontaria para ${res.selectedUserName ?? "um responsável"}.`,
          );
        } else if (res.reason === "NO_ELIGIBLE_RESPONSIBLE") {
          toast.warning("Nenhum responsável elegível no momento.");
        } else {
          toast.error("Módulo de Distribuição não habilitado.");
        }
      },
      onError: (e) => toast.error(e.message || "Erro ao simular distribuição."),
    });
  };

  if (accessReady && !canOpen) return <RestrictedScreen />;

  const widgetsBlocking =
    widgetsQuery.isLoading && cachedInstalled !== true && !respQuery.data;
  const showContent =
    !widgetsBlocking &&
    smartInstalled &&
    !(!useDemo && respQuery.isLoading) &&
    !(!useDemo && respQuery.error);

  const showHeaderTools = smartInstalled || view === "coverage";
  const showViewToggle =
    ((pageMode === "smart" && view !== "coverage") || pageMode === "leads") &&
    smartInstalled;
  const distributionMenu =
    pageMode === "smart" ? (
      <DistributionActionsMenu
        onTest={handleTest}
        testing={simulateMut.isPending}
        onRetry={handleRetry}
        retrying={retryMut.isPending}
        canRetry={pendingTotal > 0}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
        onDepartmentsConfig={
          canManage && !useDemo ? () => setDeptConfigOpen(true) : undefined
        }
      />
    ) : null;
  const headerTabsRow = (className: string) =>
    showHeaderTools ? (
      <div className={className}>
        {pageMode === "leads" ? (
          <HeaderTabs
            tabs={[
              { key: "consultants", label: "Consultores" },
              { key: "ranking", label: "Ranking" },
              { key: "history", label: "Histórico" },
            ]}
            value={leadsPane}
            onChange={changeLeadsPane}
          />
        ) : (
          <HeaderTabs
            tabs={[
              { key: "team", label: "Equipe", badge: teamListCount },
              { key: "coverage", label: "Cobertura" },
              { key: "queue", label: "Fila de espera", badge: pendingBadge },
              { key: "logs", label: "Logs" },
            ]}
            value={view}
            onChange={(v) => setView(v)}
          />
        )}
        {adminCount > 0 && pageMode === "smart" ? (
          <button
            type="button"
            onClick={() => setShowAdmins((v) => !v)}
            className={cn(
              "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors",
              showAdmins
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
            title={
              showAdmins
                ? `Ocultar ${adminCount} admin(s)`
                : `Mostrar ${adminCount} admin(s) oculto(s)`
            }
            aria-label={
              showAdmins ? "Ocultar administradores" : "Mostrar administradores"
            }
            aria-pressed={showAdmins}
          >
            {showAdmins ? <IconEye size={16} /> : <IconEyeOff size={16} />}
          </button>
        ) : null}
      </div>
    ) : null;

  return (
    <div className="v2-screen grid min-w-0 grid-cols-[var(--nav-rail-w,72px)_minmax(0,1fr)] gap-4 overflow-hidden p-4">
      {navRail ?? <NavRailSpacer />}

      <PageChrome
        header={
        <SectionHeader
          icon={Shuffle}
          title="Distribuição"
          titleAccessory={
            smartInstalled ? (
              <div
                data-tour="distribution-mode"
                className="ml-2 flex shrink-0 items-center rounded-full border border-border bg-card p-0.5"
                role="tablist"
                aria-label="Modo da página de distribuição"
              >
                {(
                  [
                    { key: "smart", label: "Inteligente" },
                    { key: "leads", label: "Por Leads" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    role="tab"
                    aria-selected={pageMode === m.key}
                    onClick={() => changePageMode(m.key)}
                    className={cn(
                      "h-7 cursor-pointer rounded-full px-3 text-[12px] font-semibold whitespace-nowrap transition-colors",
                      pageMode === m.key
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            ) : undefined
          }
          search={
            (pageMode === "leads" &&
              (leadsPane === "ranking" || leadsPane === "history")) ||
            (pageMode === "smart" &&
              ((smartInstalled && view === "team") || view === "coverage"))
          }
          searchSlot={
            pageMode === "leads" &&
            (leadsPane === "ranking" || leadsPane === "history") ? (
              <SearchFilterBar
                value={leadsSearch}
                onChange={setLeadsSearch}
                placeholder={
                  leadsPane === "ranking"
                    ? "Pesquisar consultor..."
                    : "Pesquisar lead ou consultor..."
                }
                withFilter={false}
                clearable
              />
            ) : smartInstalled && view === "team" ? (
              <DistributionSearchFilterBar
                search={search}
                onSearch={setSearch}
                presence={presence}
                onPresenceChange={setPresence}
                eligibility={eligibility}
                onEligibilityChange={setEligibility}
                types={types}
                onTypesChange={setTypes}
                typeOptions={typeOptions}
                onClearAll={clearFilters}
              />
            ) : view === "coverage" ? (
              <CoverageSearchFilterBar
                search={coverageSearch}
                onSearch={setCoverageSearch}
                deptIds={coverageDeptIds}
                onDeptIdsChange={setCoverageDeptIds}
                showHidden={coverageShowHidden}
                onShowHiddenChange={setCoverageShowHidden}
              />
            ) : undefined
          }
          period={
            pageMode === "leads" ? (
              <PeriodCalendarButton active={Boolean(leadsDateFrom || leadsDateTo)}>
                <PeriodIsoRangePanel
                  from={leadsDateFrom}
                  to={leadsDateTo}
                  onChange={({ from, to }) => {
                    setLeadsDateFrom(from);
                    setLeadsDateTo(to);
                  }}
                  allPeriodLabel="Todo o período"
                  showToday
                />
              </PeriodCalendarButton>
            ) : view === "logs" ? (
              <PeriodCalendarButton active={Boolean(logDateFrom || logDateTo)}>
                <PeriodIsoRangePanel
                  from={logDateFrom}
                  to={logDateTo}
                  onChange={({ from, to }) => {
                    setLogDateFrom(from);
                    setLogDateTo(to);
                  }}
                  allPeriodLabel="Todo o período"
                  showToday
                />
              </PeriodCalendarButton>
            ) : undefined
          }
          actions={
            showHeaderTools ? (
              <div className="flex min-w-0 items-center gap-2">
                {showViewToggle ? (
                  <ViewToggle value={listView} onChange={setListView} />
                ) : null}
                {headerTabsRow(
                  "hidden min-w-0 flex-1 items-center gap-2 md:flex",
                )}
              </div>
            ) : undefined
          }
          shrinkActions
          menu={pageMode === "smart" && (smartInstalled || view === "coverage")}
          menuSlot={distributionMenu}
        >
          {headerTabsRow(
            "-mt-2 mb-2 flex w-full min-w-0 items-center gap-2 px-1 md:hidden",
          )}
        </SectionHeader>
        }
        bodyClassName="gap-3 sm:gap-4"
      >

        {pageMode === "leads" ? (
          widgetsQuery.isLoading ? (
            <SkeletonState />
          ) : !smartInstalled ? (
            <NotEnabledState />
          ) : (
            <LeadsDistributionView
              canManage={canManage}
              view={listView}
              pane={leadsPane}
              from={leadsDateFrom}
              to={leadsDateTo}
              search={leadsSearch}
            />
          )
        ) : view === "coverage" ? (
          <CoverageBoard
            search={coverageSearch}
            deptIds={coverageDeptIds}
            showHidden={coverageShowHidden}
            onShowHiddenChange={setCoverageShowHidden}
          />
        ) : widgetsBlocking ? (
          <SkeletonState />
        ) : !smartInstalled ? (
          <NotEnabledState />
        ) : !useDemo && respQuery.isLoading ? (
          <SkeletonState />
        ) : !useDemo && respQuery.error ? (
          <ErrorState message={respQuery.error.message} />
        ) : (
          showContent && (
            <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 sm:gap-4">
              {useDemo && (
                <PageDemoBanner>
                  Dados de exemplo — equipe, fila e elegibilidade ilustrativas para o módulo de distribuição.
                </PageDemoBanner>
              )}

              <section className="w-full shrink-0" aria-label="Indicadores de distribuição">
                <DistributionMiniDash
                  responsibles={responsibles}
                  pending={pending}
                  waitingCount={useDemo ? queueItems.length : (livePendingTotal ?? undefined)}
                />
              </section>

              {canManage && !useDemo && view === "team" && (
                <>
                  <DistributionModeToggle />
                  <DistributionEnabledToggle />
                </>
              )}

              {simResult && (
                <SimulationPanel result={simResult} onClose={() => setSimResult(null)} />
              )}

              {view === "team" ? (
                <div className={LIST_PAGE_PANE_CLASS}>
                <ResponsiblesCardList
                  view={listView}
                  responsibles={filteredResponsibles}
                  total={teamListCount}
                  hasFilters={hasFilters}
                  onClearFilters={clearFilters}
                  currentUserId={currentUserId}
                  currentUserImage={currentUserImage}
                  canManage={canManage}
                  onEdit={(r) => setEditing(r)}
                  onRedistribute={(r) => setRedistributing(r)}
                />
                </div>
              ) : view === "queue" ? (
                <PendingQueueCards
                  view={listView}
                  pending={pending}
                  total={pendingTotal}
                  nextCursor={useDemo ? null : (pendingQuery.data?.nextCursor ?? null)}
                  illustrative={useDemo}
                  onRetry={handleRetry}
                  retrying={retryMut.isPending}
                  loading={pendingQuery.isLoading}
                  live={!useDemo && queueLive}
                />
              ) : (
                <DistributionLogsList
                  view={listView}
                  enabled={canFetch && (isPageMockMode() || smartInstalled)}
                  dateFrom={logDateFrom}
                  dateTo={logDateTo}
                />
              )}
            </div>
          )
        )}
      </PageChrome>

      {editing && (
        <EditResponsibleDialog
          responsible={editing}
          onClose={() => setEditing(null)}
        />
      )}

      {redistributing && (
        <RedistributeDialog
          source={redistributing}
          candidates={responsibles.filter((r) => r.userId !== redistributing.userId)}
          onClose={() => setRedistributing(null)}
        />
      )}

      <FormDialog
        open={deptConfigOpen}
        onOpenChange={setDeptConfigOpen}
        title="Departamentos · distribuição automática"
        description="Configure se a distribuição respeita o departamento da conversa e quais departamentos distribuem automaticamente."
        icon={<IconUsers size={20} />}
        size="lg"
      >
        <DepartmentsDistributionPanel />
      </FormDialog>
    </div>
  );
}

// ── Mini-dash ────────────────────────────────────────────────────────────

function DistributionMiniDash({
  responsibles,
  pending,
  waitingCount,
}: {
  responsibles: DistributionResponsibleDto[];
  pending: PendingDistributionDto[];
  waitingCount?: number;
}) {
  const stats = useMemo(
    () => computeDistributionStats(responsibles, pending, waitingCount),
    [responsibles, pending, waitingCount],
  );

  const cards: {
    key: string;
    label: string;
    shortLabel: string;
    value: number;
    percent?: number;
    tone: KpiTone;
    icon: React.ReactNode;
  }[] = [
    {
      key: "eligible",
      label: "Elegíveis agora",
      shortLabel: "Elegíveis",
      value: stats.eligible,
      percent: stats.coverage,
      tone: "success",
      icon: <IconUserCheck size={20} stroke={2.2} />,
    },
    {
      key: "blocked",
      label: "Indisponíveis",
      shortLabel: "Indisponíveis",
      value: stats.blocked,
      tone: "red",
      icon: <IconAlertTriangle size={20} stroke={2.2} />,
    },
    {
      key: "inService",
      label: "Na fila dos consultores",
      shortLabel: "Fila consultores",
      value: stats.inService,
      tone: "brand",
      icon: <IconUsers size={20} stroke={2.2} />,
    },
    {
      key: "waiting",
      label: "Aguardando · taxa de sucesso",
      shortLabel: "Na fila",
      value: stats.waiting,
      percent: stats.successRate,
      tone: "warning",
      icon: <IconClockExclamation size={20} stroke={2.2} />,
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
          tone: c.tone,
          percent: c.percent,
        }))}
      />
      <div className="hidden w-full gap-2.5 sm:gap-3.5 lg:grid lg:grid-cols-4">
        {cards.map((c) => (
          <KpiCard
            key={c.key}
            label={c.label}
            value={c.value.toLocaleString("pt-BR")}
            hint={c.percent !== undefined ? `${c.percent}%` : undefined}
            icon={c.icon}
            tone={c.tone}
          />
        ))}
      </div>
    </>
  );
}

// ── Lista de responsáveis em cards ───────────────────────────────────────

// 6 colunas: responsável, presença, fila, volume, elegibilidade, ações (13rem = LIST_ACTIONS_TRACK)
const RESP_GRID =
  "grid-cols-[minmax(220px,2.2fr)_minmax(132px,1fr)_3.5rem_3.5rem_minmax(148px,1.15fr)_13rem]";

function ResponsiblesCardList({
  view,
  responsibles,
  total,
  hasFilters,
  onClearFilters,
  currentUserId,
  currentUserImage,
  canManage,
  onEdit,
  onRedistribute,
}: {
  view: CardsTableView;
  responsibles: DistributionResponsibleDto[];
  total: number;
  hasFilters: boolean;
  onClearFilters: () => void;
  currentUserId: string | null;
  currentUserImage: string | null;
  canManage: boolean;
  onEdit: (r: DistributionResponsibleDto) => void;
  onRedistribute: (r: DistributionResponsibleDto) => void;
}) {
  if (total === 0) {
    return (
      <div className={CARD_SURFACE_CLASS}>
        <EmptyState
          icon={<DistributionIcon size={28} />}
          title="Nenhum responsável disponível"
          description="Adicione consultores à organização para distribuir leads."
        />
      </div>
    );
  }

  if (responsibles.length === 0) {
    return (
      <div className={CARD_SURFACE_CLASS}>
        <EmptyState
          icon={<IconSearch size={28} />}
          title="Nenhum responsável encontrado"
          description="Sem resultados para a busca e filtros atuais."
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 font-display text-[13px] font-bold text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
              >
                <IconRotateClockwise size={14} /> Limpar filtros
              </button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <>
      {/* Mobile / APK: lista de cards empilhados — sem scroll horizontal forçado. */}
      <ul className={cn(LIST_CARD_STACK_CLASS, "md:hidden")}>
        {responsibles.map((r) => (
          <ResponsibleMobileCard
            key={r.userId}
            r={r}
            isCurrentUser={r.userId === currentUserId}
            currentUserImage={currentUserImage}
            canManage={canManage}
            onEdit={onEdit}
            onRedistribute={onRedistribute}
          />
        ))}
      </ul>

      <div className="hidden w-full md:block">
        <ListHScroll>
        <DataView
          view={view}
          columnClass={cn("grid w-full items-center gap-4", RESP_GRID)}
          className={LIST_PAGE_STACK_CLASS}
          header={
            <>
              <ListColumnLabel>Responsável</ListColumnLabel>
              <ListColumnLabel>Presença</ListColumnLabel>
              <ListColumnLabel>Fila</ListColumnLabel>
              <ListColumnLabel>Limite de fila</ListColumnLabel>
              <ListColumnLabel>Elegibilidade</ListColumnLabel>
              <ListColumnLabel align="right">Ações</ListColumnLabel>
            </>
          }
        >
          {responsibles.map((r) => (
            <ResponsibleCard
              key={r.userId}
              r={r}
              isCurrentUser={r.userId === currentUserId}
              currentUserImage={currentUserImage}
              canManage={canManage}
              onEdit={onEdit}
              onRedistribute={onRedistribute}
            />
          ))}
        </DataView>
        </ListHScroll>
      </div>
    </>
  );
}


function ResponsibleCard({
  r,
  isCurrentUser,
  currentUserImage,
  canManage,
  onEdit,
  onRedistribute,
}: {
  r: DistributionResponsibleDto;
  isCurrentUser: boolean;
  currentUserImage: string | null;
  canManage: boolean;
  onEdit: (r: DistributionResponsibleDto) => void;
  onRedistribute: (r: DistributionResponsibleDto) => void;
}) {
  const statusMut = useSetAgentStatus();
  const isOnline = (r.status ?? "OFFLINE") === "ONLINE";
  // Próprio usuário ou admin/manager — mesmo botão simples de produção.
  const canTogglePresence = isCurrentUser || canManage;

  const togglePresence = () => {
    statusMut.mutate(
      { userId: r.userId, status: isOnline ? "OFFLINE" : "ONLINE" },
      { onError: (e) => toast.error(e.message || "Erro ao alterar status.") },
    );
  };

  return (
    <DataRow>
      {/* Responsável */}
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="relative isolate shrink-0">
          <UserAvatar
            name={r.name ?? r.email}
            imageUrl={r.avatarUrl ?? (isCurrentUser ? currentUserImage : null)}
            size={36}
          />
          <AgentStatusDot
            status={
              (!r.participates
                ? "OFFLINE"
                : r.paused || r.status === "AWAY"
                  ? "AWAY"
                  : isOnline
                    ? "ONLINE"
                    : "OFFLINE") satisfies AgentOnlineStatus
            }
            size={12}
            borderWidth={2}
            borderColor="var(--glass-bg-base)"
          />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="flex items-center gap-1.5 truncate font-display text-[14px] font-bold text-[var(--text-primary)]">
            <span className="truncate">{r.name ?? "Sem nome"}</span>
            {/* Bolinha azul = CRM aberto (não confundir com Online da Distribuição). */}
            <SystemPresenceIndicator
              systemOnline={r.systemOnline}
              lastSeenAt={r.lastSeenAt}
            />
          </p>
          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 whitespace-nowrap font-body text-[12px] leading-tight text-muted-foreground">
            <span className="min-w-0 truncate">
              {r.email ?? "—"}
            </span>
            <span className="shrink-0">
              · {r.role}
            </span>
            <span
              className="min-w-0 truncate border-l border-border pl-1.5 font-semibold"
              title={formatResponsibleDepartments(r.departments)}
            >
              {formatResponsibleDepartments(r.departments)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col items-start gap-1">
        <PresenceBadge status={r.status} paused={r.paused} participates={r.participates} />
        {canTogglePresence && r.participates && (
          <button
            type="button"
            onClick={togglePresence}
            disabled={statusMut.isPending}
            className="cursor-pointer font-display text-[12px] font-semibold text-primary transition-colors hover:underline disabled:opacity-50"
          >
            {statusMut.isPending ? "…" : isOnline ? "Ficar offline" : "Ficar online"}
          </button>
        )}
        <SchedulePresenceHint schedule={r.schedule} preLunchStopMinutes={r.preLunchStopMinutes} />
      </div>

      <div className="w-full font-display text-[15px] font-bold tabular-nums text-foreground">
        {r.queueCount}
      </div>

      <div className="w-full leading-none">
        <InlineQueueLimit userId={r.userId} value={r.queueLimit} canEdit={canManage} />
      </div>

      {/* Elegibilidade */}
      <div className="flex min-w-0 flex-col gap-0.5">
        {r.eligible ? (
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 font-display text-[12px] font-bold text-success">
            <IconCircleCheck size={13} /> Elegível
          </span>
        ) : (
          <>
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-chip-red-soft px-2 py-0.5 font-display text-[12px] font-bold text-chip-red">
              <IconAlertTriangle size={13} /> Indisponível
            </span>
            {r.blockedReasons.length > 0 && (
              <span
                className="min-w-0 truncate pl-0.5 font-body text-[12px] leading-tight text-muted-foreground"
                title={r.blockedReasons.map((b) => BLOCK_REASON_LABELS[b]).join(" · ")}
              >
                {r.blockedReasons.map((b) => BLOCK_REASON_LABELS[b]).join(" · ")}
              </span>
            )}
          </>
        )}
      </div>

      {/* Ações */}
      <div className={cn(LIST_ACTIONS_CELL_CLASS, "gap-1.5")}>
        {canManage && r.queueCount > 0 && (
          <button
            type="button"
            onClick={() => onRedistribute(r)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 font-display text-[12px] font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            title="Redistribuir fila deste consultor"
          >
            <IconArrowsShuffle size={13} /> Redistribuir
          </button>
        )}
        {canManage && (
          <button
            type="button"
            onClick={() => onEdit(r)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 font-display text-[12px] font-semibold text-primary transition-colors hover:bg-primary/10"
          >
            <IconPencil size={13} /> Editar
          </button>
        )}
      </div>
    </DataRow>
  );
}

function ResponsibleMobileCard({
  r,
  isCurrentUser,
  currentUserImage,
  canManage,
  onEdit,
  onRedistribute,
}: {
  r: DistributionResponsibleDto;
  isCurrentUser: boolean;
  currentUserImage: string | null;
  canManage: boolean;
  onEdit: (r: DistributionResponsibleDto) => void;
  onRedistribute: (r: DistributionResponsibleDto) => void;
}) {
  const statusMut = useSetAgentStatus();
  const isOnline = (r.status ?? "OFFLINE") === "ONLINE";
  const canTogglePresence = isCurrentUser || canManage;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const togglePresence = () => {
    statusMut.mutate(
      { userId: r.userId, status: isOnline ? "OFFLINE" : "ONLINE" },
      { onError: (e) => toast.error(e.message || "Erro ao alterar status.") },
    );
  };

  const deptLabel = formatResponsibleDepartments(r.departments);
  const metaLine = [r.email ?? "—", r.role, deptLabel].filter(Boolean).join(" · ");

  const blockedText =
    !r.eligible && r.blockedReasons.length > 0
      ? r.blockedReasons.map((b) => BLOCK_REASON_LABELS[b]).join(" · ")
      : null;
  const scheduleAlert = r.schedule
    ? resolveSchedulePresenceAlert({
        schedule: r.schedule,
        preMinutes: r.preLunchStopMinutes ?? 30,
        now,
      })
    : null;
  const hintParts = [blockedText, scheduleAlert?.label].filter(Boolean) as string[];
  const hintTitle = [blockedText, scheduleAlert?.title].filter(Boolean).join(" · ");

  const toggleLabel = isOnline ? "Offline" : "Online";
  const toggleAria = isOnline ? "Ficar offline" : "Ficar online";

  return (
    <li className={LIST_CARD_ROW_CLASS}>
      {/* Cabeçalho: identidade + presença/toggle + ações */}
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="relative isolate mt-0.5 shrink-0">
          <UserAvatar
            name={r.name ?? r.email}
            imageUrl={r.avatarUrl ?? (isCurrentUser ? currentUserImage : null)}
            size={36}
          />
          <AgentStatusDot
            status={
              (!r.participates
                ? "OFFLINE"
                : r.paused || r.status === "AWAY"
                  ? "AWAY"
                  : isOnline
                    ? "ONLINE"
                    : "OFFLINE") satisfies AgentOnlineStatus
            }
            size={12}
            borderWidth={2}
            borderColor="var(--glass-bg-base)"
          />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="min-w-0 truncate font-display text-[14px] font-bold text-[var(--text-primary)]">
              {r.name ?? "Sem nome"}
            </p>
            <SystemPresenceIndicator
              systemOnline={r.systemOnline}
              lastSeenAt={r.lastSeenAt}
            />
            {isCurrentUser && (
              <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-px font-display text-[10px] font-bold uppercase tracking-wider text-primary">
                Você
              </span>
            )}
          </div>
          <p
            className="mt-0.5 truncate font-body text-[12px] text-muted-foreground"
            title={metaLine}
          >
            {metaLine}
          </p>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
            <PresenceBadge status={r.status} paused={r.paused} participates={r.participates} />
            {canTogglePresence && r.participates && (
              <button
                type="button"
                onClick={togglePresence}
                disabled={statusMut.isPending}
                title={toggleAria}
                aria-label={toggleAria}
                className="touch-target shrink-0 cursor-pointer rounded-full border border-border bg-card px-2 py-0.5 font-display text-[12px] font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-primary disabled:opacity-50"
              >
                {statusMut.isPending ? "…" : toggleLabel}
              </button>
            )}
          </div>
        </div>
        {canManage && (
          <div className="flex shrink-0 items-center gap-0.5">
            {r.queueCount > 0 && (
              <button
                type="button"
                onClick={() => onRedistribute(r)}
                className="touch-target inline-flex size-8 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
                title="Redistribuir fila deste consultor"
                aria-label="Redistribuir fila deste consultor"
              >
                <IconArrowsShuffle size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onEdit(r)}
              className="touch-target inline-flex size-8 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
              title="Editar responsável"
              aria-label="Editar responsável"
            >
              <IconPencil size={14} />
            </button>
          </div>
        )}
      </div>

      {hintParts.length > 0 && (
        <p
          className="mt-1.5 truncate font-body text-[12px] leading-tight text-muted-foreground"
          title={hintTitle}
        >
          {hintParts.join(" · ")}
        </p>
      )}

      {/* Métricas — faixa full-width centralizada */}
      <div className="mt-2 grid w-full grid-cols-3 divide-x divide-border rounded-xl border border-border bg-secondary/40 py-2">
        <div className="flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center">
          <p className="text-xs font-semibold text-muted-foreground">
            Fila
          </p>
          <p className="font-display text-[14px] font-bold leading-none text-[var(--text-primary)]">
            {r.queueCount}
          </p>
        </div>
        <div className="flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center">
          <p className="text-xs font-semibold text-muted-foreground">
            Limite
          </p>
          <InlineQueueLimit userId={r.userId} value={r.queueLimit} canEdit={canManage} />
        </div>
        <div className="flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-center">
          <p className="text-xs font-semibold text-muted-foreground">
            Elegibilidade
          </p>
          {r.eligible ? (
            <span className="inline-flex max-w-full items-center justify-center gap-0.5 font-display text-[12px] font-bold leading-none text-success">
              <IconCircleCheck size={12} className="shrink-0" />
              <span className="truncate">Elegível</span>
            </span>
          ) : (
            <span className="inline-flex max-w-full items-center justify-center gap-0.5 font-display text-[12px] font-bold leading-none text-chip-red">
              <IconAlertTriangle size={12} className="shrink-0" />
              <span className="truncate">Indisp.</span>
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

function SchedulePresenceHint({
  schedule,
  preLunchStopMinutes,
}: {
  schedule: DistributionResponsibleDto["schedule"];
  preLunchStopMinutes?: number;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  if (!schedule) return null;

  const alert = resolveSchedulePresenceAlert({
    schedule,
    preMinutes: preLunchStopMinutes ?? 30,
    now,
  });
  if (!alert) return null;

  return (
    <span
      className="min-w-0 truncate font-body text-[12px] font-semibold leading-tight text-primary"
      title={alert.title}
    >
      {alert.label}
    </span>
  );
}


function PresenceBadge({
  status,
  paused,
  participates,
}: {
  status: DistributionResponsibleDto["status"];
  paused: boolean;
  participates: boolean;
}) {
  if (!participates) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--text-muted)]/12 px-2 py-0.5 text-[11.5px] font-semibold text-[var(--text-muted)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]" /> Inativo
      </span>
    );
  }
  const effective = paused ? "AWAY" : (status ?? "OFFLINE");
  const map = {
    ONLINE: { label: "Online", color: "var(--color-online)" },
    AWAY: { label: paused ? "Em pausa" : "Ausente", color: "#d9a514" },
    OFFLINE: { label: "Offline", color: "var(--text-muted)" },
  } as const;
  const cfg = map[effective];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold"
      style={{ backgroundColor: `${cfg.color}1f`, color: cfg.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cfg.color }} />
      {cfg.label}
    </span>
  );
}

// ── Busca + popover de filtros (padrão Logs/Contatos) ────────────────────

const PRESENCE_OPTIONS: { value: PresenceKey; label: string; dot: string }[] = [
  { value: "ONLINE", label: "Online", dot: "bg-emerald-500" },
  { value: "AWAY", label: "Em pausa / ausente", dot: "bg-amber-500" },
  { value: "OFFLINE", label: "Offline", dot: "bg-muted-foreground" },
  { value: "INACTIVE", label: "Inativo", dot: "bg-muted-foreground" },
];

const ELIGIBILITY_OPTIONS: { value: "eligible" | "blocked"; label: string }[] = [
  { value: "eligible", label: "Elegível" },
  { value: "blocked", label: "Indisponível" },
];

function DistributionSearchFilterBar({
  search,
  onSearch,
  presence,
  onPresenceChange,
  eligibility,
  onEligibilityChange,
  types,
  onTypesChange,
  typeOptions,
  onClearAll,
}: {
  search: string;
  onSearch: (v: string) => void;
  presence: PresenceKey[];
  onPresenceChange: (v: PresenceKey[]) => void;
  eligibility: ("eligible" | "blocked")[];
  onEligibilityChange: (v: ("eligible" | "blocked")[]) => void;
  types: string[];
  onTypesChange: (v: string[]) => void;
  typeOptions: string[];
  onClearAll: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const activeCount =
    presence.length + (eligibility.length === 1 ? 1 : 0) + types.length;

  const toggle = <T,>(current: T[], val: T, setter: (v: T[]) => void) => {
    setter(current.includes(val) ? current.filter((x) => x !== val) : [...current, val]);
  };

  return (
    <div ref={ref} className="relative w-full">
      <SearchFilterBar
        value={search}
        onChange={onSearch}
        placeholder="Pesquisar e filtrar responsáveis..."
        ariaLabel="Buscar e filtrar responsáveis"
        filterOpen={open}
        activeCount={activeCount}
        onFilterClick={() => setOpen((o) => !o)}
        chips={[
          ...(presence.length
            ? [{ id: "presence", title: "Presença", count: presence.length, onRemove: () => onPresenceChange([]) }]
            : []),
          ...(eligibility.length === 1
            ? [{ id: "elig", title: "Elegibilidade", count: 1, onRemove: () => onEligibilityChange([]) }]
            : []),
          ...(types.length
            ? [{ id: "type", title: "Tipo", count: types.length, onRemove: () => onTypesChange([]) }]
            : []),
        ]}
      />

      <FilterColumnsModal
        open={open}
        onClose={() => setOpen(false)}
        onClear={onClearAll}
        onApply={() => setOpen(false)}
        count={activeCount}
        clearDisabled={activeCount === 0 && !search}
        title="Filtrar responsáveis"
        labelledBy="Filtros de responsáveis"
      >
        <FilterCategoryColumn title="Presença" hint="Disponibilidade" icon={<IconUsers size={16} stroke={2.2} />}>
          {PRESENCE_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.value}
              tone="fill"
              dot={opt.dot}
              selected={presence.includes(opt.value)}
              onClick={() => toggle(presence, opt.value, onPresenceChange)}
            >
              {opt.label}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
        <FilterCategoryColumn title="Elegibilidade" hint="Aptidão à fila" icon={<IconUserCheck size={16} stroke={2.2} />}>
          {ELIGIBILITY_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.value}
              tone="fill"
              selected={eligibility.includes(opt.value)}
              onClick={() => {
                onEligibilityChange(eligibility.includes(opt.value) ? [] : [opt.value]);
              }}
            >
              {opt.label}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
        <FilterCategoryColumn title="Tipo" hint="Categoria do responsável" icon={<IconTag size={16} stroke={2.2} />}>
          {typeOptions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-secondary px-3 py-3 text-sm text-muted-foreground">
              Nenhum tipo/segmento cadastrado nos responsáveis.
            </p>
          ) : (
            typeOptions.map((t) => (
              <FilterChip
                key={t}
                tone="fill"
                selected={types.includes(t)}
                onClick={() => toggle(types, t, onTypesChange)}
              >
                {t}
              </FilterChip>
            ))
          )}
        </FilterCategoryColumn>
      </FilterColumnsModal>
    </div>
  );
}

// ── Menu hamburger (CTAs da página) ──────────────────────────────────────

function DistributionActionsMenu({
  onTest,
  testing,
  onRetry,
  retrying,
  canRetry,
  hasFilters,
  onClearFilters,
  onDepartmentsConfig,
}: {
  onTest: () => void;
  testing: boolean;
  onRetry: () => void;
  retrying: boolean;
  canRetry: boolean;
  hasFilters: boolean;
  onClearFilters: () => void;
  onDepartmentsConfig?: () => void;
}) {
  return (
    <PageActionsMenu
      items={[
        ...(onDepartmentsConfig
          ? [
              {
                icon: <IconSettings size={13} />,
                label: "Configurações",
                onClick: onDepartmentsConfig,
                primary: true as const,
              },
            ]
          : []),
        {
          icon: retrying ? (
            <IconLoader2 size={13} className="animate-spin" />
          ) : (
            <IconRefresh size={13} />
          ),
          label: retrying ? "Reprocessando…" : "Reprocessar fila",
          onClick: onRetry,
          disabled: retrying || !canRetry,
          primary: !onDepartmentsConfig,
        },
        {
          icon: <IconX size={13} />,
          label: "Limpar filtros",
          onClick: onClearFilters,
          disabled: !hasFilters,
          divider: true,
        },
        {
          icon: testing ? (
            <IconLoader2 size={13} className="animate-spin" />
          ) : (
            <IconPlayerPlay size={13} />
          ),
          label: testing ? "Testando…" : "Testar distribuição",
          onClick: onTest,
          disabled: testing,
        },
      ]}
    />
  );
}

// ── Painel de simulação ─────────────────────────────────────────────────

function SimulationPanel({
  result,
  onClose,
}: {
  result: DistributionResult;
  onClose: () => void;
}) {
  return (
    <div className="shrink-0 rounded-[var(--radius-xl)] border border-[var(--brand-primary)]/25 bg-[var(--brand-primary)]/[0.06] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <IconPlayerPlay size={18} className="text-[var(--brand-primary)]" />
          <div>
            <p className="font-display text-[14px] font-bold text-[var(--text-primary)]">
              Resultado da simulação
            </p>
            <p className="font-body text-[13px] text-[var(--text-secondary)]">
              {result.success
                ? `O lead seria atribuído a ${result.selectedUserName ?? "—"}.`
                : result.reason === "NO_ELIGIBLE_RESPONSIBLE"
                  ? "Nenhum responsável elegível no momento."
                  : "Módulo de Distribuição não habilitado."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--glass-bg-overlay)]"
          aria-label="Fechar"
        >
          <IconX size={16} />
        </button>
      </div>
      {result.evaluated.length > 0 && (
        <p className="mt-2 font-body text-[12px] text-[var(--text-muted)]">
          {result.evaluated.filter((e) => e.eligible).length} de{" "}
          {result.evaluated.length} responsáveis elegíveis (simulação não atribui
          nem registra log).
        </p>
      )}
    </div>
  );
}

// ── Fila de espera (aba complementar) ────────────────────────────────────

const QUEUE_COLUMN_CLASS =
  "grid items-center gap-3 grid-cols-[minmax(240px,1.6fr)_minmax(160px,1fr)_110px_minmax(140px,0.9fr)_minmax(160px,1.2fr)]";

function PendingQueueCards({
  view,
  pending,
  total: totalProp,
  nextCursor: nextCursorProp = null,
  illustrative = false,
  onRetry,
  retrying,
  loading = false,
  live = false,
}: {
  view: CardsTableView;
  pending: PendingDistributionDto[];
  total?: number;
  nextCursor?: string | null;
  illustrative?: boolean;
  onRetry: () => void;
  retrying: boolean;
  loading?: boolean;
  live?: boolean;
}) {
  const [sortKey, setSortKey] = useState<QueueSortKey>("waitingMin");
  const [sortDir, setSortDir] = useState<Exclude<SortDir, null>>("desc");
  const [page, setPage] = useState(1);
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const pageCursor = cursors[page - 1] ?? null;
  const extraQuery = usePendingDistributions(live && !!pageCursor, pageCursor);
  const pagePending = pageCursor
    ? (extraQuery.data?.pending ?? [])
    : pending;
  const pageNextCursor = pageCursor
    ? (extraQuery.data?.nextCursor ?? null)
    : nextCursorProp;
  const reportedTotal = extraQuery.data?.total ?? totalProp;
  const pageTotal =
    typeof reportedTotal === "number"
      ? Math.max(reportedTotal, pagePending.length)
      : pagePending.length;
  const pageLoading = Boolean(pageCursor) && extraQuery.isLoading;
  const lastPage = Math.max(1, Math.ceil(pageTotal / PENDING_PAGE_SIZE));

  useEffect(() => {
    if (page > lastPage) setPage(lastPage);
  }, [page, lastPage]);

  const deptsQuery = useDepartments();
  const departments = deptsQuery.data ?? [];

  const hrefById = useMemo(() => {
    const map = new Map<string, string>();
    if (illustrative) return map;
    for (const p of pagePending) {
      map.set(p.id, inboxConversationHref(p.number, p.id, "entrada"));
    }
    return map;
  }, [pagePending, illustrative]);

  const rows = useMemo(() => {
    if (illustrative) return queueItems;
    if (pagePending.length > 0) return pagePending.map((p) => pendingToQueueItem(p));
    return [];
  }, [illustrative, pagePending]);

  const sorted = useMemo(
    () => sortQueueItems(rows, sortKey, sortDir),
    [rows, sortKey, sortDir],
  );

  const dirFor = (key: QueueSortKey): SortDir => (sortKey === key ? sortDir : null);

  function toggleSort(key: QueueSortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "contact" || key === "department" ? "asc" : "desc");
  }

  function goPrev() {
    setPage((p) => Math.max(1, p - 1));
  }

  function goNext() {
    if (!pageNextCursor) return;
    setCursors((prev) => {
      const next = prev.slice();
      next[page] = pageNextCursor;
      return next;
    });
    setPage((p) => p + 1);
  }

  const listLoading = loading || pageLoading;

  return (
    <section className={LIST_PAGE_PANE_CLASS}>
      <div className="mb-2.5 flex shrink-0 flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
            <IconClockExclamation size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
              Aguardando distribuição
              <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-bold tabular-nums text-warning">
                {illustrative ? rows.length : pageTotal}
              </span>
            </h2>
            <p className="mt-0.5 text-pretty text-xs leading-snug text-muted-foreground">
              Atendimentos sem responsável elegível. Redistribuídos automaticamente quando alguém fica elegível, libera capacidade ou pelo job de segurança.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying || (illustrative ? pending.length === 0 : pageTotal === 0)}
          className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-full border border-warning/50 bg-warning-soft px-3 py-1.5 text-xs font-bold text-warning transition-colors hover:opacity-90 disabled:opacity-50 sm:w-auto sm:self-auto"
        >
          {retrying ? (
            <IconLoader2 size={14} className="animate-spin" />
          ) : (
            <IconRefresh size={14} />
          )}
          Reprocessar agora
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <IconPhone size={24} />
          </div>
          <p className="font-display text-[14px] font-bold text-foreground">
            {listLoading ? "Carregando fila…" : "Nenhum atendimento na fila"}
          </p>
          <p className="font-body text-[12px] text-muted-foreground">
            {listLoading
              ? "Buscando atendimentos sem responsável."
              : "Tudo distribuído. Novos contatos aparecerão aqui."}
          </p>
        </div>
      ) : (
        <div className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain pb-1">
          <DataView
            view={view}
            columnClass={QUEUE_COLUMN_CLASS}
            className={LIST_PAGE_STACK_CLASS}
            header={
              <>
                <SortableHeader
                  label="Contato"
                  sort={dirFor("contact")}
                  onSort={() => toggleSort("contact")}
                />
                <SortableHeader
                  label="Departamento"
                  sort={dirFor("department")}
                  onSort={() => toggleSort("department")}
                />
                <SortableHeader
                  label="Espera"
                  sort={dirFor("waitingMin")}
                  onSort={() => toggleSort("waitingMin")}
                />
                <SortableHeader
                  label="Entrou em"
                  sort={dirFor("enteredAt")}
                  onSort={() => toggleSort("enteredAt")}
                />
                <ListColumnLabel>Motivo</ListColumnLabel>
              </>
            }
          >
            {sorted.map((item) => {
              const href = hrefById.get(item.id);
              const waitTone =
                item.waitingMin >= 30
                  ? "bg-chip-red-soft text-chip-red"
                  : "bg-chip-orange-soft text-chip-orange";
              const deptColor = colorForQueueDepartment(item, departments);
              const cells = (
                <>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ChatAvatar
                      user={{ id: item.id, name: item.contact }}
                      phone={item.phone || null}
                      channel={item.phone ? "whatsapp" : null}
                      size={AVATAR_SIZE.md}
                    />
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="truncate font-display text-[14px] font-bold text-[var(--text-primary)]">
                        {item.contact}
                      </p>
                      <div className="truncate font-body text-[12px] tabular-nums text-[var(--text-muted)]">
                        {item.phone || "—"}
                      </div>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <Chip color={deptColor} className="max-w-full">
                      {item.department}
                    </Chip>
                  </div>
                  <span
                    className={cn(
                      "inline-flex w-fit items-center rounded-full px-2 py-0.5 font-display text-[12px] font-bold tabular-nums",
                      waitTone,
                    )}
                  >
                    {item.waitingMin} min
                  </span>
                  <span className="block truncate font-display text-[13px] tabular-nums text-[var(--text-secondary)]">
                    {item.enteredLabel}
                  </span>
                  <span className="block truncate font-display text-[13px] text-[var(--text-secondary)]">
                    {item.reason}
                  </span>
                </>
              );
              return (
                <DataRow
                  key={item.id}
                  className={href ? "cursor-pointer" : undefined}
                >
                  {href ? (
                    <Link href={href} className="contents" title="Abrir conversa no inbox">
                      {cells}
                    </Link>
                  ) : (
                    cells
                  )}
                </DataRow>
              );
            })}
          </DataView>
        </div>
      )}

      {!illustrative && pageTotal > 0 ? (
        <PaginationGlass
          total={pageTotal}
          entityLabel="atendimentos"
          page={page}
          lastPage={lastPage}
          canPrev={page > 1}
          canNext={Boolean(pageNextCursor)}
          onPrev={goPrev}
          onNext={goNext}
        />
      ) : null}
    </section>
  );
}

// ── Diálogo de edição (admin/manager) ───────────────────────────────────



// ── Estados auxiliares ──────────────────────────────────────────────────

function NotEnabledState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] p-12 text-center shadow-[var(--glass-shadow-sm)] backdrop-blur-md">
      <DistributionIcon size={36} className="text-[var(--text-muted)]" />
      <p className="font-display text-[16px] font-bold text-[var(--text-primary)]">
        Módulo de Distribuição não habilitado
      </p>
      <p className="max-w-md font-body text-[13px] text-[var(--text-muted)]">
        A Distribuição Inteligente é um módulo instalável. Ative-o na Central de
        Widgets para liberar esta área.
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

function ErrorState({ message }: { message: string }) {
  return (
    <div className="rounded-[var(--radius-xl)] border border-[var(--color-danger)]/20 bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] p-6 text-center font-body text-[13px] text-[var(--color-danger-text)]">
      {message || "Erro ao carregar a distribuição."}
    </div>
  );
}

function SkeletonState() {
  return (
    <AppLoading />
  );
}
