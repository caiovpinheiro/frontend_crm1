"use client";

import { Fragment } from "react";

import { D4PageHeader } from "@/components/crm/d4/d4-page-header";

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
  ["entrada", "na Entrada", ""],
  ["esperando", "aguardando", " resposta"],
  ["erro", "com erro", ""],
] as const;

/**
 * Nova interface (D4): cabeçalho da Inbox na peça comum. "Inbox" + resumo das filas em pílula à esquerda; à direita a
 * busca geral (a peça desenha) e "Atualizar fila". No celular o resumo é texto embaixo do título e a busca geral sai
 * (já está na barra do topo). Sem "Nova conversa": o CRM não tem fluxo de iniciar conversa.
 */
export function InboxPageHeadD4({ title, summary, onRefresh, refreshing, mobile = false }: InboxPageHeadD4Props & { mobile?: boolean }) {
  const items = summary
    ? SUMMARY_ITEMS.map(([id, label, more]) => (
        <Fragment key={id}>
          <strong>{summary[id].toLocaleString("pt-BR")}</strong> {label}
          {more ? <span className="d4-sr">{more}</span> : null}
        </Fragment>
      ))
    : [];
  // Celular: o número não se separa do nome dele na quebra de linha; com números longos separa, para não virar três linhas.
  const glued = summary ? `${summary.esperando}${summary.erro}`.length <= 3 : false;
  return (
    <D4PageHeader
      className={mobile ? "d4-ix-ph d4-ix-ph-m" : "d4-ix-ph"}
      sticky={false}
      title={title}
      standard={{
        summary: mobile ? undefined : { items },
        phoneSubtitle:
          mobile && summary
            ? SUMMARY_ITEMS.map(([id, label, more], i) => (
                <Fragment key={id}>
                  {i ? " · " : ""}
                  <span className={glued ? "whitespace-nowrap" : undefined}>
                    {summary[id].toLocaleString("pt-BR")} {label}
                  </span>
                  {more ? <span className="d4-sr">{more}</span> : null}
                </Fragment>
              ))
            : undefined,
        refresh: { label: "Atualizar fila", onRefresh, refreshing, status: "Sincronizando conversas" },
      }}
    />
  );
}
