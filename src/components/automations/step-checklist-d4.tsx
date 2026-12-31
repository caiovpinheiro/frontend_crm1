"use client";

import * as React from "react";

import { D4OptionList, type D4Option } from "@/components/crm/d4/d4-option-list";
import { D4ChoiceLayer, D4SelectTrigger, useD4Choice } from "@/components/crm/d4/d4-select";

/**
 * Lista de marcar dos passos e gatilhos (estágios, canais) na nova interface: a camada e
 * a lista da D4. Quem usa decide o que cada marca faz (`onToggle`), como na interface atual.
 */
export function StepChecklistD4({
  id,
  label,
  summary,
  empty,
  options,
  value,
  onToggle,
  searchPlaceholder,
  emptyText,
  action,
}: {
  id?: string;
  /** Nome da lista. */
  label: string;
  /** Texto do botão. */
  summary: React.ReactNode;
  empty?: boolean;
  options: readonly D4Option[];
  value: readonly string[];
  onToggle: (id: string) => void;
  /** Com ele, a lista tem busca. */
  searchPlaceholder?: string;
  emptyText?: string;
  /** Ação do topo ("Limpar seleção", "Selecionar tudo"). */
  action?: { label: string; onClick: () => void } | null;
}) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(ref);
  return (
    <>
      <D4SelectTrigger ref={ref} id={id} open={choice.open} empty={empty} onClick={choice.toggle} onArrow={choice.show}>
        {summary}
      </D4SelectTrigger>
      <D4ChoiceLayer {...choice.layer} anchor={ref} label={label}>
        <div className="d4-choice-bar">
          <span>{label}</span>
          {action ? (
            <button type="button" className="d4-link" onClick={action.onClick}>
              {action.label}
            </button>
          ) : null}
        </div>
        <D4OptionList
          multiple
          options={options}
          label={label}
          value={value}
          searchable={!!searchPlaceholder}
          searchPlaceholder={searchPlaceholder}
          emptyText={emptyText}
          onValueChange={(next) => {
            const changed = next.find((v) => !value.includes(v)) ?? value.find((v) => !next.includes(v));
            if (changed) onToggle(changed);
          }}
          onDone={choice.close}
        />
      </D4ChoiceLayer>
    </>
  );
}
