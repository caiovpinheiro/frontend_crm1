"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";

import {
  IconCheck,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconColumns,
  IconDownload,
  IconFileImport,
  IconGridDots,
  IconList,
  IconLoader2,
  IconPlus,
  IconRotateClockwise,
  IconSettings,
  IconUpload,
  IconUsersGroup,
  IconX,
} from "@tabler/icons-react";

import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { isDeniedError } from "@/lib/load-error";
import { AppLoading } from "@/components/crm/app-loading";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import {
  PageActionsMenu,
  type PageActionsMenuItem,
  PageSegmentedControl,
} from "@/components/crm/page-toolbar";
import { LIST_PAGE_PANE_CLASS, PaginationGlass } from "@/components/crm/pagination-glass";
import { EmptyState } from "@/components/crm/empty-state";
import { ViewToggle, useCardsTableView } from "@/components/automations/view-toggle";
import { CountUpNumber } from "@/components/crm/count-up";
import { PageChrome } from "@/components/crm/page-header";
import { PipelineHeader } from "@/components/crm/pipeline-header";
import { SavedFiltersButtonD4 } from "@/features/pipeline-v2/extras/pipeline-bar-tools-d4";
import { PipelineSwitcher, AddDealDialog } from "@/features/pipeline-v2/extras";
import { ExportDealsDialogD4, ImportDealsDialogD4 } from "@/features/pipeline-v2/deals-import-export-d4";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { ButtonGlass } from "@/components/crm/button-glass";
import {
  DealListTable,
  DEAL_LIST_COLUMNS,
  DEFAULT_DEAL_LIST_COLUMN_KEYS,
  type DealListColumnKey,
  type DealListTab,
} from "@/components/crm/deal-list-table";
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
} from "@/components/pipeline/kanban-filters/types";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormDialog } from "@/components/ui/form-dialog";
import { useCan } from "@/hooks/use-my-permissions";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { D4State } from "@/components/crm/d4";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";
import { ListStatusTabsD4, listTabCounts } from "./list-status-tabs-d4";
import { useDealListRowActionsD4 } from "./list-row-actions-d4";
import { useStuckTimeout } from "@/hooks/use-stuck-timeout";

import {
  useDealsList,
  useDealsListPage,
  usePipelineUrlSync,
  usePipelines,
  useTeamUsers,
} from "@/features/pipeline-v2/hooks";
import { toDealListRow } from "@/features/pipeline-v2/adapters";
import { stagesForList } from "@/features/pipeline-v2/list-stages";
import {
  ExportPanel,
  ImportPanel,
  useImportExportBump,
  type ExportScope,
} from "@/features/pipeline-v2/import-export";
import type { DealListItemDto } from "@/features/pipeline-v2/api";
import { BulkActionsBar } from "@/components/pipeline/bulk-actions-bar";
import type { BulkScopeContext } from "@/components/pipeline/bulk-edit-fields-dialog";

import { cn } from "@/lib/utils";
import {
  pathForPipelineView,
  writePipelineViewPreference,
} from "@/lib/pipeline-view-preference";
import {
  SEARCH_DEBOUNCE_MS,
  normalizeSearchQuery,
} from "@/lib/search-query";

const DEFAULT_PER_PAGE = 25;
const COLUMNS_STORAGE_KEY = "pipeline-list-columns:v1";
/** Uma vez: quem já tinha a lista salva passa a ver a coluna nova. Esconder depois fica. */
const LAST_INTERACTION_COLUMN_SEEN_KEY = "pipeline-list-columns:last-interaction-seen";

const STATUS_TABS: { id: DealListTab; label: string; icon: React.ReactNode }[] = [
  { id: "abertos", label: "Abertos", icon: <IconClock size={13} /> },
  { id: "ganhos", label: "Ganhos", icon: <IconCircleCheck size={13} /> },
  { id: "perdidos", label: "Perdidos", icon: <IconCircleX size={13} /> },
  { id: "todos", label: "Todos", icon: <IconGridDots size={13} /> },
];

function statusFromTab(tab: DealListTab): "OPEN" | "WON" | "LOST" | undefined {
  if (tab === "abertos") return "OPEN";
  if (tab === "ganhos") return "WON";
  if (tab === "perdidos") return "LOST";
  return undefined;
}

