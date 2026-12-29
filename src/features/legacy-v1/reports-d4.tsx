"use client";

import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import * as React from "react";
import { toast } from "sonner";
import {
  IconAlertTriangle,
  IconArrowDownRight,
  IconArrowUpRight,
  IconCalendarStats,
  IconCircleCheck,
  IconCurrencyDollar,
  IconDownload,
  IconLoader2,
  IconMessageCircle,
  IconRefresh,
  IconShield,
  IconSpeakerphone,
  IconTool,
  IconHierarchy,
  IconChartBar,
  IconHeadset,
  IconLock,
  IconSend,
} from "@tabler/icons-react";

import { D4Kpi, D4Period, D4Select, D4State, type D4PeriodValue } from "@/components/crm/d4";
import type { ReportsSalesData, ReportsServiceData } from "./reports-d4-data";
import {
  FinancePending,
  ReportsKpiSkeleton,
  SalesBlocks,
  SalesKpis,
  ServiceBlocks,
  ServiceKpis,
} from "./reports-d4-tabs";
import { ReportsExportDialogD4 } from "./reports-export-dialog-d4";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";

/** Linha diária da API de mensageria (contrato do backend; ver reports.tsx). */
export type ReportsD4Daily = {
  date: string;
  inbound: number;
  outbound: number;
  marketing: number;
  utility: number;
  utilityFree: number;
  auth: number;
  flow: number;
};

export type ReportsD4Summary = {
  totalMessages: number;
  serviceInbound: number;
  serviceOutbound: number;
  templateMarketing: number;
  templateUtility: number;
  templateUtilityFree: number;
  templateAuth: number;
  templateOther: number;
  flowMessages: number;
};

export type ReportsD4Meta = {
  lastSyncAt: string | null;
  totalCostUsd: number;
  totalVolume: number;
  byCategory: Record<string, { cost: number; volume: number }>;
};

export type ReportsD4Props = {
  from: string;
  to: string;
  onPeriodChange: (period: D4PeriodValue) => void;
  /** Período com que a tela abre (mês atual): "Voltar ao padrão". */
  initialPeriod: D4PeriodValue;
  loading: boolean;
  /** Mensagem de erro do carregamento; null sem erro. */
  error: string | null;
  /** A API respondeu 403 aos custos: estado "sem acesso" do Financeiro (protótipo). */
  denied?: boolean;
  onRetry: () => void;
  summary?: ReportsD4Summary;
  daily: ReportsD4Daily[];
  meta?: ReportsD4Meta;
  hasMetaData: boolean;
  usingMetaCost: boolean;
  displayedCost: number;
  estimatedCost: number;
  totalUtility: number;
  maxDaily: number;
  formatUSD: (v: number) => string;
  freeServiceQuota: number;
  costPerMsg: Record<string, { label: string; usd: number }>;
  onSync: () => void;
  syncing: boolean;
  onExport: () => void;
  canExport: boolean;
  /** Abas Vendas e Atendimento (rotas de /analytics). Sem elas as abas mostram só o que já havia. */
  sales?: ReportsSalesData;
  service?: ReportsServiceData;
  /** CSV da aba aberta (Vendas e Atendimento); Financeiro usa `onExport`. */
  onExportTab?: (tab: ReportsD4Tab) => void;
  canExportTab?: (tab: ReportsD4Tab) => boolean;
  /** Aba com que a tela abre (protótipo: Vendas). */
  initialTab?: ReportsD4Tab;
};

export type ReportsD4Tab = "vendas" | "atendimento" | "financeiro";
const TABS: { id: ReportsD4Tab; label: string; icon: React.ComponentType<{ "aria-hidden"?: boolean }> }[] = [
  { id: "vendas", label: "Vendas", icon: IconChartBar },
  { id: "atendimento", label: "Atendimento", icon: IconHeadset },
  { id: "financeiro", label: "Financeiro", icon: IconLock },
];

const MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "1 a 24 de dezembro de 2026" (protótipo: período por extenso no subtítulo). */
export function periodLong(from: string, to: string): string {
  if (!from || !to) return "";
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (fy === ty && fm === tm) return fd === td ? `${td} de ${MONTHS_LONG[tm - 1]} de ${ty}` : `${fd} a ${td} de ${MONTHS_LONG[tm - 1]} de ${ty}`;
  if (fy === ty) return `${fd} de ${MONTHS_LONG[fm - 1]} a ${td} de ${MONTHS_LONG[tm - 1]} de ${ty}`;
  return `${fd} de ${MONTHS_LONG[fm - 1]} de ${fy} a ${td} de ${MONTHS_LONG[tm - 1]} de ${ty}`;
}

