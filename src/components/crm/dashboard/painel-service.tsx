"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Hourglass,
  Inbox,
  MessageCircle,
  MessageSquare,
  Timer,
  UserMinus,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  IconAlarm,
  IconAlertTriangle,
  IconBuilding,
  IconCalendar,
  IconChartBar,
  IconChevronRight,
  IconCircleCheck,
  IconClock,
  IconHeadset,
  IconHourglass,
  IconMessage2,
  IconMessageCircle,
  IconMessages,
  IconPlug,
  IconUserPlus,
  IconUsers,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4Avatar, D4Kpi } from "@/components/crm/d4";
import {
  D4DashHelp,
  D4DashLegend,
  D4DashNote,
  D4DashSection,
  D4DashTable,
  D4HBars,
  D4TableToggle,
  useD4TableView,
} from "@/components/crm/dashboard/d4-dash-pieces";
import {
  D4ChartTooltip,
  D4_END_LABEL_MARGIN,
  D4_LINE_MARGIN,
  D4_LINE_PLOT_H,
  d4EndDot,
  d4EndLabelsFit,
} from "@/components/crm/dashboard/d4-chart-parts";
import { HeatmapGrid } from "@/components/crm/heatmap-grid";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { KpiCard } from "@/components/crm/kpi-card";
import {
  LIST_CARD_HEAD_STATIC_CLASS,
  LIST_CARD_ROW_CLASS,
  LIST_CARD_STACK_CLASS,
  ListColumnLabel,
  SortableHeader,
} from "@/components/crm/sortable-header";
import { RankBarList } from "@/components/crm/dashboard/rank-bar-list";
import {
  InfoHint,
  PainelAgoraSkeleton,
  PainelBlockError,
  PainelCard,
  PainelEmpty,
  PainelSkeleton,
} from "@/components/crm/dashboard/painel-block";
import {
  formatDurationMs,
  formatNumber,
  textMatchesQuery,
} from "@/features/dashboard-v2/format";
import { DASHBOARD_HELP_TEXT } from "@/features/dashboard-v2/help-texts";
import { analyzeOutliers, dayLabelBR, outlierNote } from "@/features/dashboard-v2/outlier-axis";
import { withClock, type DashboardClock } from "@/features/dashboard-v2/clock-label";
import {
  AGORA_GRID_CLASS,
  AGORA_WAIT_CLASS,
  EXCEPTIONS_GRID_CLASS,
  KPI_CONTAINER_CLASS,
  PERIOD_KPI_GRID_CLASS,
} from "@/features/dashboard-v2/layout-classes";
import {
  isBlockPending as blockPending,
  isBlockUnavailable,
} from "@/features/dashboard-v2/service-availability";
import type {
  PainelAgora,
  PainelAttendantRow,
  PainelBlock,
  PainelConnectionBlock,
  PainelDelta,
  PainelDeptTableRow,
  PainelSeriesMeta,
  PainelServiceResult,
  PainelTimeStat,
  PainelVolume,
} from "@/features/dashboard-v2/painel-api";
import type { TeamWidgetId } from "@/components/crm/dashboard/painel-team";
import type { ServiceWidgetId } from "@/features/dashboard-v2/use-dashboard-widget-order";
import { cn } from "@/lib/utils";

/** Pares 2-col: um skeleton enquanto os dois lados carregam; sem esticar card vazio. */
function ServicePair({
  pending,
  empty,
  emptyTitle,
  solo,
  children,
}: {
  pending?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  /** Um dos lados está indisponível: o outro ocupa a linha inteira. */
  solo?: boolean;
  children: ReactNode;
}) {
  const d4 = useUiD4Active();
  if (pending) return <PainelSkeleton className="min-h-[72px]" />;
  if (empty) {
    return (
      <PainelCard>
        <PainelEmpty embedded title={emptyTitle ?? "Não há dados no período"} />
      </PainelCard>
    );
  }
  if (d4) {
    // Protótipo `.dz-pair`: dois cards lado a lado, 20 px entre eles.
    return (
      <div className="d4-dz-pair" data-solo={solo ? "" : undefined}>
        {children}
      </div>
    );
  }
  return (
    <div
      className={cn(
        "grid grid-cols-1 items-start gap-1.5",
        !solo && "lg:grid-cols-2",
      )}
    >
      {children}
    </div>
  );
}

/** Variação em % para o `D4Kpi` (sem variação quando a API a esconde). */
function deltaPct(delta: PainelDelta | undefined) {
  return !delta || delta.hidden ? undefined : delta.value;
}