function readStoredColumns(): DealListColumnKey[] {
  if (typeof window === "undefined") return DEFAULT_DEAL_LIST_COLUMN_KEYS;
  try {
    const raw = localStorage.getItem(COLUMNS_STORAGE_KEY);
    if (!raw) return DEFAULT_DEAL_LIST_COLUMN_KEYS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_DEAL_LIST_COLUMN_KEYS;
    const allowed = new Set(DEAL_LIST_COLUMNS.map((c) => c.key));
    let keys = parsed.filter(
      (k): k is DealListColumnKey => typeof k === "string" && allowed.has(k as DealListColumnKey),
    );
    if (!keys.includes("dealTitle")) keys.unshift("dealTitle");
    if (!keys.length) return DEFAULT_DEAL_LIST_COLUMN_KEYS;
    if (
      !keys.includes("lastInteractionAt") &&
      localStorage.getItem(LAST_INTERACTION_COLUMN_SEEN_KEY) !== "1"
    ) {
      keys = DEFAULT_DEAL_LIST_COLUMN_KEYS.filter(
        (k) => keys.includes(k) || k === "lastInteractionAt",
      );
    }
    localStorage.setItem(LAST_INTERACTION_COLUMN_SEEN_KEY, "1");
    return keys;
  } catch {
    return DEFAULT_DEAL_LIST_COLUMN_KEYS;
  }
}

