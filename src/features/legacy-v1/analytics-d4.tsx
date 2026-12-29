"use client";

/**
 * Analytics (/analytics e /analytics/inbox) na nova interface (D4). Sem par no protótipo: segue a
 * tela irmã Relatórios (`reports-d4.tsx`) — cabeçalho, barra com abas, período (D4Period) e
 * seletor, e o corpo em cartões. Os números e as chamadas são os da clássica.
 */
import * as React from "react";
import { IconDots, IconDownload } from "@tabler/icons-react";

import { D4Badge, D4Kpi, D4Menu, D4Period, D4Select, type D4PeriodValue, type D4Tone } from "@/components/crm/d4";
import { METRICS, type DashboardMetrics } from "@/components/analytics/metric-cards";
import type { D4PeriodPresetKey } from "@/components/crm/d4/d4-period-presets";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";

import { periodLong } from "./reports-d4";

export const ANALYTICS_PENDING_EXPORT = "Dado pendente: a exportação desta tela ainda não existe.";

/** Selo do Exportar desligado; o motivo vai no `title` (e no texto lido pelo botão). */
function PendingExportBadge({ className, label = "Dado pendente" }: { className: string; label?: string }) {
  return (
    <span className={className} title={ANALYTICS_PENDING_EXPORT}>
      <D4Badge tone="warning">{label}</D4Badge>
    </span>
  );
}

export interface AnalyticsD4Tab {
  id: string;
  label: string;
}

export interface AnalyticsD4Props {
  title: string;
  /** Frase de apoio: vira dica do título (como em Relatórios). */
  subtitle: string;
  tabs: AnalyticsD4Tab[];
  tab: string;
  onTab: (id: string) => void;
  /** "aaaa-mm-dd" */
  period: D4PeriodValue;
  periodPreset: D4PeriodPresetKey | null;
  presets: readonly D4PeriodPresetKey[];
  resetPeriod: D4PeriodPresetKey;
  onPeriod: (value: D4PeriodValue, preset?: D4PeriodPresetKey) => void;
  /** Itens extras do ⋯ (atalhos que o D4Period não tem, como "Este ano"). */
  menuItems?: React.ComponentProps<typeof D4Menu>["items"];
  selector?: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; disabled?: boolean };
  /** Exportar da clássica sem ação: fica visível e desligado. */
  exportPending?: boolean;
  children: React.ReactNode;
}

export function AnalyticsD4(p: AnalyticsD4Props) {
  const onTabKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = p.tabs.findIndex((t) => t.id === p.tab);
    const next = p.tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + p.tabs.length) % p.tabs.length];
    p.onTab(next.id);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next.id}"]`)?.focus();
  };
  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-rp-page d4-k1-an-page min-w-0 overflow-auto">
        <D4PageHeader
          as="header"
          title={p.title}
          hint={p.subtitle}
          subtitle={periodLong(p.period.from, p.period.to)}
          tools={<D4Cmdk />}
          menu={
            p.menuItems?.length ? (
              <D4Menu label="Mais ações" menuLabel="Mais ações do relatório" align="end" icon={IconDots} items={p.menuItems} />
            ) : undefined
          }
          primary={
            p.exportPending ? (
              // Mesmo desligado do "Corrigir" de Modelos de mensagem: segue focável, com o motivo.
              <>
                <PendingExportBadge className="d4-k1-an-pend" />
                <button
                  type="button"
                  className="d4-btn d4-tk-new"
                  aria-disabled="true"
                  title={ANALYTICS_PENDING_EXPORT}
                  aria-describedby="d4-k1-an-why"
                  onClick={(e) => e.preventDefault()}
                >
                  <IconDownload aria-hidden />
                  <span>
                    Exportar relatório<span className="d4-sr"> (indisponível)</span>
                  </span>
                </button>
              </>
            ) : undefined
          }
        />
        {p.exportPending ? (
          <>
            <span className="d4-sr" id="d4-k1-an-why">
              {ANALYTICS_PENDING_EXPORT}
            </span>
            <PendingExportBadge className="d4-k1-an-why" label="Exportar relatório: dado pendente" />
          </>
        ) : null}
        <div className="d4-rp-bar">
          {p.tabs.length > 1 ? (
            <div className="d4-lst-tabs d4-rp-tabs" role="tablist" aria-label="Seções" onKeyDown={onTabKey}>
              {p.tabs.map((t) => {
                const on = t.id === p.tab;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    id={`d4-k1-an-tab-${t.id}`}
                    data-tab={t.id}
                    aria-selected={on}
                    aria-controls="d4-k1-an-panel"
                    tabIndex={on ? 0 : -1}
                    data-d4-part="tab"
                    data-d4-active={on ? "" : undefined}
                    onClick={() => p.onTab(t.id)}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          ) : null}
          <span className="d4-tk-spacer" />
          <D4Period
            className="d4-fbtn d4-rp-per"
            required
            presets={p.presets}
            preset={p.periodPreset}
            reset={p.resetPeriod}
            value={p.period}
            onChange={(v, _f, key) => p.onPeriod(v, key)}
          />
          {p.selector ? (
            <D4Select
              aria-label={p.selector.label}
              value={p.selector.value}
              disabled={p.selector.disabled}
              className="d4-rp-scope"
              options={p.selector.options}
              onValueChange={p.selector.onChange}
            />
          ) : null}
        </div>
        <div
          className="d4-ag-body d4-rp-body d4-k1-an-body"
          id="d4-k1-an-panel"
          role={p.tabs.length > 1 ? "tabpanel" : undefined}
          aria-labelledby={p.tabs.length > 1 ? `d4-k1-an-tab-${p.tab}` : undefined}
        >
          {p.tabs.length > 1 ? <h2 className="d4-sr">{p.tabs.find((t) => t.id === p.tab)?.label}</h2> : null}
          {p.children}
        </div>
      </main>
    </div>
  );
}

const ACCENT_TONE: Record<string, D4Tone | undefined> = {
  emerald: "success",
  violet: "ai",
  amber: "warning",
  rose: "danger",
  cyan: "info",
};

/** Valores em reais sem centavos, como em Relatórios (cabem no cartão do celular). */
const D4_BRL0 = new Set(["totalRevenue", "pipelineValue"]);
const brl0 = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/** Os 8 indicadores da clássica (MetricCards), nas peças D4Kpi da tela Relatórios. */
export function AnalyticsKpisD4({ data, loading }: { data?: DashboardMetrics | null; loading: boolean }) {
  return (
    <section className="d4-ag-kpis d4-rp-kpis d4-k1-an-kpis" aria-label="Indicadores" aria-busy={loading || undefined}>
      {METRICS.map((m) => {
        const v = data?.[m.key];
        const trend = data?.trends?.[m.key];
        return (
          <D4Kpi
            key={m.key}
            icon={<m.icon aria-hidden />}
            tone={ACCENT_TONE[m.accent]}
            label={m.label}
            value={typeof v === "number" ? (D4_BRL0.has(m.key) ? brl0(v) : m.format(v)) : loading ? "…" : "—"}
            delta={typeof trend === "number" ? trend : undefined}
          />
        );
      })}
    </section>
  );
}