function deltaHint(delta: PainelDelta | undefined) {
  if (!delta || delta.hidden) return undefined;
  const sign = delta.value > 0 ? "+" : "";
  return `${sign}${delta.value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

function formatAsOf(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function PainelAgoraWidget({
  data,
  error,
  clock,
  onRetry,
}: {
  data: PainelAgora | undefined;
  error: unknown;
  /** Relógio global: "Maior espera atual" muda com ele. */
  clock: DashboardClock;
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  if (error && !data) {
    const message = error instanceof Error ? error.message : "Erro ao carregar Agora.";
    return <PainelBlockError message={message} onRetry={onRetry} />;
  }
  if (!data) return <PainelAgoraSkeleton />;

  const wait = data.longestWait;
  if (d4) {
    // Protótipo `wAgora()`: seção sem moldura, 3 indicadores e a maior espera.
    return (
      <D4DashSection
        id="agora"
        title="Agora"
        subtitle={withClock(`agora · atualizado às ${formatAsOf(data.asOf)}`, clock)}
      >
        <div className="d4-dz-kpi-grid" data-cols="3">
          <D4Kpi
            icon={<IconHourglass />}
            label="Aguardando resposta"
            help={<D4DashHelp text={DASHBOARD_HELP_TEXT.serviceAgora} />}
            value={formatNumber(data.awaitingReply)}
          />
          <D4Kpi icon={<IconHeadset />} label="Em atendimento" value={formatNumber(data.inService)} />
          <D4Kpi
            icon={<IconUsers />}
            label="Atendentes disponíveis"
            value={`${data.agents.online}/${data.agents.total}`}
            hint="online / total"
          />
        </div>
        <div className="d4-dz-wait" data-agora-wait data-over={wait.overSla ? "true" : undefined}>
          <span className="d4-dz-stat-l">Maior espera atual</span>
          <strong className="d4-dz-wait-v">{wait.ms > 0 ? formatDurationMs(wait.ms) : "—"}</strong>
          <span
            className="d4-meta"
            title={`${wait.contactName ?? "Ninguém aguardando"}${wait.agentName ? ` · ${wait.agentName}` : ""}`}
          >
            {wait.contactName ?? "Ninguém aguardando"}
            {wait.agentName ? ` · ${wait.agentName}` : ""}
          </span>
          {wait.overSla ? (
            <span className="d4-dz-wait-sla">
              <IconAlarm aria-hidden="true" />
              Acima do SLA
            </span>
          ) : null}
        </div>
      </D4DashSection>
    );
  }
  return (
    <PainelCard
      title="Agora"
      subtitle={withClock(`agora · atualizado às ${formatAsOf(data.asOf)}`, clock)}
      info={DASHBOARD_HELP_TEXT.serviceAgora}
    >
      <div className={KPI_CONTAINER_CLASS}>
      <div className={AGORA_GRID_CLASS}>
        <KpiCard
          icon={<Inbox className="size-5" />}
          label="Aguardando resposta"
          value={formatNumber(data.awaitingReply)}
          tone="orange"
        />
        <KpiCard
          icon={<MessageSquare className="size-5" />}
          label="Em atendimento"
          value={formatNumber(data.inService)}
          tone="brand"
        />
        <KpiCard
          icon={<Users className="size-5" />}
          label="Atendentes disponíveis"
          value={`${data.agents.online}/${data.agents.total}`}
          hint="online / total"
          tone="success"
        />
        <div
          data-agora-wait
          className={cn(
            "min-w-0 rounded-xl border p-4",
            AGORA_WAIT_CLASS,
            wait.overSla
              ? "border-destructive/40 bg-destructive/5"
              : "border-border bg-card",
          )}
        >
          <p className="text-xs font-semibold tracking-wide text-muted-foreground">
            Maior espera atual
          </p>
          <p
            className={cn(
              "mt-1 text-4xl font-bold tabular-nums tracking-tight",
              wait.overSla ? "text-destructive" : "text-foreground",
            )}
          >
            {wait.ms > 0 ? formatDurationMs(wait.ms) : "—"}
          </p>
          <p
            className="mt-1 truncate text-sm text-muted-foreground"
            title={`${wait.contactName ?? "Ninguém aguardando"}${wait.agentName ? ` · ${wait.agentName}` : ""}`}
          >
            {wait.contactName ?? "Ninguém aguardando"}
            {wait.agentName ? ` · ${wait.agentName}` : ""}
          </p>
        </div>
      </div>
      </div>
    </PainelCard>
  );
}

export function PainelServiceWidget({
  id,
  data,
  search,
  clock,
  onRetry,
}: {
  id: Exclude<ServiceWidgetId, "agora" | TeamWidgetId>;
  data: PainelServiceResult | undefined;
  search: string;
  /** Relógio global (vem do cabeçalho); aqui só vira rótulo dos cards que o usam. */
  clock: DashboardClock;
  onRetry: (section: string) => void;
}) {
  if (!data) return <PainelSkeleton className="min-h-[72px]" />;

  switch (id) {
    case "volume":
      return <ServiceVolume block={data.volume} onRetry={() => onRetry("volume")} />;
    case "heatmap":
      return (
        <ServiceDeptAndHour
          heatmap={data.heatmap}
          byDepartment={data.byDepartment}
          onRetryHeatmap={() => onRetry("heatmap")}
          onRetryDept={() => onRetry("byDepartment")}
        />
      );
    case "tempo":
      return (
        <ServiceTempo block={data.tempo} clock={clock} onRetry={() => onRetry("tempo")} />
      );
    case "summaries":
      return (
        <ServiceSummaries
          dept={data.byDepartment}
          attendants={data.attendants}
          search={search}
          onRetryDept={() => onRetry("byDepartment")}
          onRetryAttendants={() => onRetry("attendants")}
        />
      );
    case "connections":
      return (
        <ServiceConnections block={data.connections} onRetry={() => onRetry("connections")} />
      );
    case "attendants":
      return (
        <ServiceTables
          dept={data.byDepartment}
          attendants={data.attendants}
          search={search}
          clock={clock}
          onRetryDept={() => onRetry("byDepartment")}
          onRetryAttendants={() => onRetry("attendants")}
        />
      );
    case "channels":
      return (
        <ServiceChannels
          block={data.channels}
          search={search}
          clock={clock}
          onRetry={() => onRetry("channels")}
        />
      );
    case "exceptions":
      return (
        <ServiceExceptions block={data.exceptions} onRetry={() => onRetry("exceptions")} />
      );
  }
}

function ServiceVolume({
  block,
  onRetry,
}: {
  block: PainelServiceResult["volume"];
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  if (blockPending(block)) return <PainelSkeleton className="min-h-[72px]" />;
  if (isBlockUnavailable(block)) return null;
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const v = block.data;
  if (v.empty) {
    return (
      <PainelCard title="Volume" subtitle="Conversas do período">
        <PainelEmpty
          embedded
          title="Não há dados no período"
          description="Nenhuma conversa neste recorte. Amplie o período."
        />
      </PainelCard>
    );
  }
  const chartData = v.byDay.map((d) => ({
    ...d,
    label: d4 ? dayLabelBR(d.date) : d.date.slice(5),
  }));
  if (d4) return <D4ServiceVolume volume={v} chartData={chartData} />;
  return (
    <div className="flex flex-col gap-1.5">
      <div className={KPI_CONTAINER_CLASS}>
      <div className={PERIOD_KPI_GRID_CLASS}>
        <KpiCard
          icon={<Inbox className="size-5" />}
          label="Total de atendimentos"
          badge="período"
          value={formatNumber(v.started.value)}
          hint={deltaHint(v.started.delta)}
          tone="brand"
        />
        <FinishedKpi volume={v} />
        <KpiCard
          icon={<MessageCircle className="size-5" />}
          label="Em aberto — Iniciados"
          labelHint={<InfoHint text={DASHBOARD_HELP_TEXT.serviceOpen} />}
          badge="período"
          value={formatNumber(v.openStarted.value)}
          hint={deltaHint(v.openStarted.delta)}
          tone="violet"
        />
        <KpiCard
          icon={<Hourglass className="size-5" />}
          label="Em aberto — Aguardando"
          labelHint={<InfoHint text={DASHBOARD_HELP_TEXT.serviceOpen} />}
          badge="período"
          value={formatNumber(v.openWaiting.value)}
          hint={deltaHint(v.openWaiting.delta)}
          tone="orange"
        />
      </div>
      </div>
      <PainelCard
        title="Iniciadas vs finalizadas"
        subtitle={
          v.messagesIn > 0 || v.messagesOut > 0
            ? `Barras por dia · ${formatNumber(v.messagesIn)} msgs in · ${formatNumber(v.messagesOut)} out`
            : "Barras por dia"
        }
        info="Acúmulo aparece quando iniciadas superam finalizadas por vários dias. Mensagens e volume respeitam o calendário — diferente do bloco Agora."
      >
        <VolumeDayChart chartData={chartData} />
      </PainelCard>
    </div>
  );
}

/** Protótipo `wVolume()`: "Volume" sem moldura (4 indicadores) e o card de barras. */
function D4ServiceVolume({ volume: v, chartData }: { volume: PainelVolume; chartData: VolumeDay[] }) {
  const [table, setTable] = useD4TableView();
  const carry = finishedCarryoverText(v.partition);
  const title = "Iniciadas vs finalizadas";
  const openHelp = <D4DashHelp text={DASHBOARD_HELP_TEXT.serviceOpen} />;
  return (
    <div className="d4-dz-stack">
      <D4DashSection id="volume" title="Volume">
        <div className="d4-dz-kpi-grid" data-cols="4">
          <D4Kpi
            icon={<IconMessages />}
            label="Total de atendimentos"
            badge="período"
            value={formatNumber(v.started.value)}
            delta={deltaPct(v.started.delta)}
          />
          <div className="d4-dz-kpi-slot" title={carry?.tip} data-finished-carryover={carry ? "" : undefined}>
            <D4Kpi
              icon={<IconCircleCheck />}
              label="Atendimentos finalizados"
              help={<D4DashHelp text={DASHBOARD_HELP_TEXT.serviceFinished} />}
              badge="período"
              value={formatNumber(v.finished.value)}
              delta={deltaPct(v.finished.delta)}
              hint={carry?.short}
            />
          </div>
          <D4Kpi
            icon={<IconMessageCircle />}
            label="Em aberto — Iniciados"
            help={openHelp}
            badge="período"
            value={formatNumber(v.openStarted.value)}
            delta={deltaPct(v.openStarted.delta)}
            goodDown
          />
          <D4Kpi
            icon={<IconHourglass />}
            label="Em aberto — Aguardando"
            help={openHelp}
            badge="período"
            value={formatNumber(v.openWaiting.value)}
            delta={deltaPct(v.openWaiting.delta)}
            goodDown
          />
        </div>
      </D4DashSection>
      <PainelCard
        icon={IconChartBar}
        title={title}
        subtitle={
          v.messagesIn > 0 || v.messagesOut > 0
            ? `Barras por dia · ${formatNumber(v.messagesIn)} msgs in · ${formatNumber(v.messagesOut)} out`
            : "Barras por dia"
        }
        info="Acúmulo aparece quando iniciadas superam finalizadas por vários dias. Mensagens e volume respeitam o calendário — diferente do bloco Agora."
        action={<D4TableToggle on={table} onToggle={() => setTable((t) => !t)} title={title} />}
      >
        <div className="d4-dz-body">
          {table ? (
            <D4DashTable
              label="Atendimentos iniciados e finalizados por dia"
              columns={[{ label: "Dia" }, { label: "Iniciadas", num: true }, { label: "Finalizadas", num: true }]}
              rows={chartData.map((d) => ({
                key: d.date,
                cells: [d.label, formatNumber(d.started), formatNumber(d.finished)],
              }))}
            />
          ) : (
            <VolumeDayChart chartData={chartData} d4 />
          )}
        </div>
      </PainelCard>
    </div>
  );
}

/**
 * "Atendimentos finalizados" conta também conversas abertas ANTES do período e
 * finalizadas nele (`partition.finishedCarryover`), então os 4 cards não são
 * uma partição (ex.: 14 total × 6 + 0 + 10 = 16). O card mostra a quebra.
 */
export function finishedCarryoverText(
  partition: PainelVolume["partition"],
): { short: string; tip: string } | null {
  if (!partition || partition.finishedCarryover <= 0) return null;
  const n = partition.finishedCarryover;
  return {
    short: `${formatNumber(n)} ${n === 1 ? "aberto" : "abertos"} antes do período`,
    tip:
      `${formatNumber(partition.finishedFromStarted)} iniciados no período e ` +
      `${formatNumber(n)} ${n === 1 ? "aberto" : "abertos"} antes dele foram finalizados no período. ` +
      "Por isso finalizados + em aberto pode passar do total de atendimentos.",
  };
}

function FinishedKpi({ volume }: { volume: PainelVolume }) {
  const carry = finishedCarryoverText(volume.partition);
  return (
    <div className="min-w-0" title={carry?.tip} data-finished-carryover={carry ? "" : undefined}>
      <KpiCard
        icon={<CheckCircle2 className="size-5" />}
        label="Atendimentos finalizados"
        labelHint={<InfoHint text={DASHBOARD_HELP_TEXT.serviceFinished} />}
        badge="período"
        value={
          carry ? (
            <>
              {formatNumber(volume.finished.value)}
              <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                · {carry.short}
              </span>
            </>
          ) : (
            formatNumber(volume.finished.value)
          )
        }
        hint={deltaHint(volume.finished.delta)}
        tone="success"
        className="h-full"
      />
    </div>
  );
}

type VolumeDay = {
  date: string;
  label: string;
  started: number;
  finished: number;
  incomplete: boolean;
};

/** Rótulo com o valor real nas barras recortadas (dia atípico). */
function clippedValueLabel(outliers: ReadonlySet<number>, cap: number, active: boolean) {
  return function ClippedValueLabel(props: {
    x?: unknown;
    y?: unknown;
    width?: unknown;
    value?: unknown;
    index?: number;
  }) {
    const value = Number(props.value);
    if (!active || !outliers.has(props.index ?? -1) || !(value > cap)) return null;
    return (
      <text
        x={Number(props.x) + Number(props.width) / 2}
        y={Math.max(Number(props.y), 10)}
        textAnchor="middle"
        fontSize={10}
        fontWeight={700}
        fill="var(--foreground)"
        style={{ paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 3 }}
      >
        {formatNumber(value)}
      </text>
    );
  };
}

/**
 * Iniciadas × finalizadas por dia. Um dia atípico (>10× a mediana, ex.: importação)
 * recorta o eixo para os demais dias não ficarem invisíveis; o valor real fica
 * escrito na barra e no balão, e dá para alternar para a escala completa.
 */
function VolumeDayChart({ chartData, d4 = false }: { chartData: VolumeDay[]; d4?: boolean }) {
  const [fullScale, setFullScale] = useState(false);
  const finishedColor = d4 ? "var(--d4-dz-c3, var(--color-success))" : "var(--color-success)";
  const analysis = useMemo(
    () => analyzeOutliers([chartData.map((d) => d.started), chartData.map((d) => d.finished)]),
    [chartData],
  );
  const clipped = analysis.hasOutlier && !fullScale;
  const outliers = useMemo(() => new Set(analysis.outlierIndexes), [analysis]);
  const note = outlierNote(
    analysis,
    chartData.map((d) => ({ date: d.date, values: [d.started, d.finished] })),
  );
  const valueLabel = clippedValueLabel(outliers, analysis.cap, clipped);
  return (
    <>
      <div className="h-[168px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} barGap={4}>
            <CartesianGrid strokeDasharray={d4 ? undefined : "3 3"} stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11 }}
              width={32}
              domain={clipped ? [0, analysis.cap] : [0, "auto"]}
              allowDataOverflow={clipped}
            />
            {d4 ? <D4ChartTooltip bars /> : <Tooltip />}
            <Bar dataKey="started" name="Iniciadas" fill="var(--color-primary)" radius={[4, 4, 0, 0]}>
              {chartData.map((d) => (
                <Cell
                  key={d.date}
                  fill="var(--color-primary)"
                  fillOpacity={d.incomplete ? 0.45 : 1}
                />
              ))}
              <LabelList dataKey="started" content={valueLabel} />
            </Bar>
            <Bar dataKey="finished" name="Finalizadas" fill={finishedColor} radius={[4, 4, 0, 0]}>
              {chartData.map((d) => (
                <Cell
                  key={`${d.date}-f`}
                  fill={finishedColor}
                  fillOpacity={d.incomplete ? 0.45 : 1}
                />
              ))}
              <LabelList dataKey="finished" content={valueLabel} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {d4 ? (
        <D4DashLegend
          items={[
            { label: "Iniciadas", color: "var(--color-primary)" },
            { label: "Finalizadas", color: finishedColor },
          ]}
        />
      ) : null}
      {note ? (
        <p className={d4 ? "d4-dz-note" : "mt-2 text-xs text-muted-foreground"} data-outlier-note>
          {d4 ? <IconAlertTriangle aria-hidden="true" /> : null}
          {note}{" "}
          <button
            type="button"
            aria-pressed={fullScale}
            onClick={() => setFullScale((v) => !v)}
            className="rounded-sm font-semibold text-foreground underline underline-offset-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {fullScale ? "Recortar o dia atípico" : "Ver escala completa"}
          </button>
        </p>
      ) : null}
      {chartData.some((d) => d.incomplete) ? (
        d4 ? (
          <D4DashNote>O dia de hoje está incompleto.</D4DashNote>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">O dia de hoje está incompleto.</p>
        )
      ) : null}
    </>
  );
}

function TimeKpi({
  label,
  icon,
  stat,
}: {
  label: string;
  icon: ReactNode;
  stat: PainelTimeStat;
}) {
  return (
    <KpiCard
      icon={icon}
      label={label}
      value={formatDurationMs(stat.medianMs)}
      hint={stat.sample ? `média ${formatDurationMs(stat.meanMs)}` : undefined}
      tone="brand"
    />
  );
}

function ServiceTempo({
  block,
  clock,
  onRetry,
}: {
  block: PainelServiceResult["tempo"];
  clock: DashboardClock;
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  if (blockPending(block)) return <PainelSkeleton className="min-h-[72px]" />;
  if (isBlockUnavailable(block)) return null;
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const t = block.data;
  if (d4) {
    // Protótipo `wTempo()`: seção sem moldura (3 indicadores) e o par de gráficos.
    const hint = (stat: PainelTimeStat) =>
      stat.sample ? `média ${formatDurationMs(stat.meanMs)}` : undefined;
    return (
      <div className="d4-dz-stack">
        <D4DashSection
          id="tempo"
          title="Tempo de resposta"
          subtitle={withClock(
            "Mediana em destaque · média ao lado. Primeira resposta = até a primeira mensagem humana.",
            clock,
          )}
        >
          {t.empty ? (
            <PainelCard>
              <PainelEmpty
                embedded
                title="Não há dados no período"
                description="Nenhuma resposta humana neste recorte."
              />
            </PainelCard>
          ) : (
            <div className="d4-dz-kpi-grid" data-cols="3">
              <D4Kpi icon={<IconClock />} label="Primeira resposta" value={formatDurationMs(t.firstResponse.medianMs)} hint={hint(t.firstResponse)} />
              <D4Kpi icon={<IconMessage2 />} label="Resposta subsequente" value={formatDurationMs(t.subsequent.medianMs)} hint={hint(t.subsequent)} />
              <D4Kpi icon={<IconCircleCheck />} label="Até finalização" value={formatDurationMs(t.untilClose.medianMs)} hint={hint(t.untilClose)} />
            </div>
          )}
        </D4DashSection>
        {t.empty ? null : (
          <div className="d4-dz-pair">
            <MsDayChart
              title="Tempo de resposta"
              subtitle="Tempo médio das respostas dentro do período"
              points={t.responseByDay}
              color="var(--color-primary)"
            />
            <MsDayChart
              title="Tempo para iniciar atendimento"
              subtitle="Tempo médio para iniciar atendimento no período"
              points={t.startByDay}
              color="var(--color-warning)"
            />
          </div>
        )}
      </div>
    );
  }
  return (
    <PainelCard
      title="Tempo de resposta"
      subtitle={withClock(
        "Mediana em destaque · média ao lado. Primeira resposta = até a primeira mensagem humana.",
        clock,
      )}
    >
      {t.empty ? (
        <PainelEmpty
          embedded
          title="Não há dados no período"
          description="Nenhuma resposta humana neste recorte."
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-1 gap-1.5 md:grid-cols-3">
            <TimeKpi
              label="Primeira resposta"
              icon={<Timer className="size-5" />}
              stat={t.firstResponse}
            />
            <TimeKpi
              label="Resposta subsequente"
              icon={<Clock className="size-5" />}
              stat={t.subsequent}
            />
            <TimeKpi
              label="Até finalização"
              icon={<Hourglass className="size-5" />}
              stat={t.untilClose}
            />
          </div>
          <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-2">
            <MsDayChart
              title="Tempo de resposta"
              subtitle="Tempo médio das respostas dentro do período"
              points={t.responseByDay}
              color="var(--color-primary)"
            />
            <MsDayChart
              title="Tempo para iniciar atendimento"
              subtitle="Tempo médio para iniciar atendimento no período"
              points={t.startByDay}
              color="var(--color-warning)"
            />
          </div>
        </div>
      )}
    </PainelCard>
  );
}

function SeriesLegend({ series }: { series: PainelSeriesMeta[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
      {series.map((s) => (
        <span key={s.key} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

function msToMinutes(ms: number | null): number | null {
  if (ms == null || !Number.isFinite(ms)) return null;
  return Math.round((ms / 60_000) * 10) / 10;
}

const minutesLabel = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} min`;

function MsDayChart({
  title,
  subtitle,
  points,
  color,
}: {
  title: string;
  subtitle: string;
  points: { date: string; ms: number | null; incomplete: boolean }[];
  color: string;
}) {
  const d4 = useUiD4Active();
  const [table, setTable] = useD4TableView();
  const hasData = points.some((p) => p.ms != null && p.ms > 0);
  const chartData = points.map((p) => ({
    label: d4 ? dayLabelBR(p.date) : p.date.slice(5),
    minutes: msToMinutes(p.ms),
    incomplete: p.incomplete,
  }));
  return (
    <PainelCard
      title={title}
      subtitle={subtitle}
      icon={IconClock}
      action={
        d4 && hasData ? (
          <D4TableToggle on={table} onToggle={() => setTable((v) => !v)} title={title} />
        ) : undefined
      }
    >
      {d4 && hasData && table ? (
        <D4DashTable
          label={`${title}, por dia`}
          columns={[{ label: "Dia" }, { label: "Tempo médio", num: true }]}
          rows={points.map((p) => ({
            key: p.date,
            cells: [dayLabelBR(p.date), formatDurationMs(p.ms)],
          }))}
        />
      ) : !hasData ? (
        <PainelEmpty
          embedded
          title="Não há dados no período"
          description="Nenhuma amostra neste recorte. Amplie o período."
        />
      ) : (
        <div className="h-[160px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={d4 ? D4_LINE_MARGIN : undefined}>
              <CartesianGrid strokeDasharray={d4 ? undefined : "3 3"} stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                width={36}
                tickFormatter={(v) => `${v}m`}
              />
              {d4 ? (
                <D4ChartTooltip format={minutesLabel} />
              ) : (
                <Tooltip formatter={(v) => [`${v} min`, title]} />
              )}
              <Area
                type={d4 ? "linear" : "monotone"}
                dataKey="minutes"
                name={title}
                stroke={color}
                fill={color}
                fillOpacity={d4 ? 0.1 : 0.18}
                strokeWidth={2}
                dot={d4 ? d4EndDot(chartData.map((d) => d.minutes), color) : false}
                connectNulls={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </PainelCard>
  );
}

function DailySeriesChart({
  title,
  subtitle,
  series,
  points,
  empty,
  useBars,
  variant,
  icon,
}: {
  title: string;
  subtitle: string;
  series: PainelSeriesMeta[];
  points: { date: string; incomplete: boolean; values: Record<string, number> }[];
  empty: boolean;
  useBars?: boolean;
  variant: "stack" | "line";
  /** Nova interface: ícone do quadrado no cabeçalho. */
  icon?: TablerIcon;
}) {
  const d4 = useUiD4Active();
  const [table, setTable] = useD4TableView();
  const chartData = points.map((p) => ({
    label: d4 ? dayLabelBR(p.date) : p.date.slice(5),
    incomplete: p.incomplete,
    ...p.values,
  }));
  const hasValue = points.some((p) => series.some((s) => (p.values[s.key] ?? 0) > 0));
  const showTable = d4 && table && !empty && hasValue;
  const fmt = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  // Protótipo: nome no fim da linha só no computador e quando um não cobre o outro.
  const narrow = useMediaQuery("(max-width: 760px)");
  const endLabels =
    d4 && !narrow && d4EndLabelsFit(series.map((s) => points.map((p) => p.values[s.key] ?? 0)), D4_LINE_PLOT_H);
  return (
    <PainelCard
      title={title}
      subtitle={subtitle}
      icon={icon}
      action={
        d4 && !empty && hasValue ? (
          <D4TableToggle on={table} onToggle={() => setTable((v) => !v)} title={title} />
        ) : undefined
      }
    >
      {showTable ? (
        <D4DashTable
          label={`${title}, por dia`}
          columns={[{ label: "Dia" }, ...series.map((s) => ({ label: s.label, num: true }))]}
          rows={points.map((p) => ({
            key: p.date,
            cells: [dayLabelBR(p.date), ...series.map((s) => fmt(p.values[s.key] ?? 0))],
          }))}
        />
      ) : empty || !hasValue ? (
        <PainelEmpty
          embedded
          title="Não há dados no período"
          description="Nenhuma conversa iniciada neste recorte."
        />
      ) : (
        <>
          <div className="h-[168px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {variant === "line" ? (
                <LineChart
                  data={chartData}
                  margin={d4 ? { ...D4_LINE_MARGIN, right: endLabels ? D4_END_LABEL_MARGIN : D4_LINE_MARGIN.right } : undefined}
                >
                  <CartesianGrid strokeDasharray={d4 ? undefined : "3 3"} stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} width={32} />
                  {d4 ? <D4ChartTooltip /> : <Tooltip />}
                  {series.map((s) => (
                    <Line
                      key={s.key}
                      type={d4 ? "linear" : "monotone"}
                      dataKey={s.key}
                      name={s.label}
                      stroke={s.color}
                      strokeWidth={2}
                      dot={
                        d4
                          ? d4EndDot(points.map((p) => p.values[s.key] ?? 0), s.color, endLabels ? s.label : undefined)
                          : false
                      }
                    />
                  ))}
                </LineChart>
              ) : useBars ? (
                <BarChart data={chartData} barGap={2}>
                  <CartesianGrid strokeDasharray={d4 ? undefined : "3 3"} stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} width={32} />
                  {d4 ? <D4ChartTooltip bars total /> : <Tooltip />}
                  {series.map((s, i) => (
                    <Bar
                      key={s.key}
                      dataKey={s.key}
                      name={s.label}
                      stackId="a"
                      fill={s.color}
                      radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
                    />
                  ))}
                </BarChart>
              ) : (
                <AreaChart data={chartData} margin={d4 ? D4_LINE_MARGIN : undefined}>
                  <CartesianGrid strokeDasharray={d4 ? undefined : "3 3"} stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} width={32} />
                  {d4 ? <D4ChartTooltip total /> : <Tooltip />}
                  {series.map((s) => (
                    <Area
                      key={s.key}
                      type={d4 ? "linear" : "monotone"}
                      dataKey={s.key}
                      name={s.label}
                      stackId="a"
                      stroke={s.color}
                      fill={s.color}
                      fillOpacity={d4 ? 0.22 : 0.55}
                      strokeWidth={d4 ? 2 : undefined}
                      dot={d4 ? d4EndDot(points.map((p) => p.values[s.key] ?? 0), s.color) : false}
                    />
                  ))}
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
          {d4 ? (
            <D4DashLegend line={variant === "line"} items={series.map((s) => ({ label: s.label, color: s.color }))} />
          ) : (
            <SeriesLegend series={series} />
          )}
          {chartData.some((d) => d.incomplete) ? (
            d4 ? (
              <D4DashNote>O dia de hoje está incompleto.</D4DashNote>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">O dia de hoje está incompleto.</p>
            )
          ) : null}
        </>
      )}
    </PainelCard>
  );
}

const D4_RANK_LIMIT = 10;

function RankList({
  title,
  subtitle,
  rows,
  icon,
  avatars = false,
}: {
  title: string;
  subtitle: string;
  rows: { key: string; label: string; color?: string; started: number }[];
  /** Nova interface: ícone do quadrado no cabeçalho. */
  icon?: TablerIcon;
  /** Nova interface: avatar (iniciais) antes do nome. */
  avatars?: boolean;
}) {
  const d4 = useUiD4Active();
  const [showAll, setShowAll] = useState(false);
  if (d4) {
    // Protótipo `wSummaries()`: barras horizontais com nome e valor em cima.
    const max = Math.max(1, ...rows.map((r) => r.started));
    const capped = rows.length > D4_RANK_LIMIT;
    const visible = capped && !showAll ? rows.slice(0, D4_RANK_LIMIT) : rows;
    return (
      <PainelCard title={title} subtitle={subtitle} icon={icon}>
        {rows.length === 0 ? (
          <PainelEmpty embedded title="Não há dados no período" />
        ) : (
          <div className="d4-dz-body">
            <D4HBars
              label={title}
              rows={visible.map((row) => ({
                id: row.key,
                label: row.label,
                pre: avatars ? <D4Avatar name={row.label} size="xs" srLabel={false} /> : undefined,
                pct: (row.started / max) * 100,
                text: formatNumber(row.started),
                color: avatars ? undefined : row.color,
                title: `${row.label}: ${formatNumber(row.started)} atendimentos`,
              }))}
            />
            {capped ? (
              <div className="d4-dz-foot">
                <button
                  type="button"
                  className="d4-btn"
                  data-variant="ghost"
                  aria-expanded={showAll}
                  onClick={() => setShowAll((v) => !v)}
                >
                  {showAll ? `Mostrar top ${D4_RANK_LIMIT}` : `Ver todos (${rows.length})`}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </PainelCard>
    );
  }
  return (
    <PainelCard title={title} subtitle={subtitle}>
      {rows.length === 0 ? (
        <PainelEmpty embedded title="Não há dados no período" />
      ) : (
        <RankBarList
          variant="rank"
          ariaLabel={title}
          limit={10}
          rows={rows.map((row) => ({
            id: row.key,
            label: row.label,
            color: row.color,
            value: row.started,
            display: formatNumber(row.started),
          }))}
        />
      )}
    </PainelCard>
  );
}

function ServiceDeptAndHour({
  heatmap,
  byDepartment,
  onRetryHeatmap,
  onRetryDept,
}: {
  heatmap: PainelServiceResult["heatmap"];
  byDepartment: PainelServiceResult["byDepartment"];
  onRetryHeatmap: () => void;
  onRetryDept: () => void;
}) {
  const d4 = useUiD4Active();
  const [deptKey, setDeptKey] = useState<string>("all");
  const [heatTable, setHeatTable] = useD4TableView();
  const h = heatmap.ok ? heatmap.data : null;
  const activeCells =
    deptKey === "all" || !h
      ? h?.cells
      : (h.series.find((s) => s.key === deptKey)?.cells ?? h.cells);
  const activeColor =
    deptKey === "all"
      ? "var(--brand-primary)"
      : (h?.series.find((s) => s.key === deptKey)?.color ?? "var(--brand-primary)");

  const deptPending = blockPending(byDepartment);
  const heatPending = blockPending(heatmap);
  const deptGone = isBlockUnavailable(byDepartment);
  const heatGone = isBlockUnavailable(heatmap);
  if (deptGone && heatGone) return null;
  const bothEmpty =
    byDepartment.ok &&
    byDepartment.data.empty &&
    heatmap.ok &&
    (!h || h.empty);

  return (
    <ServicePair
      pending={deptPending && heatPending}
      empty={bothEmpty}
      solo={deptGone || heatGone}
    >
      {deptGone ? null : deptPending ? (
        <PainelSkeleton className="min-h-[72px]" />
      ) : !byDepartment.ok ? (
        <PainelBlockError message={byDepartment.error} onRetry={onRetryDept} />
      ) : (
        <DailySeriesChart
          icon={IconCalendar}
          title="Atendimentos"
          subtitle="Atendimentos iniciados no período"
          series={byDepartment.data.series}
          points={byDepartment.data.points}
          empty={byDepartment.data.empty}
          useBars={byDepartment.data.useBars}
          variant="stack"
        />
      )}
      {heatGone ? null : heatPending ? (
        <PainelSkeleton className="min-h-[72px]" />
      ) : !heatmap.ok ? (
        <PainelBlockError message={heatmap.error} onRetry={onRetryHeatmap} />
      ) : !h || h.empty ? (
        <PainelCard
          title="Atendimentos iniciados por hora"
          subtitle="Média de atendimentos iniciados por hora no período"
        >
          <PainelEmpty
            embedded
            title="Não há dados no período"
            description="Nenhuma conversa iniciada neste recorte."
          />
        </PainelCard>
      ) : d4 ? (
        // Protótipo `wHeatmap()`: filtro de departamento em pílulas acima do mapa.
        <PainelCard
          icon={IconCalendar}
          title="Atendimentos iniciados por hora"
          subtitle="Média de atendimentos iniciados por hora no período"
          info="Células vazias são ausência naquele horário. Filtre pelas pílulas para ver um departamento."
          action={
            <D4TableToggle
              on={heatTable}
              onToggle={() => setHeatTable((v) => !v)}
              title="Atendimentos iniciados por hora"
            />
          }
        >
          {h.series.length > 0 ? (
            <div className="d4-dz-chips" role="group" aria-label="Departamento">
              {[{ key: "all", label: "Todos" }, ...h.series].map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className="d4-dz-chip"
                  aria-pressed={deptKey === s.key}
                  onClick={() => setDeptKey(s.key)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          ) : null}
          {heatTable ? (
            <D4DashTable
              label="Atendimentos iniciados por hora"
              columns={[{ label: "Dia" }, ...h.xLabels.map((x) => ({ label: x, num: true }))]}
              rows={h.yLabels.map((y, yi) => ({
                key: y,
                cells: [
                  y,
                  ...h.xLabels.map((_, xi) =>
                    (activeCells?.find((c) => c.x === xi && c.y === yi)?.value ?? 0).toLocaleString("pt-BR", {
                      maximumFractionDigits: 1,
                    }),
                  ),
                ],
              }))}
            />
          ) : (
            // A rolagem lateral fica no invólucro, alcançável pelo teclado.
            <div className="d4-dz-heat" tabIndex={0} role="region" aria-label="Mapa de calor por hora">
              <HeatmapGrid
                d4
                data={activeCells ?? []}
                xLabels={h.xLabels}
                yLabels={h.yLabels}
                baseColor={activeColor}
                formatValue={(v) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} iniciadas`}
              />
            </div>
          )}
        </PainelCard>
      ) : (
        <PainelCard
          title="Atendimentos iniciados por hora"
          subtitle="Média de atendimentos iniciados por hora no período"
          info="Células vazias são ausência naquele horário. Filtre pela legenda para ver um departamento."
        >
          <HeatmapGrid
            data={activeCells ?? []}
            xLabels={h.xLabels}
            yLabels={h.yLabels}
            baseColor={activeColor}
            formatValue={(v) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} iniciadas`}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDeptKey("all")}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                deptKey === "all"
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-muted-foreground",
              )}
            >
              Todos
            </button>
            {h.series.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setDeptKey(s.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                  deptKey === s.key
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-muted-foreground",
                )}
              >
                <span className="size-2 rounded-full" style={{ background: s.color }} />
                {s.label}
              </button>
            ))}
          </div>
        </PainelCard>
      )}
    </ServicePair>
  );
}

function ServiceSummaries({
  dept,
  attendants,
  search,
  onRetryDept,
  onRetryAttendants,
}: {
  dept: PainelServiceResult["byDepartment"];
  attendants: PainelServiceResult["attendants"];
  search: string;
  onRetryDept: () => void;
  onRetryAttendants: () => void;
}) {
  const deptPending = blockPending(dept);
  const attPending = blockPending(attendants);
  const deptGone = isBlockUnavailable(dept);
  const attGone = isBlockUnavailable(attendants);
  if (deptGone && attGone) return null;
  const bothEmpty =
    dept.ok &&
    attendants.ok &&
    dept.data.summaries.length === 0 &&
    attendants.data.rows.length === 0;
  return (
    <ServicePair
      pending={deptPending && attPending}
      empty={bothEmpty}
      solo={deptGone || attGone}
    >
      {deptGone ? null : deptPending ? (
        <PainelSkeleton className="min-h-[72px]" />
      ) : !dept.ok ? (
        <PainelBlockError message={dept.error} onRetry={onRetryDept} />
      ) : (
        <RankList
          icon={IconBuilding}
          title="Atendimentos por departamento"
          subtitle="Atendimentos iniciados por departamento no período"
          rows={dept.data.summaries.filter((r) => textMatchesQuery(r.label, search))}
        />
      )}
      {attGone ? null : attPending ? (
        <PainelSkeleton className="min-h-[72px]" />
      ) : !attendants.ok ? (
        <PainelBlockError message={attendants.error} onRetry={onRetryAttendants} />
      ) : (
        <RankList
          icon={IconUsers}
          avatars
          title="Atendimentos por atendentes"
          subtitle="Atendimentos iniciados por atendentes no período"
          rows={attendants.data.rows
            .filter((r) => textMatchesQuery(r.name, search))
            .map((r) => ({
              key: r.id,
              label: r.name,
              color: "var(--color-primary)",
              started: r.attended,
            }))}
        />
      )}
    </ServicePair>
  );
}

function ServiceConnections({
  block,
  onRetry,
}: {
  block: PainelServiceResult["connections"];
  onRetry: () => void;
}) {
  if (blockPending(block)) return <PainelSkeleton className="min-h-[72px]" />;
  if (isBlockUnavailable(block)) return null;
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const c = block.data;
  return (
    <ServicePair empty={c.connections.empty && c.platforms.empty}>
      <LineBlock
        title="Atendimentos por conexão"
        subtitle="Média de atendimentos iniciados por conexão"
        block={c.connections}
      />
      <LineBlock
        title="Atendimentos por plataforma"
        subtitle="Média de atendimentos iniciados por plataforma"
        block={c.platforms}
      />
    </ServicePair>
  );
}

function LineBlock({
  title,
  subtitle,
  block,
}: {
  title: string;
  subtitle: string;
  block: PainelConnectionBlock;
}) {
  return (
    <DailySeriesChart
      icon={IconPlug}
      title={title}
      subtitle={subtitle}
      series={block.series}
      points={block.points}
      empty={block.empty}
      variant="line"
    />
  );
}

type TableSort = "finished" | "open" | "response" | "start" | "service";

function ServiceTables({
  dept,
  attendants,
  search,
  clock,
  onRetryDept,
  onRetryAttendants,
}: {
  dept: PainelServiceResult["byDepartment"];
  attendants: PainelServiceResult["attendants"];
  search: string;
  clock: DashboardClock;
  onRetryDept: () => void;
  onRetryAttendants: () => void;
}) {
  const deptPending = blockPending(dept);
  const attPending = blockPending(attendants);
  const deptGone = isBlockUnavailable(dept);
  const attGone = isBlockUnavailable(attendants);
  if (deptGone && attGone) return null;
  const bothEmpty =
    dept.ok &&
    attendants.ok &&
    dept.data.table.length === 0 &&
    attendants.data.rows.length === 0;
  return (
    <ServicePair
      pending={deptPending && attPending}
      empty={bothEmpty}
      solo={deptGone || attGone}
    >
      {deptGone ? null : deptPending ? (
        <PainelSkeleton className="min-h-[72px]" />
      ) : !dept.ok ? (
        <PainelBlockError message={dept.error} onRetry={onRetryDept} />
      ) : (
        <DeptMetricsTable rows={dept.data.table} search={search} clock={clock} />
      )}
      {attGone ? null : attPending ? (
        <PainelSkeleton className="min-h-[72px]" />
      ) : !attendants.ok ? (
        <PainelBlockError message={attendants.error} onRetry={onRetryAttendants} />
      ) : (
        <AttendantMetricsTable
          rows={attendants.data.rows}
          search={search}
          attribution={attendants.data.attribution}
          clock={clock}
        />
      )}
    </ServicePair>
  );
}

const TABLE_COLS =
  "lg:grid-cols-[minmax(0,1.3fr)_repeat(5,minmax(0,1fr))]";

function DeptMetricsTable({
  rows,
  search,
  clock,
}: {
  rows: PainelDeptTableRow[];
  search: string;
  clock: DashboardClock;
}) {
  const [sort, setSort] = useState<TableSort>("finished");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const list = useMemo(() => {
    const filtered = rows.filter((r) => textMatchesQuery(r.label, search));
    const mul = dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => (tableVal(a, sort) - tableVal(b, sort)) * mul);
  }, [rows, search, sort, dir]);

  const d4 = useUiD4Active();
  const toggle = (next: TableSort) => {
    if (sort === next) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(next);
      setDir("desc");
    }
  };
  if (d4) {
    return (
      <PainelCard
        icon={IconHeadset}
        title="Departamentos"
        subtitle={withClock("Finalizados, em aberto e tempos médios no período", clock)}
      >
        <D4MetricsTable
          label="Departamentos"
          sort={sort}
          dir={dir}
          onToggle={toggle}
          rows={list.map((row) => ({ key: row.key, name: row.label, row }))}
        />
      </PainelCard>
    );
  }
  return (
    <PainelCard
      title="Departamentos"
      subtitle={withClock("Finalizados, em aberto e tempos médios no período", clock)}
    >
      {list.length === 0 ? (
        <PainelEmpty embedded title="Não há dados no período" />
      ) : (
        <MetricsTable
          nameLabel="Departamentos"
          sort={sort}
          dir={dir}
          onToggle={(next) => {
            if (sort === next) setDir((d) => (d === "asc" ? "desc" : "asc"));
            else {
              setSort(next);
              setDir("desc");
            }
          }}
        >
          {list.map((row) => (
            <li
              key={row.key}
              className={cn(
                LIST_CARD_ROW_CLASS,
                "grid grid-cols-1 items-center gap-2",
                TABLE_COLS,
                "lg:gap-3",
              )}
            >
              <span className="truncate font-semibold" title={row.label}>
                {row.label}
              </span>
              <span className="text-sm tabular-nums lg:text-right">{formatNumber(row.finished)}</span>
              <span className="text-sm tabular-nums lg:text-right">{formatNumber(row.stillOpen)}</span>
              <span className="text-sm tabular-nums lg:text-right">
                {formatDurationMs(row.responseMeanMs)}
              </span>
              <span className="text-sm tabular-nums lg:text-right">
                {formatDurationMs(row.startMeanMs)}
              </span>
              <span className="text-sm tabular-nums lg:text-right">
                {formatDurationMs(row.serviceMeanMs)}
              </span>
            </li>
          ))}
        </MetricsTable>
      )}
    </PainelCard>
  );
}