/** Séries do gráfico, na ordem de empilhamento do clássico (base → topo). */
const SERIES: { key: keyof Omit<ReportsD4Daily, "date">; label: string; cls: string }[] = [
  { key: "inbound", label: "Entrada", cls: "d4-rp-s1" },
  { key: "outbound", label: "Saída", cls: "d4-rp-s2" },
  { key: "marketing", label: "Marketing", cls: "d4-rp-s3" },
  { key: "utility", label: "Utility (cobrado)", cls: "d4-rp-s4" },
  { key: "utilityFree", label: "Utility (grátis)", cls: "d4-rp-s5" },
  { key: "auth", label: "Auth", cls: "d4-rp-s6" },
  { key: "flow", label: "Flow", cls: "d4-rp-s7" },
];

function dayTotal(d: ReportsD4Daily): number {
  return d.inbound + d.outbound + d.marketing + d.utility + (d.utilityFree ?? 0) + d.auth + d.flow;
}

function dayLabel(date: string): string {
  return new Date(date + "T12:00:00").toLocaleDateString("pt-BR");
}

/**
 * Relatório de mensageria na nova interface (visual do protótipo `#/reports`,
 * conteúdo 100% do CRM — decisão D1: a tela continua sendo o relatório
 * Meta/WhatsApp; Vendas/Atendimento do protótipo vivem em /analytics).
 */
