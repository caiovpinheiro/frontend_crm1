"use client";

import * as React from "react";
import { IconChecks, IconListCheck } from "@tabler/icons-react";

import type { D4MenuItem } from "@/components/crm/d4";

/**
 * "Selecionar vários" das listas de Configurações na nova interface (o mesmo
 * comportamento de Tags e Usuários): as caixas só aparecem depois do item no ⋯
 * do cartão; ao entrar, o foco vai para "Selecionar todos" (`allRef`); Esc ou
 * "Parar de selecionar" saem do modo e limpam a seleção.
 */
export function useD4SelectMode(onExit: () => void): {
  selecting: boolean;
  start: () => void;
  stop: () => void;
  menuItem: D4MenuItem;
  allRef: React.RefObject<HTMLInputElement | null>;
} {
  const [selecting, setSelecting] = React.useState(false);
  const allRef = React.useRef<HTMLInputElement | null>(null);
  const exitRef = React.useRef(onExit);
  React.useLayoutEffect(() => {
    exitRef.current = onExit;
  });
  const stop = React.useCallback(() => {
    setSelecting(false);
    exitRef.current();
  }, []);
  const start = React.useCallback(() => {
    setSelecting(true);
    requestAnimationFrame(() => allRef.current?.focus());
  }, []);
  // Esc sai do modo mesmo sem nada marcado (com itens marcados a barra também limpa).
  React.useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" && (t as HTMLInputElement).type !== "checkbox")) return;
      if (t && (t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      stop();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selecting, stop]);
  const menuItem: D4MenuItem = selecting
    ? { label: "Parar de selecionar", icon: IconChecks, onSelect: stop }
    : { label: "Selecionar vários", icon: IconListCheck, onSelect: start };
  return { selecting, start, stop, menuItem, allRef };
}

/** Faixa do modo de seleção; fica à vista o modo todo (a lista não sobe sob o cursor). */
export function D4SelectHint({ text, onCancel }: { text: string; onCancel: () => void }) {
  return (
    <div className="d4-set-selhint" role="status">
      <span>{text}</span>
      <button type="button" className="d4-btn" onClick={onCancel}>
        Cancelar
      </button>
    </div>
  );
}
