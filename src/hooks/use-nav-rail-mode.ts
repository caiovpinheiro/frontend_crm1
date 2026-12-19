"use client";

import { useCallback, useLayoutEffect, useState } from "react";

/**
 * Modo da barra lateral na nova interface (D4).
 * - `hybrid`: rótulo só na operação diária;
 * - `compact`: só ícones;
 * - `expanded`: tudo por extenso, sem submenu.
 *
 * Duas chaves no navegador: `crm:sidebar-expanded` é a mesma da interface atual
 * (ir e voltar entre as duas não perde a escolha) e `crm:sidebar-compact` guarda
 * para qual modo a seta recolhe.
 */
export type NavRailMode = "hybrid" | "compact" | "expanded";

export const NAV_RAIL_EXPANDED_KEY = "crm:sidebar-expanded";
export const NAV_RAIL_COMPACT_KEY = "crm:sidebar-compact";

function read(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
function write(key: string, on: boolean) {
  try {
    window.localStorage.setItem(key, on ? "1" : "0");
  } catch {
    /* localStorage indisponível: vale só nesta aba */
  }
}

export function useNavRailMode(canExpand: boolean) {
  // Falso no 1º render (igual ao servidor); o valor salvo entra antes da pintura.
  const [expandedPref, setExpandedPref] = useState(false);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    setExpandedPref(read(NAV_RAIL_EXPANDED_KEY));
    setCompact(read(NAV_RAIL_COMPACT_KEY));
  }, []);

  const expanded = expandedPref && canExpand;
  const mode: NavRailMode = expanded ? "expanded" : compact ? "compact" : "hybrid";

  const setMode = useCallback((next: NavRailMode) => {
    setExpandedPref(next === "expanded");
    write(NAV_RAIL_EXPANDED_KEY, next === "expanded");
    if (next === "expanded") return;
    setCompact(next === "compact");
    write(NAV_RAIL_COMPACT_KEY, next === "compact");
  }, []);
  const toggleExpanded = useCallback(() => {
    setExpandedPref((v) => {
      write(NAV_RAIL_EXPANDED_KEY, !v);
      return !v;
    });
  }, []);

  return { mode, expanded, setMode, toggleExpanded };
}
