"use client";

import type * as React from "react";

import type { NavRailMode } from "@/hooks/use-nav-rail-mode";

const OPTIONS: readonly { mode: NavRailMode; label: string }[] = [
  { mode: "compact", label: "Compacta" },
  { mode: "hybrid", label: "Híbrida" },
  { mode: "expanded", label: "Expandida" },
];

/** Modo da barra lateral, no painel da conta (nova interface). O painel segue aberto ao trocar. */
export function NavRailModeMenu({
  mode,
  canExpand,
  onChange,
}: {
  mode: NavRailMode;
  /** Abaixo de 1100px a barra não expande. */
  canExpand: boolean;
  onChange: (mode: NavRailMode) => void;
}) {
  // ← e → andam entre os modos, já trocando (como em qualquer grupo de opções).
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const on = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const next = on[(on.indexOf(e.target as HTMLButtonElement) + step + on.length) % on.length];
    next?.focus();
    next?.click();
  };
  return (
    <div className="d4-rail-mode">
      <span className="d4-rail-mode-h" aria-hidden="true">
        Barra lateral
      </span>
      <div className="d4-rail-mode-opts" role="radiogroup" aria-label="Barra lateral" onKeyDown={onKeyDown}>
        {OPTIONS.map((o) => (
          <button
            key={o.mode}
            type="button"
            role="radio"
            aria-checked={mode === o.mode}
            tabIndex={mode === o.mode ? 0 : -1}
            disabled={o.mode === "expanded" && !canExpand}
            onClick={() => onChange(o.mode)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
