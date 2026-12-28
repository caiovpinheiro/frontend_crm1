"use client";

/**
 * Analytics (/analytics) na nova interface (D4): o miolo de cada aba nas peças da tela irmã
 * Relatórios (cartão com ícone e título, estados de carregando / erro com "Tentar de novo" /
 * vazio, funil em barras, tabela D4). Cada bloco faz a MESMA chamada da clássica: mesma chave do
 * react-query e mesma função de busca, exportadas dos componentes clássicos.
 */
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  IconArrowDown,
  IconArrowUp,
  IconArrowsSort,
  IconChartBar,
  IconChartLine,
  IconChartPie,
  IconFilter,
  IconTrophy,
  IconUsers,
} from "@tabler/icons-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { D4Avatar, D4Kpi, D4State } from "@/components/crm/d4";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { SegmentedToggle } from "@/components/crm/dashboard/segmented-toggle";
import { fetchForecast } from "@/components/analytics/forecast-chart";
import { fetchFunnel } from "@/components/analytics/funnel-chart";
import { fetchRevenue, type GroupBy } from "@/components/analytics/revenue-chart";
import { fetchSources, type SourceRow } from "@/components/analytics/sources-chart";
import { fetchTeam, type TeamRow } from "@/components/analytics/team-table";
import { fetchStageRanking, type StageRankingStage } from "@/components/dashboard/widgets/stage-ranking-widget";
import { usePipelinesQuery } from "@/features/shared/queries/pipelines";

import type { ReportQuery } from "./reports-d4-data";
import { Card, Chart, FunnelRowsD4 } from "./reports-d4-tabs";

const CHART = ["var(--d-chart-1)", "var(--d-chart-2)", "var(--d-chart-3)", "var(--d-chart-4)"];
export const TIP = { borderRadius: 12, fontSize: 12, border: "none", background: "var(--card)", boxShadow: "var(--elev-2)", color: "var(--foreground)" } as const;
export const AXIS = { fontSize: 11, fill: "var(--d-chart-axis)" } as const;

