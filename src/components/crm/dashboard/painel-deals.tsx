"use client";

import { cloneElement, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  CalendarClock,
  CircleHelp,
  Handshake,
  ListTodo,
  Percent,
  Receipt,
  Trophy,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  IconAlertTriangle,
  IconBriefcase,
  IconCalendarPlus,
  IconCalendarTime,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconHourglass,
  IconInfoCircle,
  IconChartFunnel,
  IconChartLine,
  IconChartPie,
  IconCurrencyReal,
  IconPercentage,
  IconReceipt,
  IconTrophy,
} from "@tabler/icons-react";

import { KpiCard } from "@/components/crm/kpi-card";
import { D4Avatar, D4Kpi } from "@/components/crm/d4";
import {
  D4DashTable,
  D4HBars,
  D4TableToggle,
  useD4TableView,
} from "@/components/crm/dashboard/d4-dash-pieces";
import { D4ChartTooltip, D4_LINE_MARGIN, d4EndDot } from "@/components/crm/dashboard/d4-chart-parts";
import { dayLabelBR } from "@/features/dashboard-v2/outlier-axis";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { PipelineProgress } from "@/components/pipeline-progress";
import {
  LIST_CARD_HEAD_STATIC_CLASS,
  LIST_CARD_ROW_CLASS,
  LIST_CARD_STACK_CLASS,
  ListColumnLabel,
} from "@/components/crm/sortable-header";
import {
  InfoHint,
  PainelBlockError,
  PainelCard,
  PainelEmpty,
  PainelEmptyCard,
  PainelKpiSkeleton,
  PainelSkeleton,
} from "@/components/crm/dashboard/painel-block";
import {
  formatBRL,
  formatNumber,
  formatPct,
  textMatchesQuery,
} from "@/features/dashboard-v2/format";
import type {
  PainelAgentRow,
  PainelDealsResult,
  PainelDelta,
  PainelFunnelStage,
  PainelKpi,
} from "@/features/dashboard-v2/painel-api";
import { isInactiveAgent, visibleAgents } from "@/features/dashboard-v2/agents-view";
import { DASHBOARD_HELP_TEXT } from "@/features/dashboard-v2/help-texts";
import {
  funnelStageLookup,
  inflowRows,
  outflowRows,
  type FunnelFlowPipeline,
} from "@/features/dashboard-v2/funnel-flow";
import {
  DEAL_KPI_GRID_CLASS,
  EXCEPTIONS_GRID_CLASS,
  KPI_CONTAINER_CLASS,
} from "@/features/dashboard-v2/layout-classes";
import type { DealCoreWidgetId } from "@/features/dashboard-v2/use-negocios-grid";
import type { DashboardFiltersState } from "@/features/dashboard-v2/api";
import { dashboardFiltersToPipelineHref } from "@/features/dashboard-v2/dashboard-to-pipeline";
import type { FunnelCreatedSummary } from "@/features/dashboard-v2/components/funnel-pipeline-picker";
import { cn } from "@/lib/utils";
import { StageMetricCard } from "@/components/crm/dashboard/stage-metric-card";

function withFunnelCreated(
  picker: ReactNode,
  novos: { count: number; value: number } | undefined,
  today: boolean,
  hasFlow: boolean,
): ReactNode {
  if (!hasFlow || !novos || !isValidElement(picker)) return picker;
  const created: FunnelCreatedSummary = {
    count: novos.count,
    value: novos.value,
    today,
  };
  return cloneElement(picker as ReactElement<{ created?: FunnelCreatedSummary }>, { created });
}

