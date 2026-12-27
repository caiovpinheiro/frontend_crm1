"use client";

import { apiUrl } from "@/lib/api";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { IconArrowsExchange, IconChartBar, IconChartLine, IconChartPie, IconClock, IconClock as Clock, IconHeadphones as Headphones, IconLoader2 as Loader2, IconMessage as MessageSquare, IconMessages as MessagesSquare, IconClock as Timer, IconUsers as Users } from "@tabler/icons-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils";
import { D4Avatar, D4Kpi, D4State } from "@/components/crm/d4";
import { D4_CHANNEL_LABEL } from "@/components/crm/d4/d4-avatar";
import { Card } from "./reports-d4-tabs";
import type { D4PeriodPresetKey } from "@/components/crm/d4/d4-period-presets";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { AnalyticsD4 } from "./analytics-d4";
import { AXIS, TIP } from "./analytics-widgets-d4";

type InboxMetrics = {
  totalConversations: number;
  openConversations: number;
  resolvedConversations: number;
  totalMessages: number;
  inboundMessages: number;
  outboundMessages: number;
  avgFirstResponseMinutes: number;
  avgResolutionHours: number;
  byAgent: {
    userId: string;
    userName: string;
    conversations: number;
    messagesSent: number;
    avgResponseMinutes: number;
  }[];
  byChannel: { channel: string; count: number }[];
  byDay: { date: string; inbound: number; outbound: number; conversations: number }[];
  byHour: { hour: number; count: number }[];
};

const PERIODS = [
  { label: "7 dias", days: 7 },
  { label: "30 dias", days: 30 },
  { label: "90 dias", days: 90 },
] as const;

const CHANNEL_COLORS = [
  "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4",
];

