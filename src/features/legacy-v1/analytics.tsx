"use client";

import { apiUrl } from "@/lib/api";
/**
 * AnalyticsPage — Dashboard Premium (DNA Studioia)
 * ───────────────────────────────────────────────────
 * Refactor visual alinhado ao preview `Studioia/src/components/AnalyticsPreview.tsx`:
 *   · Header "Linear/Stripe" (título 24px bold tracking-tight + subtítulo slate-500
 *     + botão "Exportar Relatório" em pill).
 *   · Filtros em card Bento branco, presets como pills com leve shadow no ativo.
 *   · Tabs minimalistas com underline em `primary`, sem fundo pesado.
 *   · Grid Bento para métricas e gráficos (espaço em branco generoso).
 *
 * A estrutura funcional (queries, presets, pipelineId) foi preservada.
 */

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  endOfDay,
  endOfMonth,
  endOfYear,
  format,
  startOfDay,
  startOfMonth,
  startOfYear,
  subDays,
} from "date-fns";
import { motion } from "framer-motion";
import { IconArrowUpRight as ArrowUpRight, IconCalendar as Calendar, IconChartBar as BarChart3 } from "@tabler/icons-react";

import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SelectNative } from "@/components/ui/select";

import { ForecastChart } from "@/components/analytics/forecast-chart";
import { FunnelChart } from "@/components/analytics/funnel-chart";
import {
  MetricCards,
  type DashboardMetrics,
} from "@/components/analytics/metric-cards";
import { RevenueChart } from "@/components/analytics/revenue-chart";
import { SourcesChart } from "@/components/analytics/sources-chart";
import { TeamTable } from "@/components/analytics/team-table";
import { StageRankingWidget } from "@/components/dashboard/widgets/stage-ranking-widget";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { bentoCardLargeClass, bentoLabelClass } from "@/lib/dashboard-tokens";
import { cn } from "@/lib/utils";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { IconCalendarStats } from "@tabler/icons-react";
import type { D4PeriodPresetKey } from "@/components/crm/d4/d4-period-presets";
import { AnalyticsD4, AnalyticsKpisD4 } from "./analytics-d4";

type PeriodPreset = "7d" | "30d" | "90d" | "month" | "year" | "custom";

type PipelineOption = { id: string; name: string };

async function fetchDashboard(
  from: string,
  to: string
): Promise<DashboardMetrics> {
  const params = new URLSearchParams({ from, to });
  const res = await fetch(apiUrl(`/api/analytics/dashboard?${params}`));
  if (!res.ok) throw new Error("Falha ao carregar métricas");
  return res.json() as Promise<DashboardMetrics>;
}

async function fetchPipelines(): Promise<PipelineOption[]> {
  const res = await fetch(apiUrl("/api/pipelines"));
  if (!res.ok) throw new Error("Falha ao carregar pipelines");
  const json: unknown = await res.json();
  if (Array.isArray(json)) return json as PipelineOption[];
  if (
    json &&
    typeof json === "object" &&
    "pipelines" in json &&
    Array.isArray((json as { pipelines: unknown }).pipelines)
  ) {
    return (json as { pipelines: PipelineOption[] }).pipelines;
  }
  return [];
}

function resolvePeriod(
  preset: PeriodPreset,
  customFrom: string,
  customTo: string
): { from: string; to: string } {
  const now = new Date();
  if (preset === "custom" && customFrom && customTo) {
    const from = startOfDay(new Date(`${customFrom}T12:00:00`));
    const to = endOfDay(new Date(`${customTo}T12:00:00`));
    return { from: from.toISOString(), to: to.toISOString() };
  }
  const to = endOfDay(now);
  switch (preset) {
    case "7d":
      return {
        from: startOfDay(subDays(to, 6)).toISOString(),
        to: to.toISOString(),
      };
    case "30d":
      return {
        from: startOfDay(subDays(to, 29)).toISOString(),
        to: to.toISOString(),
      };
    case "90d":
      return {
        from: startOfDay(subDays(to, 89)).toISOString(),
        to: to.toISOString(),
      };
    case "month":
      return {
        from: startOfMonth(now).toISOString(),
        to: endOfMonth(now).toISOString(),
      };
    case "year":
      return {
        from: startOfYear(now).toISOString(),
        to: endOfYear(now).toISOString(),
      };
    case "custom":
    default:
      return {
        from: startOfDay(subDays(to, 29)).toISOString(),
        to: to.toISOString(),
      };
  }
}

/** D4: atalho do D4Period ↔ atalho da clássica (os números seguem a regra da clássica). */
const D4_PRESET_OF: Partial<Record<D4PeriodPresetKey, PeriodPreset>> = {
  last_7: "7d",
  last_30: "30d",
  last_90: "90d",
  this_month: "month",
};
const D4_KEY_OF: Partial<Record<PeriodPreset, D4PeriodPresetKey>> = {
  "7d": "last_7",
  "30d": "last_30",
  "90d": "last_90",
  month: "this_month",
};
/** D4: o gráfico entra no cartão da tela (d4-rp-card) sem o fundo e o respiro do cartão antigo. */
const D4_FLUSH = "bg-transparent p-0 md:p-0";
const D4_FLUSH_CARD = "border-0 bg-transparent shadow-none";
const D4_PRESETS: readonly D4PeriodPresetKey[] = ["last_7", "last_30", "last_90", "this_month"];

