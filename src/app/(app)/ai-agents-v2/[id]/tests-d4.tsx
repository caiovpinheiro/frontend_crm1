"use client";

/** Testar › Pelo WhatsApp na nova interface (D4) — protótipo d4-ag.js `TESTES.whatsapp`. */
import * as React from "react";
import { IconCopy, IconDeviceMobile, IconFlag, IconLoader2, IconMessages, IconRotate } from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4";
import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";
import { Skeleton } from "@/components/ui/skeleton";

import { CardD4, FieldD4, SelectNative, Textarea } from "./form";
import {
  CATEGORY_LABEL,
  CONFIDENCE_LABEL,
  DELIVERY_TYPE,
  deliveryState,
  isProblem,
  lastActivity,
  sessionLabel,
  time,
  type Delivery,
  type Feedback,
  type TestContact,
  type TestTurn,
} from "./test-logs-model";
import { ReloadButtonD4 } from "./validation-d4";

/** Trechos da base que o modelo leu. */
export function SourcesD4({ sources, summary }: { sources: Array<{ title: string; content: string; similarity: number | null }>; summary: string }) {
  if (sources.length === 0) return null;
  return (
    <details className="d4-ag-det d4-ag-more-d">
      <summary>
        {summary} ({sources.length})
      </summary>
      <div className="d4-ag-stack">
        <p className="d4-ag-hint">Tudo o que a resposta disser e não estiver aqui (nem nos dados do cliente) foi o modelo que acrescentou.</p>
        {sources.map((s, i) => (
          <div key={i} className="d4-ag-sub">
            <p className="d4-ag-keyh">
              <span className="d4-ag-strong">{s.title || "Material"}</span>
              {s.similarity != null ? <span className="d4-ag-hint">similaridade {s.similarity.toFixed(2).replace(".", ",")}</span> : null}
            </p>
            <p className="d4-ag-pre">{s.content}</p>
          </div>
        ))}
      </div>
    </details>
  );
}

export function TestConversationsD4({
  contacts,
  current,
  onContact,
  testNumbers,
  all,
  loading,
  error,
  reload,
  onOpenChannels,
  renderTurn,
}: {
  contacts: TestContact[];
  current: TestContact | null;
  onContact: (id: string) => void;
  testNumbers: string[];
  /** Sem números de teste: as últimas conversas de todo mundo. */
  all: boolean;
  loading: boolean;
  error: string | null;
  reload: { busy: boolean; at: string | null; run: () => void };
  onOpenChannels?: () => void;
  renderTurn: (turn: TestTurn) => React.ReactNode;
}) {
  // Pela última mensagem: a sessão começa no #reset, mas o teste pode ter sido bem depois.
  const sessions = [...(current?.sessions ?? [])].sort((a, b) => new Date(lastActivity(b)).getTime() - new Date(lastActivity(a)).getTime());
  return (
    <>
      <CardD4
        wide
        title="Conversas pelo WhatsApp"
        description={
          all
            ? "Sem números de teste, o agente atende todo mundo: aqui estão as últimas 30 conversas dele (7 dias), com o passo a passo de cada decisão."
            : "O que os números de teste conversaram com o agente nos últimos 7 dias, com o passo a passo de cada decisão."
        }
        action={<ReloadButtonD4 label="Atualizar" busy={reload.busy} onClick={reload.run} />}
      >
        <div className="d4-ag-field">
          <span className="d4-ag-label">Números de teste</span>
          {testNumbers.length > 0 ? (
            <div className="d4-badges">
              {testNumbers.map((n) => (
                <D4Badge key={n} tone="warning" icon={<IconDeviceMobile aria-hidden />}>
                  {n}
                </D4Badge>
              ))}
            </div>
          ) : loading ? null : (
            <p className="d4-ag-hint">
              Nenhum número de teste: o agente atende todo mundo. Para testar sem afetar clientes, adicione em{" "}
              {onOpenChannels ? (
                <button type="button" className="d4-ag-go" onClick={onOpenChannels}>
                  Canais e horários › Fase de teste
                </button>
              ) : (
                "Canais e horários › Fase de teste"
              )}{" "}
              e publique.
            </p>
          )}
        </div>
        <p className="d4-ag-hint">
          Mande <code>#reset</code> para recomeçar do zero. A lista atualiza sozinha a cada 10 segundos{reload.at ? ` (última leitura às ${reload.at})` : ""}.
        </p>
        {contacts.length > 1 && current ? (
          <FieldD4 label="Conversa" className="d4-ag-addf">
            <SelectNative value={current.contactId} onChange={(e) => onContact(e.target.value)}>
              {contacts.map((c) => (
                <option key={c.contactId} value={c.contactId}>
                  {c.name ?? c.phone ?? c.contactId}
                </option>
              ))}
            </SelectNative>
          </FieldD4>
        ) : null}
        {loading ? <Skeleton className="h-32 w-full" /> : null}
        {error ? (
          <p className="d4-ag-err" role="alert">
            {error}
          </p>
        ) : null}
        {!loading && !error && contacts.length === 0 ? (
          <p className="d4-ag-hint">
            {all ? "O agente não atendeu nenhuma conversa nos últimos 7 dias." : "Nenhuma conversa dos números de teste nos últimos 7 dias."}
          </p>
        ) : null}
      </CardD4>
      {sessions.map((s, i) => {
        const n = s.turns.filter((t) => !t.isReset).length;
        return (
          <CardD4
            key={`${s.startedAt}-${i}`}
            wide
            icon={IconMessages}
            title={[current?.name, current?.phone].filter(Boolean).join(" · ") || "Cliente"}
            description={`${sessionLabel(s)} · ${n} ${n === 1 ? "mensagem" : "mensagens"}`}
            action={i === 0 && sessions.length > 1 ? <D4Badge tone="info">mais recente</D4Badge> : undefined}
          >
            <ol className="d4-ag-msgs">
              {s.turns.map((t) =>
                t.isReset ? (
                  <li key={t.id} className="d4-ag-reset">
                    <IconRotate aria-hidden />
                    #reset às {time(t.createdAt)}
                  </li>
                ) : (
                  <React.Fragment key={t.id}>{renderTurn(t)}</React.Fragment>
                ),
              )}
            </ol>
          </CardD4>
        );
      })}
    </>
  );
}

