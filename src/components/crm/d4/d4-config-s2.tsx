"use client";

import { IconDots } from "@tabler/icons-react";

import { D4Menu, type D4MenuItem } from "./d4-menu";

/**
 * Peça comum das Configurações de plataforma (Unidades, MCP, IA,
 * Envios proativos) na nova interface, a partir do protótipo d4-s2.js
 * (`search()` e `rowMenuBtn()`). Só apresentação. CSS em `styles/d4-config-s2.css`.
 */

/** ⋯ de um cartão ou de uma linha. */
export function D4S2Menu({ name, items }: { name: string; items: D4MenuItem[] }) {
  if (!items.length) return null;
  return (
    <D4Menu
      label={`Mais ações de ${name}`}
      menuLabel={`Ações de ${name}`}
      items={items}
      icon={IconDots}
      align="end"
    />
  );
}
