"use client";

/**
 * Suporte na nova interface. O protótipo não tem esta tela: segue a moldura de
 * Configurações (cartão com a lista e cartão ao lado), como em Tags. Só
 * apresentação; chamadas e regras ficam em support-console.tsx.
 */
import * as React from "react";
import {
  IconArrowLeft,
  IconCircleCheck,
  IconHeadset,
  IconLifebuoy,
  IconPlus,
  IconSend,
} from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4Select, D4SettingsCard, D4State, D4UnreadCount } from "@/components/crm/d4";
import { D4LoadError, type D4LoadFailure } from "@/components/crm/d4/d4-error-state";

import { SUPPORT_CATEGORIES, categoryLabel, type SupportMessage, type SupportTicket } from "./types";

type Mode = "mine" | "agent";

const STATUS = {
  OPEN: { label: "Em atendimento", tone: "info" },
  PENDING: { label: "Na fila", tone: "warning" },
  RESOLVED: { label: "Resolvido", tone: "success" },
} as const;

function StatusD4({ status }: { status: SupportTicket["status"] }) {
  const s = STATUS[status];
  return <D4Badge tone={s.tone}>{s.label}</D4Badge>;
}

export function SupportNotConfiguredD4() {
  return (
    <section className="d4-scard">
      <D4State
        icon={IconLifebuoy}
        title="Suporte ainda não configurado"
        text="Um administrador precisa marcar um departamento como “Suporte” em Configurações → Usuários e equipes → Departamentos para ativar o chat interno."
      />
    </section>
  );
}

