"use client";

import * as React from "react";

import { D4OptionList, type D4Option } from "@/components/crm/d4/d4-option-list";
import { D4ChoiceLayer, D4SelectTrigger, useD4Choice } from "@/components/crm/d4/d4-select";
import { D4Tip } from "@/components/crm/d4/d4-tip";

import type { MultiSelectPopoverProps } from "./multi-select-popover";
import { matchMultiSelectOptions } from "./multi-select-popover.utils";

/**
 * `MultiSelectPopover` na nova interface: mesmas props, mesma busca (com o mesmo
 * tempo de espera), "Marcar todos" e "Limpar", na camada e na lista da D4.
 */
export function MultiSelectD4({
  label,
  tooltip,
  icon,
  options,
  selected = [],
  onChange = () => {},
  emptyLabel = "Nenhuma opção disponível",
  disabled,
  triggerClassName,
  searchable,
  single,
  value,
  onValueChange,
  onSearchQueryChange,
  searchPlaceholder,
}: MultiSelectPopoverProps) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(ref);
  const [query, setQuery] = React.useState("");
  const [settled, setSettled] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setSettled(query.trim()), 200);
    return () => clearTimeout(t);
  }, [query]);
  React.useEffect(() => {
    onSearchQueryChange?.(settled);
  }, [settled, onSearchQueryChange]);

  const visible = matchMultiSelectOptions(options, settled);
  const items: D4Option[] = visible.map((o) => ({
    value: o.value,
    label: o.label,
    description: o.sub,
    icon: o.color ? <span className="d4-dot" style={{ "--d4-dot": o.color } as React.CSSProperties} /> : undefined,
  }));
  const chosen = single ? options.find((o) => o.value === value) : undefined;
  const count = selected.length;
  const values = visible.map((o) => o.value);
  const all = values.length > 0 && values.every((v) => selected.includes(v));
  const list = {
    options: items,
    label,
    filter: false,
    searchable: searchable ?? options.length > 8,
    searchPlaceholder: searchPlaceholder ?? `Buscar ${label.toLowerCase()}…`,
    onQueryChange: setQuery,
    emptyText: options.length ? `Nenhuma opção com “${settled}”.` : emptyLabel,
  };
  const trigger = (
    <D4SelectTrigger
      ref={ref}
      disabled={disabled}
      open={choice.open}
      empty={!chosen && count === 0}
      className={triggerClassName ?? "w-auto"}
      onClick={choice.toggle}
      onArrow={choice.show}
    >
      {icon}
      {chosen?.label ?? label}
      {!single && count > 0 ? <span className="d4-sel-count">{count}</span> : null}
    </D4SelectTrigger>
  );
  return (
    <>
      {tooltip ? <D4Tip label={tooltip}>{trigger}</D4Tip> : trigger}
      <D4ChoiceLayer {...choice.layer} onClose={() => { setQuery(""); choice.close(); }} anchor={ref} label={label}>
        {single ? (
          <D4OptionList
            {...list}
            value={value}
            onValueChange={(next) => {
              // Como antes: escolher de novo o atual tira a escolha.
              onValueChange?.(next === value ? "" : next);
              choice.close();
            }}
          />
        ) : (
          <>
            <div className="d4-choice-bar">
              <span>{count > 0 ? `${count} selecionado${count > 1 ? "s" : ""}` : label}</span>
              {options.length > 1 && visible.length > 0 ? (
                <button
                  type="button"
                  className="d4-link"
                  onClick={() =>
                    onChange(all ? selected.filter((v) => !values.includes(v)) : [...new Set([...selected, ...values])])
                  }
                >
                  {all ? "Desmarcar todos" : settled ? "Marcar os encontrados" : "Marcar todos"}
                </button>
              ) : null}
              {count > 0 ? (
                <button type="button" className="d4-link" onClick={() => onChange([])}>
                  Limpar
                </button>
              ) : null}
            </div>
            <D4OptionList {...list} multiple value={selected} onValueChange={onChange} onDone={choice.close} />
          </>
        )}
      </D4ChoiceLayer>
    </>
  );
}
