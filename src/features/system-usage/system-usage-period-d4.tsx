"use client";

import { D4Period, D4_PERIOD_PRESET_KEYS_90 } from "@/components/crm/d4/d4-period";
import { dateToIso, isoToDate, type D4PeriodValue } from "@/components/crm/d4/d4-period-presets";
import { detectIsoDaysPreset, type SystemUsagePeriodValue } from "@/components/crm/period-calendar-button";

/** Datas do seletor da D4 → valor guardado pela tela de Logs (atalho 7d/30d/90d ou intervalo livre). */
export function systemUsagePeriodFromIso({ from, to }: D4PeriodValue): SystemUsagePeriodValue {
  return {
    preset: detectIsoDaysPreset(from, to) ?? "custom",
    range: { from: isoToDate(from), to: isoToDate(to) },
  };
}

/** Nova interface (D4): período de Logs (eventos e uso do sistema). O padrão da tela é 30 dias. */
export function SystemUsagePeriodD4({
  value,
  onChange,
  required,
}: {
  value: SystemUsagePeriodValue;
  onChange: (v: SystemUsagePeriodValue) => void;
  /** Uso do sistema: sem as duas datas a tela não carrega. */
  required?: boolean;
}) {
  return (
    <D4Period
      className="d4-fbtn"
      presets={D4_PERIOD_PRESET_KEYS_90}
      reset="last_30"
      required={required}
      value={{ from: dateToIso(value.range.from), to: dateToIso(value.range.to) }}
      onChange={(next) => onChange(systemUsagePeriodFromIso(next))}
    />
  );
}