function AttendantMetricsTable({
  rows,
  search,
  attribution,
  clock,
}: {
  rows: PainelAttendantRow[];
  search: string;
  attribution: string;
  clock: DashboardClock;
}) {
  const [sort, setSort] = useState<TableSort>("finished");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const list = useMemo(() => {
    const filtered = rows.filter((r) => textMatchesQuery(r.name, search));
    const mul = dir === "asc" ? 1 : -1;
    return [...filtered].sort(
      (a, b) =>
        (attVal(a, sort) - attVal(b, sort)) * mul || a.name.localeCompare(b.name, "pt-BR"),
    );
  }, [rows, search, sort, dir]);

  const d4 = useUiD4Active();
  if (d4) {
    return (
      <PainelCard icon={IconHeadset} title="Atendentes" subtitle={withClock(attribution, clock)}>
        <D4MetricsTable
          label="Atendentes"
          sort={sort}
          dir={dir}
          onToggle={(next) => {
            if (sort === next) setDir((d) => (d === "asc" ? "desc" : "asc"));
            else {
              setSort(next);
              setDir("desc");
            }
          }}
          rows={list.map((row) => ({
            key: row.id,
            name: (
              <span className="d4-dz-who">
                <D4Avatar name={row.name} size="xs" srLabel={false} />
                {row.name}
              </span>
            ),
            row,
          }))}
        />
      </PainelCard>
    );
  }
  return (
    <PainelCard title="Atendentes" subtitle={withClock(attribution, clock)}>
      {list.length === 0 ? (
        <PainelEmpty
          embedded
          title="Não há dados no período"
          description="Nenhum atendimento atribuído neste recorte."
        />
      ) : (
        <MetricsTable
          nameLabel="Atendentes"
          sort={sort}
          dir={dir}
          onToggle={(next) => {
            if (sort === next) setDir((d) => (d === "asc" ? "desc" : "asc"));
            else {
              setSort(next);
              setDir("desc");
            }
          }}
        >
          {list.map((row) => (
            <li
              key={row.id}
              className={cn(
                LIST_CARD_ROW_CLASS,
                "grid grid-cols-1 items-center gap-2",
                TABLE_COLS,
                "lg:gap-3",
              )}
            >
              <span className="truncate font-semibold" title={row.name}>
                {row.name}
              </span>
              <span className="text-sm tabular-nums lg:text-right">{formatNumber(row.finished)}</span>
              <span className="text-sm tabular-nums lg:text-right">{formatNumber(row.stillOpen)}</span>
              <span className="text-sm tabular-nums lg:text-right">
                {formatDurationMs(row.responseMeanMs)}
              </span>
              <span className="text-sm tabular-nums lg:text-right">
                {formatDurationMs(row.startMeanMs)}
              </span>
              <span className="text-sm tabular-nums lg:text-right">
                {formatDurationMs(row.serviceMeanMs)}
              </span>
            </li>
          ))}
        </MetricsTable>
      )}
    </PainelCard>
  );
}