function deltaHint(delta: PainelDelta | undefined, asOf?: string) {
  if (asOf) return asOf;
  if (!delta || delta.hidden) return undefined;
  const sign = delta.value > 0 ? "+" : "";
  return `${sign}${delta.value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

function kpiValue(kpi: PainelKpi, kind: "money" | "count" | "pct") {
  if (kpi.value == null) return "—";
  if (kind === "money") return formatBRL(kpi.value);
  if (kind === "pct") return formatPct(kpi.value);
  return formatNumber(kpi.value);
}

export function PainelDealWidget({
  id,
  data,
  search,
  period,
  pipelineId,
  pipelineIds,
  userIds,
  filters,
  funnelPicker,
  pipelines,
  hideInactiveAgents = false,
  onHideInactiveAgents,
  onRetry,
}: {
  id: DealCoreWidgetId | "stages";
  data: PainelDealsResult | undefined;
  search: string;
  period?: { from: string; to: string; label?: string };
  pipelineId?: string;
  pipelineIds?: string[];
  userIds?: string[];
  filters?: DashboardFiltersState;
  funnelPicker?: ReactNode;
  /** Funis em cache: nomeiam as etapas de origem/destino do fluxo do funil. */
  pipelines?: ReadonlyArray<FunnelFlowPipeline>;
  /** "Ganhos por agente": ocultar quem não tem atividade (preferência persistida). */
  hideInactiveAgents?: boolean;
  onHideInactiveAgents?: (next: boolean) => void;
  onRetry: (section: string) => void;
}) {
  if (!data) {
    if (id === "kpis") return <PainelKpiSkeleton />;
    return <PainelSkeleton className="min-h-48" />;
  }

  switch (id) {
    case "kpis":
      return <DealKpis block={data.kpis} onRetry={() => onRetry("kpis")} />;
    case "funnel":
      return (
        <DealFunnel
          block={data.funnel}
          kpis={data.kpis}
          search={search}
          period={period}
          pipelineId={pipelineId}
          pipelineIds={pipelineIds}
          filters={filters}
          funnelPicker={funnelPicker}
          pipelines={pipelines}
          onRetry={() => onRetry("funnel")}
        />
      );
    case "stages":
      return (
        <DealStageCards
          block={data.funnel}
          search={search}
          userIds={userIds}
          onRetry={() => onRetry("funnel")}
        />
      );
    case "evolution":
      return (
        <DealEvolution
          block={data.evolution}
          period={period}
          onRetry={() => onRetry("evolution")}
        />
      );
    case "agents":
      return (
        <DealAgents
          block={data.agents}
          search={search}
          userIds={userIds}
          hideInactive={hideInactiveAgents}
          onHideInactive={onHideInactiveAgents}
          onRetry={() => onRetry("agents")}
        />
      );
    case "sources":
      return <DealSources block={data.sources} search={search} onRetry={() => onRetry("sources")} />;
    case "exceptions":
      return (
        <DealExceptions block={data.exceptions} onRetry={() => onRetry("exceptions")} />
      );
    case "usage":
      return null;
  }
}

function DealKpis({
  block,
  onRetry,
}: {
  block: PainelDealsResult["kpis"];
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const k = block.data;
  if (d4) {
    // Protótipo d4-dash.js `wKpis()`: "Indicadores" e os 5 cartões numa linha.
    const pct = (d?: PainelDelta) => (!d || d.hidden ? undefined : d.value);
    return (
      <section className="d4-dz-kpis" aria-labelledby="d4-dz-kpis-t">
        <h2 className="d4-dz-kpis-title" id="d4-dz-kpis-t">Indicadores</h2>
        <div className="d4-dz-kpi-grid">
          <D4Kpi icon={<IconCurrencyReal />} label="Receita ganha" value={kpiValue(k.receitaGanha, "money")} delta={pct(k.receitaGanha.delta)} />
          <D4Kpi icon={<IconTrophy />} label="Negócios ganhos" value={kpiValue(k.negociosGanhos, "count")} delta={pct(k.negociosGanhos.delta)} />
          <D4Kpi icon={<IconReceipt />} label="Ticket médio" value={kpiValue(k.ticketMedio, "money")} delta={pct(k.ticketMedio.delta)} />
          <D4Kpi icon={<IconPercentage />} label="Taxa de conversão" value={kpiValue(k.taxaConversao, "pct")} delta={pct(k.taxaConversao.delta)} />
          <D4Kpi icon={<IconBriefcase />} label="Valor em aberto" value={kpiValue(k.valorEmAberto, "money")} badge="hoje" />
        </div>
      </section>
    );
  }
  return (
    <div className={KPI_CONTAINER_CLASS}>
    <div className={DEAL_KPI_GRID_CLASS}>
      <KpiCard
        icon={<Banknote className="size-5" />}
        label="Receita ganha"
        value={kpiValue(k.receitaGanha, "money")}
        hint={deltaHint(k.receitaGanha.delta)}
        tone="success"
      />
      <KpiCard
        icon={<Trophy className="size-5" />}
        label="Negócios ganhos"
        value={kpiValue(k.negociosGanhos, "count")}
        hint={deltaHint(k.negociosGanhos.delta)}
        tone="brand"
      />
      <KpiCard
        icon={<Receipt className="size-5" />}
        label="Ticket médio"
        value={kpiValue(k.ticketMedio, "money")}
        hint={deltaHint(k.ticketMedio.delta)}
        tone="violet"
      />
      <KpiCard
        icon={<Percent className="size-5" />}
        label="Taxa de conversão"
        value={kpiValue(k.taxaConversao, "pct")}
        hint={deltaHint(k.taxaConversao.delta)}
        tone="orange"
      />
      <KpiCard
        icon={<Handshake className="size-5" />}
        label="Valor em aberto"
        value={kpiValue(k.valorEmAberto, "money")}
        badge="hoje"
        tone="neutral"
      />
    </div>
    </div>
  );
}

function DealFunnel({
  block,
  kpis,
  search,
  period,
  pipelineId,
  pipelineIds,
  filters,
  funnelPicker,
  pipelines,
  onRetry,
}: {
  block: PainelDealsResult["funnel"];
  kpis: PainelDealsResult["kpis"];
  search: string;
  period?: { from: string; to: string; label?: string };
  pipelineId?: string;
  pipelineIds?: string[];
  filters?: DashboardFiltersState;
  funnelPicker?: ReactNode;
  pipelines?: ReadonlyArray<FunnelFlowPipeline>;
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const funnel = block.data;
  const stages = funnel.stages.filter((s) => textMatchesQuery(s.name, search));
  const single = pipelineIds?.length === 1 ? pipelineIds[0] : pipelineId;
  const pipelineFilters = filters ?? {
    stageIds: [],
    tagIds: [],
    ownerIds: [],
    sources: [],
  };
  const pipelineHref = dashboardFiltersToPipelineHref({
    filters: pipelineFilters,
    pipelineRef: single,
  });
  // D4: sem o dado, "—"; 0 só quando o servidor respondeu 0.
  const noData = d4 ? null : 0;
  const wonCount = kpis.ok ? (kpis.data.negociosGanhos.value ?? noData) : noData;
  const wonValue = kpis.ok ? (kpis.data.receitaGanha.value ?? noData) : noData;
  const lostStage = funnel.lostStage;
  // Coluna Perdido do Kanban, quando a etapa vem no payload do funil.
  const lostStageId = single
    ? funnel.stages.find((s) => /^perdid/.test(s.name.trim().toLowerCase()))?.id
    : undefined;
  const stageHref = (stageId: string) =>
    dashboardFiltersToPipelineHref({
      filters: pipelineFilters,
      pipelineRef: single,
      stageId,
    });

  // Fluxo por etapa (backend novo): rótulos de origem/destino resolvidos aqui.
  const lookup = funnelStageLookup(funnel.stages, pipelines);
  const currentPipelineIds = pipelineIds?.length ? pipelineIds : pipelineId ? [pipelineId] : [];
  const sidebar = withFunnelCreated(
    funnelPicker,
    funnel.novos,
    period?.label === "Hoje",
    // D4 (protótipo): os criados ficam sempre embaixo da lista de funis.
    d4 || funnel.stages.some((stage) => stage.exited != null),
  );

  if (funnel.empty) {
    return (
      <PainelCard
        icon={IconChartFunnel}
        title="Funil e progresso"
        subtitle="Estoque aberto, entradas e perdas por etapa"
        action={
          <Link
            href={pipelineHref}
            className="text-[11px] font-semibold text-primary hover:underline"
          >
            Pipeline
          </Link>
        }
      >
        {d4 ? (
          <div className="d4-fn">
            {sidebar}
            <PainelEmpty
              embedded
              title="Este funil não tem etapas"
              description="Cadastre etapas no pipeline ou escolha outro funil."
            />
          </div>
        ) : (
        <div className={sidebar ? "flex min-h-0 items-stretch max-md:flex-col" : undefined}>
          {sidebar ? (
            <aside className="w-[196px] shrink-0 border-r border-border py-2 max-md:w-full max-md:border-b max-md:border-r-0">
              {sidebar}
            </aside>
          ) : null}
          <div className="min-w-0 flex-1">
            <PainelEmpty
              embedded
              title="Este funil não tem etapas"
              description="Cadastre etapas no pipeline ou escolha outro funil."
            />
          </div>
        </div>
        )}
      </PainelCard>
    );
  }

  return (
    <PipelineProgress
      stages={stages.map((stage) => ({
        id: stage.id,
        name: stage.name,
        color: stage.color,
        count: stage.count,
        value: stage.value,
        entered: stage.entered ?? stage.count,
        lost: stage.lost ?? 0,
        passThrough: stage.passThrough,
        href: stageHref(stage.id),
        ...(stage.exited != null
          ? {
              exited: stage.exited,
              inflow: inflowRows(stage.inflow ?? [], lookup, currentPipelineIds),
              outflow: outflowRows(stage.outflow ?? [], lookup, currentPipelineIds),
            }
          : null),
      }))}
      summary={{
        wonCount,
        wonValue,
        lostCount: lostStage?.count ?? noData,
        lostValue: lostStage?.value ?? noData,
        lostIsStock: lostStage != null,
        lostSentInPeriod: lostStage?.sentInPeriod,
        href: pipelineHref,
        lostHref: lostStage && lostStageId ? stageHref(lostStageId) : undefined,
      }}
      pipelineHref={pipelineHref}
      period={period}
      novos={funnel.novos}
      sidebar={sidebar}
    />
  );
}

export function DealStageWidget({
  stage,
  search,
  userIds,
}: {
  stage: PainelFunnelStage;
  search: string;
  userIds?: string[];
}) {
  const users = (stage.byUser ?? []).filter((u) => {
    if (userIds?.length && !userIds.includes(u.id)) return false;
    return textMatchesQuery(u.name, search);
  });
  return <StageMetricCard stage={stage} users={users} />;
}

function DealStageCards({
  block,
  search,
  userIds,
  onRetry,
}: {
  block: PainelDealsResult["funnel"];
  search: string;
  userIds?: string[];
  onRetry: () => void;
}) {
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const stages = block.data.stages.filter((s) => textMatchesQuery(s.name, search));
  if (stages.length === 0) {
    return (
      <PainelCard title="Etapas" subtitle="Leads e valor por responsável">
        <PainelEmpty embedded title="Não há etapas neste funil" description="Cadastre etapas ou selecione outro funil." />
      </PainelCard>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {stages.map((stage) => (
        <div key={stage.id} className="min-w-[240px] max-w-full flex-1 basis-[calc(33.333%-7px)]">
          <DealStageWidget stage={stage} search={search} userIds={userIds} />
        </div>
      ))}
    </div>
  );
}

/** Largura máxima da barra: com 1 dia ela ocupava ~60% do card. */
export const EVOLUTION_MAX_BAR_SIZE = 48;
/** Abaixo disto a série ainda está se formando (aviso + barras). */
export const EVOLUTION_FORMING_MIN_DAYS = 3;
const DAY_MS = 86_400_000;

/**
 * "Série em formação — N dia(s) gravado(s)" quando há menos de 3 dias gravados
 * e o período pede mais dias do que isso (no "Hoje", 1 dia é a série inteira).
 */
export function evolutionFormingText(
  recordedDays: number,
  period?: { from: string; to: string },
): string | null {
  if (recordedDays <= 0 || recordedDays >= EVOLUTION_FORMING_MIN_DAYS) return null;
  if (period) {
    const span = Date.parse(period.to) - Date.parse(period.from);
    if (Number.isFinite(span) && Math.max(1, Math.round(span / DAY_MS)) <= recordedDays) {
      return null;
    }
  }
  const days = recordedDays === 1 ? "1 dia gravado" : `${recordedDays} dias gravados`;
  return `Série em formação — ${days}`;
}

function DealEvolution({
  block,
  period,
  onRetry,
}: {
  block: PainelDealsResult["evolution"];
  period?: { from: string; to: string; label?: string };
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  const [table, setTable] = useD4TableView();
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const evo = block.data;

  if (!evo.available) {
    const beyond = evo.reason === "beyond_retention";
    return (
      <PainelCard icon={IconChartLine} title="Evolução diária" subtitle="Negócios abertos por etapa">
        <PainelEmpty
          embedded
          title={
            beyond
              ? "Período além da retenção"
              : "Histórico ainda não gravado"
          }
          description={
            beyond
              ? `Snapshots são guardados por ${evo.retentionDays} dias${evo.retainedFrom ? ` (desde ${evo.retainedFrom})` : ""}. Escolha um período mais recente.`
              : "Começamos a gravar o estoque diário agora. Não dá para reconstruir o passado — volte amanhã para ver a série."
          }
        />
      </PainelCard>
    );
  }

  const chartData = evo.points.map((p) => ({
    date: d4 ? dayLabelBR(p.date) : p.date.slice(5),
    incomplete: p.incomplete,
    ...p.byStage,
  }));
  // D4 (protótipo wEvolution): até 7 dias = barras empilhadas; acima, área empilhada.
  // Clássico: área com 1–2 pontos quase não aparece, então poucos dias gravados = barras.
  const useBars = d4 ? evo.points.length <= 7 : evo.useBars || evo.points.length < EVOLUTION_FORMING_MIN_DAYS;
  const forming = evolutionFormingText(evo.points.length, period);
  const chart = (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        {useBars ? (
          <BarChart
            data={chartData}
            barGap={2}
            barCategoryGap="30%"
            maxBarSize={EVOLUTION_MAX_BAR_SIZE}
          >
            <CartesianGrid strokeDasharray={d4 ? undefined : "3 3"} stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} width={32} />
            {d4 ? <D4ChartTooltip bars total /> : <Tooltip />}
            {evo.stages.map((s, i) => (
              <Bar
                key={s.id}
                dataKey={s.id}
                name={s.name}
                stackId="a"
                fill={s.color}
                radius={i === evo.stages.length - 1 ? [4, 4, 0, 0] : 0}
              >
                {chartData.map((d) => (
                  <Cell
                    key={`${s.id}-${d.date}`}
                    fill={s.color}
                    fillOpacity={d.incomplete ? 0.45 : 1}
                  />
                ))}
              </Bar>
            ))}
          </BarChart>
        ) : (
          <AreaChart data={chartData} margin={d4 ? D4_LINE_MARGIN : undefined}>
            <CartesianGrid strokeDasharray={d4 ? undefined : "3 3"} stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} width={32} />
            {d4 ? <D4ChartTooltip total /> : <Tooltip />}
            {evo.stages.map((s) => (
              <Area
                key={s.id}
                type={d4 ? "linear" : "monotone"}
                dataKey={s.id}
                name={s.name}
                stackId="a"
                stroke={s.color}
                fill={s.color}
                fillOpacity={d4 ? 0.22 : 0.55}
                strokeWidth={d4 ? 2 : undefined}
                dot={d4 ? d4EndDot(evo.points.map((p) => p.byStage[s.id] ?? 0), s.color) : false}
                strokeDasharray={undefined}
              />
            ))}
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );

  if (d4) {
    // Protótipo `wEvolution()`: gráfico, resumo por etapa (hoje e variação
    // no período, da própria série) e avisos; Tabela troca o gráfico.
    const first = evo.points[0]?.byStage ?? {};
    const last = evo.points[evo.points.length - 1]?.byStage ?? {};
    const sumOf = (by: Record<string, number>) =>
      evo.stages.reduce((acc, st) => acc + (by[st.id] ?? 0), 0);
    const diff = (d: number) =>
      d === 0 ? (
        <span className="d4-meta">sem variação</span>
      ) : (
        <span className="d4-dz-evo-d" data-dir={d > 0 ? "up" : "down"}>
          {`${d > 0 ? "+" : "−"}${formatNumber(Math.abs(d))}`}
        </span>
      );
    return (
      <PainelCard
        icon={IconChartLine}
        title="Evolução diária"
        subtitle={
          useBars
            ? "Barras empilhadas · estoque aberto por etapa"
            : "Área empilhada · estoque aberto por etapa"
        }
        action={
          <>
            {evo.reason === "beyond_retention" ? (
              <span className="d4-meta">Retenção {evo.retentionDays}d</span>
            ) : null}
            <D4TableToggle on={table} onToggle={() => setTable((v) => !v)} title="Evolução diária" />
          </>
        }
      >
        <div className="d4-dz-body">
          {table ? (
            <D4DashTable
              label="Estoque aberto por etapa, por dia"
              columns={[{ label: "Dia" }, ...evo.stages.map((st) => ({ label: st.name, num: true }))]}
              rows={evo.points.map((p) => ({
                key: p.date,
                cells: [dayLabelBR(p.date), ...evo.stages.map((st) => formatNumber(p.byStage[st.id] ?? 0))],
              }))}
            />
          ) : (
            <>
              {chart}
              <dl className="d4-dz-evo-sum" aria-label="Estoque por etapa: hoje e variação no período">
                {evo.stages.map((st) => (
                  <div key={st.id}>
                    <dt>
                      <span className="d4-dz-evo-sw" style={{ background: st.color }} aria-hidden="true" />
                      {st.name}
                    </dt>
                    <dd>
                      <strong>{formatNumber(last[st.id] ?? 0)}</strong>
                      {diff((last[st.id] ?? 0) - (first[st.id] ?? 0))}
                    </dd>
                  </div>
                ))}
                <div className="d4-dz-evo-tot">
                  <dt>Total em aberto</dt>
                  <dd>
                    <strong>{formatNumber(sumOf(last))}</strong>
                    {diff(sumOf(last) - sumOf(first))}
                  </dd>
                </div>
              </dl>
            </>
          )}
          {forming ? (
            <p data-evolution-forming="" className="d4-dz-note">
              <IconInfoCircle aria-hidden="true" />
              <span>{forming}</span>
            </p>
          ) : null}
          {evo.incompleteLast ? (
            <p className="d4-dz-note">
              <IconInfoCircle aria-hidden="true" />
              <span>O último ponto (hoje) está incompleto.</span>
            </p>
          ) : null}
        </div>
      </PainelCard>
    );
  }

  return (
    <PainelCard
      icon={IconChartLine}
      title="Evolução diária"
      subtitle={
        useBars
          ? "Barras empilhadas · estoque aberto por etapa"
          : "Área empilhada · estoque aberto por etapa"
      }
      action={
        evo.reason === "beyond_retention" ? (
          <span className="text-xs text-muted-foreground">
            Retenção {evo.retentionDays}d
          </span>
        ) : null
      }
    >
      {chart}
      {forming ? (
        <p data-evolution-forming="" className="mt-2 text-xs text-muted-foreground">
          {forming}
        </p>
      ) : null}
      {evo.incompleteLast ? (
        <p className="mt-2 text-xs text-muted-foreground">
          O último ponto (hoje) está incompleto.
        </p>
      ) : null}
    </PainelCard>
  );
}

function DealAgents({
  block,
  search,
  userIds,
  hideInactive,
  onHideInactive,
  onRetry,
}: {
  block: PainelDealsResult["agents"];
  search: string;
  userIds?: string[];
  hideInactive: boolean;
  onHideInactive?: (next: boolean) => void;
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  const [agentSort, setAgentSort] = useState<{ col: number; dir: "asc" | "desc" } | null>(null);
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const scoped = block.data.filter((r) => {
    if (userIds?.length && !userIds.includes(r.id)) return false;
    return textMatchesQuery(r.name, search);
  });
  const inactiveCount = scoped.filter(isInactiveAgent).length;
  const visible = visibleAgents(scoped, hideInactive);
  // D4 (protótipo `table(..., {sortable})`): ordem escolhida pelo cabeçalho; sem escolha, a da API.
  const keyOf = (r: PainelAgentRow, col: number) =>
    [r.name, r.wonValue, r.wonCount, r.conversion, r.ticket, r.openToday][col];
  const rows =
    d4 && agentSort
      ? [...visible].sort((a, b) => {
          const x = keyOf(a, agentSort.col);
          const y = keyOf(b, agentSort.col);
          const c = typeof x === "string" ? x.localeCompare(String(y), "pt-BR") : Number(x) - Number(y);
          return agentSort.dir === "asc" ? c : -c;
        })
      : visible;
  const sortOf = (col: number) => ({
    dir: agentSort?.col === col ? agentSort.dir : null,
    onSort: () =>
      setAgentSort((cur) =>
        cur?.col === col ? { col, dir: cur.dir === "asc" ? "desc" : "asc" } : { col, dir: col === 0 ? "asc" : "desc" },
      ),
  });
  if (scoped.length === 0) {
    return (
      <PainelEmptyCard
        title="Ganhos por agente"
        message="Nenhum agente no recorte. Amplie o período."
      />
    );
  }
  const toggle =
    onHideInactive && (inactiveCount > 0 || hideInactive) ? (
      d4 ? (
        <button
          type="button"
          className="d4-btn"
          data-variant="ghost"
          aria-pressed={hideInactive}
          onClick={() => onHideInactive(!hideInactive)}
        >
          {hideInactive ? <IconEye aria-hidden="true" /> : <IconEyeOff aria-hidden="true" />}
          <span>
            {hideInactive ? "Mostrar" : "Ocultar"} sem atividade ({inactiveCount})
          </span>
        </button>
      ) : (
      <button
        type="button"
        aria-pressed={hideInactive}
        onClick={() => onHideInactive(!hideInactive)}
        className="rounded-xl border border-border bg-card px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:text-primary"
      >
        {hideInactive ? "Mostrar" : "Ocultar"} sem atividade ({inactiveCount})
      </button>
      )
    ) : undefined;
  if (rows.length === 0) {
    // Todos ocultos por "sem atividade": uma linha, com o botão para mostrar.
    return (
      <PainelEmptyCard
        title="Ganhos por agente"
        message="Nenhum agente com atividade"
        action={toggle}
      />
    );
  }
  if (d4) {
    // Protótipo `wAgents()`: tabela com avatar e números à direita.
    return (
      <PainelCard
        icon={IconTrophy}
        title="Ganhos por agente"
        subtitle="Ordenado por receita ganha · em empate, por negócios em aberto"
        wrapAction
        action={toggle}
      >
        <D4DashTable
          label="Ganhos por agente"
          columns={[
            { label: "Agente", sort: sortOf(0) },
            { label: "Receita ganha", num: true, sort: sortOf(1) },
            { label: "Ganhos", num: true, sort: sortOf(2) },
            { label: "Conversão", num: true, sort: sortOf(3) },
            { label: "Ticket médio", num: true, sort: sortOf(4) },
            {
              label: (
                <span className="d4-dz-th-help">
                  Em aberto
                  <InfoHint text={DASHBOARD_HELP_TEXT.agentsOpenToday} />
                </span>
              ),
              name: "Em aberto",
              num: true,
              sort: sortOf(5),
            },
          ]}
          rows={rows.map((row) => ({
            key: row.id,
            muted: isInactiveAgent(row),
            cells: [
              <span key="who" className="d4-dz-who" data-agent-inactive={isInactiveAgent(row) ? "true" : undefined}>
                <D4Avatar name={row.name} size="sm" srLabel={false} />
                <span>{row.name}</span>
              </span>,
              row.wonValue ? formatBRL(row.wonValue) : "—",
              formatNumber(row.wonCount),
              row.wonCount ? formatPct(row.conversion) : "—",
              row.ticket ? formatBRL(row.ticket) : "—",
              formatNumber(row.openToday),
            ],
          }))}
        />
      </PainelCard>
    );
  }
  return (
    <PainelCard
      icon={IconTrophy}
      title="Ganhos por agente"
      subtitle="Ordenado por receita ganha · em empate, por negócios em aberto"
      wrapAction
      action={toggle}
    >
      <div className={LIST_CARD_HEAD_STATIC_CLASS + " grid-cols-[minmax(0,1.4fr)_repeat(5,minmax(0,1fr))]"}>
        <ListColumnLabel>Agente</ListColumnLabel>
        <ListColumnLabel align="right">Receita ganha</ListColumnLabel>
        <ListColumnLabel align="right">Ganhos</ListColumnLabel>
        <ListColumnLabel align="right">Conversão</ListColumnLabel>
        <ListColumnLabel align="right">Ticket médio</ListColumnLabel>
        <ListColumnLabel align="right" className="gap-1">
          Em aberto
          <InfoHint text={DASHBOARD_HELP_TEXT.agentsOpenToday} />
        </ListColumnLabel>
      </div>
      <ul className={cn(LIST_CARD_STACK_CLASS, "mt-2 max-h-[320px] overflow-y-auto pr-1")}>
        {rows.map((row) => (
          <AgentRow key={row.id} row={row} />
        ))}
      </ul>
    </PainelCard>
  );
}

function AgentRow({ row }: { row: PainelAgentRow }) {
  const inactive = isInactiveAgent(row);
  return (
    <li
      data-agent-inactive={inactive ? "true" : undefined}
      className={cn(
        LIST_CARD_ROW_CLASS,
        "grid grid-cols-1 items-center gap-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(5,minmax(0,1fr))] lg:gap-4",
        inactive && "text-muted-foreground",
      )}
    >
      <span className="truncate font-semibold" title={row.name}>
        {row.name}
      </span>
      <span className="text-sm tabular-nums lg:text-right">{formatBRL(row.wonValue)}</span>
      <span className="text-sm tabular-nums lg:text-right">{formatNumber(row.wonCount)}</span>
      <span className="text-sm tabular-nums lg:text-right">{formatPct(row.conversion)}</span>
      <span className="text-sm tabular-nums lg:text-right">{formatBRL(row.ticket)}</span>
      <span className="text-sm tabular-nums lg:text-right">{formatNumber(row.openToday)}</span>
    </li>
  );
}

function DealSources({
  block,
  search,
  onRetry,
}: {
  block: PainelDealsResult["sources"];
  search: string;
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  const [table, setTable] = useD4TableView();
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const rows = block.data.filter((r) => textMatchesQuery(r.label, search));
  const max = Math.max(1, ...rows.map((r) => r.wonValue));
  if (rows.length === 0) {
    return (
      <PainelEmptyCard title="Origem" message="Nenhum ganho com origem neste recorte." />
    );
  }
  if (d4) {
    // Protótipo `wSources()`: barras grossas e Tabela no cabeçalho.
    return (
      <PainelCard
        icon={IconChartPie}
        title="Origem"
        subtitle="Ganhos e receita · máximo 8 + Outras"
        action={<D4TableToggle on={table} onToggle={() => setTable((v) => !v)} title="Origem" />}
      >
        {table ? (
          <D4DashTable
            label="Ganhos e receita por origem"
            columns={[{ label: "Origem" }, { label: "Ganhos", num: true }, { label: "Receita ganha", num: true }]}
            rows={rows.map((row) => ({
              key: row.key,
              cells: [row.label, formatNumber(row.wonCount), formatBRL(row.wonValue)],
            }))}
          />
        ) : (
          <D4HBars
            label="Ganhos e receita por origem"
            thick
            rows={rows.map((row) => ({
              id: row.key,
              label: row.label,
              pct: Math.max(2, (row.wonValue / max) * 100),
              text: `${formatNumber(row.wonCount)} · ${formatBRL(row.wonValue)}`,
            }))}
          />
        )}
      </PainelCard>
    );
  }
  return (
    <PainelCard icon={IconChartPie} title="Origem" subtitle="Ganhos e receita · máximo 8 + Outras">
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.key}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold">{row.label}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatNumber(row.wonCount)} · {formatBRL(row.wonValue)}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.max(4, (row.wonValue / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </PainelCard>
  );
}

const EXCEPTION_COPY: Record<
  "no_task" | "stalled" | "overdue" | "empty_value",
  { label: string; icon: React.ReactNode }
> = {
  no_task: { label: "Sem próxima tarefa", icon: <ListTodo className="size-5" /> },
  stalled: { label: "Parados há mais de N dias", icon: <AlertTriangle className="size-5" /> },
  overdue: { label: "Fechamento previsto vencido", icon: <CalendarClock className="size-5" /> },
  empty_value: { label: "Sem valor preenchido", icon: <CircleHelp className="size-5" /> },
};

const D4_EXCEPTION_ICON = {
  no_task: IconCalendarPlus,
  stalled: IconHourglass,
  overdue: IconCalendarTime,
  empty_value: IconCurrencyReal,
} as const;

function DealExceptions({
  block,
  onRetry,
}: {
  block: PainelDealsResult["exceptions"];
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  if (!block.ok) {
    return (
      <PainelCard icon={IconAlertTriangle} title="Exceções" subtitle="Clique para abrir a lista filtrada">
        <PainelBlockError message={block.error} onRetry={onRetry} />
      </PainelCard>
    );
  }
  if (d4) {
    // Protótipo `exc()`: quadro com ícone, número, rótulo e seta.
    return (
      <PainelCard icon={IconAlertTriangle} title="Exceções" subtitle="Clique para abrir a lista filtrada">
        <div className="d4-dz-exc">
          {block.data.map((row) => {
            const Icon = D4_EXCEPTION_ICON[row.key];
            const label =
              row.key === "stalled"
                ? `Parados há mais de ${row.stalledDays ?? 7} dias`
                : EXCEPTION_COPY[row.key].label;
            return (
              <Link
                key={row.key}
                href={row.href}
                data-painel-exception={row.key}
                className="d4-dz-exc-i"
                data-tone={row.count > 0 ? "warning" : undefined}
              >
                <span className="d4-dz-exc-ic" aria-hidden="true">
                  <Icon />
                </span>
                <span className="d4-dz-exc-v">{formatNumber(row.count)}</span>
                <span className="d4-dz-exc-l">{label}</span>
                <IconChevronRight className="d4-dz-exc-go" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </PainelCard>
    );
  }
  return (
    <PainelCard icon={IconAlertTriangle} title="Exceções" subtitle="Clique para abrir a lista filtrada">
      <div className={KPI_CONTAINER_CLASS}>
      <div className={cn(EXCEPTIONS_GRID_CLASS, "gap-3")}>
        {block.data.map((row) => {
          const copy = EXCEPTION_COPY[row.key];
          const label =
            row.key === "stalled"
              ? `Parados há mais de ${row.stalledDays ?? 7} dias`
              : copy.label;
          return (
            <Link
              key={row.key}
              href={row.href}
              data-painel-exception={row.key}
              className="block min-w-0 rounded-xl outline-none ring-primary focus-visible:ring-2"
            >
              <KpiCard
                icon={copy.icon}
                label={label}
                value={formatNumber(row.count)}
                tone={row.count > 0 ? "warning" : "neutral"}
                compact
                className="h-full min-w-0 cursor-pointer hover:border-primary/30 hover:bg-secondary/50"
              />
            </Link>
          );
        })}
      </div>
      </div>
    </PainelCard>
  );
}
