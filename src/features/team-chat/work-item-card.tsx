"use client";

import { useState } from "react";
import { Calendar, CheckSquare, Link2, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { IconCalendarEvent, IconCheck, IconChecklist, IconLink, IconTrash, IconVideo } from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4";

import { ButtonGlass } from "@/components/crm/button-glass";
import { cn } from "@/lib/utils";

import {
  addWorkItemEntry,
  deleteWorkItemEntry,
  generateChecklistFromMeeting,
  updateTeamChatWorkItem,
  updateWorkItemEntry,
} from "./api";
import { RecordCard } from "./record-card";
import { TopicAssigneePicker } from "./topic-assignee";
import type { OpenCrmCard, WorkItem } from "./types";
import { WorkItemDeadlineField, WorkItemManageButtons } from "./work-item-dialogs";

const TYPE_LABEL: Record<WorkItem["type"], string> = {
  checklist: "Checklist",
  ata: "Ata",
  pauta: "Pauta",
  feedback: "Feedback",
  meeting: "Reunião",
};

function formatWhen(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isDueSoon(iso: string | null) {
  if (!iso) return false;
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return false;
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return due.getTime() <= endOfToday.getTime();
}

export function WorkItemCard({
  item,
  meId,
  onChange,
  onLinkRecord,
  onDeleted,
  onOpenRecord,
  variant,
}: {
  item: WorkItem;
  meId?: string;
  onChange?: (next: WorkItem) => void;
  onLinkRecord?: (item: WorkItem) => void;
  onDeleted?: (id: string) => void;
  onOpenRecord?: (card: OpenCrmCard) => void;
  /** Nova interface: cartão D4 (tile, selo, progresso, linhas). Mesmas chamadas da clássica. */
  variant?: "d4";
}) {
  const [adding, setAdding] = useState("");
  const [addingAssignee, setAddingAssignee] = useState<{ id: string | null; name: string | null }>({
    id: null,
    name: null,
  });
  const [addingDueAt, setAddingDueAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pct = item.total > 0 ? Math.round((item.done / item.total) * 100) : 0;
  const statusLabel =
    item.total === 0 ? "Sem itens" : item.done === item.total ? "Concluído" : "Em aberto";

  async function toggle(entryId: string, status: "open" | "done") {
    try {
      const next = await updateWorkItemEntry(item.id, entryId, {
        status: status === "done" ? "open" : "done",
      });
      onChange?.(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível atualizar.");
    }
  }

  async function addLine() {
    const text = adding.trim();
    if (!text) return;
    setBusy(true);
    try {
      const next = await addWorkItemEntry(item.id, {
        text,
        assigneeId: addingAssignee.id,
        dueAt: addingDueAt,
      });
      setAdding("");
      setAddingAssignee({ id: null, name: null });
      setAddingDueAt(null);
      onChange?.(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.");
    } finally {
      setBusy(false);
    }
  }

  async function setAssignee(entryId: string, assigneeId: string | null) {
    try {
      const next = await updateWorkItemEntry(item.id, entryId, { assigneeId });
      onChange?.(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível atribuir.");
    }
  }

  async function setDueAt(entryId: string, dueAt: string | null) {
    try {
      const next = await updateWorkItemEntry(item.id, entryId, { dueAt });
      onChange?.(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível definir o prazo.");
    }
  }

  async function removeEntry(entryId: string) {
    try {
      const next = await deleteWorkItemEntry(item.id, entryId);
      onChange?.(next);
      toast.success("Atividade excluída.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    }
  }

  async function fromMeeting() {
    setBusy(true);
    try {
      const next = await generateChecklistFromMeeting(item.id);
      toast.success("Checklist da ata criado.");
      onChange?.(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível gerar.");
    } finally {
      setBusy(false);
    }
  }

  const sortedEntries = [...item.entries].sort((a, b) => {
    if (!meId) return 0;
    return Number(b.assigneeId === meId) - Number(a.assigneeId === meId);
  });

  if (variant === "d4") {
    const tone = item.total > 0 && item.done === item.total ? "success" : item.total === 0 ? "neutral" : "info";
    return (
      <section className="d4-wi" aria-label={`${TYPE_LABEL[item.type]}: ${item.title}`}>
        <div className="d4-wi-h">
          <span className="d4-tile" aria-hidden="true">
            {item.type === "meeting" ? <IconCalendarEvent /> : <IconChecklist />}
          </span>
          <div className="d4-wi-id">
            <span className="d4-wi-k">
              {TYPE_LABEL[item.type]}
              {item.total > 0 ? ` · ${item.done} de ${item.total} concluídos` : ""}
            </span>
            <strong className="d4-wi-t">{item.title}</strong>
            <span className="d4-wi-meta">
              <D4Badge tone={tone}>{statusLabel}</D4Badge>
              {item.type === "meeting" ? (
                <span>
                  {formatWhen(item.startsAt) ?? "Sem horário"}
                  {item.endsAt ? ` – ${formatWhen(item.endsAt)}` : ""}
                </span>
              ) : null}
              {item.type === "meeting" && item.participantIds.length > 0 ? (
                <span>
                  {item.participantIds.length} participante{item.participantIds.length === 1 ? "" : "s"}
                </span>
              ) : null}
            </span>
          </div>
          <WorkItemManageButtons variant="d4" item={item} onUpdated={onChange} onDeleted={onDeleted} />
        </div>
        {item.callUrl ? (
          <a className="d4-btn d4-wi-call" href={item.callUrl} target="_blank" rel="noreferrer">
            <IconVideo aria-hidden />
            Entrar na chamada
          </a>
        ) : null}
        {item.total > 0 ? (
          <div className="d4-wi-bar" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <span style={{ width: `${pct}%` }} />
          </div>
        ) : null}
        {sortedEntries.length > 0 ? (
          <ul className="d4-wi-list">
            {sortedEntries.map((entry) => (
              <li key={entry.id} className="d4-wi-row" data-mine={meId && entry.assigneeId === meId ? "" : undefined} data-done={entry.status === "done" ? "" : undefined}>
                <button
                  type="button"
                  className="d4-wi-check"
                  aria-label={entry.status === "done" ? "Reabrir item" : "Concluir item"}
                  aria-pressed={entry.status === "done"}
                  onClick={() => void toggle(entry.id, entry.status)}
                >
                  {entry.status === "done" ? <IconCheck aria-hidden /> : null}
                </button>
                <div className="d4-wi-tx">
                  <p>{entry.text}</p>
                  <div className="d4-wi-due" data-late={entry.status !== "done" && isDueSoon(entry.dueAt) ? "" : undefined}>
                    <WorkItemDeadlineField variant="d4" compact value={entry.dueAt} onChange={(next) => void setDueAt(entry.id, next)} />
                  </div>
                </div>
                <TopicAssigneePicker
                  variant="d4"
                  assigneeId={entry.assigneeId}
                  assigneeName={entry.assigneeName}
                  onChange={(next) => void setAssignee(entry.id, next.id)}
                />
                <button type="button" className="d4-btn d4-wi-del" data-variant="icon" aria-label="Excluir atividade" onClick={() => void removeEntry(entry.id)}>
                  <IconTrash aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="d4-wi-add">
          <label className="d4-sr" htmlFor={`wi-add-${item.id}`}>
            Novo item
          </label>
          <input
            id={`wi-add-${item.id}`}
            className="d4-wi-input"
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void addLine();
              }
            }}
            placeholder="Novo item"
          />
          <WorkItemDeadlineField variant="d4" compact value={addingDueAt} onChange={setAddingDueAt} />
          <TopicAssigneePicker variant="d4" assigneeId={addingAssignee.id} assigneeName={addingAssignee.name} onChange={setAddingAssignee} />
          <button type="button" className="d4-btn d4-wi-addbtn" disabled={busy} onClick={() => void addLine()}>
            Adicionar
          </button>
        </div>
        {item.type === "meeting" ? (
          <button type="button" className="d4-btn d4-wi-link" disabled={busy} onClick={() => void fromMeeting()}>
            Gerar checklist da ata
          </button>
        ) : null}
        <div className="d4-wi-foot">
          {item.crmCard ? (
            <RecordCard card={item.crmCard} onOpen={onOpenRecord} variant="d4" />
          ) : (
            <button type="button" className="d4-btn d4-wi-link" onClick={() => onLinkRecord?.(item)}>
              <IconLink aria-hidden />
              {item.originLabel ?? "Vincular a um registro"}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="w-full max-w-[26rem] rounded-xl border border-border bg-card p-3 text-left">
      <div className="flex items-start gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          {item.type === "meeting" ? <Calendar className="size-4" /> : <CheckSquare className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {TYPE_LABEL[item.type]}
            {item.total > 0 ? ` · ${item.done} de ${item.total} concluídos` : ""}
          </p>
          <p className="truncate text-[14px] font-semibold text-foreground">{item.title}</p>
          <span className="mt-1 inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {statusLabel}
          </span>
          {item.type === "meeting" && (
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              {formatWhen(item.startsAt) ?? "Sem horário"}
              {item.endsAt ? ` – ${formatWhen(item.endsAt)}` : ""}
            </p>
          )}
        </div>
        <WorkItemManageButtons item={item} onUpdated={onChange} onDeleted={onDeleted} />
      </div>

      {item.callUrl && (
        <a
          href={item.callUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline"
        >
          <Video className="size-3.5" />
          Entrar na chamada
        </a>
      )}

      {item.total > 0 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
      )}

      {item.type === "meeting" && item.participantIds.length > 0 && (
        <p className="mt-2 text-[12px] text-muted-foreground">
          {item.participantIds.length} participante{item.participantIds.length === 1 ? "" : "s"}
        </p>
      )}

      <ul className="mt-3 space-y-1.5">
        {[...item.entries]
          .sort((a, b) => {
            if (!meId) return 0;
            return Number(b.assigneeId === meId) - Number(a.assigneeId === meId);
          })
          .map((entry) => (
          <li
            key={entry.id}
            className={cn(
              "flex items-start gap-2 rounded-lg px-1 py-0.5",
              meId && entry.assigneeId === meId && "bg-primary/8",
            )}
          >
            <button
              type="button"
              aria-label={entry.status === "done" ? "Reabrir item" : "Concluir item"}
              onClick={() => void toggle(entry.id, entry.status)}
              className={cn(
                "mt-0.5 grid size-4 shrink-0 place-items-center rounded border",
                entry.status === "done"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card",
              )}
            >
              {entry.status === "done" && <span className="text-[10px] leading-none">✓</span>}
            </button>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-[13px] leading-snug",
                  entry.status === "done" ? "text-muted-foreground line-through" : "text-foreground",
                )}
              >
                {entry.text}
              </p>
              <div
                className={cn(
                  "mt-1",
                  entry.status !== "done" && isDueSoon(entry.dueAt) && "[&_button]:text-destructive",
                )}
              >
                <WorkItemDeadlineField
                  compact
                  value={entry.dueAt}
                  onChange={(next) => void setDueAt(entry.id, next)}
                />
              </div>
            </div>
            <TopicAssigneePicker
              assigneeId={entry.assigneeId}
              assigneeName={entry.assigneeName}
              onChange={(next) => void setAssignee(entry.id, next.id)}
            />
            <button
              type="button"
              aria-label="Excluir atividade"
              onClick={() => void removeEntry(entry.id)}
              className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void addLine();
            }
          }}
          placeholder="Novo item"
          className="h-8 min-w-0 flex-1 rounded-xl border border-border bg-card px-2.5 text-[13px] outline-none"
        />
        <WorkItemDeadlineField compact value={addingDueAt} onChange={setAddingDueAt} />
        <TopicAssigneePicker
          assigneeId={addingAssignee.id}
          assigneeName={addingAssignee.name}
          onChange={setAddingAssignee}
        />
        <ButtonGlass type="button" variant="glass" disabled={busy} onClick={() => void addLine()}>
          Adicionar
        </ButtonGlass>
      </div>

      {item.type === "meeting" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void fromMeeting()}
          className="mt-2 text-[12px] font-semibold text-primary hover:underline disabled:opacity-50"
        >
          Gerar checklist da ata
        </button>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-2">
        {item.crmCard ? (
          <RecordCard card={item.crmCard} onOpen={onOpenRecord} />
        ) : (
          <button
            type="button"
            onClick={() => onLinkRecord?.(item)}
            className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground"
          >
            <Link2 className="size-3.5" />
            {item.originLabel ?? "Vincular a um registro"}
          </button>
        )}
      </div>
    </div>
  );
}

export async function linkWorkItemAnchor(
  itemId: string,
  anchor: { type: string; id: string } | null,
) {
  return updateTeamChatWorkItem(itemId, { anchor });
}
