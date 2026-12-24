"use client";

import { IconPlus } from "@tabler/icons-react";

import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4GlobalSearch } from "@/components/crm/d4/d4-segment-chips";
import { D4Tip } from "@/components/crm/d4/d4-tip";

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
      globalSearch={<D4GlobalSearch />}
      primary={
        <D4Tip label="Nova conversa: ainda não disponível na nova interface" side="bottom" hold>
          <button type="button" className="d4-btn d4-btn-primary d4-ix-new" disabled>
            <IconPlus aria-hidden />
            <span>Nova conversa</span>
          </button>
        </D4Tip>
      }
    />
  );
}