export function ReportsD4(props: ReportsD4Props) {
  const { summary, daily, meta, loading, error, formatUSD, costPerMsg } = props;

  const [tab, setTab] = React.useState<ReportsD4Tab>(props.initialTab ?? "vendas");
  const [exportOpen, setExportOpen] = React.useState(false);
  const msgLoading = (
    <>
      <span className="d4-sr" role="status">
        Carregando o relatório…
      </span>
      <ReportsKpiSkeleton />
    </>
  );
  const msgError = (
    <D4State
      kind="error"
      icon={IconAlertTriangle}
      title="Não foi possível carregar o relatório"
      text={error ?? undefined}
      actions={
        <button type="button" className="d4-btn" onClick={props.onRetry}>
          Tentar de novo
        </button>
      }
    />
  );

  let body: React.ReactNode = null;
  if (tab === "vendas") {
    body = props.sales ? (
      props.sales.compare.loading && !props.sales.compare.data ? (
        <ReportsKpiSkeleton />
      ) : (
        <>
          <SalesKpis compare={props.sales.compare} />
          <SalesBlocks sales={props.sales} />
        </>
      )
    ) : null;
  } else if (tab === "atendimento") {
    const msg = props.denied ? null : loading ? (
      msgLoading
    ) : error ? (
      msgError
    ) : summary ? (
      <>
        <section className="d4-ag-kpis d4-rp-kpis" aria-label="Indicadores de mensagens">
          <D4Kpi icon={<IconMessageCircle aria-hidden />} label="Total de mensagens" value={summary.totalMessages.toLocaleString("pt-BR")} />
          <D4Kpi
            icon={<IconArrowDownRight aria-hidden />}
            label="Entrada (serviço)"
            value={summary.serviceInbound.toLocaleString("pt-BR")}
            hint={`Grátis (${props.freeServiceQuota.toLocaleString("pt-BR")}/mês por WABA)`}
          />
          <D4Kpi
            icon={<IconArrowUpRight aria-hidden />}
            label="Saída (agente)"
            value={summary.serviceOutbound.toLocaleString("pt-BR")}
            hint="Grátis (sessão aberta pelo cliente)"
          />
          <D4Kpi icon={<IconHierarchy aria-hidden />} label="Flow" value={summary.flowMessages.toLocaleString("pt-BR")} />
        </section>
        {daily.length > 0 ? <DailyChart daily={daily} maxDaily={props.maxDaily} /> : null}
      </>
    ) : null;
    body = (
      <>
        {props.service ? (
          <>
            <ServiceKpis inbox={props.service.inbox} />
            <ServiceBlocks service={props.service} />
          </>
        ) : null}
        {msg}
      </>
    );
  } else if (props.denied) {
    body = (
      <section className="d4-rp-card">
        <D4State
          kind="denied"
          icon={IconLock}
          title="Você não tem acesso ao relatório financeiro"
          text="Custos, comissões e margem ficam visíveis só para gerentes e administradores. Peça acesso a um deles."
          actions={
            <button
              type="button"
              className="d4-btn d4-rp-ask"
              onClick={() => toast.info("Peça acesso a um gerente ou administrador da sua organização.")}
            >
              <IconSend aria-hidden />
              <span>Pedir acesso</span>
            </button>
          }
        />
      </section>
    );
  } else if (loading) {
    body = msgLoading;
  } else if (error) {
    body = msgError;
  } else if (summary) {
    body = (
      <>
        <section className="d4-ag-kpis d4-rp-kpis" aria-label="Indicadores de custo">
          <D4Kpi
            icon={<IconCurrencyDollar aria-hidden />}
            tone={props.usingMetaCost ? "success" : "warning"}
            label={props.usingMetaCost ? "Custo Meta (oficial)" : "Custo estimado"}
            value={formatUSD(props.displayedCost)}
            hint={
              props.usingMetaCost
                ? "Cobrado pela Meta (pricing_analytics)"
                : "Estimativa local — sincronize com a Meta para o valor oficial"
            }
          />
        </section>

        <ul className="d4-rp-types">
          <TypeCard
            icon={IconSpeakerphone}
            label="Marketing"
            count={summary.templateMarketing}
            unit={costPerMsg.templateMarketing.usd}
            cost={summary.templateMarketing * costPerMsg.templateMarketing.usd}
            formatUSD={formatUSD}
          />
          <TypeCard
            icon={IconTool}
            label="Utility"
            count={props.totalUtility}
            unit={costPerMsg.templateUtility.usd}
            cost={summary.templateUtility * costPerMsg.templateUtility.usd}
            extra={
              summary.templateUtilityFree > 0
                ? `${summary.templateUtilityFree.toLocaleString("pt-BR")} grátis (sessão aberta)`
                : undefined
            }
            formatUSD={formatUSD}
          />
          <TypeCard
            icon={IconShield}
            label="Autenticação"
            count={summary.templateAuth}
            unit={costPerMsg.templateAuth.usd}
            cost={summary.templateAuth * costPerMsg.templateAuth.usd}
            formatUSD={formatUSD}
          />
          <TypeCard icon={IconHierarchy} label="Flow" count={summary.flowMessages} unit={0} cost={0} formatUSD={formatUSD} />
        </ul>

        {props.hasMetaData && meta ? <MetaTable meta={meta} formatUSD={formatUSD} /> : null}

        <EstimateTable
          summary={summary}
          estimatedCost={props.estimatedCost}
          hasMetaData={props.hasMetaData}
          formatUSD={formatUSD}
          costPerMsg={costPerMsg}
        />
        <FinancePending />
      </>
    );
  }

  const exportDisabled = props.denied && tab === "financeiro" ? true : tab === "financeiro" || !props.onExportTab ? !props.canExport : !(props.canExportTab?.(tab) ?? false);
  const scopeLabel = "Toda a organização";
  const subtitle = `Dados de ${scopeLabel.toLowerCase()} · ${periodLong(props.from, props.to)}`;
  const onTabKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length];
    setTab(next.id);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next.id}"]`)?.focus();
  };

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-rp-page min-w-0 overflow-auto" aria-busy={loading}>
        <D4PageHeader
          as="header"
          title="Relatórios"
          hint="Vendas, atendimento e custos de mensagens. Mensagens e custos: apenas canal Meta Cloud API (mensagens via Baileys QR não aparecem aqui)."
          subtitle={subtitle}
          tools={<D4Cmdk />}
          primary={
            <button
              type="button"
              className="d4-btn d4-tk-new"
              data-d4-cta
              onClick={() => {
                if (!exportDisabled) setExportOpen(true);
              }}
              aria-disabled={exportDisabled || undefined}
            >
              <IconDownload aria-hidden />
              <span>Exportar CSV</span>
            </button>
          }
        />
        <ReportsExportDialogD4
          tab={tab}
          subtitle={subtitle}
          open={exportOpen}
          onOpenChange={setExportOpen}
          onExport={() => {
            if (tab === "financeiro" || !props.onExportTab) props.onExport();
            else props.onExportTab(tab);
          }}
        />
        <div className="d4-rp-bar">
          <div className="d4-lst-tabs d4-rp-tabs" role="tablist" aria-label="Tipo de relatório" onKeyDown={onTabKey}>
            {TABS.map((t) => {
              const on = t.id === tab;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`d4-rp-tab-${t.id}`}
                  data-tab={t.id}
                  aria-selected={on}
                  aria-controls="d4-rp-panel"
                  tabIndex={on ? 0 : -1}
                  data-d4-part="tab"
                  data-d4-active={on ? "" : undefined}
                  onClick={() => setTab(t.id)}
                >
                  <t.icon aria-hidden />
                  {t.label}
                </button>
              );
            })}
          </div>
          <span className="d4-tk-spacer" />
          <D4Period
            className="d4-fbtn d4-rp-per"
            required
            reset={props.initialPeriod}
            value={{ from: props.from, to: props.to }}
            onChange={(p) => props.onPeriodChange(p)}
          />
          <D4Tip label="Dado pendente: por enquanto os dados são da organização inteira" side="bottom" hold holdClassName="d4-rp-scope-tip">
            <D4Select
              aria-label="Escopo dos dados (dado pendente: por enquanto os dados são da organização inteira)"
              value="org"
              disabled
              className="d4-rp-scope"
              options={[{ value: "org", label: scopeLabel }]}
            />
          </D4Tip>
        </div>
        {tab === "financeiro" && !props.denied ? (
          <div className="d4-rp-syncrow">
            <SyncPill meta={meta} hasMetaData={props.hasMetaData} />
              <button
                type="button"
                className="d4-btn"
                onClick={() => {
                  if (!props.syncing) props.onSync();
                }}
                aria-disabled={props.syncing || undefined}
                title="Busca o custo oficial cobrado pela Meta no período escolhido."
              >
                {props.syncing ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconRefresh aria-hidden />}
                <span>{props.syncing ? "Sincronizando…" : "Sincronizar Meta"}</span>
              </button>
          </div>
        ) : null}
        <div className="d4-ag-body d4-rp-body" id="d4-rp-panel" role="tabpanel" aria-labelledby={`d4-rp-tab-${tab}`} tabIndex={-1}>
          {body}
        </div>
      </main>
    </div>
  );
}

