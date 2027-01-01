"use client";

import type { ReactNode } from "react";
import { IconDots, IconSearch, IconX } from "@tabler/icons-react";

import { D4Menu, type D4MenuItem } from "./d4-menu";

/**
 * Peças pequenas das Configurações de produtos e plataforma (Unidades, MCP, IA,
 * Envios proativos, Produtos) na nova interface, a partir do protótipo d4-s2.js
 * (`search()` e `rowMenuBtn()`). Só apresentação. CSS em `styles/d4-config-s2.css`.
 */

/** Linha de ferramentas do cartão: segmentado à esquerda, busca à direita. */
export function D4S2Toolbar({ children }: { children: ReactNode }) {
  return <div className="d4-s2-toolbar">{children}</div>;
}

/** Busca dentro do cartão (protótipo `.search.s2-search`). */
export function D4S2Search({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="d4-search d4-s2-search">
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

/** ⋯ de um cartão (com `tip`) ou de uma linha (sem dica). */
export function D4S2Menu({ name, items, tip }: { name: string; items: D4MenuItem[]; tip?: boolean }) {
  if (!items.length) return null;
  return (
    <D4Menu
      label={`Mais ações de ${name}`}
      menuLabel={`Ações de ${name}`}
      items={items}
      icon={IconDots}
      align="end"
      tip={tip}
    />
  );
}