function formatMinutes(mins: number): string {
  if (mins < 1) return "< 1 min";
  if (mins < 60) return `${Math.round(mins)} min`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatHours(hrs: number): string {
  if (hrs < 1) return `${Math.round(hrs * 60)} min`;
  if (hrs < 24) return `${hrs.toFixed(1)}h`;
  const d = Math.floor(hrs / 24);
  const h = Math.round(hrs % 24);
  return h > 0 ? `${d}d ${h}h` : `${d}d`;
}

const D4_KEYS: readonly D4PeriodPresetKey[] = ["last_7", "last_30", "last_90"];

/** D4: números no padrão brasileiro ("3.410", "5,2 h", "1 h 20 min"). Os valores são os mesmos da clássica. */
const nf = (n: number | null | undefined) => (typeof n === "number" ? n.toLocaleString("pt-BR") : String(n ?? ""));
function formatMinutesD4(mins: number): string {
  if (mins < 1) return "< 1 min";
  if (mins < 60) return `${Math.round(mins)} min`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}
function formatHoursD4(hrs: number): string {
  if (hrs < 1) return `${Math.round(hrs * 60)} min`;
  if (hrs < 24) return `${hrs.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} h`;
  const d = Math.floor(hrs / 24);
  const h = Math.round(hrs % 24);
  return h > 0 ? `${d} d ${h} h` : `${d} d`;
}
/** D4: cores dos gráficos (tokens --d-chart-*, que mudam no escuro). */
const D4_CHART = ["var(--d-chart-1)", "var(--d-chart-2)", "var(--d-chart-3)", "var(--d-chart-4)"];

/**
 * D4, "Conversas por canal": cor fixa por canal, sem repetir. A paleta de gráficos tem 4 cores:
 * WhatsApp, Instagram e E-mail têm as três primeiras sempre; a quarta é de quem sobra. Sobrando um
 * canal só, ele aparece pelo nome; sobrando dois ou mais, eles somam em "Outros".
 */
const D4_CHANNEL_FIXED: Record<string, string> = {
  WHATSAPP: D4_CHART[0],
  INSTAGRAM: D4_CHART[1],
  EMAIL: D4_CHART[2],
};
const D4_CHANNEL_REST = D4_CHART[3];
const CHANNEL_LABEL_D4: Record<string, string> = { ...D4_CHANNEL_LABEL, sms: "SMS", telegram: "Telegram", facebook: "Facebook", messenger: "Messenger" };
export const D4_CHANNEL_OTHERS = "Outros";

/** Nome de exibição do canal (só o rótulo; a chave continua a da API). */
export function channelLabelD4(c: string): string {
  const k = c.toLowerCase().replace(/[^a-z]/g, "");
  return CHANNEL_LABEL_D4[k] ?? c;
}

export function channelSlicesD4(
  rows: { channel: string; count: number }[],
): { key: string; label: string; count: number; color: string }[] {
  // O servidor guarda o canal como texto livre ("whatsapp", "WhatsApp", "E-mail"…): compara só as letras.
  const norm = (c: string) => c.toUpperCase().replace(/[^A-Z]/g, "");
  const fixed = rows.filter((r) => D4_CHANNEL_FIXED[norm(r.channel)]);
  const rest = rows.filter((r) => !D4_CHANNEL_FIXED[norm(r.channel)]);
  const out = fixed.map((r) => ({ key: r.channel, label: channelLabelD4(r.channel), count: r.count, color: D4_CHANNEL_FIXED[norm(r.channel)] }));
  if (rest.length === 1) out.push({ key: rest[0].channel, label: channelLabelD4(rest[0].channel), count: rest[0].count, color: D4_CHANNEL_REST });
  else if (rest.length > 1)
    out.push({ key: "__outros", label: D4_CHANNEL_OTHERS, count: rest.reduce((n, r) => n + r.count, 0), color: D4_CHANNEL_REST });
  return out.sort((a, b) => b.count - a.count);
}
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function InboxAnalyticsPage() {
  const d4 = useUiD4Active();
  const [periodIdx, setPeriodIdx] = React.useState(1);
  /** Só D4: intervalo escolhido à mão no D4Period ("aaaa-mm-dd"); null = atalho da clássica. */
  const [d4Range, setD4Range] = React.useState<{ from: string; to: string } | null>(null);
  const period = PERIODS[periodIdx];

  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - period.days);
  if (d4 && d4Range) {
    from.setTime(new Date(`${d4Range.from}T00:00:00`).getTime());
    to.setTime(new Date(`${d4Range.to}T23:59:59.999`).getTime());
  }

  const { data, isLoading, isError, refetch } = useQuery<InboxMetrics>({
    queryKey: d4 && d4Range ? ["inbox-metrics", d4Range.from, d4Range.to] : ["inbox-metrics", period.days],
    queryFn: async () => {
      const params = new URLSearchParams({
        from: from.toISOString(),
        to: to.toISOString(),
      });
      const res = await fetch(apiUrl(`/api/analytics/inbox?${params}`));
      if (!res.ok) throw new Error("Erro");
      return res.json();
    },
  });

  if (d4) {
    return (
      <AnalyticsD4
        title="Dashboard de Atendimento"
        subtitle="Métricas de conversas, tempo de resposta e performance da equipe"
        tabs={[]}
        tab=""
        onTab={() => {}}
        period={{ from: ymd(from), to: ymd(to) }}
        periodPreset={d4Range ? null : D4_KEYS[periodIdx]}
        presets={D4_KEYS}
        resetPeriod="last_30"
        onPeriod={(v, key) => {
          const i = key ? D4_KEYS.indexOf(key) : -1;
          if (i >= 0) {
            setD4Range(null);
            setPeriodIdx(i);
          } else setD4Range({ from: v.from, to: v.to });
        }}
      >
        <InboxAnalyticsBodyD4 data={data} loading={isLoading} error={isError} onRetry={() => void refetch()} />
      </AnalyticsD4>
    );
  }

  return (
    <div className="w-full space-y-6">
      <PageHeader
        title="Dashboard de Atendimento"
        description="Métricas de conversas, tempo de resposta e performance da equipe."
        icon={<Headphones />}
        actions={
          <div className="flex rounded-xl border border-border/70 bg-card p-1 shadow-[var(--shadow-lg)]">
            {PERIODS.map((p, i) => (
              <button
                key={p.days}
                type="button"
                onClick={() => setPeriodIdx(i)}
                className={cn(
                  "rounded-lg px-4 py-1.5 text-sm font-bold transition-all duration-200",
                  periodIdx === i
                    ? "bg-primary text-white shadow-[var(--shadow-indigo-glow)]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="size-8 animate-spin text-[var(--color-text-secondary)]" />
        </div>
      ) : !data ? (
        <p className="py-20 text-center text-sm text-[var(--color-text-secondary)]">Sem dados</p>
      ) : (
        <>
          {/* Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Total de Conversas"
              value={data.totalConversations}
              icon={MessagesSquare}
              color="blue"
              sub={`${data.openConversations} abertas · ${data.resolvedConversations} resolvidas`}
            />
            <MetricCard
              title="Mensagens"
              value={data.totalMessages}
              icon={MessageSquare}
              color="emerald"
              sub={`${data.inboundMessages} recebidas · ${data.outboundMessages} enviadas`}
            />
            <MetricCard
              title="Tempo de Resposta"
              value={formatMinutes(data.avgFirstResponseMinutes)}
              icon={Timer}
              color="amber"
              sub="Media da primeira resposta"
              isText
            />
            <MetricCard
              title="Tempo de Resolucao"
              value={formatHours(data.avgResolutionHours)}
              icon={Clock}
              color="purple"
              sub="Media ate resolver conversa"
              isText
            />
          </div>

          {/* Charts Row */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Volume por Dia */}
            <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-[var(--shadow-lg)] lg:col-span-2">
              <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Volume de Mensagens por Dia
              </h3>
              {data.byDay.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={data.byDay}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v: string) => {
                        const parts = v.split("-");
                        return `${parts[2]}/${parts[1]}`;
                      }}
                    />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, fontSize: 12 }}
                      labelFormatter={(v) => {
                        const [y, m, d] = String(v).split("-");
                        return `${d}/${m}/${y}`;
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="inbound"
                      name="Recebidas"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="outbound"
                      name="Enviadas"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChart />
              )}
            </div>

            {/* Canais */}
            <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-[var(--shadow-lg)]">
              <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Conversas por Canal
              </h3>
              {data.byChannel.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={data.byChannel}
                        dataKey="count"
                        nameKey="channel"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={2}
                      >
                        {data.byChannel.map((_, i) => (
                          <Cell key={i} fill={CHANNEL_COLORS[i % CHANNEL_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ borderRadius: 12, fontSize: 12 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-2 space-y-1.5">
                    {data.byChannel.map((ch, i) => (
                      <div key={ch.channel} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="size-2.5 rounded-full"
                            style={{ backgroundColor: CHANNEL_COLORS[i % CHANNEL_COLORS.length] }}
                          />
                          <span className="text-[var(--color-text-secondary)]">{ch.channel}</span>
                        </div>
                        <span className="font-semibold tabular-nums text-[var(--color-text-primary)]">
                          {ch.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <EmptyChart />
              )}
            </div>
          </div>

          {/* Second Row */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Horarios de Pico */}
            <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-[var(--shadow-lg)]">
              <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Horários de Pico (mensagens recebidas)
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.byHour}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => `${v}h`}
                  />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, fontSize: 12 }}
                    labelFormatter={(v) => `${v}:00 - ${v}:59`}
                  />
                  <Bar dataKey="count" name="Mensagens" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Agentes */}
            <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-[var(--shadow-lg)]">
              <h3 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Performance por Agente
              </h3>
              {data.byAgent.length > 0 ? (
                <div className="space-y-0">
                  {/* Header */}
                  <div className="grid grid-cols-4 gap-2 border-b border-[var(--color-border-soft)] pb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] dark:border-gray-800">
                    <span>Agente</span>
                    <span className="text-center">Conversas</span>
                    <span className="text-center">Msgs Env.</span>
                    <span className="text-center">Resp. Media</span>
                  </div>
                  {data.byAgent.map((agent) => (
                    <div
                      key={agent.userId}
                      className="grid grid-cols-4 gap-2 border-b border-gray-50 py-3 text-sm dark:border-gray-800/50"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-blue-500 to-indigo-600 text-[9px] font-bold text-white">
                          {agent.userName
                            .split(" ")
                            .map((w) => w[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <span className="truncate font-medium text-[var(--color-text-primary)]">
                          {agent.userName}
                        </span>
                      </div>
                      <span className="text-center font-semibold tabular-nums text-[var(--color-text-primary)]">
                        {agent.conversations}
                      </span>
                      <span className="text-center tabular-nums text-[var(--color-text-secondary)]">
                        {agent.messagesSent}
                      </span>
                      <span
                        className={cn(
                          "text-center tabular-nums font-medium",
                          agent.avgResponseMinutes <= 5
            ? "text-[var(--color-success)] dark:text-[var(--color-success)]"
            : agent.avgResponseMinutes <= 30
              ? "text-[var(--color-warning)] dark:text-[var(--color-warning)]"
              : "text-[var(--color-destructive)] dark:text-[var(--color-destructive)]"
                        )}
                      >
                        {formatMinutes(agent.avgResponseMinutes)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12">
                  <Users className="mb-2 size-8 text-[var(--color-text-muted)] dark:text-[var(--color-text-primary)]" />
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Nenhum agente com atendimento no periodo
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Ratio bar */}
          <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-[var(--shadow-lg)]">
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Proporção de Mensagens
            </h3>
            <div className="flex items-center gap-4">
              <div className="flex min-w-0 flex-1 overflow-hidden rounded-full h-4">
                {data.totalMessages > 0 ? (
                  <>
                    <div
                      className="flex items-center justify-center bg-[var(--color-primary)] text-[9px] font-bold text-[var(--color-text-inverse)] transition-all duration-500"
                      style={{
                        width: `${(data.inboundMessages / data.totalMessages) * 100}%`,
                      }}
                    >
                      {Math.round((data.inboundMessages / data.totalMessages) * 100)}%
                    </div>
                    <div
                      className="flex items-center justify-center bg-emerald-500 text-[9px] font-bold text-[var(--color-text-inverse)] transition-all duration-500"
                      style={{
                        width: `${(data.outboundMessages / data.totalMessages) * 100}%`,
                      }}
                    >
                      {Math.round((data.outboundMessages / data.totalMessages) * 100)}%
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full bg-[var(--color-bg-muted)]" />
                )}
              </div>
              <div className="flex shrink-0 gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--color-primary)]" />
                  <span className="text-[var(--color-text-secondary)]">Recebidas</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-emerald-500" />
                  <span className="text-[var(--color-text-secondary)]">Enviadas</span>
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Corpo D4: os mesmos números e gráficos da clássica, em indicadores e cartões da tela Relatórios. */
function InboxAnalyticsBodyD4({
  data,
  loading,
  error,
  onRetry,
}: {
  data: InboxMetrics | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  if (loading) return <D4State kind="loading" title="Carregando métricas…" />;
  if (error || !data)
    return (
      <D4State
        kind="error"
        title="Não foi possível carregar as métricas"
        text="Tente carregar de novo."
        actions={
          <button type="button" className="d4-btn" onClick={onRetry}>
            Tentar de novo
          </button>
        }
      />
    );
  const inPct = data.totalMessages > 0 ? Math.round((data.inboundMessages / data.totalMessages) * 100) : 0;
  const outPct = data.totalMessages > 0 ? Math.round((data.outboundMessages / data.totalMessages) * 100) : 0;
  const slices = channelSlicesD4(data.byChannel);
  return (
    <>
      <section className="d4-ag-kpis d4-rp-kpis d4-k1-an-inkpi" aria-label="Indicadores">
        <D4Kpi
          icon={<MessagesSquare aria-hidden />}
          label="Total de conversas"
          value={nf(data.totalConversations)}
          hint={`${nf(data.openConversations)} abertas · ${nf(data.resolvedConversations)} resolvidas`}
        />
        <D4Kpi
          icon={<MessageSquare aria-hidden />}
          tone="success"
          label="Mensagens"
          value={nf(data.totalMessages)}
          hint={`${nf(data.inboundMessages)} recebidas · ${nf(data.outboundMessages)} enviadas`}
        />
        <D4Kpi icon={<Timer aria-hidden />} tone="warning" label="Tempo de resposta" value={formatMinutesD4(data.avgFirstResponseMinutes)} hint="Média da primeira resposta" />
        <D4Kpi icon={<Clock aria-hidden />} tone="ai" label="Tempo de resolução" value={formatHoursD4(data.avgResolutionHours)} hint="Média até resolver a conversa" />
      </section>

      <div className="d4-k1-an-row" data-cols="2-1">
        <Card cls="c12" icon={IconChartLine} id="d4-k1-an-day" title="Volume de mensagens por dia" meta="Mensagens recebidas e enviadas, por dia">
          {data.byDay.length > 0 ? (
            <>
            <ul className="d4-rp-legend">
              <li>
                <span className="d4-rp-sw" style={{ background: D4_CHART[0] }} aria-hidden />
                <span>Recebidas</span>
              </li>
              <li>
                <span className="d4-rp-sw" style={{ background: D4_CHART[1] }} aria-hidden />
                <span>Enviadas</span>
              </li>
            </ul>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data.byDay}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--d-chart-grid)" />
                <XAxis
                  dataKey="date"
                  tick={AXIS}
                  axisLine={false}
                  tickLine={false}
                  interval="equidistantPreserveStart"
                  minTickGap={16}
                  tickFormatter={(v: string) => {
                    const parts = v.split("-");
                    return `${parts[2]}/${parts[1]}`;
                  }}
                />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} width={48} />
                <Tooltip
                  contentStyle={TIP}
                  labelFormatter={(v) => {
                    const [y, m, d] = String(v).split("-");
                    return `${d}/${m}/${y}`;
                  }}
                />
                <Line type="monotone" dataKey="inbound" name="Recebidas" stroke={D4_CHART[0]} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="outbound" name="Enviadas" stroke={D4_CHART[1]} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            </>
          ) : (
            <D4State kind="empty" icon={IconChartBar} title="Sem dados neste período" text="Escolha outro período." headingLevel={3} />
          )}
        </Card>
        <Card cls="c12" icon={IconChartPie} id="d4-k1-an-ch" title="Conversas por canal" meta="Conversas abertas no período, por canal">
          {data.byChannel.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={slices} dataKey="count" nameKey="label" cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={2} stroke="var(--card)">
                    {slices.map((sl) => (
                      <Cell key={sl.key} fill={sl.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TIP} formatter={(v) => nf(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="d4-k1-an-legend">
                {slices.map((sl) => (
                  <li key={sl.key}>
                    <span className="d4-k1-an-dot" style={{ background: sl.color }} aria-hidden />
                    <span>{sl.label}</span>
                    <span className="d4-k1-num">{nf(sl.count)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <D4State kind="empty" icon={IconChartBar} title="Sem dados neste período" text="Escolha outro período." headingLevel={3} />
          )}
        </Card>
      </div>

      <div className="d4-k1-an-row">
        <Card cls="c12" icon={IconClock} id="d4-k1-an-hr" title="Horários de pico" meta="Mensagens recebidas, por hora do dia">
          {data.byHour.some((h) => h.count > 0) ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.byHour}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--d-chart-grid)" />
                <XAxis dataKey="hour" tick={AXIS} axisLine={false} tickLine={false} interval="equidistantPreserveStart" tickFormatter={(v: number) => `${v}h`} />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} width={48} />
                <Tooltip contentStyle={TIP} cursor={{ fill: "var(--d-chart-fill)" }} labelFormatter={(v) => `${v}:00 - ${v}:59`} />
                <Bar dataKey="count" name="Mensagens" fill={D4_CHART[0]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <D4State kind="empty" icon={IconChartBar} title="Sem dados neste período" text="Escolha outro período." headingLevel={3} />
          )}
        </Card>
        <Card cls="c12" icon={Users} id="d4-k1-an-ag" title="Performance por agente" meta="Conversas, mensagens enviadas e tempo de resposta">
          {data.byAgent.length > 0 ? (
            <div className="d4-stbl-wrap">
              <table className="d4-stbl d4-rp-tbl">
                <thead>
                  <tr>
                    <th scope="col">Agente</th>
                    <th scope="col" data-d4-align="right">
                      Conversas
                    </th>
                    <th scope="col" data-d4-align="right">
                      Mensagens enviadas
                    </th>
                    <th scope="col" data-d4-align="right">
                      Resposta média
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.byAgent.map((a) => (
                    <tr key={a.userId}>
                      <td data-label="Agente">
                        <span className="d4-k1-an-agent">
                          <D4Avatar name={a.userName} seed={a.userId} size="sm" />
                          <span>{a.userName}</span>
                        </span>
                      </td>
                      <td data-label="Conversas" data-d4-align="right" className="d4-num">
                        {nf(a.conversations)}
                      </td>
                      <td data-label="Mensagens enviadas" data-d4-align="right" className="d4-num">
                        {nf(a.messagesSent)}
                      </td>
                      <td
                        data-label="Resposta média"
                        data-d4-align="right"
                        className="d4-num d4-k1-an-resp"
                        data-tone={a.avgResponseMinutes <= 5 ? "success" : a.avgResponseMinutes <= 30 ? "warning" : "danger"}
                      >
                        {formatMinutesD4(a.avgResponseMinutes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <D4State icon={Users} title="Nenhum agente com atendimento no período" headingLevel={3} />
          )}
        </Card>
      </div>

      <Card cls="c12" icon={IconArrowsExchange} id="d4-k1-an-ratio" title="Proporção de mensagens" meta="Recebidas e enviadas no período">
        <div className="d4-k1-an-ratio">
          <span className="d4-k1-an-bar" role="img" aria-label={`${inPct}% recebidas e ${outPct}% enviadas`}>
            {data.totalMessages > 0 ? (
              <>
                <span className="d4-k1-an-in" style={{ width: `${(data.inboundMessages / data.totalMessages) * 100}%` }} />
                <span className="d4-k1-an-out" style={{ width: `${(data.outboundMessages / data.totalMessages) * 100}%` }} />
              </>
            ) : null}
          </span>
          <ul className="d4-k1-an-legend" data-inline="">
            <li>
              <span className="d4-k1-an-dot d4-k1-an-in" aria-hidden />
              <span>Recebidas</span>
              <span className="d4-k1-num">{inPct}%</span>
            </li>
            <li>
              <span className="d4-k1-an-dot d4-k1-an-out" aria-hidden />
              <span>Enviadas</span>
              <span className="d4-k1-num">{outPct}%</span>
            </li>
          </ul>
        </div>
      </Card>
    </>
  );
}

function MetricCard({
  title,
  value,
  icon: Icon,
  color,
  sub,
  isText,
}: {
  title: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  color: "blue" | "emerald" | "amber" | "purple";
  sub?: string;
  isText?: boolean;
}) {
  const colors = {
    blue: "from-blue-50 to-blue-100/50 dark:from-blue-950/40 dark:to-blue-900/20 text-[var(--color-brand-primary)] dark:text-[var(--color-brand-primary)]",
    emerald:
      "from-emerald-50 to-emerald-100/50 dark:from-emerald-950/40 dark:to-emerald-900/20 text-[var(--color-success)] dark:text-[var(--color-success)]",
    amber:
      "from-amber-50 to-amber-100/50 dark:from-amber-950/40 dark:to-amber-900/20 text-[var(--color-warning)] dark:text-[var(--color-warning)]",
    purple:
      "from-purple-50 to-purple-100/50 dark:from-purple-950/40 dark:to-purple-900/20 text-[var(--color-lavender)] dark:text-[var(--color-lavender)]",
  };

  return (
    <div className="group/metric rounded-2xl border border-border/70 bg-card p-5 shadow-[var(--shadow-lg)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-sm)]">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {title}
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-foreground">
            {isText ? value : typeof value === "number" ? value.toLocaleString("pt-BR") : value}
          </p>
          {sub && <p className="mt-1.5 text-[11px] text-muted-foreground">{sub}</p>}
        </div>
        <div className={cn("flex size-11 items-center justify-center rounded-2xl bg-linear-to-br transition-transform group-hover/metric:scale-110", colors[color])}>
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[200px] items-center justify-center">
      <p className="text-xs text-muted-foreground">Sem dados no período</p>
    </div>
  );
}
