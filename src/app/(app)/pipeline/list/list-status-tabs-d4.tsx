"use client";

import type { KeyboardEvent } from "react";

import type { DealListTab } from "@/components/crm/deal-list-table";

const TABS: { id: DealListTab; label: string }[] = [
  { id: "abertos", label: "Abertos" },
  { id: "ganhos", label: "Ganhos" },
  { id: "perdidos", label: "Perdidos" },
  { id: "todos", label: "Todos" },
];

/**
 * Nova interface (D4): abas Abertos · Ganhos · Perdidos · Todos sob a barra
 * da Lista do funil (protótipo `.b-lst-tabs`) — o cabeçalho D4 não desenha o
 * `tabsOverride`. Setas ← → trocam de aba (padrão de abas do WAI-ARIA).
 */
export function ListStatusTabsD4({
  value,
  counts,
  onChange,
}: {
  value: DealListTab;
  counts: Record<DealListTab, number>;
  onChange: (tab: DealListTab) => void;
}) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === value);
    const next = TABS[(i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length];
    onChange(next.id);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next.id}"]`)?.focus();
  };
  return (
    <div
      className="d4-lst-tabs"
      role="tablist"
      aria-label="Filtrar negócios por status"
      onKeyDown={onKeyDown}
    >
      {TABS.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            data-tab={t.id}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            data-d4-part="tab"
            data-d4-active={on ? "" : undefined}
            onClick={() => onChange(t.id)}
          >
            {t.label}
            <span>{counts[t.id]}</span>
          </button>
        );
      })}
    </div>
  );
}
