"use client";

import { D4Period } from "@/components/crm/d4/d4-period";
import {
  presetRange,
  todayIso,
  type D4PeriodPresetKey,
  type D4PeriodValue,
} from "@/components/crm/d4/d4-period-presets";
import type { DashboardFiltersState, PeriodKey } from "@/features/dashboard-v2/api";

/** Os atalhos que o dashboard (e o backend dele) entende como chave. */
const DASHBOARD_PRESETS = [
  "today",
  "yesterday",
  "last_7",
  "last_30",
  "this_month",
  "last_month",
] as const satisfies readonly (D4PeriodPresetKey & PeriodKey)[];

const asPeriodKey = (key: string | undefined) => DASHBOARD_PRESETS.find((k) => k === key) ?? null;

/** Atalho guarda a chave ("last_7", que anda com o dia); dias escolhidos à mão guardam as datas. */
export function dashboardPeriodPatch(
  value: D4PeriodValue,
  preset?: D4PeriodPresetKey,
): Pick<DashboardFiltersState, "period" | "startDate" | "endDate"> {
  const key = asPeriodKey(preset);
  if (key) return { period: key, startDate: undefined, endDate: undefined };
  return { period: "custom", startDate: value.from || undefined, endDate: value.to || undefined };
}

/**
 * Nova interface (D4): período do dashboard no painel único da D4 (`D4Period`), o mesmo de
 * Relatórios, Logs, Ligações e Pipeline. Atalho grava a chave; dias escolhidos, as datas.
 * Nunca fica vazio; o padrão continua "Hoje".
 */
export function DashboardPeriodD4({
  filters,
  onPatch,
}: {
  filters: DashboardFiltersState;
  onPatch: (partial: Partial<DashboardFiltersState>) => void;
}) {
  const key = asPeriodKey(filters.period);
  const today = todayIso();
  return (
    <D4Period
      className="d4-fbtn"
      presets={DASHBOARD_PRESETS}
      // Textos do protótipo do dashboard: d4-dash.js:25 e d4-dash.js:560.
      presetLabels={{ this_month: "Mês atual" }}
      triggerName="Filtrar por período"
      preset={key}
      reset="today"
      required
      max={today}
      value={key ? presetRange(key, today) : { from: filters.startDate ?? "", to: filters.endDate ?? "" }}
      onChange={(value, _field, preset) => onPatch(dashboardPeriodPatch(value, preset))}
    />
  );
}
