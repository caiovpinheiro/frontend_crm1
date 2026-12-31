"use client";

import * as React from "react";

import { D4MultiSelect, type D4MultiSelectProps } from "./d4-select";
import { D4OptionList, type D4Option, type D4OptionListProps } from "./d4-option-list";

/** Cor da paleta D4 (`azul`…) ou cor cadastrada (`#rrggbb`); a mesma de `D4Tag`. */
const NAMED = new Set(["azul", "rosa", "verde", "vermelho", "ceu", "magenta", "cinza", "ambar"]);
export function d4DotColor(color?: string | null): string {
  const c = color || "azul";
  return NAMED.has(c) ? `var(--tag-${c})` : c;
}

/** Bolinha de cor (decorativa: o nome vem ao lado). */
export function D4Dot({ color }: { color?: string | null }) {
  return <span className="d4-dot" aria-hidden style={{ "--d4-dot": d4DotColor(color) } as React.CSSProperties} />;
}

export interface D4TagChoice {
  id: string;
  name: string;
  color?: string | null;
  /** Não deixa marcar nem desmarcar (ex.: gravação em andamento). */
  disabled?: boolean;
}

export function d4TagOptions(tags: readonly D4TagChoice[]): D4Option[] {
  return tags.map((t) => ({ value: t.id, label: t.name, icon: <D4Dot color={t.color} />, disabled: t.disabled }));
}

/** Aviso falado (aria-live) quando uma etiqueta entra ou sai: "Etiqueta X adicionada". */
function useTagAnnouncer(tags: readonly D4TagChoice[], value: readonly string[]) {
  const [message, setMessage] = React.useState("");
  const announce = (next: readonly string[]) => {
    const name = (id: string) => tags.find((t) => t.id === id)?.name ?? "";
    const added = next.find((id) => !value.includes(id));
    const removed = value.filter((id) => !next.includes(id));
    if (added) setMessage(`Etiqueta ${name(added)} adicionada`);
    else if (removed.length > 1) setMessage(`${removed.length} etiquetas removidas`);
    else if (removed.length) setMessage(`Etiqueta ${name(removed[0])} removida`);
  };
  const live = (
    <span className="d4-sr" role="status" aria-live="polite">
      {message}
    </span>
  );
  return { announce, live };
}

type ListShared = Pick<
  D4OptionListProps,
  "searchable" | "searchPlaceholder" | "onQueryChange" | "filter" | "loading" | "error" | "onRetry" | "emptyText" | "className"
>;

export interface D4TagListProps extends ListShared {
  tags: readonly D4TagChoice[];
  value: readonly string[];
  onValueChange?: (value: string[]) => void;
  label?: string;
  /** Só passe quando a tela permite criar; a permissão é da tela. */
  onCreate?: (name: string) => void;
}

/** Lista de etiquetas com bolinha de cor, marcação múltipla e aviso falado. */
export function D4TagList({ tags, value, onValueChange, label = "Etiquetas", onCreate, ...list }: D4TagListProps) {
  const { announce, live } = useTagAnnouncer(tags, value);
  return (
    <>
      <D4OptionList
        {...list}
        multiple
        label={label}
        options={d4TagOptions(tags)}
        value={value}
        onValueChange={(v) => {
          announce(v);
          onValueChange?.(v);
        }}
        onCreate={onCreate}
        createLabel={(t) => `Criar etiqueta “${t}”`}
      />
      {live}
    </>
  );
}

export interface D4TagSelectProps
  extends Omit<D4MultiSelectProps, "options" | "value" | "onValueChange" | "onCreate" | "createLabel" | "renderOption"> {
  tags: readonly D4TagChoice[];
  value: readonly string[];
  onValueChange?: (value: string[]) => void;
  /** Mostra "Criar etiqueta X" quando a busca não existe. Só se a tela deixa criar. */
  onCreate?: (name: string) => void;
}

/** Escolha de etiquetas: gatilho com os nomes, lista com bolinha, busca e "Criar etiqueta". */
export function D4TagSelect({
  tags,
  value,
  onValueChange,
  onCreate,
  placeholder = "Etiquetas",
  title = "Etiquetas",
  searchPlaceholder = "Buscar etiqueta…",
  ...rest
}: D4TagSelectProps) {
  const { announce, live } = useTagAnnouncer(tags, value);
  return (
    <>
      <D4MultiSelect
        searchable
        searchPlaceholder={onCreate ? "Buscar ou criar etiqueta…" : searchPlaceholder}
        {...rest}
        placeholder={placeholder}
        title={title}
        options={d4TagOptions(tags)}
        value={value}
        onValueChange={(v) => {
          announce(v);
          onValueChange?.(v);
        }}
        onCreate={onCreate}
        createLabel={(t) => `Criar etiqueta “${t}”`}
      />
      {live}
    </>
  );
}
