"use client";

/**
 * Relatórios na nova interface (D4): blocos das abas Vendas e Atendimento do
 * protótipo (`#/reports`, d4-m2.js). Cada bloco só mostra o que a API entrega;
 * o que o protótipo mostra e a API não tem leva o selo "Dado pendente" ao lado do nome.
 */
import * as React from "react";
import {
  IconAlertCircle,
  IconCash,
  IconChartBar,
  IconChartLine,
  IconChartPie,
  IconClock,
  IconChartFunnel,
  IconMessages,
  IconMoodSmile,
  IconPercentage,
  IconReceipt,
  IconRefresh,
  IconShieldCheck,
  IconTable,
  IconTrophy,
} from "@tabler/icons-react";

import { D4Avatar, D4Callout, D4ChannelChip, D4Kpi, D4State } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";

import type {
  FunnelRow,
  InboxMetrics,
  ReportQuery,
  ReportsSalesData,
  ReportsServiceData,
  SalesCompare,
} from "./reports-d4-data";

const num = (v: number) => Math.round(v).toLocaleString("pt-BR");
export const brl0 = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const pct1 = (v: number) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const delta = (cur: number, prev: number): number | undefined => (prev > 0 ? ((cur - prev) / prev) * 100 : undefined);

export function formatMinutes(mins: number): string {
  if (mins < 1) return "< 1 min";
  if (mins < 60) return `${Math.round(mins)} min`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

/** Mesma conta da API (`conversionRate` em analytics.ts do backend): ganhos ÷ (ganhos + perdidos). */
export function winRate(won: number, lost: number): number {
  const decided = won + lost;
  return decided > 0 ? Math.round((won / decided) * 10000) / 100 : 0;
}

export function ReportsKpiSkeleton() {
  return (
    <>
      <div className="d4-ag-kpis d4-rp-kpis" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <D4Skeleton key={i} className="d4-ag-sk" />
        ))}
      </div>
      <div className="d4-rp-bento" aria-hidden>
        <D4Skeleton className="d4-ag-sk d4-ag-sk-card" />
        <D4Skeleton className="d4-ag-sk d4-ag-sk-card" />
      </div>
    </>
  );
}

