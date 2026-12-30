"use client";

import { IconPlus, IconRefresh } from "@tabler/icons-react";

import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Tip } from "@/components/crm/d4/d4-tip";

const NEW_PENDING = "Dado pendente: iniciar uma conversa ainda não tem fluxo no CRM";

/** Contagens das filas, como a API manda. */
export type InboxSummaryD4 = { entrada: number; esperando: number; erro: number };

export type InboxPageHeadD4Props = {
  title: string;
  /** Sem contagens (ainda não chegaram): não há resumo. */
  summary?: InboxSummaryD4;
  onRefresh: () => void;
  refreshing: boolean;
};

const SUMMARY_ITEMS = [
  ["entrada", "na Entrada"],
  ["esperando", "aguardando resposta"],
  ["erro", "com erro"],
] as const;

/**
 * Nova interface (D4): faixa de título da Inbox
 * (protótipo `.page-head`): "Inbox" + resumo das filas em pílula (a mesma do Pipeline) à esquerda; à direita a
 * busca global (⌘K), "Atualizar fila" e "Nova conversa". No celular a pílula fica só para o leitor de tela (como no
 * Pipeline) e a busca global sai (já está na barra do topo); como não há dica ao passar o mouse, o selo fica à vista.
 *
 * A busca global abre a paleta (`D4Cmdk`). "Nova conversa" fica no lugar do
 * protótipo, desligado, com a dica "Dado pendente": a Inbox clássica não tem
 * fluxo de iniciar conversa (número/contato, canal, template) para reaproveitar.
 */
export function InboxPageHeadD4({ title, summary, onRefresh, refreshing, mobile = false }: InboxPageHeadD4Props & { mobile?: boolean }) {
  return (
    <D4PageHeader
      className={mobile ? "d4-ix-ph d4-ix-ph-m" : "d4-ix-ph"}
      sticky={false}
      title={title}
      accessory={
        summary ? (
          <p className="d4-psum" aria-live="polite">
            {SUMMARY_ITEMS.map(([id, label], i) => (
              <span key={id} className="d4-psum-i">
                {i ? <span className="d4-sr">, </span> : null}
                <strong>{summary[id].toLocaleString("pt-BR")}</strong> {label}
              </span>
            ))}
          </p>
        ) : null
      }
      globalSearch={mobile ? undefined : <D4Cmdk />}
      tools={
        <>
          <D4Tip label="Atualizar fila">
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              aria-label="Atualizar fila"
              onClick={onRefresh}
              disabled={refreshing}
            >
              <IconRefresh aria-hidden className={refreshing ? "animate-spin" : undefined} />
            </button>
          </D4Tip>
          <span className="d4-sr" role="status">{refreshing ? "Sincronizando conversas" : ""}</span>
        </>
      }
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