export function SupportListD4({
  mode,
  isAgent,
  onMode,
  tickets,
  loading,
  failure,
  selectedId,
  hideOnSmall,
  onSelect,
  onNew,
}: {
  mode: Mode;
  isAgent: boolean;
  onMode: (m: Mode) => void;
  tickets: SupportTicket[];
  loading: boolean;
  /** A consulta falhou sem nenhum chamado carregado. */
  failure?: D4LoadFailure | null;
  selectedId: string | null;
  /** No celular a lista dá lugar ao chamado aberto. */
  hideOnSmall: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
}) {
  const meta = loading
    ? "Carregando…"
    : failure
      ? undefined
      : `${tickets.length.toLocaleString("pt-BR")} ${tickets.length === 1 ? "chamado" : "chamados"}`;
  return (
    <div className="d4-s1-sup-col" data-d4-hide={hideOnSmall || undefined}>
      <D4SettingsCard
        icon={IconLifebuoy}
        title={mode === "agent" ? "Fila e atendimentos" : "Meus chamados"}
        meta={meta}
        actions={
          mode === "mine" ? (
            <button type="button" className="d4-btn d4-btn-primary" onClick={onNew}>
              <IconPlus aria-hidden />
              Novo chamado
            </button>
          ) : null
        }
      >
        {isAgent ? (
          <div className="d4-seg d4-s1-seg d4-s1-sup-seg" role="group" aria-label="Ver chamados">
            {(["mine", "agent"] as const).map((m) => (
              <button key={m} type="button" className="d4-seg-item" aria-pressed={mode === m} onClick={() => onMode(m)}>
                {m === "mine" ? "Meus chamados" : "Atendimento"}
              </button>
            ))}
          </div>
        ) : null}
        {failure ? (
          <D4LoadError {...failure} />
        ) : !loading && tickets.length === 0 ? (
          <D4State
            icon={IconLifebuoy}
            title={mode === "agent" ? "Nenhum chamado na fila" : "Você ainda não abriu chamados"}
            headingLevel={3}
          />
        ) : (
          <ul className="d4-s1-list d4-s1-scroll" aria-label="Chamados">
            {tickets.map((t) => {
              const unread = mode === "agent" ? t.agentUnread : t.requesterUnread;
              return (
                <li key={t.id}>
                  <button type="button" className="d4-s1-row" aria-current={t.id === selectedId || undefined} onClick={() => onSelect(t.id)}>
                    <span className="d4-s1-row-t">
                      <span className="d4-s1-row-title">
                        #{t.number} · {categoryLabel(t.category)}
                      </span>
                      <span className="d4-meta">{t.description}</span>
                      <span className="d4-s1-row-tags">
                        <StatusD4 status={t.status} />
                        {mode === "agent" && t.requester?.name ? <span className="d4-meta">{t.requester.name}</span> : null}
                      </span>
                    </span>
                    {unread > 0 ? <D4UnreadCount count={unread} /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </D4SettingsCard>
    </div>
  );
}

export function SupportEmptyD4({ mode }: { mode: Mode }) {
  return (
    <section className="d4-scard d4-s1-sup-empty">
      <D4State
        icon={IconHeadset}
        title="Selecione um chamado"
        text={mode === "mine" ? "Ou abra um novo chamado para falar com o suporte." : "Escolha um chamado da fila ou dos seus atendimentos."}
      />
    </section>
  );
}

export function SupportNewD4({
  category,
  onCategory,
  description,
  onDescription,
  pending,
  onCancel,
  onSubmit,
}: {
  category: string;
  onCategory: (v: string) => void;
  description: string;
  onDescription: (v: string) => void;
  pending: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const descId = React.useId();
  return (
    <D4SettingsCard icon={IconPlus} title="Novo chamado" meta="Descreva seu problema. Um agente do suporte vai atender você por aqui.">
      <div className="d4-sform">
        <div className="d4-s1-field">
          <span className="d4-flabel" aria-hidden>Tipo do problema</span>
          <D4Select aria-label="Tipo do problema" options={SUPPORT_CATEGORIES} value={category} onValueChange={onCategory} />
        </div>
        <div className="d4-s1-field">
          <label className="d4-flabel" htmlFor={descId}>Breve descrição</label>
          <textarea
            id={descId}
            className="d4-s1-area"
            rows={5}
            value={description}
            onChange={(e) => onDescription(e.target.value)}
            placeholder="Ex.: Não consigo acessar o pipeline de vendas…"
          />
        </div>
      </div>
      <div className="d4-s1-foot">
        <button type="button" className="d4-btn" data-variant="ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="d4-btn d4-btn-primary" disabled={!description.trim() || pending} onClick={onSubmit}>
          <IconSend aria-hidden />
          Abrir chamado
        </button>
      </div>
    </D4SettingsCard>
  );
}

export function SupportThreadD4({
  ticket,
  meId,
  mode,
  messages,
  scrollRef,
  text,
  onText,
  onSend,
  sending,
  canClaim,
  claiming,
  onClaim,
  resolving,
  onResolve,
  onBack,
}: {
  ticket: SupportTicket;
  meId: string;
  mode: Mode;
  messages: SupportMessage[];
  scrollRef: React.RefObject<HTMLDivElement | null>;
  text: string;
  onText: (v: string) => void;
  onSend: () => void;
  sending: boolean;
  canClaim: boolean;
  claiming: boolean;
  onClaim: () => void;
  resolving: boolean;
  onResolve: () => void;
  onBack: () => void;
}) {
  const who =
    mode === "agent"
      ? `Solicitante: ${ticket.requester?.name ?? "—"}`
      : ticket.assignedTo
        ? `Atendente: ${ticket.assignedTo.name}`
        : "Aguardando um atendente…";
  return (
    <section className="d4-scard d4-s1-thread" aria-label={`Chamado #${ticket.number}`}>
      <div className="d4-scard-head">
        <button type="button" className="d4-btn d4-s1-back" data-variant="icon" aria-label="Voltar" onClick={onBack}>
          <IconArrowLeft aria-hidden />
        </button>
        <div className="d4-scard-t">
          <h2 className="d4-scard-title">
            #{ticket.number} · {categoryLabel(ticket.category)}
          </h2>
          <p className="d4-meta">{who}</p>
        </div>
        <div className="d4-scard-acts">
          <StatusD4 status={ticket.status} />
          {mode === "agent" && ticket.status !== "RESOLVED" ? (
            <>
              {canClaim ? (
                <button type="button" className="d4-btn d4-btn-primary" disabled={claiming} onClick={onClaim}>
                  Assumir
                </button>
              ) : null}
              <button type="button" className="d4-btn" disabled={resolving} onClick={onResolve}>
                <IconCircleCheck aria-hidden />
                <span>Resolver</span>
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div ref={scrollRef} className="d4-s1-msgs" role="log" aria-label="Mensagens" tabIndex={0}>
        {messages.map((m) => {
          if (m.authorType === "system") {
            return (
              <p key={m.id} className="d4-s1-sys">
                {m.content}
              </p>
            );
          }
          const mine = m.authorId === meId;
          return (
            <div key={m.id} className="d4-s1-msg" data-d4-mine={mine || undefined}>
              {mine ? null : (
                <D4Avatar size="sm" name={m.author?.name ?? "?"} imageUrl={m.author?.avatarUrl} srLabel={false} />
              )}
              <div className="d4-s1-bub">
                {mine ? null : <span className="d4-s1-bub-who">{m.author?.name}</span>}
                <p>{m.content}</p>
              </div>
            </div>
          );
        })}
      </div>

      {ticket.status === "RESOLVED" && mode === "agent" ? (
        <p className="d4-meta d4-s1-done">Chamado resolvido.</p>
      ) : (
        <div className="d4-sform d4-s1-composer">
          <textarea
            className="d4-s1-area"
            rows={1}
            aria-label="Mensagem"
            value={text}
            placeholder="Escreva sua mensagem…"
            onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSend();
              }
            }}
          />
          <button type="button" className="d4-btn d4-btn-primary d4-s1-send" disabled={!text.trim() || sending} onClick={onSend} aria-label="Enviar">
            <IconSend aria-hidden />
          </button>
        </div>
      )}
    </section>
  );
}
