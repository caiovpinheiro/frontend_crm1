"use client";

/**
 * Conversa de teste na nova interface (D4) — protótipo d4-ag.js `chatHtml`.
 * Quem testa é o cliente (à direita); o agente responde à esquerda, com os
 * botões que o WhatsApp mostraria e o "Por que respondeu isso".
 */
import * as React from "react";
import { IconHelpCircle, IconLoader2, IconMessageChatbot, IconRefresh, IconSend, IconX } from "@tabler/icons-react";

import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";
import { MultiSelectPopover } from "@/features/dashboard-v2/components/multi-select-popover";

import type { ChatTurn } from "./client-page";
import type { CatalogModelOption } from "./model-catalog-ui";
import type { TestChat } from "./use-test-chat";

export function TestChatD4({
  chat,
  agentName,
  models,
  starters,
  onClose,
  autoFocus = false,
  renderWhy,
}: {
  chat: TestChat;
  agentName: string;
  models: CatalogModelOption[];
  starters: string[];
  /** Só no painel ao lado: botão de fechar no topo. */
  onClose?: () => void;
  autoFocus?: boolean;
  renderWhy: (turn: ChatTurn) => React.ReactNode;
}) {
  const { turns, testing, send } = chat;
  const [message, setMessage] = React.useState("");
  const [openWhyId, setOpenWhyId] = React.useState<string | null>(null);
  const logRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const uid = React.useId();

  React.useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  React.useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [turns, testing]);

  const say = (text: string) => {
    if (testing || !text.trim()) return;
    void send(text);
    inputRef.current?.focus({ preventScroll: true });
  };
  const lastId = turns[turns.length - 1]?.id;

  return (
    <div className="d4-ag-chat">
      <div className="d4-ag-chead">
        <span className="d4-scard-ic" aria-hidden>
          <IconMessageChatbot />
        </span>
        <h3 className="d4-scard-title">Conversa de teste</h3>
        {onClose ? (
          <button type="button" className="d4-btn d4-ag-x" data-variant="icon" aria-label="Esconder teste" onClick={onClose}>
            <IconX aria-hidden />
          </button>
        ) : null}
      </div>
      <p className="d4-ag-desc">
        Converse como se fosse o cliente, sem afetar clientes reais. Depois de cada resposta, veja em “Por que respondeu isso?” como ele decidiu.
      </p>
      <div className="d4-ag-cctl">
        <div className="d4-ag-pick">
          <MultiSelectPopover
            label="Contato genérico"
            icon={<span className="d4-sr">Testar como: </span>}
            searchPlaceholder="Buscar contato do CRM…"
            options={chat.contactOptions}
            single
            value={chat.contactId}
            onValueChange={chat.setContactId}
            onSearchQueryChange={chat.setContactSearch}
            searchable
            width={300}
            triggerClassName="w-full"
          />
        </div>
        <select className="d4-ag-select" aria-label="Modelo do teste" value={chat.model} onChange={(e) => chat.setModel(e.target.value)}>
          <option value="">Modelo do agente</option>
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
              {m.priceSource === "unknown" ? " (preço desconhecido)" : ""}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="d4-btn d4-ag-restart"
          data-variant="ghost"
          aria-label="Recomeçar a conversa"
          disabled={turns.length === 0 || testing}
          onClick={() => {
            setOpenWhyId(null);
            chat.restart();
            inputRef.current?.focus({ preventScroll: true });
          }}
        >
          <IconRefresh aria-hidden />
          <span>Recomeçar</span>
        </button>
      </div>

      <div ref={logRef} className="d4-ag-log" role="log" aria-label="Mensagens do teste" tabIndex={0}>
        {turns.length === 0 ? (
          <>
            <p className="d4-meta">Escreva como se fosse o cliente, ou comece por aqui:</p>
            <div className="d4-ag-qr">
              {starters.map((s) => (
                <button key={s} type="button" className="d4-tchip" onClick={() => say(s)}>
                  {s}
                </button>
              ))}
            </div>
          </>
        ) : (
          <ol className="d4-ag-msgs">
            {turns.map((t) => (
              <React.Fragment key={t.id}>
                <li className="d4-ag-msg" data-from="client">
                  <p className="d4-ag-bub">{t.userMessage}</p>
                  {t.result?.chosenOption && t.result.chosenOption !== t.userMessage.trim() ? (
                    <p className="d4-meta">Entendido como a opção “{t.result.chosenOption}”</p>
                  ) : null}
                </li>
                {t.result ? (
                  <AgentAnswer
                    turn={t}
                    result={t.result}
                    onPick={t.id === lastId && !testing ? say : undefined}
                    whyOpen={openWhyId === t.id}
                    onToggleWhy={() => setOpenWhyId(openWhyId === t.id ? null : t.id)}
                    renderWhy={renderWhy}
                  />
                ) : null}
                {t.error ? (
                  <li className="d4-ag-msg" data-from="error">
                    <p className="d4-ag-bub">Não consegui responder: {t.error}</p>
                  </li>
                ) : null}
              </React.Fragment>
            ))}
          </ol>
        )}
        {testing ? (
          <p className="d4-meta d4-ag-typing">
            <IconLoader2 className="animate-spin" aria-hidden />
            {agentName || "Agente"} está digitando…
          </p>
        ) : null}
      </div>

      <form
        className="d4-ag-cin"
        onSubmit={(e) => {
          e.preventDefault();
          if (testing || !message.trim()) return;
          void send(message, () => setMessage(""));
        }}
      >
        <label className="d4-sr" htmlFor={`${uid}-msg`}>
          Mensagem de teste
        </label>
        <input
          ref={inputRef}
          id={`${uid}-msg`}
          className="d4-ag-input"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Mensagem"
          autoComplete="off"
        />
        <button type="submit" className="d4-btn d4-tk-new" data-d4-cta aria-disabled={testing || !message.trim()}>
          <IconSend aria-hidden />
          <span>Enviar</span>
        </button>
      </form>
    </div>
  );
}

