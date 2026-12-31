"use client";

import * as React from "react";

import { D4OptionList, type D4Option } from "@/components/crm/d4/d4-option-list";
import { D4ChoiceLayer, D4SelectTrigger, useD4Choice } from "@/components/crm/d4/d4-select";

/** Acima disto a lista ganha busca (a mesma conta do `SelectSwitch`). */
export const SEARCH_FROM = 6;

export function nodeText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  return React.isValidElement(node) ? nodeText((node.props as { children?: React.ReactNode }).children) : "";
}

/** As `<option>` (soltas, em listas ou em `<optgroup>`) como opções da D4. */
function readOptions(children: React.ReactNode, group?: string): D4Option[] {
  const out: D4Option[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const p = child.props as { value?: string | number; children?: React.ReactNode; disabled?: boolean; hidden?: boolean; label?: string };
    if (child.type === "option") {
      const text = nodeText(p.children);
      if (!p.hidden) out.push({ value: String(p.value ?? text), label: text || p.label, disabled: p.disabled, group });
    } else if (child.type === "optgroup") out.push(...readOptions(p.children, p.label));
    else if (child.type === React.Fragment) out.push(...readOptions(p.children, group));
  });
  return out;
}

type NativeProps = React.SelectHTMLAttributes<HTMLSelectElement>;

/**
 * O `SelectNative` na nova interface: mesmas `<option>`, mesmo `onChange` com
 * `target.value`, na lista da D4. Com `name`, o valor segue no formulário.
 */
export function SelectNativeD4({ children, value, defaultValue, onChange, name, id, disabled, required, ...props }: NativeProps) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(ref);
  const options = readOptions(children);
  const [own, setOwn] = React.useState(() => String(defaultValue ?? options.find((o) => !o.disabled)?.value ?? ""));
  const current = value !== undefined ? String(value) : own;
  const selected = options.find((o) => o.value === current);
  const label = props["aria-label"];
  return (
    <>
      <D4SelectTrigger
        ref={ref}
        role="combobox"
        id={id}
        aria-label={label}
        aria-labelledby={props["aria-labelledby"]}
        aria-describedby={props["aria-describedby"]}
        aria-invalid={props["aria-invalid"]}
        aria-required={required || undefined}
        aria-controls={choice.open ? choice.layer.id : undefined}
        disabled={disabled}
        open={choice.open}
        empty={!selected || selected.value === ""}
        onClick={choice.toggle}
        onArrow={choice.show}
      >
        {selected?.label ?? "Selecione"}
      </D4SelectTrigger>
      {name ? <input type="hidden" name={name} value={current} disabled={disabled} /> : null}
      <D4ChoiceLayer {...choice.layer} anchor={ref} label={label ?? "Opções"}>
        <D4OptionList
          options={options}
          label={label ?? "Opções"}
          searchable={options.length > SEARCH_FROM}
          value={current}
          onValueChange={(next) => {
            setOwn(next);
            // Como no campo nativo: escolher o que já estava não avisa ninguém.
            if (next !== current) {
              const target = { value: next, name: name ?? "", id: id ?? "" };
              onChange?.({ target, currentTarget: target } as unknown as React.ChangeEvent<HTMLSelectElement>);
            }
            choice.close();
          }}
        />
      </D4ChoiceLayer>
    </>
  );
}
