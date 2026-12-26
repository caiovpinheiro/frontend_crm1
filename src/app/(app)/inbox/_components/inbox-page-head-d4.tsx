"use client";

import { IconPlus } from "@tabler/icons-react";

import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";

/**
 * Nova interface (D4): faixa de título da Inbox no computador e no tablet
 * (protótipo `.page-head`): "Inbox" + resumo das filas à esquerda; à direita a
 * busca global (⌘K) e "Nova conversa".
 *
 * A busca global abre a paleta (`D4Cmdk`). "Nova conversa" fica no lugar do
 * protótipo, desligado, com a dica "Dado pendente": a Inbox clássica não tem
 * fluxo de iniciar conversa (número/contato, canal, template) para reaproveitar.
 */
export function InboxPageHeadD4({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <D4PageHeader
      className="d4-ix-ph"
      sticky={false}
      title={title}
      subtitle={subtitle}
      globalSearch={<D4Cmdk />}
      primary={
        <button
          type="button"
          className="d4-btn d4-btn-primary d4-ix-new"
          disabled
          title="Dado pendente: iniciar uma conversa ainda não tem fluxo no CRM"
        >
          <IconPlus aria-hidden />
          <span>Nova conversa</span>
        </button>
      }
    />
  );
}
