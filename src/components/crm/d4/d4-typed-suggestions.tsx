"use client";

import { D4OptionList, type D4Option } from "./d4-option-list";

/**
 * Resultados embaixo de um campo em que a pessoa está digitando (contato, empresa).
 * Fica preso ao campo, sem camada nem folha: o foco e o teclado do celular são do campo.
 */
export function TypedSuggestionsD4({
  label,
  options,
  loading,
  emptyText,
  onPick,
}: {
  label: string;
  options: readonly D4Option[];
  loading?: boolean;
  emptyText: string;
  onPick: (value: string) => void;
}) {
  return (
    // O clique não tira o foco do campo antes da escolha.
    <div className="d4-typed" onMouseDown={(e) => e.preventDefault()}>
      <D4OptionList label={label} filter={false} options={options} loading={loading} emptyText={emptyText} onValueChange={onPick} />
    </div>
  );
}
