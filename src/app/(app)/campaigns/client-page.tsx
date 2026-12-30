"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  LayoutGrid,
  Plus,
  Megaphone,
} from "lucide-react";

import { isDeniedError } from "@/lib/load-error";
import { AppLoading } from "@/components/crm/app-loading";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { cn } from "@/lib/utils";
import { ViewToggle, useCardsTableView } from "@/components/automations/view-toggle";
import { PageChrome } from "@/components/crm/page-header";
import { HeaderPillToggle, SectionHeader } from "@/components/crm/section-header";
import { SearchFilterBar } from "@/components/crm/search-filter-bar";
import { FilterChip } from "@/components/crm/filter-popover";
import { FilterCategoryColumn, FilterColumnsModal } from "@/components/crm/filter-columns-modal";
import { EmptyState } from "@/components/crm/empty-state";
import { PageActionsMenu, PagePrimaryButton } from "@/components/crm/page-toolbar";
import { LIST_PAGE_PANE_CLASS, PaginationGlass } from "@/components/crm/pagination-glass";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";

import { CampaignsList } from "@/features/campaigns/campaigns-list";
import { CampaignsMiniDash } from "@/features/campaigns/mini-dash";
import {
  useAllCampaigns,
  useCampaignActions,
  useCampaigns,
  useChannels,
  useDeleteCampaign,
} from "@/features/campaigns/hooks";
import { CAMPAIGN_STATUS_FILTERS } from "@/features/campaigns/constants";
import type { CampaignAction, CampaignListItem, CampaignStatus } from "@/features/campaigns/types";
import { SORT_KEYS, SORT_LABEL, sortCampaigns, type CampaignSortKey } from "@/features/campaigns/viz";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import {
  CampaignsListD4,
  CAMPAIGNS_D4_DEFAULT_PER_PAGE,
  CAMPAIGNS_D4_PER_PAGE,
  type ChannelDownNotice,
} from "./campaigns-list-d4";

const LIST_PER_PAGE = [6, 12, 24] as const;
const DEFAULT_PER_PAGE = 6;
const CAMPAIGNS_SORT_LS = "campaigns-list-sort:v1";
const DEFAULT_SORT: CampaignSortKey = "date";

function isCampaignSortKey(raw: string | null): raw is CampaignSortKey {
  return !!raw && (SORT_KEYS as readonly string[]).includes(raw);
}

function readCampaignSort(): CampaignSortKey {
  if (typeof window === "undefined") return DEFAULT_SORT;
  try {
    const raw = localStorage.getItem(CAMPAIGNS_SORT_LS);
    if (isCampaignSortKey(raw)) return raw;
  } catch {
    /* noop */
  }
  return DEFAULT_SORT;
}

function persistCampaignSort(key: CampaignSortKey) {
  try {
    localStorage.setItem(CAMPAIGNS_SORT_LS, key);
  } catch {
    /* noop */
  }
}

/** Status em que a queda do canal interrompe ou impede o envio (aviso D5). */
const CHANNEL_SENSITIVE: CampaignStatus[] = ["SCHEDULED", "PROCESSING", "SENDING"];

