"use client";

import { SORT_KEYS, SORT_LABEL, type CampaignSortKey } from "./viz";
import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";

export function SortControl({
  value,
  onChange,
}: {
  value: CampaignSortKey;
  onChange: (key: CampaignSortKey) => void;
}) {
  return (
    <label className="flex items-center gap-2 font-body text-xs text-[var(--text-muted)]">
      <span>Ordenar</span>
      <SelectSwitch
        className="h-7 rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-2 font-display font-medium text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)] focus:ring-2 focus:ring-[var(--input-ring-focus)]"
        value={value}
        onValueChange={(v) => onChange(v as CampaignSortKey)}
        aria-label="Ordenar campanhas"
        options={SORT_KEYS.map((key) => ({ value: key, label: SORT_LABEL[key] }))}
      />
    </label>
  );
}