function tableVal(row: PainelDeptTableRow, sort: TableSort): number {
  if (sort === "finished") return row.finished;
  if (sort === "open") return row.stillOpen;
  if (sort === "response") return row.responseMeanMs ?? -1;
  if (sort === "start") return row.startMeanMs ?? -1;
  return row.serviceMeanMs ?? -1;
}

function attVal(row: PainelAttendantRow, sort: TableSort): number {
  if (sort === "finished") return row.finished;
  if (sort === "open") return row.stillOpen;
  if (sort === "response") return row.responseMeanMs ?? -1;
  if (sort === "start") return row.startMeanMs ?? -1;
  return row.serviceMeanMs ?? -1;
}

const D4_METRIC_COLS: { key: TableSort; label: string; name?: string }[] = [
  { key: "finished", label: "Finalizados" },
  { key: "open", label: "Em aberto" },
  { key: "response", label: "Tempo médio resposta", name: "Resposta" },
  { key: "start", label: "Tempo médio iniciar", name: "Início" },
  { key: "service", label: "Tempo médio atendimento", name: "Atendimento" },
];

/** Protótipo `wAttendants()`: tabela ordenável pelas colunas (`table(..., {sortable})`). */
function D4MetricsTable({
  label,
  sort,
  dir,
  onToggle,
  rows,
}: {
  label: string;
  sort: TableSort;
  dir: "asc" | "desc";
  onToggle: (next: TableSort) => void;
  rows: {
    key: string;
    name: ReactNode;
    row: Pick<PainelDeptTableRow, "finished" | "stillOpen" | "responseMeanMs" | "startMeanMs" | "serviceMeanMs">;
  }[];
}) {
  return (
    <D4DashTable
      label={label}
      columns={[
        { label: "Nome" },
        ...D4_METRIC_COLS.map((c) => ({
          label: c.label,
          name: c.name,
          num: true,
          sort: { dir: sort === c.key ? dir : null, onSort: () => onToggle(c.key) },
        })),
      ]}
      rows={rows.map(({ key, name, row }) => ({
        key,
        cells: [
          name,
          formatNumber(row.finished),
          formatNumber(row.stillOpen),
          formatDurationMs(row.responseMeanMs),
          formatDurationMs(row.startMeanMs),
          formatDurationMs(row.serviceMeanMs),
        ],
      }))}
    />
  );
}

