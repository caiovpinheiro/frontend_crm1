"use client";

import type { CSSProperties, ReactNode } from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconRefresh, IconSearch, IconX } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

/**
 * Peças pequenas das Configurações de Vendas e plataforma na nova interface
 * (protótipo d4-s2.js: `search()`, botão "Atualizar" do `head()`, `seg()` e
 * `colorPick()`). Só apresentação: quem usa guarda o estado e chama a API.
 * CSS em `styles/d4-config-j2.css`.
 */

/** Texto do `title` de um controle desligado por falta de dado do servidor. */
export function pendingTitle(what: string): string {
  return `Dado pendente: ${what}`;
}

/** Linha de ferramentas do cartão (busca, filtros). */
export function D4CfgToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("d4-j2-toolbar", className)}>{children}</div>;
}

/** Busca dentro do cartão (protótipo `.search.s2-search`). */
export function D4CfgSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="d4-search d4-j2-search">
      <IconSearch aria-hidden />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      {value ? (
        <button type="button" className="d4-search-clear" aria-label="Limpar busca" onClick={() => onChange("")}>
          <IconX aria-hidden />
        </button>
      ) : null}
    </label>
  );
}

/** "Atualizar" no cabeçalho do cartão (ícone, como no protótipo). */
export function D4CfgRefresh({ label, onClick, busy = false }: { label: string; onClick: () => void; busy?: boolean }) {
  return (
    <D4Tip>
      <button
        type="button"
        className="d4-btn d4-j2-refresh"
        data-variant="icon"
        aria-label={`Atualizar ${label}`}
        title="Atualizar"
        aria-busy={busy || undefined}
        onClick={onClick}
      >
        <IconRefresh aria-hidden />
      </button>
    </D4Tip>
  );
}

/** Filtro em pílulas com contagem (protótipo `seg()`). */
export function D4CfgSeg<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: T;
  items: { value: T; label: string; count?: number; icon?: ReactNode; disabled?: boolean; title?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="d4-seg d4-j2-seg" role="group" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          className="d4-seg-item"
          aria-pressed={it.value === value}
          aria-disabled={it.disabled || undefined}
          title={it.title}
          onClick={() => {
            if (!it.disabled) onChange(it.value);
          }}
        >
          {it.icon}
          <span>{it.label}</span>
          {it.count != null ? <span className="d4-num">{it.count.toLocaleString("pt-BR")}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** Cores de tag com nome (protótipo `colorPick()`: sempre o nome da cor ao lado). */
export function D4CfgColorPick({
  legend = "Cor",
  colors,
  value,
  onChange,
  disabled = false,
}: {
  legend?: string;
  colors: { value: string; name: string }[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="d4-j2-fs" disabled={disabled}>
      <legend className="d4-flabel">{legend}</legend>
      <div className="d4-j2-colors">
        {colors.map((c) => (
          <label key={c.value} className="d4-j2-color" style={{ "--d4-c": c.value } as CSSProperties}>
            <input
              type="radio"
              className="d4-j2-color-in"
              name="d4-j2-color"
              value={c.value}
              checked={c.value.toLowerCase() === value.toLowerCase()}
              onChange={() => onChange(c.value)}
            />
            <span className="d4-j2-dot" aria-hidden />
            <span>{c.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Lista "o que muda" (protótipo `.s2-affected`), dentro de janelas. */
export function D4CfgAffected({ items }: { items: { icon: ReactNode; text: ReactNode }[] }) {
  return (
    <ul className="d4-j2-affected">
      {items.map((it, i) => (
        <li key={i}>
          {it.icon}
          <span>{it.text}</span>
        </li>
      ))}
    </ul>
  );
}
