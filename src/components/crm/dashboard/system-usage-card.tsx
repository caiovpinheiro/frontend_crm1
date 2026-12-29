"use client";

import { useMemo, useState } from "react";
import { IconAlertTriangle, IconClock } from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4";
import {
  D4DashLegend,
  D4DashStats,
  D4DashTable,
  D4HBars,
  D4TableToggle,
  useD4TableView,
} from "@/components/crm/dashboard/d4-dash-pieces";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import { PainelBlockError, PainelCard, PainelEmptyCard } from "@/components/crm/dashboard/painel-block";
import { StatList } from "@/components/crm/dashboard/stat-list";
import { SystemUsageBars } from "@/components/crm/dashboard/system-usage-bars";
import { formatUsageHours } from "@/features/dashboard-v2/format";
import {
  LOW_USAGE_SECONDS,
  sortUsage,
  usageDelta,
  usageSummary,
  type UsageRowInput,
  type UsageSort,
} from "@/features/dashboard-v2/usage-stats";
import { isBelowAverage } from "@/features/dashboard-v2/measure-colors";
import type { SystemUsageAggregateRow } from "@/features/system-usage/types";

/**
 * Sempre em barras. O `chartType` que ficou salvo no layout remoto de quem já
 * escolheu outro estilo é tolerado (lido e ignorado): o seletor de estilo
 * continua nos cards personalizados.
 */
export function SystemUsageCard({
  rows,
  failed = false,
  onRetry,
}: {
  rows: SystemUsageAggregateRow[];
  /** A busca falhou e não há dado: na nova interface, erro com "tentar de novo", não "Sem uso hoje". */
  failed?: boolean;
  onRetry?: () => void;
}) {
  const d4 = useUiD4Active();
  if (d4 && failed && onRetry) {
    return <PainelBlockError message="Não deu para carregar o uso do sistema." onRetry={onRetry} />;
  }
  if (d4 && rows.length > 0) return <D4SystemUsageCard rows={rows} />;
  if (rows.length === 0) {
    return (
      <PainelEmptyCard
        title="Uso do sistema hoje"
        message="Sem uso hoje — nenhuma sessão registrada."
      />
    );
  }

  const bars = rows.map((row) => ({
    id: row.userId,
    name: row.userName ?? "Usuário",
    seconds: row.totalSeconds,
  }));
  const { total, average, active, atOrAbove } = usageSummary(bars);

  return (
    <PainelCard
      icon={IconClock}
      title="Uso do sistema hoje"
      subtitle="Tempo ativo por usuário"
      className="flex flex-col"
    >
      <div data-dashboard-no-drag className="flex flex-col">
        <StatList
          ariaLabel="Totais do uso do sistema"
          items={[
            { label: "Total", value: formatUsageHours(total) },
            { label: "Média por usuário", value: formatUsageHours(average) },
            {
              label: "Usuários ativos",
              value: active,
              hint: `${atOrAbove} na média ou acima`,
            },
          ]}
        />
        <SystemUsageBars rows={bars} average={average} formatValue={formatUsageHours} />
      </div>
    </PainelCard>
  );
}

const D4_TOP_N = 10;

function usageDeltaText(seconds: number, average: number) {
  const delta = usageDelta(seconds, average);
  return delta.kind === "on"
    ? "na média"
    : `${delta.kind === "below" ? "−" : "+"}${formatUsageHours(delta.seconds)}`;
}

/**
 * Nova interface (protótipo `wUsage()`): ordenar e Tabela no cabeçalho,
 * totais em quadros, barras com o nome em cima e a média marcada.
 */
function D4SystemUsageCard({ rows }: { rows: SystemUsageAggregateRow[] }) {
  const [sort, setSort] = useState<UsageSort>("time");
  const [table, setTable] = useD4TableView();
  const [showAll, setShowAll] = useState(false);
  const bars: UsageRowInput[] = useMemo(
    () =>
      rows.map((row) => ({
        id: row.userId,
        name: row.userName ?? "Usuário",
        seconds: row.totalSeconds,
      })),
    [rows],
  );
  const { total, average, active, atOrAbove } = usageSummary(bars);
  const sorted = useMemo(() => sortUsage(bars, sort), [bars, sort]);
  const capped = sort === "time" && sorted.length > D4_TOP_N;
  const visible = capped && !showAll ? sorted.slice(0, D4_TOP_N) : sorted;
  const max = Math.max(1, ...bars.map((row) => row.seconds));

  const actions = (
    <>
      <div className="d4-seg d4-dz-seg" role="group" aria-label="Ordenar usuários">
        {(
          [
            ["time", "Tempo"],
            ["name", "A–Z"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className="d4-seg-item"
            aria-pressed={sort === value}
            onClick={() => setSort(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <D4TableToggle on={table} onToggle={() => setTable((v) => !v)} title="Uso do sistema hoje" />
    </>
  );

  return (
    <PainelCard
      icon={IconClock}
      title="Uso do sistema hoje"
      subtitle="Tempo ativo por usuário"
      className="flex flex-col"
      action={actions}
    >
      <div data-dashboard-no-drag className="d4-dz-body">
        {table ? (
          <D4DashTable
            label="Tempo ativo por usuário"
            columns={[{ label: "Usuário" }, { label: "Tempo ativo", num: true }, { label: "vs média", num: true }]}
            rows={visible.map((row) => ({
              key: row.id,
              cells: [row.name, formatUsageHours(row.seconds), usageDeltaText(row.seconds, average)],
            }))}
          />
        ) : (
          <>
            <D4DashStats
              label="Totais do uso do sistema"
              items={[
                { label: "Total", value: formatUsageHours(total) },
                { label: "Média por usuário", value: formatUsageHours(average) },
                { label: "Usuários ativos", value: active, hint: `${atOrAbove} na média ou acima` },
              ]}
            />
            <D4HBars
              label="Tempo de uso do sistema por usuário"
              average={average > 0 ? { pct: (average / max) * 100, label: `média ${formatUsageHours(average)}` } : null}
              rows={visible.map((row) => ({
                id: row.id,
                label: row.name,
                pre: <D4Avatar name={row.name} size="xs" srLabel={false} />,
                flag:
                  row.seconds < LOW_USAGE_SECONDS ? (
                    <span className="d4-dz-warn" title="Menos de 1h de uso">
                      <IconAlertTriangle aria-hidden="true" />
                      <span className="d4-sr">Menos de 1h de uso</span>
                    </span>
                  ) : null,
                pct: (row.seconds / max) * 100,
                text: formatUsageHours(row.seconds),
                detail: usageDeltaText(row.seconds, average),
                soft: isBelowAverage(row.seconds, average),
              }))}
            />
          </>
        )}
        <div className="d4-dz-foot">
          <span className="d4-meta">
            {bars.length} {bars.length === 1 ? "usuário" : "usuários"} com sessão hoje
          </span>
          {table ? null : (
            <D4DashLegend items={[{ label: "Na média ou acima" }, { label: "Abaixo da média", soft: true }]} />
          )}
          {capped ? (
            <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setShowAll((v) => !v)}>
              {showAll ? `Mostrar top ${D4_TOP_N}` : `Ver todos (${sorted.length})`}
            </button>
          ) : null}
        </div>
      </div>
    </PainelCard>
  );
}