const TABS = [
  { v: "overview", label: "Visão geral" },
  { v: "revenue", label: "Receita" },
  { v: "funnel", label: "Funil" },
  { v: "stage-ranking", label: "Ranking" },
  { v: "team", label: "Equipe" },
  { v: "sources", label: "Fontes" },
  { v: "forecast", label: "Previsão" },
];

const PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "90d", label: "90 dias" },
  { id: "month", label: "Este mês" },
  { id: "year", label: "Este ano" },
  { id: "custom", label: "Personalizado" },
];

export default function AnalyticsPage() {
  const d4 = useUiD4Active();
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const [customFrom, setCustomFrom] = useState(() =>
    format(subDays(new Date(), 29), "yyyy-MM-dd")
  );
  const [customTo, setCustomTo] = useState(() =>
    format(new Date(), "yyyy-MM-dd")
  );
  const [pipelineId, setPipelineId] = useState("");
  const [d4Tab, setD4Tab] = useState("overview");

  const { from, to } = useMemo(
    () => resolvePeriod(preset, customFrom, customTo),
    [preset, customFrom, customTo]
  );

  const { data: pipelines } = useQuery({
    queryKey: ["pipelines"],
    queryFn: fetchPipelines,
  });

  useEffect(() => {
    if (pipelines?.length && !pipelineId) {
      setPipelineId(pipelines[0]!.id);
    }
  }, [pipelines, pipelineId]);

  const { data: dashboard, isLoading: dashboardLoading } = useQuery({
    queryKey: ["analytics-dashboard", from, to],
    queryFn: () => fetchDashboard(from, to),
    enabled: Boolean(from && to),
  });

  const activePresetLabel =
    PRESETS.find((p) => p.id === preset)?.label ?? "Período";

  if (d4) {
    const day = (iso: string) => format(new Date(iso), "yyyy-MM-dd");
    const tabBody = (v: string) => {
      switch (v) {
        case "overview":
          return (
            <>
              <AnalyticsKpisD4 data={dashboard} loading={dashboardLoading} />
              <section className="d4-rp-card d4-k1-an-card">
                <RevenueChart from={from} to={to} compact className={D4_FLUSH} />
              </section>
            </>
          );
        case "revenue":
          return (
            <section className="d4-rp-card d4-k1-an-card">
              <RevenueChart from={from} to={to} className={D4_FLUSH} />
            </section>
          );
        case "funnel":
          return (
            <section className="d4-rp-card d4-k1-an-card d4-k1-an-funnel">
              <FunnelChart pipelineId={pipelineId} className={D4_FLUSH} />
            </section>
          );
        case "stage-ranking":
          return (
            <>
              {/* O widget usa h4 nos nomes das etapas: o h3 invisível mantém a ordem dos títulos. */}
              <h3 className="d4-sr">Agentes por etapa do funil</h3>
              <StageRankingWidget pipelineId={pipelineId || null} from={from} to={to} />
            </>
          );
        case "team":
          return (
            <section className="d4-rp-card d4-k1-an-card d4-k1-an-flush d4-k1-an-team">
              <TeamTable from={from} to={to} className={D4_FLUSH_CARD} />
            </section>
          );
        case "sources":
          return (
            <section className="d4-rp-card d4-k1-an-card d4-k1-an-flush">
              <SourcesChart from={from} to={to} className={D4_FLUSH_CARD} />
            </section>
          );
        default:
          return <ForecastChart pipelineId={pipelineId || undefined} />;
      }
    };
    return (
      <AnalyticsD4
        title="Visão geral de performance"
        subtitle="Métricas consolidadas de vendas e engajamento"
        tabs={TABS.map((t) => ({ id: t.v, label: t.label }))}
        tab={d4Tab}
        onTab={setD4Tab}
        period={{ from: day(from), to: day(to) }}
        periodPreset={preset === "custom" || preset === "year" ? null : (D4_KEY_OF[preset] ?? null)}
        presets={D4_PRESETS}
        resetPeriod="last_30"
        onPeriod={(v, key) => {
          const mapped = key ? D4_PRESET_OF[key] : undefined;
          if (mapped) {
            setPreset(mapped);
            return;
          }
          setCustomFrom(v.from);
          setCustomTo(v.to);
          setPreset("custom");
        }}
        menuItems={[
          {
            label: "Este ano",
            icon: IconCalendarStats,
            radio: true,
            checked: preset === "year",
            onSelect: () => setPreset("year"),
          },
        ]}
        selector={{
          label: "Pipeline",
          value: pipelineId,
          disabled: !pipelines?.length,
          options: pipelines?.length ? pipelines.map((pl) => ({ value: pl.id, label: pl.name })) : [{ value: "", label: "Carregando…" }],
          onChange: setPipelineId,
        }}
        exportPending
      >
        {tabBody(d4Tab)}
      </AnalyticsD4>
    );
  }

  return (
    <div className="w-full space-y-8">
      {d4 ? (
        <D4PageHeader
          title="Visão geral de performance"
          subtitle="Métricas consolidadas de vendas e engajamento"
          extras={<span className="d4-badge"><Calendar aria-hidden />{activePresetLabel}</span>}
        />
      ) : (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 340, damping: 28 }}
      >
        <PageHeader
          eyebrow="Analytics"
          title="Visão Geral de Performance"
          description="Métricas consolidadas de vendas e engajamento."
          icon={<BarChart3 />}
          actions={
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-bg-subtle)] px-3 py-1.5 text-[11px] font-bold text-[var(--color-text-secondary)]">
                <Calendar className="size-3.5" />
                {activePresetLabel}
              </span>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-[var(--color-bg-card)] px-4 py-2 text-[13px] font-bold text-[var(--color-ink-soft)] transition-all hover:bg-[var(--color-bg-subtle)] hover:shadow-sm"
              >
                Exportar Relatório <ArrowUpRight className="size-4" />
              </button>
            </>
          }
        />
      </motion.div>
      )}

      {/* ─── Filtros: period presets + pipeline picker (bento) ─── */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, type: "spring", stiffness: 340, damping: 28 }}
        data-d4-part="gcard"
        className="rounded-3xl border border-[var(--color-border-soft)] bg-[var(--color-bg-card)] p-5 shadow-sm md:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <span className={bentoLabelClass}>Período</span>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => {
                const active = preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-all",
                      active
                        ? "bg-primary text-white shadow-sm"
                        : "bg-[var(--color-bg-subtle)] text-[var(--color-ink-soft)] hover:bg-[var(--color-bg-muted)]",
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:max-w-xs lg:w-72">
            <span className={bentoLabelClass}>Pipeline</span>
            <SelectNative
              id="pipeline-select"
              value={pipelineId}
              onChange={(e) => setPipelineId(e.target.value)}
              disabled={!pipelines?.length}
              className="w-full rounded-xl text-[13px] font-semibold"
            >
              {!pipelines?.length ? (
                <option value="">Carregando…</option>
              ) : (
                pipelines.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </SelectNative>
          </div>
        </div>

        {preset === "custom" && (
          <div className="mt-5 flex flex-col gap-3 border-t border-[var(--color-border-soft)] pt-4 sm:flex-row">
            <div className="flex-1 space-y-2 sm:max-w-[220px]">
              <span className={bentoLabelClass}>De</span>
              <Input
                id="from-date"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full rounded-xl text-[13px] font-semibold"
              />
            </div>
            <div className="flex-1 space-y-2 sm:max-w-[220px]">
              <span className={bentoLabelClass}>Até</span>
              <Input
                id="to-date"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full rounded-xl text-[13px] font-semibold"
              />
            </div>
          </div>
        )}
      </motion.section>

      {/* ─── Tabs minimalistas (underline, sem fundo pesado) ─── */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="h-auto w-full justify-start gap-1 rounded-full bg-[var(--color-bg-subtle)] p-1">
          {[
            { v: "overview", label: "Visão geral" },
            { v: "revenue", label: "Receita" },
            { v: "funnel", label: "Funil" },
            { v: "stage-ranking", label: "Ranking" },
            { v: "team", label: "Equipe" },
            { v: "sources", label: "Fontes" },
            { v: "forecast", label: "Previsão" },
          ].map((t) => (
            <TabsTrigger
              key={t.v}
              value={t.v}
              className="rounded-full px-4 py-1.5 text-[12px] font-bold text-[var(--color-ink-soft)] transition-all data-[state=active]:bg-[var(--color-bg-card)] data-[state=active]:text-[var(--color-text-primary)] data-[state=active]:shadow-sm"
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          <MetricCards data={dashboard} isLoading={dashboardLoading} />
          <div data-d4-part="gcard" className={cn(bentoCardLargeClass, "p-0 overflow-hidden")}>
            <RevenueChart from={from} to={to} compact />
          </div>
        </TabsContent>

        <TabsContent value="revenue" className="mt-6">
          <div data-d4-part="gcard" className={cn(bentoCardLargeClass, "p-0 overflow-hidden")}>
            <RevenueChart from={from} to={to} />
          </div>
        </TabsContent>

        <TabsContent value="funnel" className="mt-6">
          <div data-d4-part="gcard" className={cn(bentoCardLargeClass, "p-0 overflow-hidden")}>
            <FunnelChart pipelineId={pipelineId} />
          </div>
        </TabsContent>

        <TabsContent value="stage-ranking" className="mt-6">
          <StageRankingWidget
            pipelineId={pipelineId || null}
            from={from}
            to={to}
          />
        </TabsContent>

        <TabsContent value="team" className="mt-6">
          <TeamTable from={from} to={to} />
        </TabsContent>

        <TabsContent value="sources" className="mt-6">
          <SourcesChart from={from} to={to} />
        </TabsContent>

        <TabsContent value="forecast" className="mt-6">
          <ForecastChart pipelineId={pipelineId || undefined} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
