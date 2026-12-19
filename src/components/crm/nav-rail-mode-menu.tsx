"use client";

import type { NavRailMode } from "@/hooks/use-nav-rail-mode";

const OPTIONS: readonly { mode: NavRailMode; label: string }[] = [
  { mode: "compact", label: "Compacta" },
  { mode: "hybrid", label: "Híbrida" },
  { mode: "expanded", label: "Expandida" },
];

/** Modo da barra lateral, no menu da conta (nova interface). O menu segue aberto ao trocar. */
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
  return (
    <div className="d4-rail-mode" role="group" aria-label="Barra lateral">
      <span className="d4-rail-mode-h" aria-hidden="true">
        Barra lateral
      </span>
      <div className="d4-rail-mode-opts">
        {OPTIONS.map((o) => (
          <button
            key={o.mode}
            type="button"
            role="menuitemradio"
            aria-checked={mode === o.mode}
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
