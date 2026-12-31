"use client";

import * as React from "react";
import { IconAlertCircle, IconSearch } from "@tabler/icons-react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { Label, type LabelProps } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { Textarea, type TextareaProps } from "@/components/ui/textarea";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

import { D4Input, D4Textarea } from "./d4-field";
import { D4Select } from "./d4-select";

/**
 * Controles de telas que servem às duas interfaces: na clássica, o componente `ui/*` de sempre
 * (mesmo HTML, mesmas classes); na nova (D4), a peça canônica. Mesmas props e mesmos eventos;
 * nada aqui valida, busca ou grava. Mesma ideia do `SelectSwitch`.
 */

export type ButtonSwitchProps = Omit<ButtonProps, "asChild"> & {
  /** D4: botão só com ícone, 32 × 32 (44 no toque). Exige `aria-label`. */
  d4Icon?: boolean;
  /** Classes só da D4 (posição); as de `className` são da clássica. */
  d4ClassName?: string;
};

/** Da classe da clássica a D4 só aproveita posição (margem, largura toda, alinhamento); cor e tamanho são da peça. */
const place = (className?: string) => className?.split(/\s+/).filter((c) => /^(-?m[trblxyse]?-|w-full$|self-|shrink-|flex-1$|col-)/.test(c)).join(' ');

/** Botão: `ui/button` na clássica; `.d4-btn` na D4 (principal 40 px, comum 32 px). */
export const ButtonSwitch = React.forwardRef<HTMLButtonElement, ButtonSwitchProps>(function ButtonSwitch(
  { d4Icon, d4ClassName, ...props },
  ref,
) {
  const d4 = useUiD4Active();
  if (!d4) return <Button ref={ref} {...props} />;
  const { variant, size, className, ...rest } = props;
  const primary = !variant || variant === "default";
  return (
    <button
      ref={ref}
      {...rest}
      className={cn("d4-btn", primary ? "d4-btn-primary" : !d4Icon && variant !== "ghost" && variant !== "destructive" && "d4-btn-field", place(className), d4ClassName)}
      data-size={!primary && !d4Icon && (!size || size === "default") ? "md" : undefined}
      data-variant={d4Icon ? "icon" : variant === "ghost" || variant === "link" ? "ghost" : variant === "destructive" ? "danger" : undefined}
    />
  );
});

/** Campo de texto: `ui/input` na clássica; `D4Input` na D4. */
export const InputSwitch = React.forwardRef<HTMLInputElement, InputProps & { d4ClassName?: string }>(function InputSwitch(
  { d4ClassName, ...props },
  ref,
) {
  const d4 = useUiD4Active();
  if (!d4) return <Input ref={ref} {...props} />;
  return <D4Input {...props} ref={ref} className={d4ClassName} />;
});

/** Área de texto: `ui/textarea` na clássica; `D4Textarea` na D4. */
export const TextareaSwitch = React.forwardRef<HTMLTextAreaElement, TextareaProps & { d4ClassName?: string }>(
  function TextareaSwitch({ d4ClassName, ...props }, ref) {
    const d4 = useUiD4Active();
    if (!d4) return <Textarea ref={ref} {...props} />;
    return <D4Textarea {...props} ref={ref} className={d4ClassName} />;
  },
);

/** Rótulo de campo: `ui/label` na clássica; o rótulo do `D4Field` na D4. */
export function LabelSwitch(props: LabelProps) {
  const d4 = useUiD4Active();
  if (!d4) return <Label {...props} />;
  return <label {...props} className={cn("d4-fld-label", place(props.className))} />;
}

/** Texto de erro: o parágrafo de sempre na clássica; o erro do `D4Field` (ícone e tom de perigo) na D4. */
export function ErrorSwitch({ className, children, ...props }: React.ComponentPropsWithoutRef<"p">) {
  const d4 = useUiD4Active();
  if (!d4)
    return (
      <p className={className} {...props}>
        {children}
      </p>
    );
  return (
    <p {...props} className={cn("d4-fld-err", place(className))}>
      <IconAlertCircle aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export interface SelectNativeSwitchProps {
  id?: string;
  "aria-label"?: string;
  /** Nome só para a D4, quando o rótulo da clássica vem do `<label htmlFor>`. */
  d4Label?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  className?: string;
  d4ClassName?: string;
}

/** Escolha: `SelectNative` na clássica (mesmo HTML); `D4Select` na D4. */
export function SelectNativeSwitch({ id, d4Label, value, onValueChange, options, className, d4ClassName, ...aria }: SelectNativeSwitchProps) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <D4Select
        id={id}
        aria-label={d4Label ?? aria["aria-label"]}
        value={value}
        onValueChange={onValueChange}
        options={options}
        className={d4ClassName}
      />
    );
  }
  return (
    <SelectNative id={id} aria-label={aria["aria-label"]} className={className} value={value} onChange={(e) => onValueChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </SelectNative>
  );
}

export type D4SearchFieldProps = Omit<React.ComponentPropsWithRef<"input">, "className"> & { className?: string };

/** Busca da D4 (`.d4-search`): lupa e campo numa pílula de 40 px. */
export function D4SearchField({ className, ...props }: D4SearchFieldProps) {
  return (
    <label className={cn("d4-search d4-search-field", className)}>
      <IconSearch aria-hidden />
      <input type="search" {...props} />
    </label>
  );
}