export default function V2PipelineListClientPage() {
  const router = useRouter();
  const d4 = useUiD4Active();
  const { data: session, status: sessionStatus } = useSession();
  const canFetch = sessionStatus !== "unauthenticated";
  const bump = useImportExportBump();
  const queryClient = useQueryClient();

  useEffect(() => {
    writePipelineViewPreference("list");
  }, []);

  // `?q=` (busca) e `?sort=` na URL — link copiável reproduz a visão.
  const { search, setSearch, sortKey, setSortKey } = usePipelineSearchSort();
  const [debounced, setDebounced] = useState(search);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [statusTab, setStatusTab] = useState<DealListTab>("abertos");
  const [addOpen, setAddOpen] = useState(false);
  const [importExportOpen, setImportExportOpen] = useState<"import" | "export" | null>(null);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [dupesOpen, setDupesOpen] = useState(false);
  const [activeColumnKeys, setActiveColumnKeys] = useState<DealListColumnKey[]>(readStoredColumns);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [view, setView] = useCardsTableView();

  const { filters, setFilters, patch: patchFilters, clear: clearFilters } = useKanbanFilters();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    try {
      localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(activeColumnKeys));
    } catch {
      /* noop */
    }
  }, [activeColumnKeys]);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const filterOptionsQuery = useFilterOptions(
    canFetch && (filterPanelOpen || filtersNeedOptions(filters)),
  );
  const filterOptions = filterOptionsQuery.data ?? null;
  const filterOptionsLoading = filterOptionsQuery.isLoading;

  const pipelinesQuery = usePipelines(canFetch);
  const pipelines = pipelinesQuery.data ?? [];
  const { pipelineId, setPipelineId } = usePipelineUrlSync(
    pipelinesQuery.data,
  );

  // Etapas vêm do GET /api/pipelines já carregado acima — a lista não
  // precisa do board (175 KB com 100 cards/coluna) só para nomes/cores.
  const stages = useMemo(
    () => stagesForList(pipelinesQuery.data, pipelineId),
    [pipelinesQuery.data, pipelineId],
  );

  // A lista nasce em Abertos. Motivo de perda e a etapa Perdido/Ganho
  // estão nos negócios fechados; o Kanban consulta todos os status.
  // Pedir OPEN aqui devolve a página vazia.
  const selectedTerminalStage = (filters.stageIds ?? []).some((id) => {
    const stage = pipelines
      .find((item) => item.id === pipelineId)
      ?.stages?.find((item) => item.id === id);
    return Boolean(stage?.isLost || stage?.isWon);
  });
  // "Exibir todas as fases" (mesmo botão do Kanban): inclui Ganho/Perdido.
  const listStatusTab: DealListTab =
    statusTab === "abertos" &&
    ((filters.lostReasons?.length ?? 0) > 0 ||
      selectedTerminalStage ||
      !!filters.showAllStages)
      ? "todos"
      : statusTab;

  const advancedForList = useMemo(() => {
    // `showAllStages` é só UI (vira a aba de status acima) — não vai ao servidor.
    const { search: _ignore, showAllStages: _all, ...rest } = filters;
    return rest;
  }, [filters]);

  const listSearch = normalizeSearchQuery(debounced);
  const lastInteractionSort =
    sortKey === "interaction_oldest" ? "asc" : sortKey === "interaction_newest" ? "desc" : null;

  // Página + paginação. O total do recorte é contado na 1ª página e
  // reaproveitado nas seguintes; filtros entram com debounce (ver o hook).
  const dealsList = useDealsListPage({
    pipelineId: pipelineId ?? undefined,
    search: listSearch || undefined,
    status: statusFromTab(listStatusTab),
    page,
    perPage,
    filters: isEmptyFilters(advancedForList) ? undefined : advancedForList,
    enabled: canFetch && !!pipelineId,
    sort: lastInteractionSort
      ? { field: "lastInteraction", direction: lastInteractionSort }
      : undefined,
  });
  const dealsQuery = dealsList.query;

  const { data: teamUsers = [] } = useTeamUsers(canFetch && selectedIds.size > 0);

  const { total, totalKnown, lastPage, items } = dealsList;
  const listCounting = !totalKnown && (dealsQuery.isPending || dealsQuery.isFetching);
  const listFiltering = !isEmptyFilters(filters) || search.trim().length > 0;
  const rows = items.map(toDealListRow);

  // Limpa seleção ao mudar página / filtros / pipeline / status.
  useEffect(() => {
    // Limpa só quando o contexto da lista muda — NÃO ao trocar de página
    // (seleção acumula entre páginas para ações em massa).
    setSelectedIds(new Set());
  }, [pipelineId, statusTab, debounced, filters]);

  useEffect(() => {
    setPage(1);
  }, [sortKey]);

  const scopeContext = useMemo<BulkScopeContext | undefined>(() => {
    if (!pipelineId) return undefined;
    const status =
      listStatusTab === "abertos"
        ? "OPEN"
        : listStatusTab === "ganhos"
          ? "WON"
          : listStatusTab === "perdidos"
            ? "LOST"
            : "ALL";
    let stage: { id: string; name: string; total: number } | null = null;
    const stageIds = filters.stageIds;
    if (stageIds?.length === 1) {
      const s = stages.find((x) => x.id === stageIds[0]);
      if (s) stage = { id: s.id, name: s.name, total };
    }
    return {
      pipelineId,
      status,
      filters: { ...advancedForList, ...(listSearch ? { search: listSearch } : {}) },
      pipelineTotal: total,
      stage,
    };
  }, [pipelineId, listStatusTab, filters, advancedForList, listSearch, stages, total]);

  // D4: pílulas de etapa/responsável e "⋯" na linha (mesmos menus do Kanban D4).
  const d4RowActions = useDealListRowActionsD4({
    enabled: d4,
    pipelineId,
    pipelineStages: pipelines.find((p) => p.id === pipelineId)?.stages,
    statusFilter: statusFromTab(listStatusTab) ?? "ALL",
  });

  const tabCounts = useMemo(
    () => ({
      abertos: rows.filter((d) => d.status === "OPEN").length,
      ganhos: rows.filter((d) => d.status === "WON").length,
      perdidos: rows.filter((d) => d.status === "LOST").length,
      todos: rows.length,
    }),
    [rows],
  );

  // "N abertos" do resumo D4, só quando a tela sabe o número inteiro: na aba Abertos é o total
  // do servidor; em Todos, a contagem da aba quando a lista inteira cabe numa página.
  const openCount =
    listStatusTab === "abertos"
      ? listCounting
        ? null
        : total
      : listStatusTab === "todos" && totalKnown && lastPage <= 1
        ? tabCounts.abertos
        : null;

  const hasActiveFilters = !isEmptyFilters(filters) || !!search.trim();
  const pipelinesEmpty =
    pipelinesQuery.isFetched && pipelines.length === 0;
  const pipelinesPending =
    sessionStatus === "loading" ||
    (canFetch && !pipelineId && !pipelinesEmpty && !pipelinesQuery.isError);
  const pipelinesStuck = useStuckTimeout(pipelinesPending);
  const waitingForPipeline = pipelinesPending && !pipelinesStuck;
  const dealsPending =
    !!pipelineId && !dealsQuery.data && !dealsQuery.isError;
  const dealsStuck = useStuckTimeout(dealsPending);
  const waitingForDeals = dealsPending && !dealsStuck;

  function toggleColumn(key: DealListColumnKey) {
    if (key === "dealTitle") return;
    setActiveColumnKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      const next = [...prev, key];
      return DEFAULT_DEAL_LIST_COLUMN_KEYS.filter((k) => next.includes(k));
    });
  }

  function openDeal(id: string, number?: number | null) {
    if (number != null) {
      router.push(`/pipeline?deal=${encodeURIComponent(String(number))}`);
      return;
    }
    router.push("/pipeline");
  }

  // D4: a tela inteira é o único <main> (cabeçalho e abas dentro dele).
  const Root = d4 ? "main" : "div";
  const bulkBar = pipelineId ? (
    <BulkActionsBar
      selectedCount={selectedIds.size}
      selectedIds={selectedIds}
      onClear={() => setSelectedIds(new Set())}
      pipelineId={pipelineId}
      stages={stages}
      users={teamUsers.map((u) => ({
        id: u.id,
        name: u.name,
        avatarUrl: u.avatarUrl,
        systemOnline: u.systemOnline,
        lastSeenAt: u.lastSeenAt,
      }))}
      scopeContext={scopeContext}
    />
  ) : null;

  return (
    <Root
      className={cn(
        "v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4",
      )}
    >
      <NavRailSpacer />

      <PageChrome
        header={
        <PipelineHeader
          activeView="list"
          summary={
            d4
              ? {
                  filtered: listFiltering,
                  items: listCounting
                    ? ["Contando…"]
                    : [
                        <Fragment key="total">
                          <strong>{total.toLocaleString("pt-BR")}</strong> {total === 1 ? "negócio" : "negócios"}
                        </Fragment>,
                        // Protótipo: "N abertos" (o "R$ em aberto" precisa de total do backend; não somamos só a página).
                        openCount != null ? (
                          <Fragment key="abertos">
                            <strong>{openCount.toLocaleString("pt-BR")}</strong> {openCount === 1 ? "aberto" : "abertos"}
                          </Fragment>
                        ) : null,
                      ],
                }
              : undefined
          }
          // Só a nova interface mostra o botão; na atual, "Adicionar negócio" segue no menu.
          onNewDeal={() => setAddOpen(true)}
          onViewChange={(view) => {
            writePipelineViewPreference(view);
            if (view === "list") return;
            router.push(pathForPipelineView(view));
          }}
          titleAccessory={
            d4 ? (
              <PipelineSwitcher
                variant="d4"
                selectedId={pipelineId}
                onChange={(id) => {
                  setPipelineId(id);
                  setPage(1);
                }}
              />
            ) : (
            <div className="flex items-center gap-2">
              <PipelineSwitcher
                variant="icon"
                selectedId={pipelineId}
                onChange={(id) => {
                  setPipelineId(id);
                  setPage(1);
                }}
              />
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-display text-[11.5px] font-bold",
                  listFiltering
                    ? "border-[var(--brand-primary)]/30 bg-[var(--color-primary-soft)] text-[var(--brand-primary)]"
                    : "border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-[var(--text-secondary)]",
                )}
                aria-live="polite"
              >
                {listCounting ? (
                  "Contando…"
                ) : (
                  <>
                    <CountUpNumber value={total} className="tabular-nums" />
                    {total === 1 ? "negócio" : "negócios"}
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
              onClearFilters={() => {
                clearFilters();
                setSearch("");
              }}
              options={filterOptions}
              optionsLoading={filterOptionsLoading}
              sortKey={sortKey}
              onSortKeyChange={setSortKey}
              placeholder={d4 ? "Pesquisar e filtrar…" : "Buscar por título, contato, CPF, RGM…"}
              pipelineId={pipelineId}
              matchCount={listCounting ? null : total}
              boardStages
              onFilterPanelOpenChange={setFilterPanelOpen}
              onPickDeal={(deal) => {
                const dest = deal.stage?.pipelineId;
                if (dest && dest !== pipelineId) setPipelineId(dest);
                openDeal(deal.id, deal.number);
              }}
            />
          }
          period={
            <>
              <PipelinePeriodCalendar filters={filters} onPatch={patchFilters} />
              {d4 ? null : <ViewToggle value={view} onChange={setView} />}
            </>
          }
          tools={
            <SavedFiltersButtonD4
              filters={filters}
              onApply={setFilters}
              currentUserId={(session?.user as { id?: string } | undefined)?.id}
            />
          }
          tabsOverride={
            <PageSegmentedControl
              size="compact"
              aria-label="Filtrar negócios por status"
              items={STATUS_TABS.map((t) => ({
                value: t.id,
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    {t.icon}
                    {t.label}
                    <span className="min-w-[18px] rounded-full bg-[var(--glass-bg-strong)] px-1.5 text-center text-[10px] font-bold tabular-nums text-[var(--text-muted)]">
                      {tabCounts[t.id]}
                    </span>
                  </span>
                ),
              }))}
              value={listStatusTab}
              onChange={(v) => setStatusTab(v as DealListTab)}
            />
          }
          menuSlot={
            <ListActionsMenu
              onAdd={() => setAddOpen(true)}
              onImport={() => setImportExportOpen("import")}
              onExport={() => setImportExportOpen("export")}
              onColumns={() => setColumnsOpen(true)}
              onDupes={() => setDupesOpen(true)}
            />
          }
        />
        }
        bodyClassName="gap-4"
      >

        <div className={LIST_PAGE_PANE_CLASS}>
        <ListPanelD4 active={d4}>
        {d4 ? (
          <ListStatusTabsD4
            value={listStatusTab}
            counts={listTabCounts(listStatusTab, total, {
              totalKnown,
              isPlaceholderData: dealsQuery.isPlaceholderData,
            })}
            onChange={(tab) => setStatusTab(tab)}
          />
        ) : null}
        {waitingForPipeline || waitingForDeals ? (
          <AppLoading variant="inline" className="min-h-0 flex-1" />
        ) : d4 && (pipelinesQuery.isError || dealsQuery.error || dealsStuck || !pipelineId || rows.length === 0) ? (
          <ListStateD4
            pipelinesFailed={pipelinesQuery.isError && !pipelineId}
            dealsFailed={!!dealsQuery.error || dealsStuck}
            denied={isDeniedError(pipelinesQuery.error) || isDeniedError(dealsQuery.error)}
            noPipeline={!pipelineId}
            filtered={hasActiveFilters}
            onRetry={() => {
              if (pipelinesQuery.isError && !pipelineId) void pipelinesQuery.refetch();
              else void dealsQuery.refetch();
            }}
            onClear={() => {
              clearFilters();
              setSearch("");
            }}
          />
        ) : dealsQuery.error || dealsStuck ? (
          <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--color-danger)]/20 bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] p-6 text-center font-body text-[13px] text-[var(--color-danger-text)]">
            {dealsQuery.error instanceof Error
              ? dealsQuery.error.message
              : "Erro ao carregar negócios."}
          </div>
        ) : !pipelineId ? (
          <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] backdrop-blur-md shadow-[var(--glass-shadow)]">
            <EmptyState
              icon={<IconList size={28} />}
              title="Selecione um pipeline"
              description="Pipeline ativo nao retornou estagios. Verifique a configuracao no painel de administracao."
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] backdrop-blur-md shadow-[var(--glass-shadow)]">
            <EmptyState
              icon={<IconList size={28} />}
              title="Nenhum negócio encontrado"
              description={
                hasActiveFilters
                  ? "Nenhum negócio corresponde aos filtros. Ajuste ou limpe os critérios."
                  : "Use o menu de ações para criar o primeiro negócio."
              }
            />
          </div>
        ) : (
          <DealListTable
            className="min-h-0 flex-1"
            deals={rows}
            statusTab={listStatusTab}
            visibleColumns={activeColumnKeys}
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            view={view}
            lastInteractionSort={lastInteractionSort}
            onLastInteractionSort={() => {
              setSortKey(
                sortKey === "interaction_oldest" ? "interaction_newest" : "interaction_oldest",
              );
            }}
            onClearLastInteractionSort={() => setSortKey("default")}
            d4Actions={d4RowActions}
          />
        )}
        </ListPanelD4>

        <PaginationGlass
          total={total}
          entityLabel="negócios"
          page={page}
          lastPage={lastPage}
          canPrev={page > 1}
          canNext={dealsList.canNext}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(lastPage, p + 1))}
          perPage={perPage}
          perPageOptions={[25, 50, 100, 1000]}
          variant={d4 ? "d4" : undefined}
          entitySingular="negócio"
          onPerPageChange={(value) => {
            setPerPage(value);
            setPage(1);
          }}
          className={selectedIds.size > 0 ? "relative z-50" : undefined}
        />
        </div>
        {/* Nova interface: dentro do que rola, a folga da barra fica no fim da lista em vez de cortá-la. */}
        {d4 ? bulkBar : null}
      </PageChrome>

      {d4 ? null : bulkBar}

      <AddDealDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        stages={stages}
        defaultStageId={stages[0]?.id ?? null}
        pipelineId={pipelineId}
        statusFilter="OPEN"
      />

      {importExportOpen && (
        <ImportExportModal
          activeTab={importExportOpen}
          onClose={() => setImportExportOpen(null)}
          bump={() => {
            bump();
            void queryClient.invalidateQueries({ queryKey: ["deals-list"] });
          }}
          exportScope={{
            pipelineId,
            // Espelha exatamente o que `dealsQuery` pediu: `advancedForList`
            // (sem o `search` do modal, que a lista ignora) + a busca já
            // normalizada. Do contrário o "exportar base filtrada" traria um
            // recorte diferente do que está na tela.
            filters: {
              ...advancedForList,
              ...(listSearch ? { search: listSearch } : {}),
            },
            status: statusFromTab(listStatusTab) ?? "ALL",
            filteredTotal: total,
          }}
        />
      )}

      <ColumnsDialog
        open={columnsOpen}
        onOpenChange={setColumnsOpen}
        activeKeys={activeColumnKeys}
        onToggle={toggleColumn}
        onReset={() => setActiveColumnKeys(DEFAULT_DEAL_LIST_COLUMN_KEYS)}
      />

      <DealDuplicatesSheet
        open={dupesOpen}
        onOpenChange={setDupesOpen}
        pipelineId={pipelineId}
        status={statusFromTab(listStatusTab)}
        enabled={canFetch && !!pipelineId}
        onOpenDeal={openDeal}
      />
    </Root>
  );
}