function MetricsTable({
  nameLabel,
  sort,
  dir,
  onToggle,
  children,
}: {
  nameLabel: string;
  sort: TableSort;
  dir: "asc" | "desc";
  onToggle: (next: TableSort) => void;
  children: ReactNode;
}) {
  return (
    <>
      <div className={cn(LIST_CARD_HEAD_STATIC_CLASS, "hidden lg:grid", TABLE_COLS)}>
        <ListColumnLabel>{nameLabel}</ListColumnLabel>
        <SortableHeader
          label="Finalizados"
          align="right"
          sort={sort === "finished" ? dir : null}
          onSort={() => onToggle("finished")}
        />
        <SortableHeader
          label="Em aberto"
          align="right"
          sort={sort === "open" ? dir : null}
          onSort={() => onToggle("open")}
        />
        <SortableHeader
          label="Tempo médio resposta"
          align="right"
          sort={sort === "response" ? dir : null}
          onSort={() => onToggle("response")}
        />
        <SortableHeader
          label="Tempo médio iniciar"
          align="right"
          sort={sort === "start" ? dir : null}
          onSort={() => onToggle("start")}
        />
        <SortableHeader
          label="Tempo médio atendimento"
          align="right"
          sort={sort === "service" ? dir : null}
          onSort={() => onToggle("service")}
        />
      </div>
      <ul className={cn(LIST_CARD_STACK_CLASS, "mt-2")}>{children}</ul>
    </>
  );
}

