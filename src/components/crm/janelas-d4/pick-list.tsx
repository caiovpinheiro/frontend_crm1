"use client";

/**
 * Lista de destinos das janelas da nova interface (protótipo `dlg-c2-transferir`):
 * busca em pílula e linhas com avatar, nome, detalhe e marca de escolhido.
 */

import type { ReactNode } from "react";
import { IconCheck, IconSearch } from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4/d4-avatar";

export function D4PickSearch({
  value,
  onChange,
  placeholder,
  label,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="d4-jan-search">
      <IconSearch size={18} stroke={1.9} aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        data-autofocus={autoFocus ? "" : undefined}
      />
    </label>
  );
}

export type D4PickRow = {
  key: string;
  /** Cor do avatar: só contato ou conversa. Pessoa da equipe não passa (cor pelo nome). */
  seed?: string;
  name: string;
  meta?: string;
  badge?: string;
  selected: boolean;
  data?: Record<string, string>;
};

export function D4PickList({
  rows,
  onToggle,
  label,
  multiple = false,
  disabled,
  empty,
}: {
  rows: D4PickRow[];
  onToggle: (key: string) => void;
  label: string;
  multiple?: boolean;
  disabled?: boolean;
  empty: ReactNode;
}) {
  if (rows.length === 0) return <div className="d4-jan-empty">{empty}</div>;
  return (
    <div className="d4-jan-list" role="listbox" aria-label={label} aria-multiselectable={multiple || undefined}>
      {rows.map((row) => (
        <button
          key={row.key}
          type="button"
          role="option"
          aria-selected={row.selected}
          disabled={disabled}
          className="d4-jan-row"
          onClick={() => onToggle(row.key)}
          {...row.data}
        >
          <D4Avatar name={row.name} seed={row.seed} size="sm" srLabel={false} />
          <span className="d4-jan-row-t">
            <b>{row.name}</b>
            {row.meta ? <span>{row.meta}</span> : null}
          </span>
          {row.badge ? <span className="d4-jan-tag">{row.badge}</span> : null}
          <span className="d4-jan-mark" data-kind={multiple ? "checkbox" : "radio"} aria-hidden>
            <IconCheck />
          </span>
        </button>
      ))}
    </div>
  );
}