// ── Menu de ações (padrão Contatos) ──────────────────────────────────────────

function ListActionsMenu({
  onAdd,
  onExport,
  onImport,
  onColumns,
  onDupes,
}: {
  onAdd: () => void;
  onExport: () => void;
  onImport: () => void;
  onColumns: () => void;
  onDupes: () => void;
}) {
  const canImport = useCan("deal:import");
  const canExport = useCan("deal:export");
  // D4: menu do protótipo (`[data-b=pipe-actions]` na Lista): 5 itens iguais, sem destaque nem separador.
  const d4 = useUiD4Active();

  const items: PageActionsMenuItem[] = [
    { icon: <IconPlus size={14} stroke={2.6} />, label: "Adicionar negócio", onClick: onAdd, primary: d4 ? false : true },
    ...(canImport
      ? [{ icon: <IconFileImport size={13} />, label: "Importar", onClick: onImport }]
      : []),
    ...(canExport
      ? [{ icon: <IconDownload size={13} />, label: "Exportar", onClick: onExport }]
      : []),
    { icon: <IconUsersGroup size={13} />, label: "Localizar duplicados", onClick: onDupes },
    {
      icon: <IconSettings size={13} />,
      label: "Configuração da lista",
      onClick: onColumns,
      divider: !d4,
    },
  ];

  return <PageActionsMenu aria-label="Ações da lista" items={items} />;
}

