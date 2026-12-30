"use client";

import type { ReactNode } from "react";

import { CategoricalChart } from "@/components/crm/dashboard/categorical-chart";
import { D4DashTable, D4TableToggle, useD4TableView } from "@/components/crm/dashboard/d4-dash-pieces";
import { PainelCard } from "@/components/crm/dashboard/painel-block";
import { CARD_SURFACE_CLASS } from "@/components/crm/sortable-header";
import { resolveChartType, type DashboardChartType } from "@/features/dashboard-v2/chart-types";
import { DashboardNavSurface } from "@/features/dashboard-v2/components/dashboard-nav-surface";
import { formatBRL, formatDurationMs, formatNumber } from "@/features/dashboard-v2/format";
import type { NegociosCustomCard } from "@/features/dashboard-v2/use-negocios-grid";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

export type CustomMetricRow = {
  id: string;
  name: string;
  value: number;
};

const KIND_LABEL: Record<NegociosCustomCard["type"], string> = {
  event: "Por evento",
  customField: "Por campo",
  inboundOwners: "Mensagens por consultor",
  inboundStage: "Mensagens por fase",
  tasks: "Tarefas",
};

/**
 * Card criado pela pessoa na nova interface (protótipo d4-dash.js `wDynamic()`): moldura dos outros cards,
 * tipo embaixo do título, gráfico e "Tabela". O total, só do CRM, vem depois do gráfico; sem gráfico, fica no
 * lugar das ferramentas. O botão fica fora da área que navega (não pode haver botão dentro de link).
 */
function CustomCardD4({
  title,
  kind,
  total,
  rows,
  chartType,
  formatValue,
  href,
  children,
}: {
  title: string;
  kind: string;
  total: string;
  rows: CustomMetricRow[];
  chartType: DashboardChartType;
  formatValue: (value: number) => string;
  href?: string;
  children?: ReactNode;
}) {
  const [table, setTable] = useD4TableView();
  const hasRows = rows.length > 0;
  return (
    <div className="d4-dz-cm" data-rows={hasRows ? "" : undefined}>
      <DashboardNavSurface href={href} className="d4-dz-cm-nav">
        <PainelCard title={title} subtitle={kind} action={hasRows ? undefined : <strong className="d4-dz-cm-n">{total}</strong>}>
          {hasRows ? (
            <>
              <div data-dashboard-no-drag className="d4-dz-cm-body">
                {table ? (
                  <D4DashTable
                    label={title}
                    columns={[{ label: kind }, { label: "Quantidade", num: true }]}
                    rows={rows.map((r) => ({ key: r.id, cells: [r.name, formatValue(r.value)] }))}
                  />
                ) : (
                  <CategoricalChart type={chartType} rows={rows} formatValue={formatValue} columnColor="var(--d-chart-1)" />
                )}
              </div>
              <p className="d4-dz-cm-total">
                Total <strong className="d4-dz-cm-n">{total}</strong>
              </p>
            </>
          ) : null}
          {children}
        </PainelCard>
      </DashboardNavSurface>
      {hasRows ? (
        <div className="d4-dz-cm-tools" data-dashboard-no-drag>
          <D4TableToggle on={table} onToggle={() => setTable((v) => !v)} title={title} />
        </div>
      ) : null}
    </div>
  );
}

