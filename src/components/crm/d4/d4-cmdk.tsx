"use client";

import { useEffect, useRef, useState } from "react";
import { IconSearch } from "@tabler/icons-react";

import { D4CommandPalette } from "@/components/crm/d4/d4-command-palette";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/**
 * Busca global do cabeçalho (protótipo `.search.cmdk`: "Buscar ou ir para…" + ⌘K).
 * Peça única da caixa: o clique ou ⌘K/Ctrl+K abrem a paleta (`D4CommandPalette`).
 * `variant="icon"`: só a lupa (cabeçalho de uma linha de Contatos e Empresas).
 *
 * O atalho só vale na nova interface e só uma caixa o atende por vez (a última
 * montada), mesmo com mais de uma na tela.
 */
const owners: symbol[] = [];

export function D4Cmdk({ variant = "box" }: { variant?: "box" | "icon" } = {}) {
  const d4 = useUiD4Active();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!d4) return;
    const me = Symbol("d4-cmdk");
    owners.push(me);
    const onKey = (e: KeyboardEvent) => {
      if (owners[owners.length - 1] !== me) return;
      if (e.key?.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      setOpen((v) => !v);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      owners.splice(owners.indexOf(me), 1);
    };
  }, [d4]);

  const common = {
    ref: buttonRef,
    type: "button" as const,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": open,
    "aria-keyshortcuts": "Meta+K Control+K",
    onClick: () => setOpen(true),
  };

  return (
    <>
      {variant === "icon" ? (
        <D4Tip label="Buscar ou ir para">
          <button {...common} className="d4-btn" data-variant="icon" aria-label="Buscar ou ir para">
            <IconSearch aria-hidden />
          </button>
        </D4Tip>
      ) : (
        <button {...common} className="d4-search d4-ix-cmdk">
          <IconSearch aria-hidden />
          <span>Buscar ou ir para…</span>
          <kbd className="d4-ix-kbd" aria-hidden="true">
            ⌘K
          </kbd>
        </button>
      )}
      {open ? <D4CommandPalette onClose={() => setOpen(false)} returnFocusTo={buttonRef} /> : null}
    </>
  );
}
