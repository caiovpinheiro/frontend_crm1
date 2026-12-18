"use client";

/**
 * Tabulações do Dashboard na nova interface (protótipo d4-dash.js `wTabKpis()`,
 * `wTabTop()`, `wTabUser()`, `wTabLog()`). Só o Dashboard D4 usa; a página de
 * Configurações › Tabulações e a interface atual seguem com os widgets de sempre.
 */
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  IconChevronLeft,
  IconChevronRight,
  IconListDetails,
  IconTags,
  IconTrophy,
  IconUsers,
} from "@tabler/icons-react";

import { D4Avatar, D4Kpi } from "@/components/crm/d4";
import {
  D4DashLegend,
  D4DashSection,
  D4DashTable,
  D4HBars,
  D4TableToggle,
  useD4TableView,
} from "@/components/crm/dashboard/d4-dash-pieces";
import {
  PainelCard,
  PainelEmpty,
} from "@/components/crm/dashboard/painel-block";
import { formatNumber } from "@/features/dashboard-v2/format";
import { MEASURE_COLOR, tint } from "@/features/dashboard-v2/measure-colors";
import { shareLabel } from "@/features/dashboard-v2/team-rankings";
import {
  NO_DEPARTMENT_NAME,
  deptKey,
  summarizeTabulations,
  tabulationActorLabel,
  tabulationWhoSummary,
  tabulationWhoText,
} from "@/features/dashboard-v2/tabulation-view";
import type { TabulationAnalyticsResponse } from "@/features/dashboard-v2/use-tabulation-analytics";

const TOP_LIMIT = 8;
const USER_LIMIT = 10;
const NEUTRAL_BAR = tint("var(--muted-foreground)", 45);

type TabRow = TabulationAnalyticsResponse["byTabulation"][number];

function fullPath(row: Pick<TabRow, "path" | "number">) {
  return row.number != null ? `${row.path} (#${row.number})` : row.path;
}

function ShowAll({
  on,
  count,
  limit,
  onToggle,
}: {
  on: boolean;
  count: number;
  limit: number;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="d4-btn"
      data-variant="ghost"
      aria-expanded={on}
      onClick={onToggle}
    >
      {on ? `Mostrar top ${limit}` : `Ver todos (${count})`}
    </button>
  );
}

export function D4TabulationKpis({
  data,
  loadingValue,
}: {
  data?: TabulationAnalyticsResponse;
  loadingValue: string;
}) {
  const who = data ? tabulationWhoText(tabulationWhoSummary(data)) : null;
  const top = data?.byTabulation[0];
  return (
    <D4DashSection id="tabulacoes" title="Tabulações">
      <div className="d4-dz-kpi-grid" data-cols="4">
        <D4Kpi
          icon={<IconTags />}
          label="Tabulações no período"
          value={data?.total ?? loadingValue}
        />
        <D4Kpi
          icon={<IconListDetails />}
          label="Motivos distintos"
          value={data?.distinctTabulations ?? loadingValue}
        />
        <D4Kpi
          icon={<IconUsers />}
          label="Quem tabulou"
          value={who?.value ?? loadingValue}
          hint={who?.hint}
        />
        <D4Kpi
          icon={<IconTrophy />}
          label="Top motivo"
          text
          value={top?.name ?? loadingValue}
          hint={
            top
              ? [`${top.count}×`, top.departmentName]
                  .filter(Boolean)
                  .join(" · ")
              : undefined
          }
        />
      </div>
    </D4DashSection>
  );
}

