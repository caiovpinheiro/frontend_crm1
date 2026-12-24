"use client";

import { IconSearch } from "@tabler/icons-react";

/**
 * Busca global do cabeçalho (protótipo `.search.cmdk`: "Buscar ou ir para…" + ⌘K).
 * A busca global ainda não existe na nova interface: fica no lugar do protótipo,
 * desligada, com a dica dizendo isso (ponto pendente; não inventa ação).
 */
export function D4Cmdk() {
  return (
    <button
      type="button"
      className="d4-search d4-ix-cmdk"
      disabled
      title="Busca global: ainda não disponível na nova interface"
    >
      <IconSearch aria-hidden />
      <span>Buscar ou ir para…</span>
      <kbd className="d4-ix-kbd" aria-hidden="true">
        ⌘K
      </kbd>
    </button>
  );
}
