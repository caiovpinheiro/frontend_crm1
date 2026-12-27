"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { endOfDay, format, parseISO, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  IconChartBar,
  IconClipboardList,
  IconFilter,
  IconLoader2,
  IconRefresh,
  IconTrophy,
  IconUsers,
} from "@tabler/icons-react";

import { AppLoading } from "@/components/crm/app-loading";
import { GlassCard } from "@/components/crm/glass-card";
import { STUCK_TIMEOUT_MS } from "@/hooks/use-stuck-timeout";
import { useLiveFilter } from "@/hooks/use-live-filter";
import { KpiCard } from "@/components/crm/kpi-card";
import { D4Period } from "@/components/crm/d4/d4-period";
import { dateToIso, isoToDate } from "@/components/crm/d4/d4-period-presets";
import { DateRangePicker, type DateRange } from "@/components/crm/date-range-picker";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { DropdownGlass } from "@/components/crm/dropdown-glass";
import { FilterCategoryColumn, FilterColumnsModal } from "@/components/crm/filter-columns-modal";
import { FilterChip } from "@/components/crm/filter-popover";
import { EmptyState } from "@/components/crm/empty-state";
import { ButtonGlass } from "@/components/crm/button-glass";
import { TabulationsDashboardD4 } from "./tabulations-dashboard-d4";
import { TipScope, tipText } from "@/components/crm/dashboard/chart-tip";
import { RankBarList } from "@/components/crm/dashboard/rank-bar-list";
import { useTeamUsersQuery } from "@/features/shared/queries/team-users";
import { useDepartments } from "@/features/conversations-settings/hooks/use-departments";
import { TABULATION_KPI_GRID_CLASS } from "@/features/dashboard-v2/layout-classes";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { formatNumber, textMatchesQuery } from "@/features/dashboard-v2/format";
import { MEASURE_COLOR, tint } from "@/features/dashboard-v2/measure-colors";
import { shareLabel } from "@/features/dashboard-v2/team-rankings";
import {
  NO_DEPARTMENT_NAME,
  deptKey,
  splitTabulationPath,
  summarizeTabulations,
  tabulationActorLabel,
  tabulationDetail,
  tabulationWhoSummary,
  tabulationWhoText,
} from "@/features/dashboard-v2/tabulation-view";
import { SortableWidgetStack } from "@/features/dashboard-v2/components/sortable-widget-stack";
import {
  TABULATION_WIDGET_IDS,
  useDashboardWidgetOrder,
  type TabulationWidgetId,
} from "@/features/dashboard-v2/use-dashboard-widget-order";
import {
  useTabulationAnalytics,
  type TabulationAnalyticsResponse,
} from "@/features/dashboard-v2/use-tabulation-analytics";

function defaultRange(): DateRange {
  const today = startOfDay(new Date());
  return { from: today, to: today };
}

type TabulationTreeNode = {
  id: string;
  name: string;
  number?: number | null;
  children?: TabulationTreeNode[];
};

function flattenTabulationLeaves(
  nodes: TabulationTreeNode[],
  path: string[] = [],
): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = [];
  for (const node of nodes) {
    const next = [...path, node.name];
    if (node.children?.length) {
      out.push(...flattenTabulationLeaves(node.children, next));
    } else {
      const pathLabel = next.join(" › ");
      out.push({
        id: node.id,
        label: node.number != null ? `${pathLabel} (#${node.number})` : pathLabel,
      });
    }
  }
  return out;
}

export const TABULATION_WIDGET_LABELS: Record<TabulationWidgetId, string> = {
  kpis: "Tabulações",
  top: "Principais tabulações",
  byUser: "Por usuário",
  log: "Log de tabulações",
};