export function Card({
  cls,
  icon: Icon,
  id,
  title,
  meta,
  pending,
  actions,
  children,
}: {
  cls: "c6" | "c12" | "c8" | "c4";
  icon: React.ComponentType<{ "aria-hidden"?: boolean }>;
  id: string;
  title: string;
  meta?: string;
  /** Bloco ainda sem dado: selo ao lado do título, com a explicação. */
  pending?: string;
  /** Controles do cartão (ex.: Dia | Semana | Mês), à direita do título. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="d4-rp-card" data-span={cls} aria-labelledby={id}>
      <header className="d4-rp-card-head">
        <span className="d4-rp-ic" aria-hidden>
          <Icon aria-hidden />
        </span>
        <div>
          {pending ? (
            <span className="d4-rp-tt">
              <h2 id={id}>{title}</h2>
              <D4PendingBadge title={pending} />
            </span>
          ) : (
            <h2 id={id}>{title}</h2>
          )}
          {meta ? <p className="d4-rp-meta">{meta}</p> : null}
        </div>
        {actions ? <div className="d4-k1-card-act">{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}

/** Estados de um gráfico (carregando, erro com "Tentar de novo", vazio). */
export function Chart<T>({
  q,
  empty,
  children,
}: {
  q: ReportQuery<T>;
  empty: (data: T) => boolean;
  children: (data: T) => React.ReactNode;
}) {
  if (q.loading)
    return (
      <div aria-busy="true" className="d4-rp-ld">
        <D4Skeleton className="d4-ag-sk d4-ag-sk-card" />
        <span className="d4-sr" role="status">
          Carregando o gráfico…
        </span>
      </div>
    );
  if (q.error || !q.data)
    return (
      <D4Callout
        tone="danger"
        icon={IconAlertCircle}
        title="Não foi possível carregar este gráfico"
        actions={
          <button type="button" className="d4-btn" onClick={q.refetch}>
            <IconRefresh aria-hidden />
            <span>Tentar de novo</span>
          </button>
        }
      >
        Os outros indicadores estão atualizados. Tente carregar de novo.
      </D4Callout>
    );
  if (empty(q.data))
    return <D4State kind="empty" icon={IconChartBar} title="Sem dados neste período" text="Escolha outro período." headingLevel={3} />;
  return <>{children(q.data)}</>;
}

function PendingBlock({ children }: { children: React.ReactNode }) {
  return (
    <div className="d4-rp-pend">
      <p className="d4-rp-meta">{children}</p>
    </div>
  );
}

/* ───────── Vendas ───────── */

const STAGE_VARS = ["--d-stage-1", "--d-stage-2", "--d-stage-3", "--d-stage-4", "--status-success"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTHS_LONG = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/**
 * Mês que ainda não fechou dentro do período pedido: o do último dia com dado (`to`, ou hoje se `to` já passou de hoje),
 * quando esse dia não é o fim do mês ou é o próprio dia de hoje. `null` = todos os meses estão fechados.
 */
export function partialMonth(to: string | undefined, today = new Date()): { year: number; month: number; day: number } | null {
  if (!to) return null;
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const end = to < iso ? to : iso;
  const [year, month, day] = end.split("-").map(Number) as [number, number, number];
  if (end !== iso && day === new Date(year, month, 0).getDate()) return null;
  return { year, month: month - 1, day };
}

function TableSummary() {
  return (
    <summary>
      <IconTable aria-hidden />
      Ver dados em tabela
    </summary>
  );
}

const VS = "vs. período anterior";

export function SalesKpis({ compare }: { compare: ReportQuery<SalesCompare> }) {
  const cur = compare.data?.current;
  const prev = compare.data?.previous;
  const v = (f: (m: NonNullable<typeof cur>) => number, fmt: (n: number) => string) => (cur ? fmt(f(cur)) : "—");
  const d = (f: (m: NonNullable<typeof cur>) => number) => (cur && prev ? delta(f(cur), f(prev)) : undefined);
  // Taxa contra taxa: a diferença é em pontos. Sem negócio decidido no período anterior não há taxa para comparar.
  const points = cur && prev && prev.wonDeals + prev.lostDeals > 0 ? cur.conversionRate - prev.conversionRate : undefined;
  return (
    <section className="d4-ag-kpis d4-rp-kpis" aria-label="Indicadores de vendas">
      <D4Kpi icon={<IconCash aria-hidden />} label="Receita ganha" value={v((m) => m.totalRevenue, brl0)} delta={d((m) => m.totalRevenue)} vs={VS} />
      <D4Kpi icon={<IconTrophy aria-hidden />} label="Negócios ganhos" value={v((m) => m.wonDeals, num)} delta={d((m) => m.wonDeals)} vs={VS} />
      <D4Kpi icon={<IconPercentage aria-hidden />} label="Taxa de conversão" value={v((m) => m.conversionRate, pct1)} delta={points} deltaUnit="" vs={`pontos ${VS}`} />
      <D4Kpi icon={<IconReceipt aria-hidden />} label="Ticket médio" value={v((m) => m.avgDealSize, brl0)} delta={d((m) => m.avgDealSize)} vs={VS} />
    </section>
  );
}

export function SalesBlocks({ sales }: { sales: ReportsSalesData }) {
  const partial = partialMonth(sales.revenueTo);
  const year = sales.revenueTo?.slice(0, 4);
  return (
    <div className="d4-rp-bento">
      <Card cls="c6" icon={IconChartFunnel} id="d4-rp-funnel-t" title="Funil de conversão" meta={sales.funnelName ? `Funil ${sales.funnelName}` : undefined}>
        <Chart q={sales.funnel} empty={(d) => d.length === 0}>
          {(rows) => <FunnelRowsD4 rows={rows} legend />}
        </Chart>
      </Card>

      <Card cls="c6" icon={IconChartBar} id="d4-rp-rev-t" title="Receita por mês" meta={`${year ?? "Ano do período"} · em milhares de R$`}>
        <Chart q={sales.revenue} empty={(d) => d.length === 0}>
          {(rows) => {
            const months = rows.map((r) => {
              const dt = new Date(r.date);
              return {
                label: MONTHS[dt.getUTCMonth()] ?? r.date,
                v: Math.round((r.revenue / 1000) * 10) / 10,
                partial: !!partial && dt.getUTCFullYear() === partial.year && dt.getUTCMonth() === partial.month,
              };
            });
            const max = Math.max(...months.map((m) => m.v), 1) * 1.06;
            return (
              <>
                <ol className="d4-rp-mbars" aria-label="Receita ganha por mês">
                  {months.map((m, i) => (
                    <li key={m.label + i} data-partial={m.partial ? "" : undefined}>
                      <span className="d4-rp-mbar-v d4-num">{m.v.toLocaleString("pt-BR")}</span>
                      <span className="d4-rp-mbar-col" style={{ "--v": `${(m.v / max) * 100}%` } as React.CSSProperties} />
                      <span className="d4-rp-mbar-l">
                        {m.label}
                        {m.partial ? <span className="d4-sr"> (parcial)</span> : null}
                      </span>
                    </li>
                  ))}
                </ol>
                <ul className="d4-rp-legend">
                  {months.some((m) => !m.partial) ? (
                    <li>
                      <span className="d4-rp-mk" aria-hidden /> Mês fechado
                    </li>
                  ) : null}
                  {partial && months.some((m) => m.partial) ? (
                    <li>
                      <span className="d4-rp-mk" data-partial="" aria-hidden /> {MONTHS_LONG[partial.month]} parcial, até o dia {partial.day}
                    </li>
                  ) : null}
                </ul>
                <details className="d4-rp-data">
                  <TableSummary />
                  <div className="d4-stbl-wrap">
                    <table className="d4-stbl d4-rp-tbl">
                      <thead>
                        <tr>
                          <th scope="col">Mês</th>
                          <th scope="col" data-d4-align="right">Receita (R$ mil)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {months.map((m, i) => (
                          <tr key={m.label + i}>
                            <td data-label="Mês">
                              {m.label}
                              {m.partial ? " (parcial)" : ""}
                            </td>
                            <td data-label="Receita (R$ mil)" data-d4-align="right" className="d4-num">{m.v.toLocaleString("pt-BR")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            );
          }}
        </Chart>
      </Card>

      <Card cls="c12" icon={IconTrophy} id="d4-rp-rank-t" title="Ranking da equipe" meta="Receita ganha no período">
        <Chart q={sales.team} empty={(d) => d.length === 0}>
          {(rows) => {
            const sorted = [...rows].sort((a, b) => b.revenue - a.revenue);
            const best = Math.max(sorted[0]?.revenue ?? 0, 1);
            return (
              <>
                <ol className="d4-rp-rank">
                  {sorted.map((r, i) => (
                    <li key={r.userId}>
                      <span className="d4-rp-rank-pos d4-num">
                        {i + 1}
                        <span className="d4-sr">º lugar</span>
                      </span>
                      <D4Avatar name={r.userName} size="md" />
                      <span className="d4-rp-rank-main">
                        <strong>{r.userName}</strong>
                        <span className="d4-rp-meta">
                          {r.dealsWon === 1 ? "1 negócio ganho" : `${num(r.dealsWon)} negócios ganhos`} · conversão de{" "}
                          {winRate(r.dealsWon, r.dealsLost).toLocaleString("pt-BR")}%
                        </span>
                        <span className="d4-rp-meter">
                          <span style={{ width: `${(r.revenue / best) * 100}%` }} />
                        </span>
                      </span>
                      <strong className="d4-num">{brl0(r.revenue)}</strong>
                    </li>
                  ))}
                </ol>
                <details className="d4-rp-data">
                  <TableSummary />
                  <div className="d4-stbl-wrap">
                    <table className="d4-stbl d4-rp-tbl">
                      <thead>
                        <tr>
                          <th scope="col">Pessoa</th>
                          <th scope="col" data-d4-align="right">Negócios ganhos</th>
                          <th scope="col" data-d4-align="right">Receita</th>
                          <th scope="col" data-d4-align="right">Conversão</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sorted.map((r) => (
                          <tr key={r.userId}>
                            <td data-label="Pessoa">{r.userName}</td>
                            <td data-label="Negócios ganhos" data-d4-align="right" className="d4-num">{num(r.dealsWon)}</td>
                            <td data-label="Receita" data-d4-align="right" className="d4-num">{brl0(r.revenue)}</td>
                            <td data-label="Conversão" data-d4-align="right" className="d4-num">{winRate(r.dealsWon, r.dealsLost).toLocaleString("pt-BR")}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            );
          }}
        </Chart>
      </Card>
    </div>
  );
}

/** Funil em barras (protótipo de Relatórios) + "Ver dados em tabela". Serve a Relatórios e a Analytics. */
export function FunnelRowsD4({ rows, legend = false }: { rows: FunnelRow[]; legend?: boolean }) {
  const sorted = [...rows].sort((a, b) => a.stagePosition - b.stagePosition);
  const top = Math.max(sorted[0]?.dealCount ?? 0, 1);
  return (
    <>
      <ol className="d4-rp-funnel">
        {sorted.map((r, i) => (
          <li
            key={r.stageName + i}
            style={{ "--w": `${(r.dealCount / top) * 100}%`, "--c": `var(${STAGE_VARS[Math.min(i, STAGE_VARS.length - 1)]})` } as React.CSSProperties}
          >
            <span className="d4-rp-fn-name">
              {r.stageName}
              <span className="d4-rp-meta">
                {i === 0 || r.conversionFromPrevious == null
                  ? "Entrada do funil"
                  : `${r.conversionFromPrevious.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da etapa anterior`}
              </span>
            </span>
            <span className="d4-rp-fn-track">
              <span className="d4-rp-fn-bar" />
            </span>
            <span className="d4-rp-fn-val">
              <strong className="d4-num">{num(r.dealCount)}</strong>
              <span className="d4-rp-meta d4-num">{r.totalValue ? brl0(r.totalValue) : "sem valor"}</span>
            </span>
          </li>
        ))}
      </ol>
      {legend ? (
        <ul className="d4-rp-legend" aria-hidden>
          {sorted.map((r, i) => (
            <li key={r.stageName + i}>
              <span className="d4-rp-mk" style={{ background: `var(${STAGE_VARS[Math.min(i, STAGE_VARS.length - 1)]})` }} /> {r.stageName}
            </li>
          ))}
        </ul>
      ) : null}
      <details className="d4-rp-data">
        <TableSummary />
        <div className="d4-stbl-wrap">
          <table className="d4-stbl d4-rp-tbl">
            <thead>
              <tr>
                <th scope="col">Etapa</th>
                <th scope="col" data-d4-align="right">Negócios</th>
                <th scope="col" data-d4-align="right">Valor</th>
                <th scope="col" data-d4-align="right">Da etapa anterior</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r, i) => (
                <tr key={r.stageName + i}>
                  <td data-label="Etapa">{r.stageName}</td>
                  <td data-label="Negócios" data-d4-align="right" className="d4-num">{num(r.dealCount)}</td>
                  <td data-label="Valor" data-d4-align="right" className="d4-num">{r.totalValue ? brl0(r.totalValue) : "—"}</td>
                  <td data-label="Da etapa anterior" data-d4-align="right" className="d4-num">
                    {i && r.conversionFromPrevious != null ? `${r.conversionFromPrevious.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

/* ───────── Atendimento ───────── */

export function ServiceKpis({ inbox }: { inbox: ReportQuery<InboxMetrics> }) {
  const d = inbox.data;
  return (
    <section className="d4-ag-kpis d4-rp-kpis" aria-label="Indicadores de atendimento">
      <D4Kpi icon={<IconMessages aria-hidden />} label="Conversas atendidas" value={d ? num(d.totalConversations ?? 0) : "—"} />
      <D4Kpi
        icon={<IconClock aria-hidden />}
        label="Primeira resposta (média)"
        value={d ? formatMinutes(d.avgFirstResponseMinutes ?? 0) : "—"}
      />
      <D4Kpi icon={<IconShieldCheck aria-hidden />} label="SLA cumprido" value="—" help={<D4PendingBadge title="O CRM ainda não mede o prazo de atendimento." />} />
      <D4Kpi icon={<IconMoodSmile aria-hidden />} label="Satisfação" value="—" help={<D4PendingBadge title="O CRM ainda não pergunta ao cliente se ele ficou satisfeito." />} />
    </section>
  );
}

const CHANNEL_LABEL: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  email: "E-mail",
  webchat: "Chat do site",
  sms: "SMS",
  telegram: "Telegram",
};

export function ServiceBlocks({ service }: { service: ReportsServiceData }) {
  const { inbox } = service;
  return (
    <div className="d4-rp-bento">
      <Card cls="c8" icon={IconChartLine} id="d4-rp-fr-t" title="Tempo de primeira resposta" meta="Mediana por dia" pending="O CRM ainda não guarda o tempo de primeira resposta dia a dia.">
        <PendingBlock>
          Ainda não dá para ver o tempo dia a dia nem a meta.
          {inbox.data ? ` Média do período: ${formatMinutes(inbox.data.avgFirstResponseMinutes ?? 0)}.` : ""}
        </PendingBlock>
      </Card>

      <Card cls="c4" icon={IconChartPie} id="d4-rp-vc-t" title="Volume por canal" meta="Conversas no período">
        <Chart q={inbox} empty={(d) => !d.byChannel?.length}>
          {(d) => {
            const total = (d.byChannel ?? []).reduce((n, c) => n + c.count, 0) || 1;
            const top = Math.max(...(d.byChannel ?? []).map((c) => c.count), 1);
            const rows = [...(d.byChannel ?? [])].sort((a, b) => b.count - a.count);
            return (
              <>
                <ul className="d4-rp-hbars">
                  {rows.map((c) => (
                    <li key={c.channel}>
                      <span className="d4-rp-hb-top">
                        <D4ChannelChip channel={c.channel} />
                        <strong className="d4-num">{num(c.count)}</strong>
                        <span className="d4-rp-meta d4-num">{Math.round((c.count / total) * 100)}%</span>
                      </span>
                      <span className="d4-rp-hb-track">
                        <span className="d4-rp-hb-bar" style={{ width: `${(c.count / top) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
                <details className="d4-rp-data">
                  <TableSummary />
                  <div className="d4-stbl-wrap">
                    <table className="d4-stbl d4-rp-tbl">
                      <thead>
                        <tr>
                          <th scope="col">Canal</th>
                          <th scope="col" data-d4-align="right">Conversas</th>
                          <th scope="col" data-d4-align="right">Participação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((c) => (
                          <tr key={c.channel}>
                            <td data-label="Canal">{CHANNEL_LABEL[c.channel.toLowerCase()] ?? c.channel}</td>
                            <td data-label="Conversas" data-d4-align="right" className="d4-num">{num(c.count)}</td>
                            <td data-label="Participação" data-d4-align="right" className="d4-num">{Math.round((c.count / total) * 100)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            );
          }}
        </Chart>
      </Card>

      <Card cls="c12" icon={IconTrophy} id="d4-rp-ra-t" title="Ranking da equipe" meta="Conversas atendidas no período">
        <Chart q={inbox} empty={(d) => !d.byAgent?.length}>
          {(d) => {
            const rows = [...(d.byAgent ?? [])].sort((a, b) => b.conversations - a.conversations);
            const best = Math.max(rows[0]?.conversations ?? 0, 1);
            return (
              <>
                <ol className="d4-rp-rank">
                  {rows.map((r, i) => (
                    <li key={r.userId}>
                      <span className="d4-rp-rank-pos d4-num">
                        {i + 1}
                        <span className="d4-sr">º lugar</span>
                      </span>
                      <D4Avatar name={r.userName} size="md" />
                      <span className="d4-rp-rank-main">
                        <strong>{r.userName}</strong>
                        <span className="d4-rp-meta">
                          Primeira resposta em {formatMinutes(r.avgResponseMinutes ?? 0)} · satisfação —
                        </span>
                        <span className="d4-rp-meter">
                          <span style={{ width: `${(r.conversations / best) * 100}%` }} />
                        </span>
                      </span>
                      <strong className="d4-num">
                        {num(r.conversations)}
                        <span className="d4-sr"> conversas</span>
                      </strong>
                    </li>
                  ))}
                </ol>
                <details className="d4-rp-data">
                  <TableSummary />
                  <div className="d4-stbl-wrap">
                    <table className="d4-stbl d4-rp-tbl">
                      <thead>
                        <tr>
                          <th scope="col">Pessoa</th>
                          <th scope="col" data-d4-align="right">Conversas</th>
                          <th scope="col" data-d4-align="right">Primeira resposta</th>
                          <th scope="col" data-d4-align="right">Satisfação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.userId}>
                            <td data-label="Pessoa">{r.userName}</td>
                            <td data-label="Conversas" data-d4-align="right" className="d4-num">{num(r.conversations)}</td>
                            <td data-label="Primeira resposta" data-d4-align="right" className="d4-num">{formatMinutes(r.avgResponseMinutes ?? 0)}</td>
                            <td data-label="Satisfação" data-d4-align="right">—</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            );
          }}
        </Chart>
      </Card>
    </div>
  );
}

/** Aba Financeiro: bloco do protótipo sem dado na API. */
export function FinancePending() {
  return (
    <Card cls="c12" icon={IconCash} id="d4-rp-fin-t" title="Comissões e margem" pending="O CRM ainda não calcula comissões nem margem.">
      <PendingBlock>Ainda não dá para ver comissões nem margem.</PendingBlock>
    </Card>
  );
}