const num = (v: number) => Math.round(v).toLocaleString("pt-BR");
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const brl0 = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const compact = (v: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 0 }).format(v);
const pct1 = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${num(n)} ${varios}`);

function wrap<T>(q: { data: T | undefined; isLoading: boolean; isError: boolean; refetch: () => unknown }): ReportQuery<T> {
  return { data: q.data, loading: q.isLoading, error: q.isError, refetch: () => void q.refetch() };
}

/** "2026-12-03" ou ISO → "03/12". */
function dm(date: string): string {
  const d = date.slice(0, 10).split("-");
  return d.length === 3 ? `${d[2]}/${d[1]}` : date;
}
/** "2026-12-03" ou ISO → "03/12/2026". */
function dmy(date: string): string {
  const d = date.slice(0, 10).split("-");
  return d.length === 3 ? `${d[2]}/${d[1]}/${d[0]}` : date;
}

function DataTable({ head, rows }: { head: { label: string; right?: boolean }[]; rows: (string | number)[][] }) {
  return (
    <details className="d4-rp-data">
      <summary>Ver dados em tabela</summary>
      <div className="d4-stbl-wrap">
        <table className="d4-stbl d4-rp-tbl">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h.label} scope="col" data-d4-align={h.right ? "right" : undefined}>
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} data-label={head[j].label} data-d4-align={head[j].right ? "right" : undefined} className={head[j].right ? "d4-num" : undefined}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/* ───────── Receita ───────── */

const GROUPS: { value: GroupBy; label: string }[] = [
  { value: "day", label: "Dia" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
];

export function RevenueD4({ from, to, compact: isCompact }: { from: string; to: string; compact?: boolean }) {
  const [groupBy, setGroupBy] = React.useState<GroupBy>("day");
  const gradId = React.useId().replace(/:/g, "");
  const q = useQuery({
    queryKey: ["analytics-revenue", from, to, groupBy],
    queryFn: () => fetchRevenue(from, to, groupBy),
    enabled: Boolean(from && to),
  });
  const per = GROUPS.find((g) => g.value === groupBy)?.label.toLowerCase();
  return (
    <div className="d4-rp-bento">
      <Card
        cls="c12"
        icon={IconChartLine}
        id={isCompact ? "d4-k1-an-rev-o" : "d4-k1-an-rev"}
        title={isCompact ? "Receita no período" : "Performance do período"}
        meta={`Receita de negócios ganhos, por ${per}`}
        actions={isCompact ? undefined : <SegmentedToggle label="Agrupar por" value={groupBy} options={GROUPS} onChange={setGroupBy} />}
      >
        <Chart q={wrap(q)} empty={(d) => d.length === 0}>
          {(rows) => (
            <>
              <div className="d4-k1-an-plot" role="img" aria-label="Receita no período; os números estão na tabela abaixo do gráfico.">
                <ResponsiveContainer width="100%" height={isCompact ? 220 : 300}>
                  <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`rv-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={CHART[0]} stopOpacity={0.28} />
                        <stop offset="100%" stopColor={CHART[0]} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--d-chart-grid)" />
                    <XAxis dataKey="date" tickFormatter={dm} tick={AXIS} axisLine={false} tickLine={false} interval="equidistantPreserveStart" minTickGap={16} />
                    <YAxis tickFormatter={(v) => compact(Number(v))} tick={AXIS} axisLine={false} tickLine={false} width={48} />
                    <Tooltip
                      contentStyle={TIP}
                      labelFormatter={(v) => dmy(String(v))}
                      formatter={(v, _n, item) => {
                        const c = (item?.payload as { count?: number } | undefined)?.count;
                        return [c != null ? `${brl(Number(v))} · ${plural(c, "negócio", "negócios")}` : brl(Number(v)), "Receita"];
                      }}
                    />
                    <Area type="monotone" dataKey="revenue" stroke={CHART[0]} strokeWidth={2} fill={`url(#rv-${gradId})`} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <DataTable
                head={[{ label: "Data" }, { label: "Receita", right: true }, { label: "Negócios", right: true }]}
                rows={rows.map((r) => [dmy(r.date), brl0(r.revenue), num(r.count)])}
              />
            </>
          )}
        </Chart>
      </Card>
    </div>
  );
}

/* ───────── Funil ───────── */

export function FunnelD4({ pipelineId, pipelineName }: { pipelineId: string; pipelineName?: string }) {
  const q = useQuery({
    queryKey: ["analytics-funnel", pipelineId],
    queryFn: () => fetchFunnel(pipelineId),
    enabled: Boolean(pipelineId),
  });
  return (
    <div className="d4-rp-bento">
      <Card cls="c12" icon={IconFilter} id="d4-k1-an-fn" title="Funil de conversão" meta={pipelineName ? `Funil ${pipelineName}` : undefined}>
        {pipelineId ? (
          <Chart q={wrap(q)} empty={(d) => d.length === 0}>
            {(rows) => <FunnelRowsD4 rows={rows} />}
          </Chart>
        ) : (
          <D4State kind="empty" icon={IconFilter} title="Nenhum pipeline escolhido" text="Escolha um pipeline no seletor acima." headingLevel={3} />
        )}
      </Card>
    </div>
  );
}

/* ───────── Ranking por etapa ───────── */

type Metric = "count" | "value";

export function StageRankingD4({ pipelineId, from, to }: { pipelineId: string | null; from: string; to: string }) {
  const [metric, setMetric] = React.useState<Metric>("count");
  const pipelinesQuery = usePipelinesQuery<{ id: string; name: string }>();
  const resolvedPipelineId = pipelineId ?? pipelinesQuery.data?.[0]?.id ?? null;
  const q = useQuery({
    queryKey: ["stage-ranking", resolvedPipelineId, from, to],
    queryFn: () => fetchStageRanking(resolvedPipelineId!, from, to),
    enabled: !!resolvedPipelineId,
    staleTime: 30_000,
  });
  const toggle = (
    <SegmentedToggle
      label="Medir por"
      value={metric}
      options={[
        { value: "count", label: "Quantidade" },
        { value: "value", label: "Valor" },
      ]}
      onChange={setMetric}
    />
  );
  return (
    <div className="d4-rp-bento">
      <Card cls="c12" icon={IconTrophy} id="d4-k1-an-rk" title="Agentes por etapa do funil" meta="Negócios abertos com agente atribuído" actions={toggle}>
        {!resolvedPipelineId ? (
          <D4State kind="empty" icon={IconTrophy} title="Nenhum pipeline configurado" text="Configure um pipeline para ver o ranking por etapa." headingLevel={3} />
        ) : (
          <Chart q={wrap(q)} empty={(d) => d.stages.length === 0 || !d.stages.some((s) => s.agents.length > 0)}>
            {(data) => (
              <div className="d4-k1-an-stages">
                {data.stages.map((s) => (
                  <StageBlock key={s.stageId} stage={s} metric={metric} />
                ))}
              </div>
            )}
          </Chart>
        )}
      </Card>
    </div>
  );
}