export function TabulationKpiWidget({
  data,
  loadingValue,
}: {
  data?: TabulationAnalyticsResponse;
  loadingValue: string;
}) {
  const who = data ? tabulationWhoText(tabulationWhoSummary(data)) : null;
  // Grade 2×2 também no celular (era carrossel lateral), como os KPIs do período.
  return (
    <section aria-label="Indicadores de tabulações" className="@container min-w-0">
      <div className={TABULATION_KPI_GRID_CLASS}>
      <KpiCard
        label="Tabulações no período"
        value={data?.total ?? loadingValue}
        icon={<IconClipboardList size={20} stroke={2.2} />}
      />
      <KpiCard
        label="Motivos distintos"
        value={data?.distinctTabulations ?? loadingValue}
        icon={<IconChartBar size={20} stroke={2.2} />}
      />
      <KpiCard
        label="Quem tabulou"
        wrapValue
        value={who?.value ?? loadingValue}
        hint={who?.hint}
        icon={<IconUsers size={20} stroke={2.2} />}
      />
      <KpiCard
        label="Top motivo"
        wrapValue
        value={data?.byTabulation[0]?.name ?? loadingValue}
        hint={
          data?.byTabulation[0]
            ? [`${data.byTabulation[0].count}×`, data.byTabulation[0].departmentName]
                .filter(Boolean)
                .join(" · ")
            : undefined
        }
        icon={<IconTrophy size={20} stroke={2.2} />}
      />
      </div>
    </section>
  );
}

const TOP_LIMIT = 8;

type TabulationRow = TabulationAnalyticsResponse["byTabulation"][number];

const NEUTRAL_BAR = "var(--muted-foreground)";

