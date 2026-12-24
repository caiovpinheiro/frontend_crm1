"use client";

import type { ReactNode } from "react";
import type * as React from "react";
import { IconLayoutGrid, IconList, IconSearch } from "@tabler/icons-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { D4Tip } from "@/components/crm/d4/d4-tip";

/** Chip sem filtro no backend: dica D4 "Dado pendente" (o chip segue focável, com aria-disabled). */
function PendingTip({ pending, children }: { pending?: boolean; children: React.ReactElement<{ title?: string }> }) {
  return pending ? <D4Tip label="Dado pendente: o backend ainda não devolve este filtro.">{children}</D4Tip> : children;
}

export type D4SegmentChip = {
  id: string;
  label: string;
  /** Contagem na pílula (o protótipo só mostra em "Todos"). */
  count?: number | string;
  active: boolean;
  /** Sem dado/rota no backend: o chip fica no lugar, desligado, e explica por quê. */
  pending?: boolean;
  onSelect: () => void;
};

/**
 * Segmentos da lista (protótipo `.b-chips` > `.chip[aria-pressed]`): pílulas numa linha
 * que rola no celular. Clicar no chip ativo não desmarca; "Todos" é o chip sem filtro.
 */
export function D4SegmentChips({ chips, label, className, trailing }: { chips: D4SegmentChip[]; label: string; className?: string; trailing?: ReactNode }) {
  return (
    <div className={cn("d4-chips", className)} role="group" aria-label={label}>
      {chips.map((c) => (
        <PendingTip key={c.id} pending={c.pending}>
        <button
          type="button"
          className="d4-chip"
          aria-pressed={c.active}
          aria-disabled={c.pending || undefined}
          onClick={() => {
            if (c.pending) toast.info(`“${c.label}”: dado pendente, o backend ainda não devolve este filtro.`);
            else c.onSelect();
          }}
        >
          <span>{c.label}</span>
          {c.count !== undefined ? <span className="d4-count">{typeof c.count === "number" ? c.count.toLocaleString("pt-BR") : c.count}</span> : null}
        </button>
        </PendingTip>
      ))}
      {trailing}
    </div>
  );
}

/** Cartões | Lista com ícone e texto (protótipo `.seg` > `.seg-item`). `tabela` é o valor da lista. */
export function D4ViewSeg({ value, onChange }: { value: "cards" | "tabela"; onChange: (v: "cards" | "tabela") => void }) {
  const items = [
    { v: "cards" as const, label: "Cartões", Icon: IconLayoutGrid },
    { v: "tabela" as const, label: "Lista", Icon: IconList },
  ];
  return (
    <div className="d4-seg" role="group" aria-label="Formato da lista">
      {items.map(({ v, label, Icon }) => (
        <button key={v} type="button" className="d4-seg-item" aria-pressed={value === v} onClick={() => onChange(v)}>
          <Icon aria-hidden />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

/** Lupa "Buscar ou ir para…" do cabeçalho do protótipo. A busca global ainda não existe na D4: fica desligada. */
export function D4GlobalSearchButton() {
  return (
    <D4Tip label="Busca global: ainda não disponível na nova interface" side="bottom" hold>
      <button type="button" className="d4-btn" data-variant="icon" disabled aria-label="Buscar ou ir para">
        <IconSearch aria-hidden />
      </button>
    </D4Tip>
  );
}

/**
 * Busca global do cabeçalho (protótipo `.search.cmdk`: 320 × 40, "Buscar ou ir para…" e ⌘K).
 * A paleta ainda não existe na D4: fica no lugar do protótipo, desligada (precisa da busca global).
 */
export function D4GlobalSearch() {
  return (
    <D4Tip label="Busca global: ainda não disponível na nova interface" side="bottom" hold>
    <button
      type="button"
      className="d4-search d4-cmdk"
      disabled
      aria-keyshortcuts="Meta+K Control+K"
    >
      <IconSearch aria-hidden />
      <span>Buscar ou ir para…</span>
      <kbd className="d4-cmdk-kbd" aria-hidden="true">
        ⌘K
      </kbd>
    </button>
    </D4Tip>
  );
}