export function D4TabulationTop({
  rows,
  departmentIds,
  onToggleDepartment,
  onClearDepartments,
}: {
  rows: TabulationAnalyticsResponse["byTabulation"];
  departmentIds: string[];
  onToggleDepartment: (id: string) => void;
  onClearDepartments: () => void;
}) {
  const [table, setTable] = useD4TableView();
  const [showAll, setShowAll] = useState(false);
  const summary = useMemo(() => summarizeTabulations(rows), [rows]);
  const sorted = useMemo(
    () => [...rows].sort((a, b) => b.count - a.count),
    [rows],
  );
  const { total, colored, others, colorByDept } = summary;
  const title = "Principais tabulações";
  const max = sorted[0]?.count ?? 1;
  const capped = sorted.length > TOP_LIMIT;
  const visible = capped && !showAll ? sorted.slice(0, TOP_LIMIT) : sorted;
  const colorOf = (row: TabRow) => colorByDept.get(deptKey(row)) ?? NEUTRAL_BAR;
  const selectedNames = summary.depts
    .filter((d) => departmentIds.includes(d.id))
    .map((d) => d.name);

  return (
    <PainelCard
      icon={IconTags}
      title={title}
      subtitle={
        total > 0
          ? `${formatNumber(total)} tabulações no período · ${rows.length} ${rows.length === 1 ? "motivo" : "motivos"} · cor por departamento`
          : undefined
      }
      action={
        rows.length ? (
          <D4TableToggle
            on={table}
            onToggle={() => setTable((v) => !v)}
            title={title}
          />
        ) : undefined
      }
    >
      {!rows.length ? (
        <PainelEmpty
          embedded
          title="Sem tabulações no período"
          description="Encerramentos manuais com tabulação aparecerão aqui."
        />
      ) : table ? (
        <D4DashTable
          label={title}
          columns={[
            { label: "Tabulação" },
            { label: "Departamento" },
            { label: "Quantidade", num: true },
          ]}
          rows={sorted.map((row) => ({
            key: row.tabulationId,
            cells: [
              fullPath(row),
              row.departmentName ?? NO_DEPARTMENT_NAME,
              formatNumber(row.count),
            ],
          }))}
        />
      ) : (
        <div className="d4-dz-body">
          <div
            className="d4-dz-share"
            role="img"
            aria-label={`Participação por departamento: ${summary.depts
              .map((d) => `${d.name} ${shareLabel(d.count, total)}`)
              .join(", ")}`}
          >
            {colored.map((d) => (
              <span
                key={d.id}
                title={`${d.name}: ${formatNumber(d.count)} tabulações · ${shareLabel(d.count, total)}`}
                data-off={
                  departmentIds.length && !departmentIds.includes(d.id)
                    ? ""
                    : undefined
                }
                style={{ flexGrow: d.count, background: d.color! }}
              />
            ))}
            {others.count > 0 ? (
              <span
                title={`Outros departamentos (${others.count}): ${formatNumber(others.total)} tabulações`}
                style={{ flexGrow: others.total, background: NEUTRAL_BAR }}
              />
            ) : null}
          </div>
          <D4DashLegend
            items={[
              ...colored.map((d) => ({
                label: `${d.name} · ${shareLabel(d.count, total)}`,
                color: d.color!,
              })),
              ...(others.count > 0
                ? [
                    {
                      label: `Outros (${others.count}) · ${shareLabel(others.total, total)}`,
                      color: NEUTRAL_BAR,
                    },
                  ]
                : []),
            ]}
          />
          <div className="d4-dz-chips" role="group" aria-label="Departamento">
            <button
              type="button"
              className="d4-dz-chip"
              aria-pressed={departmentIds.length === 0}
              onClick={onClearDepartments}
            >
              Todos
            </button>
            {colored.map((d) => (
              <button
                key={d.id}
                type="button"
                className="d4-dz-chip"
                aria-pressed={departmentIds.includes(d.id)}
                onClick={() => onToggleDepartment(d.id)}
              >
                {d.name}
              </button>
            ))}
          </div>
          <D4HBars
            label="Principais tabulações por volume"
            rows={visible.map((row) => ({
              id: row.tabulationId,
              label: fullPath(row),
              pct: (row.count / max) * 100,
              color: colorOf(row),
              text: formatNumber(row.count),
              detail: shareLabel(row.count, total),
              title: `${fullPath(row)} · ${row.departmentName ?? NO_DEPARTMENT_NAME} · ${formatNumber(row.count)} tabulações`,
            }))}
          />
          {capped || selectedNames.length ? (
            <div className="d4-dz-foot">
              <span className="d4-meta">
                {selectedNames.length
                  ? `Filtrado: ${selectedNames.join(", ")}`
                  : null}
              </span>
              {capped ? (
                <ShowAll
                  on={showAll}
                  count={sorted.length}
                  limit={TOP_LIMIT}
                  onToggle={() => setShowAll((v) => !v)}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </PainelCard>
  );
}

export function D4TabulationByUser({
  rows,
  emptyText,
}: {
  rows: TabulationAnalyticsResponse["byUser"];
  emptyText: string;
}) {
  const [showAll, setShowAll] = useState(false);
  if (!rows.length) {
    return (
      <PainelCard icon={IconUsers} title="Por usuário" subtitle={emptyText}>
        {null}
      </PainelCard>
    );
  }
  const max = Math.max(1, ...rows.map((r) => r.count));
  const capped = rows.length > USER_LIMIT;
  const visible = capped && !showAll ? rows.slice(0, USER_LIMIT) : rows;
  return (
    <PainelCard
      icon={IconUsers}
      title="Por usuário"
      subtitle="Tabulações registradas por usuário no período"
    >
      <div className="d4-dz-body">
        <D4HBars
          label="Tabulações por usuário"
          rows={visible.map((row) => ({
            id: row.userId,
            label: row.name,
            pre: (
              <D4Avatar
                name={row.name}
                seed={row.userId}
                size="xs"
                srLabel={false}
              />
            ),
            pct: (row.count / max) * 100,
            color: MEASURE_COLOR.conversations,
            text: formatNumber(row.count),
          }))}
        />
        {capped ? (
          <div className="d4-dz-foot">
            <span />
            <ShowAll
              on={showAll}
              count={rows.length}
              limit={USER_LIMIT}
              onToggle={() => setShowAll((v) => !v)}
            />
          </div>
        ) : null}
      </div>
    </PainelCard>
  );
}

export function D4TabulationLog({
  data,
  items,
  page,
  totalPages,
  isLoading,
  onPage,
}: {
  data?: TabulationAnalyticsResponse;
  items: TabulationAnalyticsResponse["items"];
  page: number;
  totalPages: number;
  isLoading: boolean;
  onPage: (next: number) => void;
}) {
  const logTotal = data ? (data.eventsTotal ?? data.total) : 0;
  return (
    <PainelCard
      icon={IconListDetails}
      title="Log de tabulações"
      subtitle={
        data
          ? `${formatNumber(logTotal)} ${logTotal === 1 ? "registro" : "registros"}`
          : undefined
      }
    >
      {isLoading ? (
        <p className="d4-meta" role="status">
          Carregando…
        </p>
      ) : !items.length ? (
        <PainelEmpty
          embedded
          title="Nenhum registro"
          description="Quando um agente tabular ao encerrar, o evento aparece neste log."
        />
      ) : (
        <D4DashTable
          label="Log de tabulações"
          columns={[
            { label: "Quando" },
            { label: "Agente" },
            { label: "Contato" },
            { label: "Tabulação" },
            { label: "Depto" },
          ]}
          rows={items.map((row) => ({
            key: row.id,
            cells: [
              <span key="when" className="d4-dz-when">
                {format(parseISO(row.occurredAt), "dd/MM/yy HH:mm", {
                  locale: ptBR,
                })}
              </span>,
              tabulationActorLabel(row),
              row.contactName ?? "—",
              row.tabulationPath
                ? `${row.tabulationPath}${row.tabulationNumber != null ? ` (#${row.tabulationNumber})` : ""}`
                : "—",
              row.departmentName ?? "—",
            ],
          }))}
        />
      )}
      {data && logTotal > data.perPage ? (
        <nav className="d4-dz-pager" aria-label="Páginas do log">
          <button
            type="button"
            className="d4-btn"
            disabled={page <= 1}
            onClick={() => onPage(Math.max(1, page - 1))}
          >
            <IconChevronLeft aria-hidden="true" />
            Anterior
          </button>
          <span className="d4-meta">
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            className="d4-btn"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
          >
            Próxima
            <IconChevronRight aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </PainelCard>
  );
}