function ServiceChannels({
  block,
  search,
  clock,
  onRetry,
}: {
  block: PainelServiceResult["channels"];
  search: string;
  clock: DashboardClock;
  onRetry: () => void;
}) {
  if (blockPending(block)) return <PainelSkeleton className="min-h-[72px]" />;
  if (isBlockUnavailable(block)) return null;
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  const channels = block.data.channels.filter((r) => textMatchesQuery(r.label, search));
  const motivos = block.data.motivos.filter((r) => textMatchesQuery(r.label, search));
  return (
    <ServicePair
      empty={block.data.channels.length === 0 && block.data.motivos.length === 0}
    >
      <ShortList
        title="Por canal"
        emptyTitle="Não há dados no período"
        rows={channels}
        clock={clock}
      />
      <ShortList
        title="Por motivo"
        emptyTitle="Não há tabulações no período"
        rows={motivos}
        clock={clock}
      />
    </ServicePair>
  );
}

function ShortList({
  title,
  emptyTitle,
  rows,
  clock,
}: {
  title: string;
  emptyTitle: string;
  rows: { key: string; label: string; count: number; firstResponseMedianMs: number | null }[];
  clock: DashboardClock;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    // Protótipo `wChannels()`: barras com "volume · mediana" à direita.
    const max = Math.max(1, ...rows.map((r) => r.count));
    return (
      <PainelCard
        icon={IconMessages}
        title={title}
        subtitle={withClock("Volume e mediana de primeira resposta", clock)}
      >
        {rows.length === 0 ? (
          <PainelEmpty embedded title={emptyTitle} />
        ) : (
          <D4HBars
            label={title}
            rows={rows.map((row) => ({
              id: row.key,
              label: row.label,
              pct: (row.count / max) * 100,
              text: `${formatNumber(row.count)} · ${formatDurationMs(row.firstResponseMedianMs)}`,
              title: `${row.label}: ${formatNumber(row.count)} atendimentos · mediana da 1ª resposta ${formatDurationMs(row.firstResponseMedianMs)}`,
            }))}
          />
        )}
      </PainelCard>
    );
  }
  return (
    <PainelCard title={title} subtitle={withClock("Volume e mediana de primeira resposta", clock)}>
      {rows.length === 0 ? (
        <PainelEmpty embedded title={emptyTitle} />
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.key}
              className="flex items-baseline justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5"
            >
              <span className="min-w-0 truncate font-semibold" title={row.label}>
                {row.label}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                {formatNumber(row.count)} · {formatDurationMs(row.firstResponseMedianMs)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </PainelCard>
  );
}

const D4_SERVICE_EX_ICON = {
  no_reply: IconAlarm,
  open_24h: IconHourglass,
  unassigned: IconUserPlus,
  send_failure: IconAlertTriangle,
} as const;

const SERVICE_EX_COPY = {
  no_reply: { label: "Sem resposta há mais de 1h comercial", icon: <Timer className="size-5" /> },
  open_24h: { label: "Abertas há mais de 24h", icon: <Hourglass className="size-5" /> },
  unassigned: { label: "Sem atendente", icon: <UserMinus className="size-5" /> },
  send_failure: { label: "Falha de envio", icon: <AlertTriangle className="size-5" /> },
} as const;

function ServiceExceptions({
  block,
  onRetry,
}: {
  block: PainelServiceResult["exceptions"];
  onRetry: () => void;
}) {
  const d4 = useUiD4Active();
  if (blockPending(block)) return <PainelSkeleton className="min-h-[72px]" />;
  if (isBlockUnavailable(block)) return null;
  if (!block.ok) return <PainelBlockError message={block.error} onRetry={onRetry} />;
  if (d4) {
    // Protótipo `wAtdExceptions()`: os mesmos quadros das exceções de Negócios.
    return (
      <PainelCard icon={IconAlertTriangle} title="Exceções" subtitle="Clique para abrir a inbox filtrada">
        <div className="d4-dz-exc">
          {block.data.map((row) => {
            const Icon = D4_SERVICE_EX_ICON[row.key];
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
                <span className="d4-dz-exc-l">{SERVICE_EX_COPY[row.key].label}</span>
                <IconChevronRight className="d4-dz-exc-go" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </PainelCard>
    );
  }
  return (
    <PainelCard title="Exceções" subtitle="Clique para abrir a inbox filtrada">
      <div className={KPI_CONTAINER_CLASS}>
      <div className={EXCEPTIONS_GRID_CLASS}>
        {block.data.map((row) => {
          const copy = SERVICE_EX_COPY[row.key];
          return (
            <Link
              key={row.key}
              href={row.href}
              data-painel-exception={row.key}
              className="block min-w-0 rounded-xl outline-none ring-primary focus-visible:ring-2"
            >
              <KpiCard
                icon={copy.icon}
                label={copy.label}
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