function SyncPill({ meta, hasMetaData }: { meta?: ReportsD4Meta; hasMetaData: boolean }) {
  if (hasMetaData) {
    const when = meta?.lastSyncAt
      ? new Date(meta.lastSyncAt).toLocaleString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "—";
    return (
      <span className="d4-rp-sync" data-d4-tone="success" title="Última sincronização com a Meta">
        <IconCircleCheck aria-hidden />
        <span>Sincronizado em {when}</span>
      </span>
    );
  }
  return (
    <span className="d4-rp-sync" data-d4-tone="warning" title="Custo Meta não sincronizado — clique em “Sincronizar Meta” para puxar o valor oficial.">
      <IconRefresh aria-hidden />
      <span>Meta não sincronizado</span>
    </span>
  );
}

function TypeCard({
  icon: Icon,
  label,
  count,
  unit,
  cost,
  extra,
  formatUSD,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count: number;
  unit: number;
  cost: number;
  extra?: string;
  formatUSD: (v: number) => string;
}) {
  return (
    <li className="d4-rp-type">
      <p className="d4-rp-type-l">
        <Icon aria-hidden />
        <span>{label}</span>
      </p>
      <p className="d4-rp-type-v">{count.toLocaleString("pt-BR")}</p>
      <p className="d4-rp-type-f">
        <span>{unit > 0 ? `${formatUSD(unit)}/msg` : "Grátis"}</span>
        <strong>{cost > 0 ? formatUSD(cost) : "—"}</strong>
      </p>
      {extra ? <p className="d4-rp-type-x">{extra}</p> : null}
    </li>
  );
}

