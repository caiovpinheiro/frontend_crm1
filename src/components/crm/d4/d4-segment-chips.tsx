"use client";

import type { ReactNode } from "react";
import { IconLayoutGrid, IconList } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";

export type D4SegmentChip = {
  id: string;
  label: string;
  /** Contagem na pílula (o protótipo só mostra em "Todos"). */
  count?: number | string;
  active: boolean;
  onSelect: () => void;
};

/**
 * Segmentos da lista (protótipo `.b-chips` > `.chip[aria-pressed]`): pílulas numa linha
 * que rola no celular. Clicar no chip ativo não desmarca; "Todos" é o chip sem filtro.
 * `header`: no cabeçalho padrão (`standard.shortcuts`), viram um botão com a mesma lista em menu quando não cabem.
 */
export function D4SegmentChips({ chips, label, className, trailing, header }: { chips: D4SegmentChip[]; label: string; className?: string; trailing?: ReactNode; header?: boolean }) {
  const pills = (
    <div className={cn("d4-chips", className)} role="group" aria-label={label}>
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="d4-chip"
          aria-pressed={c.active}
          onClick={c.onSelect}
        >
          <span>{c.label}</span>
          {c.count !== undefined ? <span className="d4-count">{typeof c.count === "number" ? c.count.toLocaleString("pt-BR") : c.count}</span> : null}
        </button>
      ))}
      {trailing}
    </div>
  );
  if (!header) return pills;
  return (
    <D4HeaderChips
      label={label}
      pills={pills}
      options={chips.map((c) => ({ id: c.id, label: c.label, count: typeof c.count === "number" ? c.count : undefined }))}
      value={chips.find((c) => c.active)?.id ?? null}
      onChange={(id) => chips.find((c) => c.id === id)?.onSelect()}
    />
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
          <span data-l={label}>{label}</span>
        </button>
      ))}
    </div>
  );
}

/* Busca global do cabeçalho: peça única `D4Cmdk` (`@/components/crm/d4/d4-cmdk`), caixa ou `variant="icon"`. */