export default function CampaignsClientPage() {
  const router = useRouter();
  const d4 = useUiD4Active();
  const { status: authStatus } = useSession();
  const isAuthenticated = authStatus === "authenticated";
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPageChoice, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [sortKey, setSortKey] = useState<CampaignSortKey>(DEFAULT_SORT);
  const [view, setView] = useCardsTableView();
  const deleteMutation = useDeleteCampaign();
  const campaignActions = useCampaignActions();
  const { confirm, dialog: confirmDialog } = useConfirm();
  // Na D4 a página é maior (25/50/100, padrão 50); o clássico segue 6/12/24.
  const perPage = d4
    ? (CAMPAIGNS_D4_PER_PAGE as readonly number[]).includes(perPageChoice)
      ? perPageChoice
      : CAMPAIGNS_D4_DEFAULT_PER_PAGE
    : (LIST_PER_PAGE as readonly number[]).includes(perPageChoice)
      ? perPageChoice
      : DEFAULT_PER_PAGE;
  const [manualRefreshing, setManualRefreshing] = useState(false);

  useEffect(() => {
    const stored = readCampaignSort();
    setSortKey(stored);
    persistCampaignSort(stored);
  }, []);

  const handleSortChange = (next: CampaignSortKey) => {
    setSortKey(next);
    persistCampaignSort(next);
  };

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, perPage]);

  // Lista paginada de verdade (API: status/search/page/perPage/total).
  const listQuery = useCampaigns(
    {
      page,
      perPage,
      status: statusFilter || undefined,
      search: debouncedSearch || undefined,
    },
    isAuthenticated,
  );

  // KPIs e contagens do popover — todas as páginas do GET /api/campaigns.
  const metricsQuery = useAllCampaigns(isAuthenticated);
  const realItems = metricsQuery.data ?? [];

  const allItems = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(page, lastPage);

  const statusCounts = useMemo(() => {
    const map: Partial<Record<CampaignStatus, number>> = {};
    for (const c of realItems) {
      map[c.status] = (map[c.status] ?? 0) + 1;
    }
    return map;
  }, [realItems]);

  const isLoading = listQuery.isLoading;
  const error = listQuery.error;

  const dashSource = realItems;
  const visibleItems = useMemo(
    () => sortCampaigns(allItems, sortKey),
    [allItems, sortKey],
  );
  const clearFilters = () => {
    setStatusFilter("");
    setSearch("");
  };

  const handleDelete = async (campaign: CampaignListItem) => {
    const ok = await confirm({
      title: "Excluir campanha?",
      description: (
        <>
          Tem certeza que deseja excluir <strong>{campaign.name}</strong>? Esta
          ação não pode ser desfeita.
        </>
      ),
      confirmLabel: d4 ? "Excluir campanha" : "Excluir",
      cancelLabel: "Cancelar",
      destructive: true,
      // O servidor apaga os destinatários junto com a campanha; rascunho ainda não enviou nada.
      consequences:
        d4 && campaign.status !== "DRAFT"
          ? ["A lista de destinatários e o resultado de cada envio são apagados junto."]
          : undefined,
    });
    if (!ok) return;
    deleteMutation.mutate(campaign.id, {
      onSuccess: () => toast.success(`Campanha "${campaign.name}" excluída.`),
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : "Erro ao excluir campanha."),
    });
  };

  const handleCampaignAction = (
    campaign: CampaignListItem,
    action: CampaignAction,
  ) => {
    campaignActions.mutate(
      { id: campaign.id, action },
      {
        onSuccess: (res) =>
          toast.success(
            res?.message ??
              (action === "pause" ? "Campanha pausada." : "Campanha retomada."),
          ),
        onError: (err) =>
          toast.error(
            err instanceof Error ? err.message : "Erro ao atualizar a campanha.",
          ),
      },
    );
  };

  // ── Só na D4: canais (aviso de desconexão) e página maior (D11) ──────────
  const channelsQuery = useChannels(d4 && isAuthenticated);
  let channelDown: ChannelDownNotice | null = null;
  if (d4) {
    for (const ch of channelsQuery.data ?? []) {
      if (
        ch.status !== "CONNECTED" &&
        realItems.some(
          (c) => c.channel?.id === ch.id && CHANNEL_SENSITIVE.includes(c.status),
        )
      ) {
        channelDown = { name: ch.name };
        break;
      }
    }
  }

  if (d4) {
    return (
      <>
        <CampaignsListD4
          rows={visibleItems}
          kpiItems={metricsQuery.data}
          loading={isLoading}
          denied={listQuery.isLoadingError && isDeniedError(error)}
          error={error ? (error instanceof Error ? error.message : "Erro ao carregar.") : null}
          onRetry={() => listQuery.refetch()}
          query={search}
          onQueryChange={setSearch}
          filter={statusFilter}
          onFilterChange={setStatusFilter}
          filtered={Boolean(debouncedSearch || statusFilter)}
          sortKey={sortKey}
          onSortChange={handleSortChange}
          view={view}
          onViewChange={setView}
          total={total}
          page={safePage}
          lastPage={lastPage}
          onPageChange={(p) => setPage(Math.min(lastPage, Math.max(1, p)))}
          perPage={perPage}
          onPerPageChange={(value) => {
            setPerPage(value);
            setPage(1);
          }}
          pendingId={
            campaignActions.isPending ? campaignActions.variables?.id ?? null : null
          }
          onPause={(c) => handleCampaignAction(c, "pause")}
          onResume={(c) => handleCampaignAction(c, "resume")}
          onDelete={handleDelete}
          updatedAt={listQuery.dataUpdatedAt}
          onRefresh={() => {
            setManualRefreshing(true);
            void Promise.allSettled([listQuery.refetch(), metricsQuery.refetch()]).finally(() =>
              setManualRefreshing(false),
            );
          }}
          refreshing={manualRefreshing}
          channelDown={channelDown}
        />
        {confirmDialog}
      </>
    );
  }

  return (
    <div
      className={cn(
        "v2-screen v2-screen-fill grid grid-cols-[var(--nav-rail-w,76px)_1fr] overflow-hidden bg-background",
      )}
    >
      <NavRailSpacer />

      <PageChrome
        className="px-4 py-5"
        header={
        <SectionHeader
          icon={Megaphone}
          title="Campanhas"
          searchSlot={
            <CampaignsSearchFilterBar
              search={search}
              onSearch={setSearch}
              statusFilter={statusFilter}
              onStatusChange={setStatusFilter}
              sortKey={sortKey}
              onSortChange={handleSortChange}
              statusCounts={statusCounts}
              total={dashSource.length}
              onClearAll={clearFilters}
            />
          }
          actions={
            <div className="flex min-w-0 flex-nowrap items-center gap-2">
              <div data-tour="campaigns-section-switcher" className="shrink-0">
                <HeaderPillToggle
                  options={[
                    { key: "automations", label: "Automações" },
                    { key: "campaigns", label: "Campanhas" },
                  ]}
                  value="campaigns"
                  onChange={(v) => {
                    if (v === "automations") router.push("/automations");
                  }}
                />
              </div>
              <div data-tour="campaigns-view" className="shrink-0">
                <ViewToggle value={view} onChange={setView} />
              </div>
            </div>
          }
          menuSlot={<CampaignsActionsMenu />}
        />
        }
        bodyClassName="gap-4"
      >

        {isLoading && allItems.length === 0 ? (
          <AppLoading variant="inline" className="min-h-0 flex-1" />
        ) : (
        <>
        <CampaignsMiniDash items={dashSource} />

        <div className={LIST_PAGE_PANE_CLASS}>
            {error ? (
              <div className="flex-1 rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-sm text-destructive">
                {error instanceof Error ? error.message : "Erro ao carregar."}
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-border bg-card">
                <EmptyState
                  icon={<Megaphone size={28} />}
                  title="Nenhuma campanha"
                  description={
                    debouncedSearch
                      ? `Sem resultados para "${debouncedSearch}".`
                      : statusFilter
                        ? "Nenhuma campanha com esse status."
                        : "Crie sua primeira campanha para disparar mensagens em massa."
                  }
                  action={
                    <PagePrimaryButton href="/campaigns/new">
                      <Plus size={15} strokeWidth={2.4} /> Nova campanha
                    </PagePrimaryButton>
                  }
                />
              </div>
            ) : (
              <CampaignsList
                items={visibleItems}
                onDelete={handleDelete}
                onPause={(campaign) => handleCampaignAction(campaign, "pause")}
                onResume={(campaign) => handleCampaignAction(campaign, "resume")}
                pendingId={
                  campaignActions.isPending
                    ? campaignActions.variables?.id ?? null
                    : null
                }
                view={view}
              />
            )}

          <PaginationGlass
            className="shrink-0"
            total={total}
            entityLabel="campanhas"
            page={safePage}
            lastPage={lastPage}
            canPrev={safePage > 1}
            canNext={safePage < lastPage}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => Math.min(lastPage, p + 1))}
            perPage={perPage}
            perPageOptions={LIST_PER_PAGE}
            onPerPageChange={(value) => {
              setPerPage(value);
              setPage(1);
            }}
          />
        </div>
        </>
        )}
      </PageChrome>
      {confirmDialog}
    </div>
  );
}

