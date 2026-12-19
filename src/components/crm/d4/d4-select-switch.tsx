"use client";

import * as React from "react";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import { D4Select } from "./d4-select";

export interface SelectSwitchOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectSwitchProps {
  options: readonly SelectSwitchOption[];
  value: string;
  onValueChange: (value: string) => void;
  /** D4: texto quando nenhuma opção bate com o valor. */
  placeholder?: string;
  "aria-label"?: string;
  /** Nome só para a D4 quando o `<select>` clássico não tem `aria-label`. */
  d4Label?: string;
  id?: string;
  disabled?: boolean;
  /** D4: busca na lista (padrão: acima de 6 opções). */
  searchable?: boolean;
  /** Classes do `<select>` da interface clássica (não mudam). */
  className?: string;
  /** Classes do gatilho na D4 (largura, margem). */
  d4ClassName?: string;
  /** Atributos extras do `<select>` clássico; erro e descrição também valem na D4. */
  classicProps?: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange" | "className" | "children" | "id" | "disabled">;
}

/**
 * Escolha de um valor entre opções: `<select>` de sempre na interface clássica (mesmo HTML)
 * e `D4Select` na nova. Mesmos valores nas duas; não busca nem grava nada.
 */
export function SelectSwitch({
  options,
  value,
  onValueChange,
  placeholder,
  "aria-label": ariaLabel,
  d4Label,
  id,
  disabled,
  searchable,
  className,
  d4ClassName,
  classicProps,
}: SelectSwitchProps) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <D4Select
        id={id}
        aria-label={d4Label ?? ariaLabel}
        aria-invalid={classicProps?.["aria-invalid"]}
        aria-describedby={classicProps?.["aria-describedby"]}
        disabled={disabled}
        className={d4ClassName}
        placeholder={placeholder}
        searchable={searchable ?? options.length > 6}
        options={options}
        value={value}
        onValueChange={onValueChange}
      />
    );
  }
  return (
    <select
      {...classicProps}
      id={id}
      aria-label={ariaLabel}
      disabled={disabled}
      className={className}
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