function AgentAnswer({
  turn,
  result: r,
  onPick,
  whyOpen,
  onToggleWhy,
  renderWhy,
}: {
  turn: ChatTurn;
  result: NonNullable<ChatTurn["result"]>;
  onPick?: (label: string) => void;
  whyOpen: boolean;
  onToggleWhy: () => void;
  renderWhy: (turn: ChatTurn) => React.ReactNode;
}) {
  const text = r.interactive?.body ?? r.reply;
  const summary = [
    r.themeName ? `Assunto: ${r.themeName}` : "Sem assunto",
    r.appliedRuleName ? `Atalho: ${r.appliedRuleName}` : null,
    (r.ragChunks?.length ?? 0) > 0 ? `leu ${r.ragChunks!.length} trecho(s)` : null,
    r.handoff ? "passou para a equipe" : null,
  ].filter(Boolean);
  return (
    <li className="d4-ag-msg" data-from="agent">
      {r.voiceText?.trim() ? (
        <div className="d4-ag-bub">
          <span className="d4-ag-voice">Áudio · texto que seria falado</span>
          {r.voiceText}
        </div>
      ) : null}
      {text ? <p className="d4-ag-bub">{formatWhatsapp(text)}</p> : <p className="d4-meta">(sem resposta ao cliente)</p>}
      {r.materialText?.trim() ? <p className="d4-ag-bub">{formatWhatsapp(r.materialText)}</p> : null}
      {r.interactive && r.interactive.labels.length > 0 ? (
        <div className="d4-ag-qr" role="group" aria-label={r.interactive.kind === "list" ? "Opções da lista" : "Botões de resposta"}>
          {r.interactive.labels.map((label) => (
            <button key={label} type="button" className="d4-tchip" disabled={!onPick} onClick={() => onPick?.(label)}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
      <p className="d4-meta">{summary.join(" · ")}</p>
      <button type="button" className="d4-btn d4-ag-whyb" data-variant="ghost" aria-expanded={whyOpen} onClick={onToggleWhy}>
        <IconHelpCircle aria-hidden />
        <span>Por que respondeu isso</span>
      </button>
      {whyOpen ? renderWhy(turn) : null}
    </li>
  );
}