// ── Busca + popover de filtros (status) ──────────────────────────────────

function CampaignsSearchFilterBar({
  search,
  onSearch,
  statusFilter,
  onStatusChange,
  sortKey,
  onSortChange,
  statusCounts,
  total,
  onClearAll,
}: {
  search: string;
  onSearch: (v: string) => void;
  statusFilter: string;
  onStatusChange: (v: string) => void;
  sortKey: CampaignSortKey;
  onSortChange: (v: CampaignSortKey) => void;
  statusCounts: Partial<Record<CampaignStatus, number>>;
  total: number;
  onClearAll: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const activeCount = statusFilter ? 1 : 0;

  return (
    <div ref={ref} className="relative w-full">
      <SearchFilterBar
        value={search}
        onChange={onSearch}
        placeholder="Pesquisar e filtrar campanhas..."
        ariaLabel="Buscar e filtrar campanhas"
        filterOpen={open}
        activeCount={activeCount}
        onFilterClick={() => setOpen((o) => !o)}
        onClearChips={onClearAll}
        chips={
          statusFilter
            ? [{ id: "status", title: "Status", count: 1, onRemove: () => onStatusChange("") }]
            : undefined
        }
      />

      <FilterColumnsModal
        open={open}
        onClose={() => setOpen(false)}
        onClear={onClearAll}
        onApply={() => setOpen(false)}
        count={activeCount}
        clearDisabled={activeCount === 0 && !search}
        title="Filtros"
        labelledBy="Filtros de campanhas"
      >
        <FilterCategoryColumn title="Status">
          {CAMPAIGN_STATUS_FILTERS.map((f) => {
            const count =
              f.value === "" ? total : statusCounts[f.value as CampaignStatus] ?? 0;
            return (
              <FilterChip
                key={f.value || "all"}
                tone="fill"
                selected={statusFilter === f.value}
                onClick={() => onStatusChange(f.value)}
                count={count}
              >
                {f.label}
              </FilterChip>
            );
          })}
        </FilterCategoryColumn>
        <FilterCategoryColumn title="Ordenar">
          {SORT_KEYS.map((key) => (
            <FilterChip
              key={key}
              tone="fill"
              selected={sortKey === key}
              onClick={() => onSortChange(key)}
            >
              {SORT_LABEL[key]}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
      </FilterColumnsModal>
    </div>
  );
}

// ── Menu hamburger (CTAs da página) ──────────────────────────────────────

function CampaignsActionsMenu() {
  const router = useRouter();
  return (
    <PageActionsMenu
      items={[
        {
          icon: <Plus size={14} strokeWidth={2.6} />,
          label: "Nova campanha",
          onClick: () => router.push("/campaigns/new"),
          primary: true,
        },
        {
          icon: <LayoutGrid size={13} />,
          label: "Gerenciar segmentos",
          onClick: () => router.push("/campaigns/segments"),
          divider: true,
        },
      ]}
    />
  );
}