// ── Configuração da lista ────────────────────────────────────────────────────

function ColumnsDialog({
  open,
  onOpenChange,
  activeKeys,
  onToggle,
  onReset,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  activeKeys: DealListColumnKey[];
  onToggle: (key: DealListColumnKey) => void;
  onReset: () => void;
}) {
  const d4 = useUiD4Active();
  const activeSet = new Set(activeKeys);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--brand-primary)]">
              <IconColumns size={18} />
            </span>
            <DialogTitle className="text-base">Configuração da lista</DialogTitle>
          </div>
          <DialogDescription className="text-[13px] leading-relaxed">
            Escolha as colunas exibidas na lista de negócios. Suas escolhas ficam salvas neste navegador.
          </DialogDescription>
        </DialogHeader>
        {d4 ? <DialogClose /> : null}
        <div className="flex flex-col gap-3 py-1">
          <div className="flex items-center justify-between">
            <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Colunas
            </span>
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 font-display text-[11px] font-semibold text-[var(--text-muted)] transition-colors hover:text-[var(--brand-primary)]"
            >
              <IconRotateClockwise size={12} /> Restaurar padrão
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DEAL_LIST_COLUMNS.map((col) => {
              const on = activeSet.has(col.key);
              const locked = !!col.locked;
              return (
                <button
                  key={col.key}
                  type="button"
                  disabled={locked}
                  onClick={() => onToggle(col.key)}
                  aria-pressed={on}
                  className={cn(
                    "flex items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-1.5 font-display text-[12px] font-semibold transition-colors",
                    on
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-[var(--glass-border)] bg-[var(--glass-bg-base)] text-[var(--text-secondary)] hover:bg-[var(--glass-bg-overlay)]",
                    locked && "cursor-default opacity-90",
                  )}
                >
                  {on ? <IconCheck size={13} stroke={2.6} /> : <IconPlus size={13} stroke={2.4} />}
                  {col.label}
                </button>
              );
            })}
          </div>
        </div>
        <DialogFooter>
          <ButtonGlass variant="primary" size="sm" type="button" onClick={() => onOpenChange(false)}>
            Concluído
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Localizar duplicados ─────────────────────────────────────────────────────

