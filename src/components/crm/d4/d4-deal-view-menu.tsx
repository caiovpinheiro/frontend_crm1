"use client";

import * as React from "react";
import { IconChevronDown, IconChevronUp, IconLayoutList, IconSparkles } from "@tabler/icons-react";

import type { AsideViewMode } from "@/hooks/use-aside-view-mode";

export interface D4DealViewMenuState {
  view: AsideViewMode;
  onViewChange: (view: AsideViewMode) => void;
  /** Só onde o cartão recolhe (Flow e celular). */
  collapse?: { collapsed: boolean; onToggle: () => void };
}

/**
 * Visão e recolher da ficha do negócio. A ficha guarda o estado e o ⋯, que chega
 * pronto de quem usa a ficha, mostra os itens. Fora da ficha não há itens.
 */
export const D4DealViewMenuContext = React.createContext<D4DealViewMenuState | null>(null);

/** Itens do ⋯ da ficha, com a escolha atual embaixo do nome. */
export function D4DealViewMenuItems({ onDone }: { onDone: () => void }) {
  const state = React.useContext(D4DealViewMenuContext);
  if (!state) return null;
  const { view, onViewChange, collapse } = state;
  const compact = view === "compact";
  const item = (icon: React.ReactNode, label: string, now: string, run: () => void) => (
    <button type="button" role="menuitem" className="d4-menu-item" onClick={() => { run(); onDone(); }}>
      {icon}
      <span className="d4-menu-t">
        <span>{label}</span>
        <span className="d4-menu-d">{now}</span>
      </span>
    </button>
  );
  return (
    <>
      <div className="d4-menu-sep" role="separator" />
      {item(
        compact ? <IconSparkles aria-hidden /> : <IconLayoutList aria-hidden />,
        compact ? "Visão completa" : "Visão compacta",
        compact ? "Agora: compacta" : "Agora: completa",
        () => onViewChange(compact ? "focus" : "compact"),
      )}
      {collapse
        ? item(
            collapse.collapsed ? <IconChevronDown aria-hidden /> : <IconChevronUp aria-hidden />,
            collapse.collapsed ? "Expandir ficha" : "Recolher ficha",
            collapse.collapsed ? "Agora: recolhida" : "Agora: aberta",
            collapse.onToggle,
          )
        : null}
    </>
  );
}