function DailyChart({ daily, maxDaily }: { daily: ReportsD4Daily[]; maxDaily: number }) {
  const narrow = daily.length > 45;
  const first = daily[0];
  const last = daily[daily.length - 1];
  // A dica fica fora da área com rolagem: dentro dela seria cortada.
  const plotRef = React.useRef<HTMLDivElement>(null);
  const [tip, setTip] = React.useState<{ date: string; x: number; flip: boolean } | null>(null);
  const tipDay = tip ? daily.find((d) => d.date === tip.date) : undefined;
  // offsetLeft/clientWidth (e não getBoundingClientRect): valem em qualquer escala da página.
  const showTip = (date: string, day: HTMLElement) => {
    const plot = plotRef.current;
    if (!plot) return;
    const left = day.offsetLeft - (plot.firstElementChild?.scrollLeft ?? 0);
    const flip = left > plot.clientWidth / 2;
    setTip({ date, x: flip ? plot.clientWidth - left + 8 : left + day.offsetWidth + 8, flip });
  };
  return (
    <section className="d4-rp-card" aria-labelledby="d4-rp-chart-t">
      <header className="d4-rp-card-head">
        <span className="d4-rp-ic" aria-hidden>
          <IconCalendarStats />
        </span>
        <div>
          <h2 id="d4-rp-chart-t">Volume diário</h2>
          <p className="d4-rp-meta">
            {dayLabel(first.date)} a {dayLabel(last.date)} · mensagens por dia e por tipo
          </p>
        </div>
      </header>
      <ul className="d4-rp-legend">
        {SERIES.map((s) => (
          <li key={s.key}>
            <span className={`d4-rp-sw ${s.cls}`} aria-hidden />
            <span>{s.label}</span>
          </li>
        ))}
      </ul>
      <div className="d4-rp-plot" ref={plotRef} onMouseLeave={() => setTip(null)}>
        <div
          className="d4-rp-scroll"
          role="group"
          tabIndex={0}
          aria-label="Gráfico de volume diário"
          onScroll={() => setTip(null)}
        >
          <div
            className="d4-rp-bars"
            role="img"
            aria-label={`Mensagens por dia, de ${dayLabel(first.date)} a ${dayLabel(last.date)}; os números estão na tabela abaixo do gráfico.`}
            data-narrow={narrow ? "" : undefined}
          >
            {daily.map((d) => {
              const total = dayTotal(d);
              const h = (total / maxDaily) * 160;
              return (
                <div
                  key={d.date}
                  className="d4-rp-day"
                  onMouseEnter={(e) => showTip(d.date, e.currentTarget)}
                  onClick={(e) => showTip(d.date, e.currentTarget)}
                >
                  <div className="d4-rp-stack" style={{ height: Math.max(h, 2) }}>
                    {SERIES.map((s) => {
                      const v = d[s.key] ?? 0;
                      if (v <= 0) return null;
                      return <span key={s.key} className={s.cls} style={{ height: (v / total) * h }} />;
                    })}
                  </div>
                  {daily.length <= 31 ? <span className="d4-rp-dayl">{d.date.slice(8)}</span> : null}
                </div>
              );
            })}
          </div>
        </div>
        {tip && tipDay ? (
          <div className="d4-rp-tip" aria-hidden style={tip.flip ? { right: tip.x } : { left: tip.x }}>
            <p className="d4-rp-tip-t">{dayLabel(tipDay.date)}</p>
            <p className="d4-rp-tip-n">Total: {dayTotal(tipDay)}</p>
            {SERIES.map((s) => {
              const v = tipDay[s.key] ?? 0;
              return v > 0 ? (
                <p key={s.key}>
                  {s.label}: {v}
                </p>
              ) : null;
            })}
          </div>
        ) : null}
      </div>
      <details className="d4-rp-data">
        <summary>Ver dados em tabela</summary>
        <div className="d4-stbl-wrap">
          <table className="d4-stbl d4-rp-tbl">
            <thead>
              <tr>
                <th scope="col">Data</th>
                {SERIES.map((s) => (
                  <th key={s.key} scope="col" data-d4-align="right">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {daily.map((d) => (
                <tr key={d.date}>
                  <td data-label="Data">{dayLabel(d.date)}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} data-label={s.label} data-d4-align="right" className="d4-num">
                      {(d[s.key] ?? 0).toLocaleString("pt-BR")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function MetaTable({ meta, formatUSD }: { meta: ReportsD4Meta; formatUSD: (v: number) => string }) {
  return (
    <section className="d4-rp-card" aria-labelledby="d4-rp-meta-t">
      <header className="d4-rp-card-head">
        <span className="d4-rp-ic" data-d4-tone="success" aria-hidden>
          <IconCircleCheck />
        </span>
        <div>
          <h2 id="d4-rp-meta-t">Custos oficiais Meta (pricing_analytics)</h2>
          <p className="d4-rp-meta">
            Valores cobrados pela Meta no período, agrupados por categoria de conversa. Esta é a fonte usada na
            fatura oficial.
          </p>
        </div>
      </header>
      <div className="d4-stbl-wrap">
        <table className="d4-stbl d4-rp-tbl">
          <thead>
            <tr>
              <th scope="col">Categoria</th>
              <th scope="col" data-d4-align="right">
                Mensagens
              </th>
              <th scope="col" data-d4-align="right">
                Custo (USD)
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(meta.byCategory)
              .sort(([, a], [, b]) => b.cost - a.cost)
              .map(([category, vals]) => (
                <tr key={category}>
                  <td data-label="Categoria">{category.replace(/_/g, " ")}</td>
                  <td data-label="Mensagens" data-d4-align="right" className="d4-num">
                    {vals.volume.toLocaleString("pt-BR")}
                  </td>
                  <td data-label="Custo (USD)" data-d4-align="right" className="d4-num">
                    {vals.cost > 0 ? formatUSD(vals.cost) : "—"}
                  </td>
                </tr>
              ))}
            <tr className="d4-rp-total">
              <td data-label="Total">Total cobrado pela Meta</td>
              <td data-label="Mensagens" data-d4-align="right" className="d4-num">
                {meta.totalVolume.toLocaleString("pt-BR")}
              </td>
              <td data-label="Custo (USD)" data-d4-align="right" className="d4-num">
                {formatUSD(meta.totalCostUsd)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function EstimateTable({
  summary,
  estimatedCost,
  hasMetaData,
  formatUSD,
  costPerMsg,
}: {
  summary: ReportsD4Summary;
  estimatedCost: number;
  hasMetaData: boolean;
  formatUSD: (v: number) => string;
  costPerMsg: Record<string, { label: string; usd: number }>;
}) {
  const rows: { key: string; count: number; note?: string; label: string }[] = [
    { key: "serviceInbound", count: summary.serviceInbound, note: "Grátis", label: "Entrada (serviço)" },
    { key: "serviceOutbound", count: summary.serviceOutbound, note: "Grátis", label: "Saída (agente — sessão aberta)" },
    { key: "templateMarketing", count: summary.templateMarketing, label: "Marketing (abre conversa)" },
    { key: "templateUtility", count: summary.templateUtility, label: "Utility (abre conversa)" },
    { key: "templateUtilityFree", count: summary.templateUtilityFree ?? 0, note: "Grátis", label: "Utility (sessão já aberta)" },
    { key: "templateAuth", count: summary.templateAuth, label: "Autenticação (abre conversa)" },
    { key: "templateOther", count: summary.templateOther, label: "Template (outros)" },
    { key: "flowMessages", count: summary.flowMessages, note: "Grátis", label: "Flow" },
  ];
  return (
    <section className="d4-rp-card" aria-labelledby="d4-rp-est-t">
      <header className="d4-rp-card-head">
        <span className="d4-rp-ic" aria-hidden>
          <IconCurrencyDollar />
        </span>
        <div>
          <h2 id="d4-rp-est-t">
            Detalhamento de custos estimados{" "}
            {hasMetaData ? <span className="d4-rp-note">(estimativa local — para comparação)</span> : null}
          </h2>
          <p className="d4-rp-meta">
            Valores em USD baseados na{" "}
            <a href="https://business.whatsapp.com/products/platform-pricing" target="_blank" rel="noopener noreferrer">
              tabela oficial Meta WhatsApp Business
            </a>{" "}
            (Brasil, vigente desde jan/2026). Meta cobra por <strong>mensagem</strong> (template entregue). Respostas
            dentro da janela de 24h são grátis. Alguns templates de utility enviados dentro da sessão aberta pelo
            cliente podem ser grátis.
          </p>
        </div>
      </header>
      <div className="d4-stbl-wrap">
        <table className="d4-stbl d4-rp-tbl">
          <thead>
            <tr>
              <th scope="col">Tipo</th>
              <th scope="col" data-d4-align="right">
                Mensagens
              </th>
              <th scope="col" data-d4-align="right">
                Custo unitário
              </th>
              <th scope="col" data-d4-align="right">
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const info = costPerMsg[row.key] ?? { label: row.label, usd: 0 };
              const subtotal = row.count * info.usd;
              return (
                <tr key={row.key}>
                  <td data-label="Tipo">{row.label}</td>
                  <td data-label="Mensagens" data-d4-align="right" className="d4-num">
                    {row.count.toLocaleString("pt-BR")}
                  </td>
                  <td data-label="Custo unitário" data-d4-align="right" className="d4-num">
                    {info.usd > 0 ? formatUSD(info.usd) : (row.note ?? "—")}
                  </td>
                  <td data-label="Subtotal" data-d4-align="right" className="d4-num">
                    {subtotal > 0 ? formatUSD(subtotal) : "—"}
                  </td>
                </tr>
              );
            })}
            <tr className="d4-rp-total">
              <td data-label="Total" colSpan={3}>
                Total estimado (USD)
              </td>
              <td data-label="Subtotal" data-d4-align="right" className="d4-num">
                {formatUSD(estimatedCost)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
