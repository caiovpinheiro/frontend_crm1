"use client";

import type { ReactNode } from "react";

export type ChannelChoiceD4 = {
  value: string;
  label: string;
  description: string;
  icon: ReactNode;
  /** Cor do ícone: whatsapp, instagram, email ou webchat (`.d4-cj-ch-ic[data-d4-channel]`). */
  channel?: string;
};

/**
 * Lista de escolha da nova interface (protótipo d4-s2 `.s2-opts`): linhas com
 * fundo de campo, ícone do canal, nome e uma linha de apoio; a marcada fica
 * com o fundo de seleção. Rádios de verdade, então setas e Tab funcionam.
 */
export function ChannelChoiceListD4({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: string | null;
  options: ChannelChoiceD4[];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="d4-cj-opts">
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="d4-cj-opt">
          <input
            type="radio"
            className="d4-cj-opt-in"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          <span className="d4-cj-ch-ic" data-d4-channel={o.channel} aria-hidden>
            {o.icon}
          </span>
          <span className="d4-cj-opt-t">
            <span className="d4-cj-opt-name">{o.label}</span>
            <span className="d4-meta">{o.description}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
