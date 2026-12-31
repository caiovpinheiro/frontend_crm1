"use client";

import { IconChartBar, IconRefresh } from "@tabler/icons-react";

import {
  D4Callout,
  D4Field,
  D4MultiSelect,
  D4Period,
  D4Select,
  D4SettingsCard,
  D4Skeleton,
  type D4PeriodValue,
} from "@/components/crm/d4";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import {
  D4TabulationByUser,
  D4TabulationKpis,
  D4TabulationLog,
  D4TabulationTop,
} from "@/components/crm/dashboard/d4-tabulations";
import type { TabulationAnalyticsResponse } from "@/features/dashboard-v2/use-tabulation-analytics";

type Option = { value: string; label: string };

/**
 * Visão "Dashboard" de Tabulações na nova interface: os filtros num cartão e os
 * mesmos blocos da aba Tabulações do Dashboard (protótipo d4-dash.js wTabKpis,
 * wTabTop, wTabUser e wTabLog). Só apresentação; quem busca é `TabulationsDashboard`.
 */
export function TabulationsDashboardD4({
  period,
  onPeriod,
  users,
  userId,
  onUser,
  departments,
  departmentId,
  onDepartment,
  tabulations,
  tabulationIds,
  onTabulations,
  tabulationsLoading,
  tabulationsError,
  onRetryTabulations,
  data,
  byTabulation,
  byUser,
  items,
  byUserEmptyText,
  page,
  totalPages,
  onPage,
  loading,
  fetching,
  error,
  onRefresh,
}: {
  period: D4PeriodValue;
  onPeriod: (value: D4PeriodValue) => void;
  users: Option[];
  userId: string;
  onUser: (id: string) => void;
  departments: Option[];
  departmentId: string;
  onDepartment: (id: string) => void;
  tabulations: { id: string; label: string }[];
  tabulationIds: string[];
  onTabulations: (ids: string[]) => void;
  tabulationsLoading: boolean;
  tabulationsError: boolean;
  onRetryTabulations: () => void;
  data?: TabulationAnalyticsResponse;
  byTabulation: TabulationAnalyticsResponse["byTabulation"];
  byUser: TabulationAnalyticsResponse["byUser"];
  items: TabulationAnalyticsResponse["items"];
  byUserEmptyText: string;
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
  loading: boolean;
  fetching: boolean;
  error: string | null;
  onRefresh: () => void;
}) {
  return (
    <div className="d4-o1-page">
      <D4SettingsCard
        icon={IconChartBar}
        title="Dashboard de tabulações"
        meta="Conversas encerradas com tabulação no período escolhido"
        actions={
          <D4Tip>
            <button
              type="button"
              className="d4-btn d4-o1-refresh"
              data-variant="icon"
              aria-label="Atualizar números"
              title="Atualizar"
              aria-busy={fetching || undefined}
              disabled={fetching}
              onClick={onRefresh}
            >
              <IconRefresh aria-hidden />
            </button>
          </D4Tip>
        }
      >
        <div className="d4-o1-filters">
          <div className="d4-fld">
            <span className="d4-flabel">Período</span>
            <D4Period className="d4-per-fill d4-o1-period" value={period} onChange={(v) => onPeriod(v)} />
          </div>
          <D4Field label="Usuário">
            <D4Select options={users} value={userId} onValueChange={onUser} searchable searchPlaceholder="Buscar usuário" />
          </D4Field>
          <D4Field label="Departamento">
            <D4Select
              options={departments}
              value={departmentId}
              onValueChange={onDepartment}
              searchable
              searchPlaceholder="Buscar departamento"
            />
          </D4Field>
          <D4Field label="Tabulação">
            <D4MultiSelect
              options={tabulations.map((t) => ({ value: t.id, label: t.label }))}
              value={tabulationIds}
              onValueChange={onTabulations}
              placeholder="Todas"
              searchable
              searchPlaceholder="Buscar tabulação"
              wrapLabels
              loading={tabulationsLoading}
              error={tabulationsError ? "Não foi possível carregar as tabulações." : undefined}
              onRetry={onRetryTabulations}
              emptyText="Nenhuma tabulação."
            />
          </D4Field>
        </div>
      </D4SettingsCard>

      {error ? (
        <D4Callout
          tone="danger"
          title="Não foi possível carregar os números"
          actions={
            <button type="button" className="d4-btn" onClick={onRefresh}>
              Tentar de novo
            </button>
          }
        >
          {error}
        </D4Callout>
      ) : null}

      {error && !data ? null : (
        <>
          <D4TabulationKpis data={data} loadingValue={loading ? "…" : "—"} />
          {loading ? (
            <div className="d4-o1-duo">
              <D4Skeleton height={240} radius="var(--radius-card)" />
              <D4Skeleton height={240} radius="var(--radius-card)" />
            </div>
          ) : (
            <div className="d4-o1-duo">
              <D4TabulationTop
                rows={byTabulation}
                departmentIds={departmentId ? [departmentId] : []}
                onToggleDepartment={(id) => onDepartment(id === departmentId ? "" : id)}
                onClearDepartments={() => onDepartment("")}
              />
              <D4TabulationByUser rows={byUser} emptyText={byUserEmptyText} />
            </div>
          )}
          <D4TabulationLog
            data={data}
            items={items}
            page={page}
            totalPages={totalPages}
            isLoading={loading}
            onPage={onPage}
          />
        </>
      )}
    </div>
  );
}
