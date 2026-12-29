"use client";

import { CategoricalChart } from "@/components/crm/dashboard/categorical-chart";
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

  // Sem número: o card também não navega (o botão ficaria dentro de um link).
  if (error) {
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
              className={
                d4
                  ? // Cinza de campo: o branco do .d4-btn some dentro do card.
                    "d4-btn !bg-[var(--d-field)] !shadow-none hover:!bg-[var(--d-field-hover)]"
                  : "inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:bg-secondary"
              }
            >
              Tentar de novo
            </button>
          ) : null}
        </div>
      </div>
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
            formatValue={(value) =>
              unit === "money"
                ? formatBRL(value)
                : unit === "duration"
                  ? formatDurationMs(value)
                  : formatNumber(value)
            }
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
  const rows = groups.map((group) => ({ id: group.id, name: group.name, value: group.count }));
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
    </div>
  );
}