function StageBlock({ stage, metric }: { stage: StageRankingStage; metric: Metric }) {
  const top = stage.agents.slice(0, 5);
  const total = metric === "count" ? stage.totalCount : stage.totalValue;
  const fmt = (v: number) => (metric === "count" ? num(v) : brl0(v));
  return (
    <section className="d4-k1-an-stage" aria-label={stage.stageName}>
      <h3 className="d4-k1-an-stage-h">
        <span className="d4-k1-an-dot" style={{ background: stage.stageColor || CHART[0] }} aria-hidden />
        <span className="d4-k1-an-stage-n">{stage.stageName}</span>
        <span className="d4-num">{fmt(total)}</span>
      </h3>
      {top.length === 0 ? (
        <p className="d4-rp-meta">Sem negócios</p>
      ) : (
        <ol className="d4-rp-rank d4-k1-an-rank">
          {top.map((a, i) => {
            const v = metric === "count" ? a.count : a.value;
            return (
              <li key={a.userId}>
                <span className="d4-rp-rank-pos d4-num">
                  {i + 1}
                  <span className="d4-sr">º lugar</span>
                </span>
                <D4Avatar name={a.name} seed={a.userId} imageUrl={a.avatarUrl ?? undefined} size="sm" srLabel={false} />
                <span className="d4-rp-rank-main">
                  <strong>{a.name}</strong>
                  <span className="d4-rp-meter">
                    <span style={{ width: `${total > 0 ? Math.min(100, (v / total) * 100) : 0}%` }} />
                  </span>
                </span>
                <strong className="d4-num">{fmt(v)}</strong>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/* ───────── Equipe ───────── */

type SortKey = "userName" | "dealsWon" | "dealsLost" | "revenue" | "activitiesCompleted" | "avgCycleTime";
const TEAM_COLS: { key: SortKey; label: string; right?: boolean }[] = [
  { key: "userName", label: "Vendedor" },
  { key: "dealsWon", label: "Ganhos", right: true },
  { key: "dealsLost", label: "Perdidos", right: true },
  { key: "revenue", label: "Receita", right: true },
  { key: "activitiesCompleted", label: "Tarefas", right: true },
  { key: "avgCycleTime", label: "Tempo médio", right: true },
];

export function TeamD4({ from, to }: { from: string; to: string }) {
  const [sortKey, setSortKey] = React.useState<SortKey>("revenue");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const q = useQuery({
    queryKey: ["analytics-team", from, to],
    queryFn: () => fetchTeam(from, to),
    enabled: Boolean(from && to),
  });
  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "userName" ? "asc" : "desc");
    }
  };
  return (
    <div className="d4-rp-bento">
      <Card cls="c12" icon={IconUsers} id="d4-k1-an-tm" title="Desempenho da equipe" meta="Ganhos, receita e atividades no período selecionado">
        <Chart q={wrap(q)} empty={(d) => d.length === 0}>
          {(rows) => <TeamTableD4 rows={rows} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />}
        </Chart>
      </Card>
    </div>
  );
}

function TeamTableD4({ rows, sortKey, sortDir, onSort }: { rows: TeamRow[]; sortKey: SortKey; sortDir: "asc" | "desc"; onSort: (k: SortKey) => void }) {
  // Mesmas regras da clássica: "Destaque" para quem tem a maior receita (> 0); ordenação por coluna.
  let best = rows[0];
  for (const r of rows) if (r.revenue > best.revenue) best = r;
  const sorted = [...rows].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    const va = a[sortKey];
    const vb = b[sortKey];
    if (typeof va === "string" && typeof vb === "string") return va.localeCompare(vb, "pt-BR") * dir;
    return ((va as number) - (vb as number)) * dir;
  });
  return (
    <div className="d4-stbl-wrap">
      <table className="d4-stbl d4-rp-tbl d4-k1-an-team">
        <thead>
          <tr>
            {TEAM_COLS.map((c) => {
              const on = sortKey === c.key;
              const Icon = !on ? IconArrowsSort : sortDir === "asc" ? IconArrowUp : IconArrowDown;
              return (
                <th key={c.key} scope="col" data-d4-align={c.right ? "right" : undefined} aria-sort={on ? (sortDir === "asc" ? "ascending" : "descending") : undefined}>
                  <button type="button" className="d4-k1-an-sort" onClick={() => onSort(c.key)}>
                    <span>{c.label}</span>
                    <Icon aria-hidden data-on={on ? "" : undefined} />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const top = r.userId === best.userId && r.revenue > 0;
            return (
              <tr key={r.userId}>
                <td data-label="Vendedor">
                  <span className="d4-k1-an-agent">
                    <D4Avatar name={r.userName || "?"} seed={r.userId} size="sm" srLabel={false} />
                    <span>{r.userName}</span>
                    {top ? <D4Badge tone="info">Destaque</D4Badge> : null}
                  </span>
                </td>
                <td data-label="Ganhos" data-d4-align="right" className="d4-num">{num(r.dealsWon)}</td>
                <td data-label="Perdidos" data-d4-align="right" className="d4-num">{num(r.dealsLost)}</td>
                <td data-label="Receita" data-d4-align="right" className="d4-num">{brl0(r.revenue)}</td>
                <td data-label="Tarefas" data-d4-align="right" className="d4-num">{num(r.activitiesCompleted)}</td>
                <td data-label="Tempo médio" data-d4-align="right" className="d4-num">
                  {r.avgCycleTime.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} {r.avgCycleTime === 1 ? "dia" : "dias"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ───────── Fontes ───────── */

export const SOURCES_OTHERS = "Outros";

/** Rosca de fontes sem repetir cor: até 4 fontes, uma cor cada; com mais, as 3 maiores + "Outros". */
export function sourceSlicesD4(rows: SourceRow[]): { key: string; label: string; value: number; color: string }[] {
  const sorted = [...rows].sort((a, b) => b.contactCount - a.contactCount);
  if (sorted.length <= CHART.length) return sorted.map((r, i) => ({ key: r.source, label: r.source, value: r.contactCount, color: CHART[i] }));
  const head = sorted.slice(0, CHART.length - 1).map((r, i) => ({ key: r.source, label: r.source, value: r.contactCount, color: CHART[i] }));
  const rest = sorted.slice(CHART.length - 1).reduce((n, r) => n + r.contactCount, 0);
  return [...head, { key: "__outros", label: SOURCES_OTHERS, value: rest, color: CHART[CHART.length - 1] }];
}

export function SourcesD4({ from, to }: { from: string; to: string }) {
  const q = useQuery({
    queryKey: ["analytics-sources", from, to],
    queryFn: () => fetchSources(from, to),
    enabled: Boolean(from && to),
  });
  return (
    <div className="d4-rp-bento">
      <Card cls="c12" icon={IconChartPie} id="d4-k1-an-src" title="Fontes de leads" meta="Distribuição de contatos e performance por origem">
        <Chart q={wrap(q)} empty={(d) => d.length === 0}>
          {(rows) => {
            const slices = sourceSlicesD4(rows);
            const colorOf = new Map(slices.map((s) => [s.key, s.color]));
            return (
              <div className="d4-k1-an-src">
                <div className="d4-k1-an-donut">
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={slices} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={62} outerRadius={92} paddingAngle={2} stroke="var(--card)">
                        {slices.map((s) => (
                          <Cell key={s.key} fill={s.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={TIP} formatter={(v) => [plural(Number(v), "contato", "contatos"), ""]} separator="" />
                    </PieChart>
                  </ResponsiveContainer>
                  <ul className="d4-k1-an-legend">
                    {slices.map((s) => (
                      <li key={s.key}>
                        <span className="d4-k1-an-dot" style={{ background: s.color }} aria-hidden />
                        <span>{s.label}</span>
                        <span className="d4-k1-num">{num(s.value)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="d4-stbl-wrap">
                  <table className="d4-stbl d4-rp-tbl">
                    <thead>
                      <tr>
                        <th scope="col">Fonte</th>
                        <th scope="col" data-d4-align="right">Contatos</th>
                        <th scope="col" data-d4-align="right">Negócios</th>
                        <th scope="col" data-d4-align="right">Receita</th>
                        <th scope="col" data-d4-align="right">Conversão</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...rows]
                        .sort((a, b) => b.contactCount - a.contactCount)
                        .map((r) => (
                          <tr key={r.source}>
                            <td data-label="Fonte">
                              <span className="d4-k1-an-agent">
                                <span className="d4-k1-an-dot" style={{ background: colorOf.get(r.source) ?? CHART[CHART.length - 1] }} aria-hidden />
                                <span>{r.source}</span>
                              </span>
                            </td>
                            <td data-label="Contatos" data-d4-align="right" className="d4-num">{num(r.contactCount)}</td>
                            <td data-label="Negócios" data-d4-align="right" className="d4-num">{num(r.dealCount)}</td>
                            <td data-label="Receita" data-d4-align="right" className="d4-num">{brl0(r.revenue)}</td>
                            <td data-label="Conversão" data-d4-align="right" className="d4-num">{pct1(r.conversionRate)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }}
        </Chart>
      </Card>
    </div>
  );
}

/* ───────── Previsão ───────── */

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function ForecastD4({ pipelineId }: { pipelineId?: string }) {
  const q = useQuery({
    queryKey: ["analytics-forecast", pipelineId ?? "all"],
    queryFn: () => fetchForecast(pipelineId),
  });
  const total = q.data?.totalWeightedValue;
  return (
    <>
      <section className="d4-ag-kpis d4-rp-kpis d4-k1-an-fckpi" aria-label="Indicadores da previsão">
        <D4Kpi
          icon={<IconChartBar aria-hidden />}
          label="Pipeline ponderado"
          value={typeof total === "number" ? brl0(total) : q.isLoading ? "…" : "—"}
          hint={`Valor dos negócios abertos × probabilidade da etapa${pipelineId ? " (pipeline selecionado)" : " (todos os pipelines)"}`}
        />
      </section>
      <div className="d4-rp-bento">
        <Card cls="c12" icon={IconChartLine} id="d4-k1-an-fc" title="Previsão para os próximos meses" meta="Receita prevista por mês (ponderada + distribuição do saldo)">
          <Chart q={wrap(q)} empty={(d) => (d.forecast ?? []).length === 0}>
            {(d) => {
              const rows = (d.forecast ?? []).map((r) => ({ ...r, label: monthLabel(r.month) }));
              return (
                <>
                  <div className="d4-k1-an-plot" role="img" aria-label="Receita prevista por mês; os números estão na tabela abaixo do gráfico.">
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--d-chart-grid)" />
                        <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={(v) => compact(Number(v))} tick={AXIS} axisLine={false} tickLine={false} width={48} />
                        <Tooltip contentStyle={TIP} cursor={{ fill: "var(--d-chart-fill)" }} formatter={(v) => [brl(Number(v)), "Previsão mensal"]} />
                        <Bar dataKey="predictedRevenue" fill={CHART[0]} radius={[6, 6, 0, 0]} maxBarSize={48} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <DataTable head={[{ label: "Mês" }, { label: "Previsão", right: true }]} rows={rows.map((r) => [r.label, brl0(r.predictedRevenue)])} />
                </>
              );
            }}
          </Chart>
        </Card>
      </div>
    </>
  );
}
