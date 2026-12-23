"use client";

import { IconPlus, IconSearch } from "@tabler/icons-react";

import { D4PageHeader } from "@/components/crm/d4/d4-page-header";

/**
 * Nova interface (D4): faixa de título da Inbox no computador e no tablet
 * (protótipo `.page-head`): "Inbox" + resumo das filas à esquerda; à direita a
 * busca global (⌘K) e "Nova conversa".
 *
 * A busca global e o fluxo de nova conversa ainda não existem na nova
 * interface: os dois ficam no lugar do protótipo, desligados, com a dica
 * dizendo isso (pendências do relatório; não inventam ação).
 */
export function InboxPageHeadD4({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <D4PageHeader
      className="d4-ix-ph"
      sticky={false}
      title={title}
      subtitle={subtitle}
      globalSearch={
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
      }
      primary={
        <button
          type="button"
          className="d4-btn d4-btn-primary d4-ix-new"
          disabled
          title="Nova conversa: ainda não disponível na nova interface"
        >
          <IconPlus aria-hidden />
          <span>Nova conversa</span>
        </button>
      }
    />
  );
}
