"use client";

import { useRef, useState } from "react";
import { IconCalendar, IconCheck, IconPoint } from "@tabler/icons-react";

import { D4Layer } from "@/components/crm/d4/d4-layer";
import {
  formatRangeShort,
  isIso,
  presetRange,
  todayIso,
  D4_PERIOD_PRESET_LABEL,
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

/** Lista do protótipo (`PERIODS` em d4-dash.js). Ontem e Mês passado seguem valendo por "Personalizado". */
const MENU: readonly { key: "today" | "last_7" | "last_30" | "this_month" | "custom"; label: string }[] = [
  { key: "today", label: "Hoje" },
  { key: "last_7", label: "Últimos 7 dias" },
  { key: "last_30", label: "Últimos 30 dias" },
  { key: "this_month", label: "Mês atual" },
  { key: "custom", label: "Personalizado" },
];

/**
 * Nova interface (D4): período do dashboard, no desenho do protótipo: menu de opções únicas
 * (Hoje, 7 dias, 30 dias, Mês atual, Personalizado) e, em "Personalizado", De/Até com "Aplicar".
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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [showRange, setShowRange] = useState(false);
  const range: D4PeriodValue = key ? presetRange(key, today) : { from: filters.startDate ?? "", to: filters.endDate ?? "" };
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);

  const menuKey = key === "today" || key === "last_7" || key === "last_30" || key === "this_month" ? key : "custom";
  const text = key
    ? key === "this_month"
      ? "Mês atual"
      : D4_PERIOD_PRESET_LABEL[key]
    : isIso(range.from) && isIso(range.to)
      ? formatRangeShort(range.from, range.to, today)
      : "Período";
  const close = () => {
    setOpen(false);
    setShowRange(false);
  };
  const apply = () => {
    if (!isIso(from) || !isIso(to)) return;
    const [a, b] = from <= to ? [from, to] : [to, from];
    onPatch(dashboardPeriodPatch({ from: a, to: b }));
    close();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="d4-btn d4-per-trigger d4-fbtn"
        data-on={key === "today" ? undefined : "true"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Filtrar por período: ${text}`}
        onClick={() => {
          setFrom(range.from);
          setTo(range.to);
          setShowRange(menuKey === "custom");
          setOpen(!open);
        }}
      >
        <IconCalendar aria-hidden="true" />
        <span>{text}</span>
      </button>
      <D4Layer open={open} onClose={close} anchor={triggerRef} align="start" role="dialog" aria-label="Período" className="d4-menu d4-dz-pop">
        <div className="d4-menu-label">Período</div>
        {MENU.map((m) => {
          const on = m.key === "custom" ? showRange || menuKey === "custom" : menuKey === m.key && !showRange;
          return (
            <button
              key={m.key}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className="d4-menu-item"
              onClick={() => {
                if (m.key === "custom") {
                  setShowRange(true);
                  return;
                }
                onPatch(dashboardPeriodPatch(presetRange(m.key, today), m.key));
                close();
              }}
            >
              <span className="d4-menu-ic" aria-hidden="true">{on ? <IconCheck /> : <IconPoint />}</span>
              <span className="d4-menu-t">{m.label}</span>
            </button>
          );
        })}
        {showRange ? (
          <div className="d4-dz-range">
            <p className="d4-dz-range-t">Intervalo</p>
            <div className="d4-dz-range-row">
              <label>
                <span>De</span>
                <input type="date" className="d4-fld-ctl" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <span aria-hidden="true">até</span>
              <label>
                <span>Até</span>
                <input type="date" className="d4-fld-ctl" value={to} max={today} onChange={(e) => setTo(e.target.value)} />
              </label>
            </div>
            <button type="button" className="d4-btn d4-btn-primary" disabled={!isIso(from) || !isIso(to)} onClick={apply}>
              Aplicar
            </button>
          </div>
        ) : null}
      </D4Layer>
    </>
  );
}
