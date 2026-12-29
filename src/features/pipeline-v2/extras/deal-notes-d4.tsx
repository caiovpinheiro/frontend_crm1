"use client";

/**
 * Aba Notas do negócio na nova interface (protótipo d4-b.js, `notesHtml`): "Nova nota interna" no
 * topo e um cartão por nota, com autor e hora. Só desenho: buscar e gravar são de `DealNotesTab`.
 *
 * Sem dado ainda, então visível e desligado: "Só eu vejo", "Editor completo", Fixar e Excluir.
 * A dica de mencionar com @ do protótipo não aparece: aqui a nota não tem menção.
 */
import { useId } from "react";
import { IconLock, IconMaximize, IconNote, IconPin, IconPinned, IconTrash } from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { formatCalendarDateD4 } from "@/components/crm/d4/format";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4State } from "@/components/crm/d4/d4-state";

/** "agora", "há 12 min", "há 2 h", "ontem às 16:05" e "02/12 às 16:05". Data inválida: vazio. */
export function noteTimeD4(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const min = Math.floor((now.getTime() - d.getTime()) / 60_000);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86_400_000);
  if (days === 0) return min < 1 ? "agora" : min < 60 ? `há ${min} min` : `há ${Math.floor(min / 60)} h`;
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${days === 1 ? "ontem" : formatCalendarDateD4(d, now)} às ${time}`;
}

const NEW_PENDING = "Dado pendente: a nota do negócio ainda não tem versão particular nem editor completo";
const ACT_PENDING = "Dado pendente: fixar e excluir nota do negócio ainda não estão ligados no CRM";

function NoteCard({
  who,
  time,
  content,
  pinned = false,
  actions = false,
  pendingBadge = false,
}: {
  who: string | null;
  time: string;
  content: string;
  pinned?: boolean;
  actions?: boolean;
  /** Um selo por tela: só na primeira nota. */
  pendingBadge?: boolean;
}) {
  return (
    <article data-d4-part="note" data-d4-pinned={pinned ? "" : undefined} className="d4-dnote">
      <header className="d4-dnote-h">
        {who ? <D4Avatar name={who} size="sm" srLabel={false} /> : null}
        <div className="d4-dnote-who">
          <strong>{who ?? "Autor não informado"}</strong>
          {time ? <span title={time}>{time}</span> : null}
        </div>
        {pinned ? (
          <D4Badge tone="warning" icon={<IconPinned aria-hidden />}>
            Fixada na conversa
          </D4Badge>
        ) : null}
      </header>
      <p data-d4-part="note-body" className="whitespace-pre-wrap">
        {content}
      </p>
      {actions ? (
        <div className="d4-dnote-acts">
          <button type="button" className="d4-btn" data-variant="ghost" disabled title={ACT_PENDING}>
            <IconPin aria-hidden />
            Fixar
          </button>
          <button type="button" className="d4-btn" data-variant="ghost" disabled title={ACT_PENDING}>
            <IconTrash aria-hidden />
            Excluir
          </button>
          {pendingBadge ? <D4PendingBadge title={ACT_PENDING} /> : null}
        </div>
      ) : null}
    </article>
  );
}

export function DealNotesD4({
  notes,
  dealId,
  dealTitle,
  pinnedNote,
  isLoading,
  isError,
  onRetry,
  draft,
  onDraftChange,
  onSubmit,
  saving,
}: {
  notes: { id: string; content: string; createdAt: string; dealId?: string | null; user: { name: string } | null }[];
  dealId?: string;
  /** A lista traz também notas do contato: "em <negócio>" só nas que são deste negócio. */
  dealTitle?: string | null;
  pinnedNote?: { content: string; senderName?: string | null; time?: string | null } | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  draft: string;
  onDraftChange: (value: string) => void;
  onSubmit: () => void;
  saving: boolean;
}) {
  const id = useId();
  return (
    <div className="d4-dnotes">
      <form
        data-d4-part="note-comp"
        className="d4-dnew"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <label htmlFor={id}>Nova nota interna</label>
        <textarea
          id={id}
          rows={3}
          value={draft}
          placeholder="Escreva uma nota para a equipe."
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSubmit();
            }
          }}
        />
        <div className="d4-dnew-foot">
          <label className="d4-dnew-check" title={NEW_PENDING}>
            <input type="checkbox" disabled />
            <IconLock aria-hidden />
            Só eu vejo
          </label>
          <button type="button" className="d4-btn" data-variant="ghost" disabled title={NEW_PENDING}>
            <IconMaximize aria-hidden />
            Editor completo
          </button>
          <D4PendingBadge title={NEW_PENDING} />
          <button type="submit" className="d4-btn d4-btn-primary" disabled={!draft.trim() || saving}>
            {saving ? "Salvando…" : "Salvar nota"}
          </button>
        </div>
      </form>
      {pinnedNote ? (
        <NoteCard who={pinnedNote.senderName ?? null} time={pinnedNote.time ?? ""} content={pinnedNote.content} pinned />
      ) : null}
      {isLoading ? (
        <D4State kind="loading" title="Carregando notas" />
      ) : isError ? (
        <D4State
          kind="error"
          title="Não foi possível carregar as notas"
          text="Confira a conexão e tente de novo."
          actions={
            <button type="button" className="d4-btn" onClick={onRetry}>
              Tentar de novo
            </button>
          }
        />
      ) : notes.length === 0 ? (
        <D4State
          icon={IconNote}
          title="Nenhuma nota neste negócio"
          text="Registre combinados e contexto para a equipe não depender da memória."
        />
      ) : (
        notes.map((n, i) => (
          <NoteCard
            key={n.id}
            who={n.user?.name ?? null}
            time={[noteTimeD4(n.createdAt), dealTitle && n.dealId && n.dealId === dealId ? `em ${dealTitle}` : ""]
              .filter(Boolean)
              .join(" · ")}
            content={n.content}
            actions
            pendingBadge={i === 0}
          />
        ))
      )}
    </div>
  );
}
