"use client";

import * as React from "react";

import { formatBrlText, parseBrlText } from "@/components/crm/d4/d4-field-format";
import { Input } from "@/components/ui/input";

/** O que `onValueChange` entrega quando o texto não é um valor em reais. */
const INVALID = "NaN";

export const INVALID_MONEY_MESSAGE = "Valor inválido. Use o formato 18.400,50.";

/** Vazio ou número ≥ 0. Use antes de salvar: texto ilegível não pode virar zero. */
export function isMoneyValue(value: string | number): boolean {
  if (value === "") return true;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0;
}

/** Para filtros: ilegível ou vazio = sem limite. */
export function moneyToFilter(value: string): number | undefined {
  return value !== "" && isMoneyValue(value) ? Number(value) : undefined;
}

type MoneyInputProps = Omit<
  React.ComponentPropsWithRef<"input">,
  "type" | "inputMode" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step"
> & {
  /** Número em texto simples ("18400.5"), vazio quando não há valor. */
  value: string | number;
  /** Recebe número em texto simples, "" se vazio ou "NaN" se ilegível/negativo. */
  onValueChange: (value: string) => void;
  /** Campo que dá o visual (padrão: `Input`). */
  as?: React.ElementType;
};

function display(value: string | number): string {
  return value !== "" && isMoneyValue(value) ? formatBrlText(Number(value)) : "";
}

/**
 * Valor em reais. A pessoa digita "18.400,50"; quem usa guarda "18400.5".
 * Substitui `type="number"`, em que "18.400" vira 18,40.
 */
export function MoneyInput({
  value,
  onValueChange,
  onFocus,
  onBlur,
  as: Field = Input,
  ...props
}: MoneyInputProps) {
  const [focused, setFocused] = React.useState(false);
  const [draft, setDraft] = React.useState({ text: "", emitted: null as string | null });
  const typed = focused || draft.emitted === String(value);

  return (
    <Field
      autoComplete="off"
      {...props}
      type="text"
      inputMode="decimal"
      value={typed ? draft.text : display(value)}
      aria-invalid={isMoneyValue(value) ? props["aria-invalid"] : true}
      onFocus={(e: React.FocusEvent<HTMLInputElement>) => {
        const text = e.target.value;
        setDraft((d) => ({ ...d, text }));
        setFocused(true);
        onFocus?.(e);
      }}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
        const text = e.target.value;
        const n = parseBrlText(text);
        const next = !text.trim() ? "" : n === null || n < 0 ? INVALID : String(n);
        setDraft({ text, emitted: next });
        setFocused(true);
        onValueChange(next);
      }}
      onBlur={(e: React.FocusEvent<HTMLInputElement>) => {
        const n = parseBrlText(e.target.value);
        // Mostra como o texto foi entendido ("18.400" → "18.400,00").
        if (n !== null && n >= 0) setDraft((d) => ({ ...d, text: formatBrlText(n) }));
        setFocused(false);
        onBlur?.(e);
      }}
    />
  );
}
