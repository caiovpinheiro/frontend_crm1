"use client";

import { IconPlus } from "@tabler/icons-react";

import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";

const NEW_PENDING = "Dado pendente: iniciar uma conversa ainda não tem fluxo no CRM";

/**
 * Nova interface (D4): faixa de título da Inbox
 * (protótipo `.page-head`): "Inbox" + resumo das filas à esquerda; à direita a
 * busca global (⌘K) e "Nova conversa". No celular o resumo desce para baixo do título e a busca
 * global sai (já está na barra do topo); como não há dica ao passar o mouse, o selo fica à vista.
 *
 * A busca global abre a paleta (`D4Cmdk`). "Nova conversa" fica no lugar do
 * protótipo, desligado, com a dica "Dado pendente": a Inbox clássica não tem
 * fluxo de iniciar conversa (número/contato, canal, template) para reaproveitar.
 */
export function InboxPageHeadD4({ title, subtitle, mobile = false }: { title: string; subtitle?: string; mobile?: boolean }) {
  return (
    <D4PageHeader
      className={mobile ? "d4-ix-ph d4-ix-ph-m" : "d4-ix-ph"}
      sticky={false}
      title={title}
      subtitle={subtitle}
      globalSearch={mobile ? undefined : <D4Cmdk />}
      primary={
        <>
          <button type="button" className="d4-btn d4-btn-primary d4-ix-new" disabled title={NEW_PENDING}>
            <IconPlus aria-hidden />
            <span>Nova conversa</span>
          </button>
          {mobile ? <D4PendingBadge title={NEW_PENDING} /> : null}
        </>
      }
    />
  );
}