export function TabulationTopWidget({
  rows,
  departmentId,
  departmentIds,
  onToggleDepartment,
}: {
  rows: TabulationAnalyticsResponse["byTabulation"];
  /** Um departamento (página de tabulações). Preferir `departmentIds`. */
  departmentId?: string;
  departmentIds?: string[];
  onToggleDepartment: (id: string) => void;
}) {
  const selectedDeptIds = departmentIds ?? (departmentId ? [departmentId] : []);
  const summary = useMemo(() => summarizeTabulations(rows), [rows]);
  const sortedRows = useMemo(() => [...rows].sort((a, b) => b.count - a.count), [rows]);
  const { total, colored, others, colorByDept } = summary;
  const selectedNames = summary.depts
    .filter((d) => selectedDeptIds.includes(d.id))
    .map((d) => d.name);

  const rowColor = (row: TabulationRow) => colorByDept.get(deptKey(row)) ?? null;

  return (
    <GlassCard className="min-w-0 overflow-hidden p-4">
      <div className="mb-3 min-w-0">
        <h3 className="text-[13px] font-semibold text-foreground">Principais tabulações</h3>
        {total > 0 ? (
          <p className="text-[11px] text-muted-foreground">
            {formatNumber(total)} tabulações no período · {rows.length}{" "}
            {rows.length === 1 ? "motivo" : "motivos"} · cor por departamento
          </p>
        ) : null}
      </div>
      {!rows.length ? (
        <EmptyState
          icon={<IconChartBar size={22} />}
          title="Sem tabulações no período"
          description="Encerramentos manuais com tabulação aparecerão aqui."
          className="py-6"
        />
      ) : (
        <TipScope>
          <div
            role="img"
            aria-label={`Participação por departamento: ${summary.depts
              .map((d) => `${d.name} ${shareLabel(d.count, total)}`)
              .join(", ")}`}
            className="mb-2.5 flex h-3.5 gap-0.5"
          >
            {colored.map((dept) => (
              <div
                key={dept.id}
                data-tip={tipText(
                  dept.name,
                  `${formatNumber(dept.count)} tabulações · ${shareLabel(dept.count, total)}`,
                )}
                className="min-w-1 rounded-xs transition-opacity"
                style={{
                  width: `${(dept.count / total) * 100}%`,
                  background: dept.color!,
                  opacity: selectedDeptIds.length && !selectedDeptIds.includes(dept.id) ? 0.3 : 1,
                }}
              />
            ))}
            {others.count > 0 ? (
              <div
                data-tip={tipText(
                  `Outros departamentos (${others.count})`,
                  `${formatNumber(others.total)} tabulações · ${shareLabel(others.total, total)}`,
                )}
                className="min-w-1 rounded-xs"
                style={{
                  width: `${(others.total / total) * 100}%`,
                  background: tint(NEUTRAL_BAR, 45),
                }}
              />
            ) : null}
          </div>

          <div className="mb-3.5 flex flex-wrap gap-1.5">
            {colored.map((dept) => {
              const active = selectedDeptIds.includes(dept.id);
              const off = selectedDeptIds.length > 0 && !active;
              return (
                <button
                  key={dept.id}
                  type="button"
                  aria-pressed={active}
                  title={active ? `Limpar filtro de ${dept.name}` : `Filtrar por ${dept.name}`}
                  onClick={() => onToggleDepartment(dept.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border bg-transparent px-2.5 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    active ? "border-foreground font-semibold" : "border-border",
                    off && "opacity-45",
                  )}
                >
                  <i
                    aria-hidden
                    className="size-[9px] rounded-xs"
                    style={{ background: dept.color! }}
                  />
                  {dept.name}
                  <span className="tabular-nums text-muted-foreground">
                    {formatNumber(dept.count)} · {shareLabel(dept.count, total)}
                  </span>
                </button>
              );
            })}
            {others.count > 0 ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground"
                title="Use o filtro Departamento do cabeçalho para ver estes"
              >
                <i
                  aria-hidden
                  className="size-[9px] rounded-xs"
                  style={{ background: tint(NEUTRAL_BAR, 45) }}
                />
                Outros ({others.count})
                <span className="tabular-nums">
                  {formatNumber(others.total)} · {shareLabel(others.total, total)}
                </span>
              </span>
            ) : null}
          </div>

          <RankBarList
            variant="rank"
            ariaLabel="Principais tabulações por volume"
            limit={TOP_LIMIT}
            max={sortedRows[0]?.count}
            rows={sortedRows.map((row) => {
              const color = rowColor(row);
              const { leaf } = splitTabulationPath(row);
              const fullLabel = row.number != null ? `${row.path} (#${row.number})` : row.path;
              return {
                id: row.tabulationId,
                label: leaf,
                title: fullLabel,
                value: row.count,
                color: color ?? tint(NEUTRAL_BAR, 45),
                detail: tabulationDetail(row, color) || undefined,
                display: formatNumber(row.count),
                displayDetail: shareLabel(row.count, total),
                tip: [
                  fullLabel,
                  row.departmentName ?? NO_DEPARTMENT_NAME,
                  `${formatNumber(row.count)} tabulações · ${shareLabel(row.count, total)} do total`,
                ],
              };
            })}
            footer={
              selectedNames.length ? (
                <span>
                  Filtrado: {selectedNames.join(", ")} · clique no chip de novo para limpar
                </span>
              ) : null
            }
          />
        </TipScope>
      )}
    </GlassCard>
  );
}

/**
 * Vazio: uma linha (~56 px; era um estado de 130–218 px). A frase depende de
 * haver filtro de usuário — sem filtro, "Nenhum usuário no filtro" confundia
 * (as tabulações do período podem ter sido todas da IA/automação).
 */
export function tabulationByUserEmptyText(filtered: boolean): string {
  return filtered
    ? "Nenhum usuário no filtro — ajuste o período ou remova o filtro de usuário."
    : "Nenhuma tabulação feita por pessoas no período.";
}

