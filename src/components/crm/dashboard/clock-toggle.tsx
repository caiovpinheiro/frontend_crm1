"use client";

import { SegmentedToggle } from "@/components/crm/dashboard/segmented-toggle";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { CLOCK_OPTIONS, type DashboardClock } from "@/features/dashboard-v2/clock-label";

/**
 * Relógio dos tempos (comercial/corrido), global da aba Atendimentos: fica junto
 * do seletor de período, no cabeçalho, e vale para todos os cards que medem tempo.
 */
export function ClockToggle({
  value,
  onChange,
}: {
  value: DashboardClock;
  onChange: (next: DashboardClock) => void;
}) {
  const d4 = useUiD4Active();
  return (
    <div
      className={d4 ? "d4-dz-clock shrink-0" : "shrink-0"}
      title="Relógio dos tempos: comercial conta só o horário de atendimento; corrido conta as 24h."
    >
      <SegmentedToggle
        label="Relógio dos tempos"
        value={value}
        onChange={onChange}
        options={CLOCK_OPTIONS}
      />
    </div>
  );
}
