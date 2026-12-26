"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Bell, BellOff, CheckSquare, LogOut, Plus, Star, StickyNote, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import {
  IconBell,
  IconBellOff,
  IconCheck,
  IconChecklist,
  IconHash,
  IconLogout,
  IconNote,
  IconPlus,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconUsers,
  IconX,
} from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4";

import { cn } from "@/lib/utils";

import { addWorkItemEntry, createTeamChatWorkItem, deleteWorkItemEntry, updateWorkItemEntry } from "./api";
import { Avatar, GroupGlyph } from "./avatar";
import { isGroupRoom, presenceOf, toPerson } from "./helpers";
import { NotesPanel, NotesPanelD4 } from "./notes-panel";
import { TopicAssigneePicker } from "./topic-assignee";
import type { TeamChatNote, TeamChatRoom, WorkItem, WorkItemEntry } from "./types";
import {
  agendaKindLabel,
  isAgendaWorkItem,
  WorkItemDeadlineField,
  WorkItemManageButtons,
} from "./work-item-dialogs";

type DetailsTab = "activities" | "notes";

type FlatEntry = {
  workItemId: string;
  workItemTitle: string;
  entry: WorkItemEntry;
};

function pickActivityItem(items: WorkItem[]): WorkItem | null {
  return items.find((item) => item.type === "checklist" || item.type === "ata") ?? items[0] ?? null;
}

function isMine(row: FlatEntry, meId: string) {
  return Boolean(meId) && row.entry.assigneeId === meId;
}