export function TabulationByUserWidget({
  rows,
  filtered = false,
}: {
  rows: TabulationAnalyticsResponse["byUser"];
  /** Há filtro de usuário aplicado (muda a frase do estado vazio). */
  filtered?: boolean;
}) {
  if (!rows.length) {
    const message = tabulationByUserEmptyText(filtered);
    return (
      <GlassCard className="flex min-h-14 min-w-0 items-center gap-3 overflow-hidden px-4 py-2.5">
        <h3 className="shrink-0 text-[13px] font-semibold text-foreground">Por usuário</h3>
        <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground" title={message}>
          {message}
        </p>
      </GlassCard>
    );
  }
  return (
    <GlassCard className="min-w-0 overflow-hidden p-4">
      <h3 className="mb-3 text-[13px] font-semibold text-foreground">Por usuário</h3>
        <RankBarList
          variant="rank"
          ariaLabel="Tabulações por usuário"
          color={MEASURE_COLOR.conversations}
          limit={10}
          rows={rows.map((row) => ({
            id: row.userId,
            label: row.name,
            value: row.count,
            display: formatNumber(row.count),
          }))}
        />
    </GlassCard>
  );
}

export function TabulationLogWidget({
  data,
  items,
  page,
  totalPages,
  isLoading,
  onPage,
}: {
  data?: TabulationAnalyticsResponse;
  items: TabulationAnalyticsResponse["items"];
  page: number;
  totalPages: number;
  isLoading: boolean;
  onPage: (next: number) => void;
}) {
  // Backend novo: `total` conta conversas e `eventsTotal` conta eventos do log.
  const logTotal = data ? (data.eventsTotal ?? data.total) : 0;
  return (
    <GlassCard className="overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h3 className="text-[13px] font-semibold text-foreground">Log de tabulações</h3>
        <span className="text-[11px] text-muted-foreground">
          {data ? `${logTotal} registro(s)` : "—"}
        </span>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-[13px] text-muted-foreground">
          <IconLoader2 size={16} className="animate-spin" />
          Carregando…
        </div>
      ) : !items.length ? (
        <div className="p-6">
          <EmptyState
            icon={<IconClipboardList size={22} />}
            title="Nenhum registro"
            description="Quando um agente tabular ao encerrar, o evento aparece neste log."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="bg-secondary/50 text-[13px] font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-semibold">Quando</th>
                <th className="px-4 py-2 font-semibold">Agente</th>
                <th className="px-4 py-2 font-semibold">Contato</th>
                <th className="px-4 py-2 font-semibold">Tabulação</th>
                <th className="px-4 py-2 font-semibold">Depto</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-t border-border text-foreground">
                  <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                    {format(parseISO(row.occurredAt), "dd/MM/yy HH:mm", { locale: ptBR })}
                  </td>
                  <td className="px-4 py-2">{tabulationActorLabel(row)}</td>
                  <td className="px-4 py-2">{row.contactName ?? "—"}</td>
                  <td
                    className="max-w-[280px] truncate px-4 py-2"
                    title={
                      row.tabulationNumber != null && row.tabulationPath
                        ? `${row.tabulationPath} (#${row.tabulationNumber})`
                        : (row.tabulationPath ?? "")
                    }
                  >
                    {row.tabulationPath ?? "—"}
                    {row.tabulationNumber != null ? ` (#${row.tabulationNumber})` : ""}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">{row.departmentName ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && logTotal > data.perPage ? (
        <div className="flex items-center justify-between border-t border-border px-4 py-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPage(Math.max(1, page - 1))}
            className="text-[12px] text-primary disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-[11px] text-muted-foreground">
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
            className="text-[12px] text-primary disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      ) : null}
    </GlassCard>
  );
}

