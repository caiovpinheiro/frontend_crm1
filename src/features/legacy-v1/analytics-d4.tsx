"use client";

/**
 * Analytics (/analytics e /analytics/inbox) na nova interface (D4). Sem par no protótipo: segue a
 * tela irmã Relatórios (`reports-d4.tsx`) — cabeçalho padrão com o seletor, o período (D4Period)
 * e as abas embaixo, e o corpo em cartões. Os números e as chamadas são os da clássica.
 */
import * as React from "react";
import { IconDots, IconDownload } from "@tabler/icons-react";

import { D4Badge, D4Kpi, D4Menu, D4Period, D4Select, type D4PeriodValue, type D4Tone } from "@/components/crm/d4";
import { METRICS, type DashboardMetrics } from "@/components/analytics/metric-cards";
import type { D4PeriodPresetKey } from "@/components/crm/d4/d4-period-presets";
import { D4SectionTabs } from "@/components/crm/d4/d4-header-parts";
import { useMediaQuery } from "@/hooks/use-media-query";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";

import { periodLong } from "./reports-d4";

export const ANALYTICS_PENDING_EXPORT = "Dado pendente: a exportação desta tela ainda não existe.";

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
  // O corte do CSS do cabeçalho: até aqui abas, período e funil ficam na barra de baixo.
  const phone = useMediaQuery("(max-width: 760px)");
  const menuItems = [
    ...(p.menuItems ?? []),
    ...(p.exportPending && !phone ? [{ label: "Exportar relatório", icon: IconDownload, disabled: true, pending: ANALYTICS_PENDING_EXPORT, separated: Boolean(p.menuItems?.length) }] : []),
  ];
  const tabs =
    p.tabs.length > 1 ? (
      <D4SectionTabs
        className="d4-rp-tabs"
        label="Seções"
        idPrefix="d4-k1-an-tab-"
        panelId={() => "d4-k1-an-panel"}
        tabs={p.tabs}
        value={p.tab}
        onChange={p.onTab}
      />
    ) : null;
  const period = (
    <D4Period
      className={phone ? "d4-fbtn d4-rp-per" : "d4-fbtn"}
      required
      presets={p.presets}
      preset={p.periodPreset}
      reset={p.resetPeriod}
      value={p.period}
      onChange={(v, _f, key) => p.onPeriod(v, key)}
    />
  );
  const selector = p.selector ? (
    <D4Select
      aria-label={p.selector.label}
      value={p.selector.value}
      disabled={p.selector.disabled}
      className={phone ? "d4-rp-scope" : undefined}
      options={p.selector.options}
      onValueChange={p.selector.onChange}
    />
  ) : null;
  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-rp-page d4-k1-an-page min-w-0 overflow-auto">
        <D4PageHeader
          as="header"
          title={p.title}
          hint={p.subtitle}
          standard={{
            phoneSubtitle: periodLong(p.period.from, p.period.to),
            selector: phone ? null : selector,
            filters: phone ? null : period,
            primary: p.exportPending ? (
              // Desligado mas focável, com o motivo. O selo escrito fica no ⋯ (computador) ou embaixo da data (celular).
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
            ) : undefined,
            menu: menuItems.length ? (
              <D4Menu label="Mais ações" menuLabel="Mais ações do relatório" align="end" icon={IconDots} items={menuItems} />
            ) : undefined,
            tabs: phone ? null : tabs,
          }}
        />
        {p.exportPending ? (
          <>
            <span className="d4-sr" id="d4-k1-an-why">
              {ANALYTICS_PENDING_EXPORT}
            </span>
            {phone ? (
              <span className="d4-k1-an-why" title={ANALYTICS_PENDING_EXPORT}>
                <D4Badge tone="warning">Exportar relatório: dado pendente</D4Badge>
              </span>
            ) : null}
          </>
        ) : null}
        {phone ? (
          <div className="d4-rp-bar">
            {tabs}
            {period}
            {selector}
          </div>
        ) : null}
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