/** Estado e chamadas da aba Atividades (os mesmos na clássica e na D4). */
function useActivityActions(roomId: string, items: WorkItem[], onChange: (item: WorkItem) => void) {
  const [draft, setDraft] = useState("");
  const [draftDueAt, setDraftDueAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo<FlatEntry[]>(() => {
    const out: FlatEntry[] = [];
    for (const item of items) {
      for (const entry of item.entries) {
        out.push({ workItemId: item.id, workItemTitle: item.title, entry });
      }
    }
    return out;
  }, [items]);

  const pending = rows.filter((row) => row.entry.status === "open");
  const done = rows.filter((row) => row.entry.status === "done");
  const total = rows.length;
  const finished = done.length;
  const pct = total > 0 ? Math.round((finished / total) * 100) : 0;

  async function assign(row: FlatEntry, assigneeId: string | null) {
    try {
      const next = await updateWorkItemEntry(row.workItemId, row.entry.id, { assigneeId });
      onChange(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível atribuir.");
    }
  }

  async function toggle(row: FlatEntry) {
    try {
      const next = await updateWorkItemEntry(row.workItemId, row.entry.id, {
        status: row.entry.status === "done" ? "open" : "done",
      });
      onChange(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível atualizar.");
    }
  }

  async function setDueAt(row: FlatEntry, dueAt: string | null) {
    try {
      const next = await updateWorkItemEntry(row.workItemId, row.entry.id, { dueAt });
      onChange(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível definir o prazo.");
    }
  }

  async function removeEntry(row: FlatEntry) {
    try {
      const next = await deleteWorkItemEntry(row.workItemId, row.entry.id);
      onChange(next);
      toast.success("Atividade excluída.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    }
  }

  async function addTopic() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      const target = pickActivityItem(items);
      if (target) {
        const next = await addWorkItemEntry(target.id, { text, dueAt: draftDueAt });
        onChange(next);
      } else {
        const created = await createTeamChatWorkItem({
          type: "checklist",
          title: "Atividades",
          originType: "room",
          originId: roomId,
          roomId,
          entries: [{ text, dueAt: draftDueAt }],
          postMessage: false,
        });
        onChange(created);
      }
      setDraft("");
      setDraftDueAt(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.");
    } finally {
      setBusy(false);
    }
  }

  return { draft, setDraft, draftDueAt, setDraftDueAt, busy, pending, done, total, finished, pct, assign, toggle, setDueAt, removeEntry, addTopic };
}

function ActivitiesPane({
  roomId,
  meId,
  items,
  onChange,
  onDeleted,
}: {
  roomId: string;
  meId: string;
  items: WorkItem[];
  onChange: (item: WorkItem) => void;
  onDeleted?: (id: string) => void;
}) {
  const {
    draft,
    setDraft,
    draftDueAt,
    setDraftDueAt,
    busy,
    pending,
    done,
    total,
    finished,
    pct,
    assign,
    toggle,
    setDueAt,
    removeEntry,
    addTopic,
  } = useActivityActions(roomId, items, onChange);
  const agendas = items.filter(isAgendaWorkItem);
  const checklists = items.filter((item) => !isAgendaWorkItem(item));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {agendas.length > 0 ? (
        <section className="border-b border-border px-4 py-3">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Agendas e atas
          </h3>
          <ul className="flex flex-col gap-1.5">
            {agendas.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded-lg border border-border bg-muted/60 px-2.5 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {agendaKindLabel(item)}
                  </p>
                  <p className="truncate text-[13px] font-semibold text-foreground">{item.title}</p>
                </div>
                <WorkItemManageButtons item={item} onUpdated={onChange} onDeleted={onDeleted} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {checklists.length > 0 ? (
        <section className="border-b border-border px-4 py-3">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Checklists
          </h3>
          <ul className="flex flex-col gap-1.5">
            {checklists.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded-lg border border-border bg-muted/60 px-2.5 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-foreground">{item.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {item.done} de {item.total} concluídos
                  </p>
                </div>
                <WorkItemManageButtons item={item} onUpdated={onChange} onDeleted={onDeleted} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="border-b border-border px-4 py-3">
        <div className="mb-2 flex items-center justify-between text-[12px] text-muted-foreground">
          <span>
            {finished} de {total} feitos
          </span>
          <span className="tabular-nums">{pct}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-success transition-[width]" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === "Enter") {
                e.preventDefault();
                void addTopic();
              }
            }}
            placeholder="Novo tópico"
            className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-muted px-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
          />
          <WorkItemDeadlineField compact value={draftDueAt} onChange={setDraftDueAt} />
          <button
            type="button"
            onClick={() => void addTopic()}
            disabled={!draft.trim() || busy}
            aria-label="Adicionar tópico"
            className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="chat-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <ActivitySection
          title="Pendente"
          empty="Nada pendente."
          rows={pending}
          meId={meId}
          onToggle={toggle}
          onAssign={assign}
          onDueChange={setDueAt}
          onDelete={removeEntry}
        />
        <ActivitySection
          title="Feito"
          empty="Nada concluído ainda."
          rows={done}
          meId={meId}
          onToggle={toggle}
          onAssign={assign}
          onDueChange={setDueAt}
          onDelete={removeEntry}
        />
      </div>
    </div>
  );
}

function ActivitySection({
  title,
  empty,
  rows,
  meId,
  onToggle,
  onAssign,
  onDueChange,
  onDelete,
}: {
  title: string;
  empty: string;
  rows: FlatEntry[];
  meId: string;
  onToggle: (row: FlatEntry) => void;
  onAssign: (row: FlatEntry, assigneeId: string | null) => void;
  onDueChange: (row: FlatEntry, dueAt: string | null) => void;
  onDelete: (row: FlatEntry) => void;
}) {
  const mine = rows.filter((row) => isMine(row, meId));
  const rest = rows.filter((row) => !isMine(row, meId));

  return (
    <section>
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
        <span className="ml-1.5 tabular-nums text-muted-foreground">({rows.length})</span>
      </h3>
      {rows.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">{empty}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {mine.length > 0 ? (
            <ActivityGroup
              label="Sua responsabilidade"
              rows={mine}
              highlight
              onToggle={onToggle}
              onAssign={onAssign}
              onDueChange={onDueChange}
              onDelete={onDelete}
            />
          ) : null}
          {rest.length > 0 ? (
            <ActivityGroup
              label={mine.length > 0 ? "Demais tópicos" : undefined}
              rows={rest}
              onToggle={onToggle}
              onAssign={onAssign}
              onDueChange={onDueChange}
              onDelete={onDelete}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}

function ActivityGroup({
  label,
  rows,
  highlight,
  onToggle,
  onAssign,
  onDueChange,
  onDelete,
}: {
  label?: string;
  rows: FlatEntry[];
  highlight?: boolean;
  onToggle: (row: FlatEntry) => void;
  onAssign: (row: FlatEntry, assigneeId: string | null) => void;
  onDueChange: (row: FlatEntry, dueAt: string | null) => void;
  onDelete: (row: FlatEntry) => void;
}) {
  return (
    <div>
      {label ? (
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
          <span className="ml-1 tabular-nums">({rows.length})</span>
        </p>
      ) : null}
      <ul className="flex flex-col gap-1.5">
        {rows.map((row) => {
          const done = row.entry.status === "done";
          return (
            <li key={row.entry.id}>
              <div
                className={cn(
                  "flex items-start gap-2 rounded-lg border px-2.5 py-2",
                  highlight
                    ? "border-primary/25 bg-primary/8"
                    : "border-border bg-muted/60",
                )}
              >
                <div className="min-w-0 flex-1">
                  <label className="flex cursor-pointer items-start gap-2">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => onToggle(row)}
                      className="mt-0.5 size-4 accent-[var(--color-success)]"
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-[13px] leading-snug text-foreground",
                          done && "text-muted-foreground line-through",
                        )}
                      >
                        {row.entry.text}
                      </span>
                      {row.workItemTitle ? (
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                          {row.workItemTitle}
                        </span>
                      ) : null}
                    </span>
                  </label>
                  <div className="mt-1 pl-6">
                    <WorkItemDeadlineField
                      compact
                      value={row.entry.dueAt}
                      onChange={(next) => onDueChange(row, next)}
                    />
                  </div>
                </div>
                <TopicAssigneePicker
                  assigneeId={row.entry.assigneeId}
                  assigneeName={row.entry.assigneeName}
                  onChange={(next) => onAssign(row, next.id)}
                />
                <button
                  type="button"
                  aria-label="Excluir atividade"
                  onClick={() => onDelete(row)}
                  className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function DetailsPanel({
  roomId,
  meId,
  room,
  notes,
  workItems,
  favorited,
  onAddNote,
  onToggleNotePin,
  onDeleteNote,
  onWorkItemChange,
  onWorkItemDeleted,
  onToggleFavorite,
  onToggleMute,
  onLeave,
  onDeleteGroup,
  onAddMembers,
  onClose,
  variant,
}: {
  /** Nova interface: painel D4 (sem <aside> próprio; quem envolve é o ChatAsideD4). */
  variant?: "d4";
  roomId: string;
  meId: string;
  room?: TeamChatRoom | null;
  notes: TeamChatNote[];
  workItems: WorkItem[];
  favorited?: boolean;
  onAddNote: (text: string) => void;
  onToggleNotePin: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onWorkItemChange: (item: WorkItem) => void;
  onWorkItemDeleted?: (id: string) => void;
  onToggleFavorite?: () => void;
  onToggleMute?: () => void;
  onLeave?: () => void;
  onDeleteGroup?: () => void;
  onAddMembers?: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<DetailsTab>("activities");
  const group = room ? isGroupRoom(room) : false;
  if (variant === "d4") {
    return (
      <DetailsPanelD4
        {...{ roomId, meId, room, notes, workItems, favorited, onAddNote, onToggleNotePin, onDeleteNote, onWorkItemChange, onWorkItemDeleted, onToggleFavorite, onToggleMute, onLeave, onDeleteGroup, onAddMembers, onClose }}
      />
    );
  }
  return (
    <aside className="flex h-full flex-col border-l border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Detalhes</h2>
          <p className="text-[11px] text-muted-foreground">Atividades da conversa e notas privadas</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes"
          className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </header>
      {room ? (
        <section className="border-b border-border px-4 py-4">
          <div className="flex flex-col items-center text-center">
            {group ? (
              <GroupGlyph seed={room.id} size={72} imageUrl={room.avatarUrl} name={room.name} />
            ) : room.peer ? (
              <Avatar person={toPerson(room.peer)} size="lg" showPresence />
            ) : null}
            <h3 className="mt-3 text-[15px] font-semibold text-foreground">
              {group ? `#${room.name}` : room.name}
            </h3>
            {room.topic ? (
              <p className="mt-1 text-[12px] text-muted-foreground">{room.topic}</p>
            ) : null}
            <p className="mt-1 text-[12px] text-muted-foreground">
              {group ? `${room.memberCount} membros` : "Conversa direta"}
            </p>
          </div>
          <div className="mt-3 flex justify-center gap-2">
            {onToggleFavorite ? (
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-label={favorited ? "Remover dos favoritos" : "Favoritar"}
                className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[12px] font-semibold text-foreground hover:bg-muted"
              >
                <Star className={cn("size-3.5", favorited && "fill-current text-primary")} />
                Favoritar
              </button>
            ) : null}
            {onToggleMute ? (
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={room.muted ? "Ativar som" : "Silenciar"}
                className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[12px] font-semibold text-foreground hover:bg-muted"
              >
                {room.muted ? <Bell className="size-3.5" /> : <BellOff className="size-3.5" />}
                {room.muted ? "Som" : "Silenciar"}
              </button>
            ) : null}
            {group && onAddMembers ? (
              <button
                type="button"
                onClick={onAddMembers}
                aria-label="Adicionar membro"
                className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[12px] font-semibold text-foreground hover:bg-muted"
              >
                <Users className="size-3.5" />
                Membros
              </button>
            ) : null}
          </div>
          {group ? (
            <ul className="mt-3 max-h-36 space-y-1 overflow-y-auto">
              {room.members.map((member) => (
                <li key={member.id} className="flex items-center gap-2 rounded-lg px-1 py-1">
                  <Avatar person={toPerson(member)} size="xs" showPresence />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{member.name}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {member.role === "admin" ? "Admin" : member.id === meId ? "Você" : "Membro"}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {group ? (
            <div className="mt-3 flex flex-col gap-1.5">
              {onLeave ? (
                <button
                  type="button"
                  onClick={onLeave}
                  className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] font-semibold text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="size-3.5" />
                  Sair do grupo
                </button>
              ) : null}
              {onDeleteGroup ? (
                <button
                  type="button"
                  onClick={onDeleteGroup}
                  className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] font-semibold text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-3.5" />
                  Apagar grupo
                </button>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
      <div role="tablist" aria-label="Painel da conversa" className="flex gap-1 border-b border-border px-3 py-2">
        <TabButton
          active={tab === "activities"}
          icon={<CheckSquare className="h-3.5 w-3.5" />}
          onClick={() => setTab("activities")}
        >
          Atividades
        </TabButton>
        <TabButton
          active={tab === "notes"}
          icon={<StickyNote className="h-3.5 w-3.5" />}
          onClick={() => setTab("notes")}
        >
          Notas
        </TabButton>
      </div>
      {tab === "activities" ? (
        <ActivitiesPane
          roomId={roomId}
          meId={meId}
          items={workItems}
          onChange={onWorkItemChange}
          onDeleted={onWorkItemDeleted}
        />
      ) : (
        <NotesPanel
          notes={notes}
          embedded
          onAdd={onAddNote}
          onTogglePin={onToggleNotePin}
          onDelete={onDeleteNote}
          onClose={onClose}
        />
      )}
    </aside>
  );
}

function TabButton({
  active,
  icon,
  onClick,
  children,
}: {
  active: boolean;
  icon: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/* ═══ Nova interface (D4): Detalhes no painel lateral (.aside do protótipo), mesmas chamadas ═══ */

function ActivitiesPaneD4({
  roomId,
  meId,
  items,
  onChange,
  onDeleted,
}: {
  roomId: string;
  meId: string;
  items: WorkItem[];
  onChange: (item: WorkItem) => void;
  onDeleted?: (id: string) => void;
}) {
  const a = useActivityActions(roomId, items, onChange);
  const agendas = items.filter(isAgendaWorkItem);
  const checklists = items.filter((item) => !isAgendaWorkItem(item));
  const groupRows = (rows: FlatEntry[], title: string, empty: string) => {
    const mine = rows.filter((row) => isMine(row, meId));
    const rest = rows.filter((row) => !isMine(row, meId));
    return (
      <section className="d4-dp-blk">
        <h3 className="d4-dp-h">
          {title} <span className="d4-dp-n">({rows.length})</span>
        </h3>
        {rows.length === 0 ? (
          <p className="d4-dp-none">{empty}</p>
        ) : (
          <>
            {mine.length > 0 ? <ActivityListD4 label={`Sua responsabilidade (${mine.length})`} rows={mine} mine a={a} /> : null}
            {rest.length > 0 ? <ActivityListD4 label={mine.length > 0 ? `Demais tópicos (${rest.length})` : undefined} rows={rest} a={a} /> : null}
          </>
        )}
      </section>
    );
  };
  return (
    <div className="d4-dp-pane">
      {agendas.length > 0 ? (
        <section className="d4-dp-blk">
          <h3 className="d4-dp-h">Agendas e atas</h3>
          <ul className="d4-dp-items">
            {agendas.map((item) => (
              <li key={item.id} className="d4-dp-item">
                <span className="d4-dp-item-tx">
                  <span>{agendaKindLabel(item)}</span>
                  <strong>{item.title}</strong>
                </span>
                <WorkItemManageButtons variant="d4" item={item} onUpdated={onChange} onDeleted={onDeleted} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {checklists.length > 0 ? (
        <section className="d4-dp-blk">
          <h3 className="d4-dp-h">Checklists</h3>
          <ul className="d4-dp-items">
            {checklists.map((item) => (
              <li key={item.id} className="d4-dp-item">
                <span className="d4-dp-item-tx">
                  <strong>{item.title}</strong>
                  <span>
                    {item.done} de {item.total} concluídos
                  </span>
                </span>
                <WorkItemManageButtons variant="d4" item={item} onUpdated={onChange} onDeleted={onDeleted} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="d4-dp-blk">
        <div className="d4-dp-prog">
          <span>
            {a.finished} de {a.total} feitos
          </span>
          <span>{a.pct}%</span>
        </div>
        <div className="d4-wi-bar" role="progressbar" aria-label="Atividades feitas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={a.pct}>
          <span style={{ width: `${a.pct}%` }} />
        </div>
        <div className="d4-wi-add">
          <label className="d4-sr" htmlFor={`dp-add-${roomId}`}>
            Novo tópico
          </label>
          <input
            id={`dp-add-${roomId}`}
            className="d4-wi-input"
            value={a.draft}
            onChange={(e) => a.setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === "Enter") {
                e.preventDefault();
                void a.addTopic();
              }
            }}
            placeholder="Novo tópico"
          />
          <WorkItemDeadlineField variant="d4" compact value={a.draftDueAt} onChange={a.setDraftDueAt} />
          <button type="button" className="d4-btn d4-dp-addbtn" data-variant="icon" onClick={() => void a.addTopic()} disabled={!a.draft.trim() || a.busy} aria-label="Adicionar tópico">
            <IconPlus aria-hidden />
          </button>
        </div>
      </section>
      {groupRows(a.pending, "Pendente", "Nada pendente.")}
      {groupRows(a.done, "Feito", "Nada concluído ainda.")}
    </div>
  );
}

function ActivityListD4({ label, rows, mine, a }: { label?: string; rows: FlatEntry[]; mine?: boolean; a: ReturnType<typeof useActivityActions> }) {
  return (
    <div className="d4-dp-group">
      {label ? <p className="d4-dp-sub">{label}</p> : null}
      <ul className="d4-wi-list">
        {rows.map((row) => {
          const done = row.entry.status === "done";
          return (
            <li key={row.entry.id} className="d4-wi-row" data-mine={mine ? "" : undefined} data-done={done ? "" : undefined}>
              <button type="button" className="d4-wi-check" aria-label={done ? `Reabrir: ${row.entry.text}` : `Concluir: ${row.entry.text}`} aria-pressed={done} onClick={() => void a.toggle(row)}>
                {done ? <IconCheck aria-hidden /> : null}
              </button>
              <div className="d4-wi-tx">
                <p>{row.entry.text}</p>
                {row.workItemTitle ? <span className="d4-dp-of">{row.workItemTitle}</span> : null}
                <div className="d4-wi-due">
                  <WorkItemDeadlineField variant="d4" compact value={row.entry.dueAt} onChange={(next) => void a.setDueAt(row, next)} />
                </div>
              </div>
              <TopicAssigneePicker variant="d4" assigneeId={row.entry.assigneeId} assigneeName={row.entry.assigneeName} onChange={(next) => void a.assign(row, next.id)} />
              <button type="button" className="d4-btn d4-wi-del" data-variant="icon" aria-label="Excluir atividade" onClick={() => void a.removeEntry(row)}>
                <IconTrash aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DetailsPanelD4(props: Parameters<typeof DetailsPanel>[0]) {
  const { roomId, meId, room, notes, workItems, favorited, onAddNote, onToggleNotePin, onDeleteNote, onWorkItemChange, onWorkItemDeleted, onToggleFavorite, onToggleMute, onLeave, onDeleteGroup, onAddMembers, onClose } = props;
  const [tab, setTab] = useState<DetailsTab>("activities");
  const group = room ? isGroupRoom(room) : false;
  const presence = room?.peer ? presenceOf(room.peer) : undefined;
  return (
    <div className="d4-dp">
      <div className="d4-dp-head">
        <div>
          <h2>Detalhes</h2>
          <p>Atividades da conversa e notas privadas</p>
        </div>
        <button type="button" className="d4-btn d4-dp-x" data-variant="icon" onClick={onClose} aria-label="Fechar detalhes">
          <IconX aria-hidden />
        </button>
      </div>
      <div className="d4-dp-scroll">
        {room ? (
          <section className="d4-dp-blk d4-dp-id">
            {group ? (
              <span className="d4-tile" data-size="56" aria-hidden="true">
                <IconHash />
              </span>
            ) : room.peer ? (
              <D4Avatar name={room.peer.name} seed={room.peer.id} imageUrl={room.peer.avatarUrl ?? undefined} size="lg" presence={presence} srLabel={false} />
            ) : null}
            <h3>{group ? `#${room.name}` : room.name}</h3>
            {room.topic ? <p>{room.topic}</p> : null}
            <p>{group ? `${room.memberCount} membros` : "Conversa direta"}</p>
            <div className="d4-dp-acts">
              {onToggleFavorite ? (
                <button type="button" className="d4-btn d4-dp-chip" aria-pressed={Boolean(favorited)} onClick={onToggleFavorite}>
                  {favorited ? <IconStarFilled aria-hidden /> : <IconStar aria-hidden />}
                  Favoritar
                </button>
              ) : null}
              {onToggleMute ? (
                <button type="button" className="d4-btn d4-dp-chip" onClick={onToggleMute}>
                  {room.muted ? <IconBell aria-hidden /> : <IconBellOff aria-hidden />}
                  {room.muted ? "Ativar som" : "Silenciar"}
                </button>
              ) : null}
              {group && onAddMembers ? (
                <button type="button" className="d4-btn d4-dp-chip" onClick={onAddMembers}>
                  <IconUsers aria-hidden />
                  Membros
                </button>
              ) : null}
            </div>
          </section>
        ) : null}
        {room && group ? (
          <section className="d4-dp-blk">
            <h3 className="d4-dp-h">
              Membros <span className="d4-dp-n">({room.members.length})</span>
            </h3>
            <ul className="d4-dp-mems">
              {room.members.map((member) => (
                <li key={member.id}>
                  <D4Avatar name={member.name} seed={member.id} imageUrl={member.avatarUrl ?? undefined} size="sm" presence={presenceOf(member)} srLabel={false} />
                  <span>{member.name}</span>
                  <span className="d4-dp-role">{member.role === "admin" ? "Admin" : member.id === meId ? "Você" : "Membro"}</span>
                </li>
              ))}
            </ul>
            {onLeave || onDeleteGroup ? (
              <div className="d4-dp-danger">
                {onLeave ? (
                  <button type="button" className="d4-btn d4-dp-del" onClick={onLeave}>
                    <IconLogout aria-hidden />
                    Sair do grupo
                  </button>
                ) : null}
                {onDeleteGroup ? (
                  <button type="button" className="d4-btn d4-dp-del" onClick={onDeleteGroup}>
                    <IconTrash aria-hidden />
                    Apagar grupo
                  </button>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}
        <div role="tablist" aria-label="Painel da conversa" className="d4-dp-tabs">
          <button type="button" role="tab" id="d4-dp-tab-a" aria-controls="d4-dp-panel" aria-selected={tab === "activities"} className="d4-dp-tab" onClick={() => setTab("activities")}>
            <IconChecklist aria-hidden />
            Atividades
          </button>
          <button type="button" role="tab" id="d4-dp-tab-n" aria-controls="d4-dp-panel" aria-selected={tab === "notes"} className="d4-dp-tab" onClick={() => setTab("notes")}>
            <IconNote aria-hidden />
            Notas
          </button>
        </div>
        <div role="tabpanel" id="d4-dp-panel" aria-labelledby={tab === "activities" ? "d4-dp-tab-a" : "d4-dp-tab-n"}>
          {tab === "activities" ? (
            <ActivitiesPaneD4 roomId={roomId} meId={meId} items={workItems} onChange={onWorkItemChange} onDeleted={onWorkItemDeleted} />
          ) : (
            <NotesPanelD4 notes={notes} onAdd={onAddNote} onTogglePin={onToggleNotePin} onDelete={onDeleteNote} />
          )}
        </div>
      </div>
    </div>
  );
}