export function TabulationsDashboard({
  period,
  search = "",
  hideLocalFilters = false,
  reorderable = false,
  organizing = false,
  widgetOrder,
  onReorderWidgets,
  onHideWidget,
  actorUserId: actorUserIdProp,
  onActorUserIdChange,
  departmentId: departmentIdProp,
  onDepartmentIdChange,
}: {
  period?: { from: string; to: string };
  search?: string;
  hideLocalFilters?: boolean;
  reorderable?: boolean;
  organizing?: boolean;
  widgetOrder?: string[];
  onReorderWidgets?: (ids: string[]) => void;
  onHideWidget?: (id: string) => void;
  actorUserId?: string;
  onActorUserIdChange?: (id: string) => void;
  departmentId?: string;
  onDepartmentIdChange?: (id: string) => void;
} = {}) {
  const d4 = useUiD4Active();
  const [range, setRange] = useState<DateRange>(defaultRange);
  const [actorUserIdLocal, setActorUserIdLocal] = useState<string>("");
  const [departmentIdLocal, setDepartmentIdLocal] = useState<string>("");
  const [tabulationIds, setTabulationIds] = useState<string[]>([]);
  const [tabFilterOpen, setTabFilterOpen] = useState(false);
  const [tabDraftIds, setTabDraftIds] = useState<string[]>([]);
  const [tabFilterQuery, setTabFilterQuery] = useState("");
  const [page, setPage] = useState(1);
  const localOrder = useDashboardWidgetOrder("tabulations", TABULATION_WIDGET_IDS, {
    allowHide: reorderable && !widgetOrder,
    enabled: !widgetOrder,
  });
  const order = widgetOrder ?? localOrder.order;
  const reorder = onReorderWidgets ?? localOrder.reorder;
  const hide = onHideWidget ?? localOrder.hide;

  const actorUserId = actorUserIdProp ?? actorUserIdLocal;
  const departmentId = departmentIdProp ?? departmentIdLocal;
  const setActorUserId = onActorUserIdChange ?? setActorUserIdLocal;
  const setDepartmentId = onDepartmentIdChange ?? setDepartmentIdLocal;

  const { data: session, status: sessionStatus } = useSession();
  const departmentsQuery = useDepartments();
  const usersQuery = useTeamUsersQuery(sessionStatus !== "unauthenticated");
  const userId = session?.user?.id;
  const tabulationCatalogQuery = useQuery({
    queryKey: ["tabulation-filter-catalog", userId],
    enabled: Boolean(userId) && !hideLocalFilters,
    staleTime: 60_000,
    queryFn: async () => {
      const res = await apiFetch(`/api/tabulations?userId=${encodeURIComponent(userId!)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Não foi possível carregar as tabulações.");
      return (await res.json()) as {
        groups?: { departmentId: string; departmentName: string; tree: TabulationTreeNode[] }[];
      };
    },
  });
  const tabulationOptions = useMemo(() => {
    const groups = tabulationCatalogQuery.data?.groups ?? [];
    const scoped = departmentId
      ? groups.filter((group) => group.departmentId === departmentId)
      : groups;
    const rows = scoped.flatMap((group) =>
      flattenTabulationLeaves(group.tree ?? []).map((leaf) => ({
        ...leaf,
        departmentId: group.departmentId,
        label: group.departmentName ? `${group.departmentName} · ${leaf.label}` : leaf.label,
      })),
    );
    rows.sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
    return rows;
  }, [tabulationCatalogQuery.data, departmentId]);
  const visibleTabulationOptions = useMemo(() => {
    const q = tabFilterQuery.trim().toLowerCase();
    if (!q) return tabulationOptions;
    return tabulationOptions.filter((row) => row.label.toLowerCase().includes(q));
  }, [tabulationOptions, tabFilterQuery]);

  useEffect(() => {
    if (!departmentId || !tabulationCatalogQuery.data) return;
    const allowed = new Set(tabulationOptions.map((row) => row.id));
    setTabulationIds((prev) => {
      const next = prev.filter((id) => allowed.has(id));
      return next.length === prev.length ? prev : next;
    });
    setTabDraftIds((prev) => {
      const next = prev.filter((id) => allowed.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [departmentId, tabulationCatalogQuery.data, tabulationOptions]);

  // Na D4 cada clique já aplica; na clássica `change` é o `setTabDraftIds` e o botão aplica.
  const { live: liveTabFilter, change: changeTabDraft, cancel: cancelTabDraft } = useLiveFilter({
    draft: tabDraftIds,
    setDraft: setTabDraftIds,
    onApply: (ids) => setTabulationIds(ids),
  });

  function openTabFilter() {
    setTabDraftIds(tabulationIds);
    setTabFilterQuery("");
    setTabFilterOpen(true);
  }

  function toggleTabulation(id: string) {
    changeTabDraft((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  const fromIso = period?.from
    ? period.from
    : range.from
      ? startOfDay(range.from).toISOString()
      : "";
  const toIso = period?.to
    ? period.to
    : range.to
      ? endOfDay(range.to).toISOString()
      : "";

  const analyticsQuery = useTabulationAnalytics({
    fromIso,
    toIso,
    actorUserIds: actorUserId ? [actorUserId] : [],
    departmentIds: departmentId ? [departmentId] : [],
    tabulationIds,
    page,
  });

  useEffect(() => {
    setPage(1);
  }, [fromIso, toIso, actorUserId, departmentId, tabulationIds]);

  const [analyticsPainted, setAnalyticsPainted] = useState(false);
  const analyticsSettled = analyticsQuery.isFetched || analyticsQuery.isError;
  useEffect(() => {
    if (analyticsSettled) setAnalyticsPainted(true);
  }, [analyticsSettled]);
  useEffect(() => {
    if (analyticsPainted) return;
    const id = window.setTimeout(() => setAnalyticsPainted(true), STUCK_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [analyticsPainted]);

  const data = analyticsQuery.data;
  const totalPages = useMemo(() => {
    if (!data) return 1;
    return Math.max(1, Math.ceil((data.eventsTotal ?? data.total) / data.perPage));
  }, [data]);

  const loadingValue = analyticsQuery.isLoading ? "…" : "—";

  const userOptions = useMemo(
    () => [
      { value: "", label: "Todos" },
      ...(usersQuery.data ?? []).map((u) => ({ value: u.id, label: u.name })),
    ],
    [usersQuery.data],
  );
  const toggleDepartment = (id: string) => {
    setDepartmentId(departmentId === id ? "" : id);
    setPage(1);
  };

  const departmentOptions = useMemo(
    () => [
      { value: "", label: "Todos" },
      ...(departmentsQuery.data ?? []).map((d) => ({
        value: d.id,
        label: d.name,
      })),
    ],
    [departmentsQuery.data],
  );

  const byTabulation = (data?.byTabulation ?? []).filter(
    (row) =>
      textMatchesQuery(row.path, search) ||
      textMatchesQuery(row.name, search) ||
      textMatchesQuery(row.departmentName, search),
  );
  const byUser = (data?.byUser ?? []).filter((row) => textMatchesQuery(row.name, search));
  const logItems = (data?.items ?? []).filter(
    (row) =>
      textMatchesQuery(row.actorName, search) ||
      textMatchesQuery(row.contactName, search) ||
      textMatchesQuery(row.tabulationPath, search) ||
      textMatchesQuery(row.departmentName, search),
  );

  const ids = reorderable ? order : [...TABULATION_WIDGET_IDS];

  function renderWidget(id: string) {
    if (id === "kpis") {
      return <TabulationKpiWidget data={data} loadingValue={loadingValue} />;
    }
    if (id === "top") {
      return (
        <TabulationTopWidget
          rows={byTabulation}
          departmentId={departmentId}
          onToggleDepartment={toggleDepartment}
        />
      );
    }
    if (id === "byUser") {
      return <TabulationByUserWidget rows={byUser} filtered={Boolean(actorUserId)} />;
    }
    if (id === "log") {
      return (
        <TabulationLogWidget
          data={data}
          items={logItems}
          page={page}
          totalPages={totalPages}
          isLoading={analyticsQuery.isLoading}
          onPage={setPage}
        />
      );
    }
    return null;
  }

  if (hideLocalFilters && !analyticsPainted) {
    return <AppLoading variant="inline" className="min-h-0 flex-1" timeoutMs={0} />;
  }

  // Nova interface, só na página de Configurações (o Dashboard tem o painel dele).
  if (d4 && !hideLocalFilters && !reorderable) {
    return (
      <TabulationsDashboardD4
        period={{ from: dateToIso(range.from), to: dateToIso(range.to) }}
        onPeriod={({ from, to }) => {
          setRange({ from: isoToDate(from), to: isoToDate(to) });
          setPage(1);
        }}
        users={userOptions}
        userId={actorUserId}
        onUser={(id) => {
          setActorUserId(id);
          setPage(1);
        }}
        departments={departmentOptions}
        departmentId={departmentId}
        onDepartment={(id) => {
          setDepartmentId(id);
          setPage(1);
        }}
        tabulations={tabulationOptions}
        tabulationIds={tabulationIds}
        onTabulations={setTabulationIds}
        tabulationsLoading={tabulationCatalogQuery.isLoading}
        tabulationsError={tabulationCatalogQuery.isError}
        onRetryTabulations={() => void tabulationCatalogQuery.refetch()}
        data={data}
        byTabulation={byTabulation}
        byUser={byUser}
        items={logItems}
        byUserEmptyText={tabulationByUserEmptyText(Boolean(actorUserId))}
        page={page}
        totalPages={totalPages}
        onPage={setPage}
        loading={analyticsQuery.isLoading}
        fetching={analyticsQuery.isFetching}
        error={analyticsQuery.isError ? (analyticsQuery.error as Error).message : null}
        onRefresh={() => void analyticsQuery.refetch()}
      />
    );
  }

  const compactGrid = (
    <div className="grid grid-cols-12 gap-2.5">
      {ids.map((id) => (
        <div
          key={id}
          className={cn(
            "min-w-0",
            id === "top" || id === "byUser" ? "col-span-12 lg:col-span-6" : "col-span-12",
          )}
        >
          {renderWidget(id)}
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      {!hideLocalFilters ? (
        <GlassCard className="relative z-30 flex min-w-0 flex-col gap-3 overflow-visible p-3.5 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="flex w-full min-w-0 flex-col gap-1 sm:min-w-[220px] sm:flex-1">
            <span className="text-[11px] font-medium text-muted-foreground">Período</span>
            {d4 ? (
              <D4Period
                className="d4-per-fill"
                value={{ from: dateToIso(range.from), to: dateToIso(range.to) }}
                onChange={({ from, to }) => {
                  setRange({ from: isoToDate(from), to: isoToDate(to) });
                  setPage(1);
                }}
              />
            ) : (
            <DateRangePicker
              className="w-full"
              value={range}
              onChange={(next) => {
                setRange(next);
                setPage(1);
              }}
            />
            )}
          </div>
          <div className="flex w-full min-w-0 flex-col gap-1 sm:min-w-[180px] sm:flex-1">
            <span className="text-[11px] font-medium text-muted-foreground">Usuário</span>
            <DropdownGlass
              options={userOptions}
              value={actorUserId}
              placeholder="Todos"
              searchable
              searchPlaceholder="Buscar usuário…"
              matchTriggerWidth
              triggerClassName="w-full min-w-0"
              onValueChange={(next) => {
                setActorUserId(next);
                setPage(1);
              }}
            />
          </div>
          <div className="flex w-full min-w-0 flex-col gap-1 sm:min-w-[180px] sm:flex-1">
            <span className="text-[11px] font-medium text-muted-foreground">Departamento</span>
            <DropdownGlass
              options={departmentOptions}
              value={departmentId}
              placeholder="Todos"
              searchable
              searchPlaceholder="Buscar departamento…"
              matchTriggerWidth
              triggerClassName="w-full min-w-0"
              onValueChange={(next) => {
                setDepartmentId(next);
                setPage(1);
              }}
            />
          </div>
          <div className="flex shrink-0 items-end">
            <button
              type="button"
              aria-expanded={tabFilterOpen}
              aria-label="Filtrar por tabulação"
              onClick={openTabFilter}
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold",
                tabulationIds.length
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-foreground",
              )}
            >
              <IconFilter size={16} stroke={2.2} />
              Tabulação
              {tabulationIds.length > 0 ? (
                <span className="tabular-nums">{tabulationIds.length}</span>
              ) : null}
            </button>
          </div>
          <ButtonGlass
            type="button"
            variant="glass"
            size="sm"
            className="w-full sm:ml-auto sm:w-auto"
            onClick={() => analyticsQuery.refetch()}
            disabled={analyticsQuery.isFetching}
          >
            {analyticsQuery.isFetching ? (
              <IconLoader2 size={14} className="animate-spin" />
            ) : (
              <IconRefresh size={14} />
            )}
            Atualizar
          </ButtonGlass>
        </GlassCard>
      ) : null}

      <FilterColumnsModal
        open={tabFilterOpen}
        onClose={() => setTabFilterOpen(false)}
        onClear={() => {
          cancelTabDraft();
          // Na D4 o vazio também vale na lista; na clássica só limpa o rascunho.
          if (liveTabFilter) changeTabDraft([]);
          else setTabDraftIds([]);
        }}
        onApply={() => {
          if (!liveTabFilter) {
            setTabulationIds(tabDraftIds);
            setPage(1);
          }
          setTabFilterOpen(false);
        }}
        count={tabDraftIds.length}
        clearDisabled={tabDraftIds.length === 0}
        title="Filtros"
        description="Selecione as tabulações"
        labelledBy="Filtro de tabulações"
        wide
      >
        <FilterCategoryColumn
          title="Tabulação"
          className="w-full max-w-none flex-1"
          count={tabDraftIds.length}
          onClear={() => changeTabDraft([])}
        >
          <input
            type="search"
            value={tabFilterQuery}
            onChange={(e) => setTabFilterQuery(e.target.value)}
            placeholder="Buscar tabulação…"
            className="mb-1 h-9 w-full rounded-full border border-border bg-card px-3 text-sm outline-none"
          />
          {tabulationCatalogQuery.isLoading ? (
            <p className="w-full px-1 py-1 text-sm text-muted-foreground">Carregando…</p>
          ) : tabulationCatalogQuery.isError ? (
            <p className="w-full px-1 py-1 text-sm text-destructive">Não foi possível carregar as tabulações.</p>
          ) : visibleTabulationOptions.length === 0 ? (
            <p className="w-full px-1 py-1 text-sm italic text-muted-foreground">Nenhuma tabulação.</p>
          ) : (
            <div className="flex w-full flex-wrap content-start gap-1.5">
              {visibleTabulationOptions.map((option) => {
                const selected = tabDraftIds.includes(option.id);
                if (liveTabFilter) {
                  return (
                    <FilterChip key={option.id} selected={selected} onClick={() => toggleTabulation(option.id)}>
                      {option.label}
                    </FilterChip>
                  );
                }
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTabulation(option.id)}
                    className={cn(
                      "inline-flex max-w-full items-center rounded-full border px-3 py-1.5 text-left text-sm font-semibold whitespace-normal",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          )}
        </FilterCategoryColumn>
      </FilterColumnsModal>

      {analyticsQuery.isError && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 font-body text-[12.5px] text-destructive">
          {(analyticsQuery.error as Error).message} — os números abaixo não refletem o período.
        </div>
      )}

      {reorderable ? (
        organizing ? (
          <SortableWidgetStack
            organizing
            droppableId="dashboard-tabulations"
            ids={ids}
            labels={TABULATION_WIDGET_LABELS}
            onReorder={reorder}
            onRemove={hide}
            render={renderWidget}
          />
        ) : (
          compactGrid
        )
      ) : (
        compactGrid
      )}
    </div>
  );
}

export { TABULATION_WIDGET_IDS };
export type { TabulationWidgetId };