export function CustomMetricCard({
  def,
  value,
  unit,
  rows,
  href,
  error,
}: {
  def: NegociosCustomCard;
  value: number | null;
  unit: "count" | "money" | "duration";
  rows: CustomMetricRow[];
  href?: string;
  /** A consulta do número falhou: sai a mensagem no lugar dele (sem `onRetry`, sem botão). */
  error?: { message: string; onRetry?: () => void };
}) {
  const d4 = useUiD4Active();
  const chartType = resolveChartType(def.chartType);
  const formatted =
    value == null
      ? "—"
      : unit === "money"
        ? formatBRL(value)
        : unit === "duration"
          ? formatDurationMs(value)
          : formatNumber(value);

  const formatValue = (v: number) =>
    unit === "money" ? formatBRL(v) : unit === "duration" ? formatDurationMs(v) : formatNumber(v);

  // Sem número: o card também não navega (o botão ficaria dentro de um link).
  if (error) {
    if (d4) {
      return (
        <PainelCard title={def.title} subtitle={KIND_LABEL[def.type]}>
          <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="d4-meta">{error.message}</p>
            {error.onRetry ? (
              <button type="button" data-dashboard-no-drag onClick={error.onRetry} className="d4-btn d4-dz-cm-retry">
                Tentar de novo
              </button>
            ) : null}
          </div>
        </PainelCard>
      );
    }
    return (
      <div className={cn(CARD_SURFACE_CLASS, "flex flex-col justify-center p-4")}>
        <h3 className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {def.title}
        </h3>
        <div role="status" className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-[13px] text-foreground">{error.message}</p>
          {error.onRetry ? (
            <button
              type="button"
              data-dashboard-no-drag
              onClick={error.onRetry}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:bg-secondary"
            >
              Tentar de novo
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (d4) {
    return (
      <CustomCardD4
        title={def.title}
        kind={KIND_LABEL[def.type]}
        total={formatted}
        rows={rows}
        chartType={chartType}
        formatValue={formatValue}
        href={href}
      />
    );
  }

  const inner = (
    <>
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {def.title}
          </h3>
          <p className="mt-1 font-display text-[28px] font-bold leading-none tabular-nums text-primary">
            {formatted}
          </p>
        </div>
      </header>
      {rows.length > 0 ? (
        <div data-dashboard-no-drag className="mt-auto pt-4">
          <CategoricalChart
            type={chartType}
            rows={rows}
            formatValue={formatValue}
          />
        </div>
      ) : null}
    </>
  );

  // Na grade o card estica até a célula: com gráfico, número em cima e gráfico
  // embaixo; só com o número, ele fica centralizado na altura.
  return (
    <DashboardNavSurface
      href={href}
      className={cn(
        CARD_SURFACE_CLASS,
        "flex flex-col p-4",
        rows.length === 0 && "justify-center",
      )}
    >
      {inner}
    </DashboardNavSurface>
  );
}

export function TaskInsightCard({
  title,
  total,
  groups,
  chartType,
}: {
  title: string;
  /** `null` = sem resposta do servidor ("—"). */
  total: number | null;
  groups: {
    id: string;
    name: string;
    count: number;
    items: { id: string; title: string; dueAt: string | null }[];
  }[];
  chartType?: DashboardChartType;
}) {
  const d4 = useUiD4Active();
  const rows = groups.map((group) => ({ id: group.id, name: group.name, value: group.count }));
  const list = (
    <ul className="mt-3 space-y-3">
      {groups.map((group) => (
        <li key={group.id}>
          <p className="text-xs font-semibold text-foreground">
            {group.name}
            <span className="ml-1 tabular-nums text-muted-foreground">{group.count}</span>
          </p>
          <ul className="mt-1 space-y-1">
            {group.items.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-2 text-xs">
                <span className="min-w-0 truncate text-foreground">{item.title}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {item.dueAt
                    ? new Date(item.dueAt).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Sem prazo"}
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
  if (d4) {
    return (
      <CustomCardD4
        title={title}
        kind={KIND_LABEL.tasks}
        total={total == null ? "—" : formatNumber(total)}
        rows={rows}
        chartType={resolveChartType(chartType)}
        formatValue={formatNumber}
      >
        {groups.length > 0 ? list : null}
      </CustomCardD4>
    );
  }
  return (
    <div className={cn(CARD_SURFACE_CLASS, "block p-4")}>
      <h3 className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      <p className="mt-1 font-display text-[28px] font-bold leading-none tabular-nums text-primary">
        {total == null ? "—" : formatNumber(total)}
      </p>
      {rows.length > 0 ? (
        <div data-dashboard-no-drag className="mt-4">
          <CategoricalChart
            type={resolveChartType(chartType)}
            rows={rows}
            formatValue={(value) => formatNumber(value)}
          />
        </div>
      ) : null}
      {list}
    </div>
  );
}