function DeliveryD4({ d }: { d: Delivery }) {
  const st = deliveryState(d);
  return (
    <p className={st.tone === "fail" ? "d4-ag-err" : "d4-ag-hint"}>
      Entrega: {DELIVERY_TYPE[d.type] ?? d.type} · {d.preview.length > 60 ? `${d.preview.slice(0, 60)}…` : d.preview} · {st.label}
      {d.error ? ` — ${d.error}` : ""}
    </p>
  );
}

export function TurnD4({
  turn,
  masked,
  comment,
  onComment,
  marking,
  onMarking,
  busy,
  error,
  onSend,
}: {
  turn: TestTurn;
  /** A tela esconde senha e e-mail que o cliente recebeu. */
  masked: boolean;
  comment: string;
  onComment: (v: string) => void;
  marking: boolean;
  onMarking: (v: boolean) => void;
  busy: boolean;
  error: string | null;
  onSend: () => void;
}) {
  const problems = turn.trace.filter(isProblem);
  // Cancelar devolve o foco ao botão que abriu o formulário.
  const [canceled, setCanceled] = React.useState(false);
  const noReply = !turn.reply && !turn.handoff && !turn.closed;
  return (
    <>
      <li className="d4-ag-msg" data-from="client">
        <p className="d4-ag-bub">{turn.inbound || "(sem texto)"}</p>
        <span className="d4-ag-hint">{time(turn.createdAt)}</span>
      </li>
      <li className="d4-ag-msg" data-from="agent">
        {turn.reply ? (
          <p className="d4-ag-bub">{formatWhatsapp(turn.reply)}</p>
        ) : (
          <p className="d4-ag-hint">{turn.error ? `Sem resposta — ${turn.error}` : noReply ? "Sem resposta" : "Sem texto ao cliente"}</p>
        )}
        {masked ? <p className="d4-ag-hint">Senha e e-mail aparecem ocultos só nesta tela. O cliente recebeu o texto completo (veja em Entrega).</p> : null}
        {turn.deliveries?.map((d, i) => <DeliveryD4 key={i} d={d} />)}
        <div className="d4-badges">
          {turn.theme ? <D4Badge tone="info">{turn.theme}</D4Badge> : null}
          {turn.rule ? <D4Badge>Atalho: {turn.rule}</D4Badge> : null}
          {turn.stage ? <D4Badge>Etapa: {turn.stage}</D4Badge> : null}
          {turn.handoff ? <D4Badge tone="warning">Transferiu</D4Badge> : null}
          {turn.closed ? <D4Badge>Encerrou</D4Badge> : null}
          {turn.discardedActions.length > 0 ? <D4Badge tone="warning">Descartou: {turn.discardedActions.join(", ")}</D4Badge> : null}
          {turn.latencyMs ? (
            <span className="d4-ag-hint">
              {(turn.latencyMs / 1000).toFixed(1).replace(".", ",")} s · {turn.tokens.toLocaleString("pt-BR")} tokens
            </span>
          ) : null}
        </div>
        {turn.llmReason ? <p className="d4-ag-hint">Por quê: {turn.llmReason}</p> : null}
        {problems.map((p, i) => (
          <p key={i} className="d4-ag-err">
            {p.step}: {p.detail}
          </p>
        ))}
        {turn.trace.length > 0 ? (
          <details className="d4-ag-det d4-ag-more-d">
            <summary>Passos ({turn.trace.length})</summary>
            <ol className="d4-ag-notes d4-ag-sub">
              {turn.trace.map((s, i) => (
                <li key={i} className="d4-ag-keyh" data-bad={isProblem(s) ? "" : undefined}>
                  <span className="d4-ag-strong">{s.step}</span>
                  <span>{s.detail}</span>
                  <span className="d4-ag-hint">+{s.at} ms</span>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
        <SourcesD4 sources={turn.sources ?? []} summary="Trechos lidos" />
        {marking ? (
          <form
            className="d4-ag-sub"
            onSubmit={(e) => {
              e.preventDefault();
              if (comment.trim()) onSend();
            }}
          >
            <FieldD4 label="Onde o agente errou e o que você esperava?">
              <Textarea
                autoFocus
                rows={3}
                value={comment}
                placeholder="Ex.: devia ter respondido com o passo a passo do material X em vez de transferir."
                onChange={(e) => onComment(e.target.value)}
              />
            </FieldD4>
            {error ? (
              <p className="d4-ag-err" role="alert">
                {error}
              </p>
            ) : null}
            <div className="d4-ag-row">
              <button type="submit" className="d4-btn d4-ag-pub" disabled={busy || !comment.trim()}>
                {busy ? <IconLoader2 className="animate-spin" aria-hidden /> : null}
                {busy ? "Analisando…" : "Diagnosticar"}
              </button>
              <button type="button" className="d4-btn" data-variant="ghost" disabled={busy}
                onClick={() => {
                  setCanceled(true);
                  onMarking(false);
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : turn.feedback ? null : (
          <button type="button" className="d4-btn d4-ag-add" autoFocus={canceled} onClick={() => onMarking(true)}>
            <IconFlag aria-hidden />
            Marcar erro
          </button>
        )}
        {turn.feedback ? <DiagnosisD4 feedback={turn.feedback} /> : null}
      </li>
    </>
  );
}

function DiagnosisD4({ feedback }: { feedback: Feedback }) {
  const [copied, setCopied] = React.useState(false);
  const d = feedback.diagnosis;
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="d4-ag-sub">
      {d ? (
        <div className="d4-badges">
          <D4Badge tone={d.categoria === "motor" ? "danger" : "info"}>{CATEGORY_LABEL[d.categoria]}</D4Badge>
          <span className="d4-ag-hint">{CONFIDENCE_LABEL[d.confianca]}</span>
        </div>
      ) : null}
      <dl className="d4-ag-mark">
        <dt>Você marcou:</dt>
        <dd>{feedback.comment}</dd>
        {d ? (
          <>
            <dt>O que aconteceu:</dt>
            <dd>{d.resumo}</dd>
            <dt>Causa:</dt>
            <dd>{d.causa}</dd>
            {d.correcoes.length > 0 ? (
              <>
                <dt>O que corrigir:</dt>
                <dd>
                  <ul className="d4-ag-notes">
                    {d.correcoes.map((c, i) => (
                      <li key={i}>
                        <span className="d4-ag-strong">{c.onde}:</span> {c.oque}
                      </li>
                    ))}
                  </ul>
                </dd>
              </>
            ) : null}
            {d.pedidoParaDev ? (
              <>
                <dt>Pedido para o dev:</dt>
                <dd>{d.pedidoParaDev}</dd>
              </>
            ) : null}
          </>
        ) : null}
      </dl>
      {!d ? (
        <p className="d4-ag-err">Não foi possível gerar o diagnóstico{feedback.diagnosisError ? `: ${feedback.diagnosisError}` : "."}</p>
      ) : null}
      {d?.pedidoParaDev ? (
        <button type="button" className="d4-btn d4-ag-add" onClick={() => void copy(d.pedidoParaDev!)}>
          <IconCopy aria-hidden />
          {copied ? "Copiado" : "Copiar pedido"}
        </button>
      ) : null}
    </div>
  );
}