type DupeGroup = {
  key: string;
  label: string;
  reason: string;
  deals: DealListItemDto[];
};

function buildDealDupeGroups(items: DealListItemDto[]): DupeGroup[] {
  const byContact = new Map<string, DealListItemDto[]>();
  const byTitle = new Map<string, DealListItemDto[]>();

  for (const d of items) {
    if (d.contactId) {
      const list = byContact.get(d.contactId) ?? [];
      list.push(d);
      byContact.set(d.contactId, list);
    }
    const titleKey = (d.title || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (titleKey.length >= 3) {
      const list = byTitle.get(titleKey) ?? [];
      list.push(d);
      byTitle.set(titleKey, list);
    }
  }

  const groups: DupeGroup[] = [];
  const seenDealPairs = new Set<string>();

  for (const [contactId, deals] of byContact) {
    if (deals.length < 2) continue;
    const ids = deals.map((d) => d.id).sort().join(",");
    seenDealPairs.add(ids);
    const name = deals[0]?.contact?.name?.trim() || "Contato";
    groups.push({
      key: `contact:${contactId}`,
      label: name,
      reason: `${deals.length} negócios no mesmo contato`,
      deals,
    });
  }

  for (const [titleKey, deals] of byTitle) {
    if (deals.length < 2) continue;
    const ids = deals.map((d) => d.id).sort().join(",");
    if (seenDealPairs.has(ids)) continue;
    groups.push({
      key: `title:${titleKey}`,
      label: deals[0]?.title || titleKey,
      reason: `${deals.length} negócios com o mesmo título`,
      deals,
    });
  }

  return groups.sort((a, b) => b.deals.length - a.deals.length);
}

export function DealDuplicatesSheet({
  open,
  onOpenChange,
  pipelineId,
  status,
  enabled,
  onOpenDeal,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  pipelineId: string | null;
  status: "OPEN" | "WON" | "LOST" | undefined;
  enabled: boolean;
  onOpenDeal: (id: string, number?: number | null) => void;
}) {
  const d4 = useUiD4Active();
  const query = useDealsList({
    pipelineId: pipelineId ?? undefined,
    status,
    page: 1,
    perPage: 200,
    // Só os itens interessam aqui: sem o COUNT do recorte.
    withTotal: false,
    enabled: enabled && open,
  });

  const groups = useMemo(
    () => buildDealDupeGroups(query.data?.items ?? []),
    [query.data?.items],
  );

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Localizar duplicados"
      size="lg"
    >
      <div className="flex flex-col gap-4">
        <p className={d4 ? "d4-meta" : "font-body text-[13px] leading-relaxed text-[var(--text-muted)]"}>
          Negócios com o mesmo contato ou o mesmo título (até 200 registros do filtro atual).
          Abra cada um para revisar — a mesclagem automática ainda não está disponível para negócios.
        </p>

        {d4 ? (
          query.isLoading ? (
            <D4ListSkeleton rows={3} label="Analisando negócios…" />
          ) : groups.length === 0 ? (
            <D4State kind="success" title="Nenhum possível duplicado encontrado neste recorte." headingLevel={3} />
          ) : (
            groups.map((g) => (
              <section key={g.key} className="d4-est-group" aria-label={g.label}>
                <h3 className="d4-est-group-t">{g.label}</h3>
                <p className="d4-meta">{g.reason}</p>
                <ul className="d4-ct-rows d4-est-rows">
                  {g.deals.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        className="d4-ct-row"
                        onClick={() => {
                          onOpenChange(false);
                          onOpenDeal(d.id, d.number);
                        }}
                      >
                        <span className="d4-ct-row-main">
                          <span className="d4-ct-row-title">{d.title || `Negócio #${d.number ?? d.id.slice(0, 4)}`}</span>
                          <span className="d4-ct-row-meta">{d.stage?.name ?? "—"}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )
        ) : query.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[var(--text-muted)]">
            <IconLoader2 size={20} className="animate-spin" />
            Analisando negócios…
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-4 py-8 text-center font-body text-[13px] text-[var(--text-muted)]">
            Nenhum possível duplicado encontrado neste recorte.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {groups.map((g) => (
              <div
                key={g.key}
                className="rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] p-3"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[13px] font-bold text-[var(--text-primary)]">
                      {g.label}
                    </p>
                    <p className="font-body text-[12px] text-[var(--text-muted)]">{g.reason}</p>
                  </div>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {g.deals.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenChange(false);
                          onOpenDeal(d.id, d.number);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-1.5 text-left transition-colors hover:bg-[var(--glass-bg-overlay)]"
                      >
                        <span className="truncate font-display text-[13px] font-semibold text-[var(--text-secondary)]">
                          {d.title || `Negócio #${d.number ?? d.id.slice(0, 4)}`}
                        </span>
                        <span className="shrink-0 font-body text-[11px] text-[var(--text-muted)]">
                          {d.stage?.name ?? "—"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </FormDialog>
  );
}

// ── Import / Export ──────────────────────────────────────────────────────────

function ImportExportModal({
  activeTab,
  onClose,
  bump,
  exportScope,
}: {
  activeTab: "import" | "export";
  onClose: () => void;
  bump: () => void;
  /** Funil + filtros ativos: habilita "exportar só a base filtrada". */
  exportScope?: ExportScope;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    return activeTab === "import" ? (
      <ImportDealsDialogD4 onClose={onClose} onDone={bump} />
    ) : (
      <ExportDealsDialogD4 scope={exportScope} onClose={onClose} />
    );
  }
  return (
    <div
      className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/25 px-4 py-4 backdrop-blur-[2px] sm:px-6 sm:py-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[1320px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[var(--glass-border)] bg-[var(--dropdown-solid-bg)] shadow-[0_24px_60px_rgba(15,23,42,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--glass-border)] bg-[var(--dropdown-solid-bg)]/95 px-6 py-5 backdrop-blur-sm sm:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--brand-primary)]/10">
              {activeTab === "import" ? (
                <IconUpload size={20} className="text-[var(--brand-primary)]" />
              ) : (
                <IconDownload size={20} className="text-[var(--brand-primary)]" />
              )}
            </div>
            <div>
              <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
                {activeTab === "import" ? "Importar negócios" : "Exportar dados"}
              </h2>
              <p className="mt-0.5 font-body text-[13px] text-[var(--text-muted)]">
                {activeTab === "import"
                  ? "CSV de negócios — contatos são criados automaticamente quando nome + email/telefone são informados"
                  : "Baixar base em CSV"}
              </p>
            </div>
          </div>
          <TooltipGlass label="Fechar" side="left">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)]"
            >
              <IconX size={17} />
            </button>
          </TooltipGlass>
        </div>
        <div className="p-6 sm:p-8">
          {activeTab === "import" ? (
            <ImportPanel
              fixedEntity="deals"
              onDone={() => {
                bump();
                onClose();
              }}
            />
          ) : (
            <ExportPanel scope={exportScope} />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Estados da Lista na nova interface: falha (funis ou negócios, com "Tentar
 * de novo"), funil sem etapas, sem resultado com filtro (limpar) e vazio.
 * A interface atual segue com os blocos de antes.
 */
function ListStateD4({
  pipelinesFailed,
  dealsFailed,
  denied,
  noPipeline,
  filtered,
  onRetry,
  onClear,
}: {
  pipelinesFailed: boolean;
  dealsFailed: boolean;
  /** O servidor respondeu 403 aos funis ou aos negócios. */
  denied: boolean;
  noPipeline: boolean;
  filtered: boolean;
  onRetry: () => void;
  onClear: () => void;
}) {
  if (denied && (pipelinesFailed || dealsFailed)) return <D4DeniedState to="ao Pipeline" />;
  if (pipelinesFailed || dealsFailed) {
    return (
      <D4State
        kind="error"
        title={pipelinesFailed ? "Não foi possível carregar os funis" : "Não foi possível carregar os negócios"}
        text="Verifique a conexão e tente de novo."
        actions={
          <button type="button" className="d4-btn d4-btn-primary" onClick={onRetry}>
            Tentar de novo
          </button>
        }
      />
    );
  }
  if (noPipeline) {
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
  if (filtered) {
    return (
      <D4State
        kind="noresults"
        title="Nenhum negócio encontrado"
        text="Nenhum negócio corresponde à busca ou aos filtros."
        onClear={onClear}
      />
    );
  }
  return (
    <D4State
      kind="empty"
      title="Nenhum negócio neste funil"
      text="Use “Novo negócio” para criar o primeiro."
    />
  );
}

/** Nova interface: abas e tabela no mesmo painel branco das outras listas. A atual segue sem o painel. */
function ListPanelD4({ active, children }: { active: boolean; children: React.ReactNode }) {
  return active ? (
    <section className="d4-scard d4-lst-panel" aria-label="Negócios">
      {children}
    </section>
  ) : (
    <>{children}</>
  );
}
