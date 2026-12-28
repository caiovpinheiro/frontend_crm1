"use client";

import * as React from "react";
import {
  IconCalendar as Calendar,
  IconCircleCheck as CheckCircle2,
  IconCircle as Circle,
  IconMail as Mail,
  IconMessageCircle as MessageCircle,
  IconNotes,
  IconPlayerPlay,
  IconPhoneCall as PhoneCall,
  IconPlus as Plus,
  IconTrash as Trash2,
  IconUsers as Users,
  IconLoader2 as Loader2,
} from "@tabler/icons-react";
import type { Icon as LucideIcon } from "@tabler/icons-react";
import { toast } from "sonner";

import { ActivityComposer } from "@/components/crm/activities/activity-composer";
import { ActivityDetailDialog } from "@/components/crm/activities/activity-detail-dialog";
import { TooltipHost } from "@/components/ui/tooltip";
import { cn, formatDateTime } from "@/lib/utils";
import type { Activity } from "@/lib/activities-data";
import {
  useActivities,
  useCreateActivity,
  useDeleteActivity,
  useUpdateActivity,
} from "@/features/directory-v2/hooks";
import {
  activityKindToType,
  dtoToActivity,
  localDateTimeToIso,
} from "@/features/directory-v2/activity-adapter";
import type { ActivityListItemDto } from "@/features/directory-v2/api";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import { ACTIVITY_TYPES } from "../shared";
import { ActivitiesListD4 } from "./activities-d4";

const TYPE_VISUAL: Record<
  string,
  { Icon: LucideIcon; bg: string; ring: string; fg: string }
> = {
  CALL: { Icon: PhoneCall, bg: "bg-[var(--color-cyan-soft)]", ring: "ring-[var(--color-cyan)]/70", fg: "text-[var(--color-cyan)]" },
  EMAIL: { Icon: Mail, bg: "bg-[var(--color-success-bg)]", ring: "ring-[var(--color-success)]/70", fg: "text-[var(--color-success-text)]" },
  MEETING: { Icon: Users, bg: "bg-[var(--color-lavender-soft)]", ring: "ring-[var(--color-lavender)]/70", fg: "text-[var(--color-lavender)]" },
  TASK: { Icon: CheckCircle2, bg: "bg-[var(--color-primary)]/8", ring: "ring-[var(--color-primary)]/70", fg: "text-[var(--color-primary)]" },
  NOTE: { Icon: MessageCircle, bg: "bg-[var(--color-bg-subtle)]", ring: "ring-[var(--color-border-soft)]", fg: "text-[var(--color-ink-soft)]" },
  WHATSAPP: { Icon: MessageCircle, bg: "bg-[var(--color-success-soft)]", ring: "ring-[var(--color-success)]/70", fg: "text-[var(--color-success-text)]" },
  OTHER: { Icon: Calendar, bg: "bg-[var(--color-warn-bg)]", ring: "ring-[var(--color-warn)]/70", fg: "text-[var(--color-warn)]" },
};

type ActivitiesPanelProps = {
  dealId: string;
  contactId?: string | null;
  contactName?: string | null;
  dealTitle?: string | null;
  onCreated?: () => void;
  /** @deprecated Ignorado — a lista vem de `useActivities({ dealId })`. */
  activities?: unknown;
};

/**
 * Criar tarefa do negócio: a mesma chamada da aba Tarefas (composer → POST /api/activities).
 * A ficha da nova interface (Nova tarefa / Agendar ação) usa este mesmo caminho.
 */
export function useCreateDealTask({
  dealId,
  contactId = null,
  onCreated,
}: {
  dealId: string;
  contactId?: string | null;
  onCreated?: () => void;
}) {
  const createMutation = useCreateActivity();
  const handleCreate = (a: Activity) => {
    createMutation.mutate(
      {
        type: activityKindToType(a.kind),
        title: a.title,
        description: a.notes ?? null,
        scheduledAt: localDateTimeToIso(a.start),
        completed: false,
        contactId: a.contactId ?? contactId ?? null,
        dealId: a.dealId ?? dealId,
        userId: a.assigneeType === "department" ? null : a.assigneeUserId ?? undefined,
        departmentId: a.assigneeType === "department" ? a.departmentId ?? null : null,
        visibleToAll: a.assigneeType === "all",
        companyId: a.companyId ?? null,
      },
      {
        onSuccess: () => {
          toast.success("Tarefa criada");
          onCreated?.();
        },
        onError: (err) => toast.error(err.message || "Falha ao criar tarefa"),
      },
    );
  };
  return { handleCreate, pending: createMutation.isPending };
}

/** Concluir tarefa: a mesma chamada do botão Concluir da aba Tarefas. */
export function useCompleteDealTask(shared?: ReturnType<typeof useUpdateActivity>) {
  const own = useUpdateActivity();
  const updateMutation = shared ?? own;
  return (dto: Pick<ActivityListItemDto, "id">) => {
    updateMutation.mutate(
      {
        id: dto.id,
        payload: { completed: true, completedAt: new Date().toISOString() },
      },
      {
        onSuccess: () => toast.success("Tarefa concluída."),
        onError: (err) => toast.error(err.message || "Não foi possível concluir a tarefa."),
      },
    );
  };
}

export function ActivitiesPanel({
  dealId,
  contactId = null,
  contactName = null,
  dealTitle = null,
  onCreated,
}: ActivitiesPanelProps) {
  const d4 = useUiD4Active();
  const [composerOpen, setComposerOpen] = React.useState(false);
  const [detailActivity, setDetailActivity] = React.useState<Activity | null>(null);

  const activitiesQuery = useActivities({
    dealId,
    perPage: 100,
    enabled: Boolean(dealId),
  });
  const activities = activitiesQuery.data?.items ?? [];
  const isLoading = activitiesQuery.isLoading;

  const { handleCreate } = useCreateDealTask({ dealId, contactId, onCreated });
  const updateMutation = useUpdateActivity();
  const deleteMutation = useDeleteActivity();

  const handleToggle = (dto: ActivityListItemDto) => {
    const next = !dto.completed;
    updateMutation.mutate({
      id: dto.id,
      payload: {
        completed: next,
        completedAt: next ? new Date().toISOString() : null,
      },
    });
  };

  const handleStart = (dto: ActivityListItemDto) => {
    updateMutation.mutate(
      { id: dto.id, payload: { inProgress: true } },
      {
        onSuccess: () => toast.success("Você está executando esta tarefa."),
        onError: (err) => {
          void activitiesQuery.refetch();
          toast.error(err.message || "Não foi possível executar a tarefa.");
        },
      },
    );
  };

  const handleComplete = useCompleteDealTask(updateMutation);

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => onCreated?.(),
    });
  };

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", !d4 && "bg-[var(--color-chat-bg)]")}>
      {d4 ? (
        <ActivitiesListD4
          activities={activities}
          isLoading={isLoading}
          isError={activitiesQuery.isError}
          onRetry={() => void activitiesQuery.refetch()}
          onCreate={() => setComposerOpen(true)}
          onToggle={handleToggle}
          onStart={handleStart}
          onComplete={handleComplete}
          onDelete={handleDelete}
          onOpenDetails={(a) => setDetailActivity(dtoToActivity(a))}
          togglePending={updateMutation.isPending}
          deletePending={deleteMutation.isPending}
        />
      ) : (
      <div className="scrollbar-thin flex-1 overflow-y-auto p-4 sm:p-6">
        <div
          className={cn(
            "mb-5 rounded-2xl border border-border bg-card/90 p-4 backdrop-blur-md",
            "shadow-[var(--shadow-sm)]",
          )}
        >
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl border border-dashed border-border",
              "bg-[var(--color-bg-subtle)]/60 px-3.5 py-3 text-left text-[13px]",
              "tracking-tight text-[var(--text-muted)] transition-colors",
              "hover:border-[var(--color-primary)]/40 hover:bg-[var(--color-bg-card)] hover:text-[var(--text-primary)]",
            )}
          >
            <Plus className="size-4 text-primary" strokeWidth={2.4} />
            <span className="font-semibold">Nova tarefa</span>
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-6 animate-spin text-[var(--color-ink-muted)]" />
          </div>
        ) : activities.length === 0 ? (
          <p className="py-12 text-center text-[13px] tracking-tight text-[var(--color-ink-muted)]">
            Nenhuma tarefa registrada.
          </p>
        ) : (
          <ActivityTimeline
            activities={activities}
            onToggle={handleToggle}
            onStart={handleStart}
            onComplete={handleComplete}
            onDelete={handleDelete}
            onOpenDetails={(a) => setDetailActivity(dtoToActivity(a))}
            togglePending={updateMutation.isPending}
            deletePending={deleteMutation.isPending}
          />
        )}
      </div>
      )}

      <ActivityComposer
        open={composerOpen}
        onOpenChange={setComposerOpen}
        defaultDate={new Date()}
        onCreate={handleCreate}
        presetContactId={contactId}
        presetContactName={contactName}
        presetDealId={dealId}
        presetDealTitle={dealTitle}
        availableDeals={
          dealId
            ? [{ id: dealId, title: dealTitle || "Negócio atual" }]
            : undefined
        }
        lockContact={Boolean(contactId)}
      />

      <ActivityDetailDialog
        open={Boolean(detailActivity)}
        onOpenChange={(next) => {
          if (!next) setDetailActivity(null);
        }}
        activityId={detailActivity?.id ?? null}
        activity={detailActivity}
      />
    </div>
  );
}

/** Concluída ganha do atraso; atraso ganha de quem está executando. */
function taskVisualTone(a: {
  completed: boolean;
  scheduledAt?: string | null;
  startedBy?: { name: string } | null;
}): "done" | "late" | "running" | "open" {
  if (a.completed) return "done";
  const due = a.scheduledAt ? Date.parse(a.scheduledAt) : NaN;
  if (Number.isFinite(due) && due < Date.now()) return "late";
  if (a.startedBy) return "running";
  return "open";
}

function personInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return letters || "?";
}

function ActivityTimeline({
  activities,
  onToggle,
  onStart,
  onComplete,
  onDelete,
  onOpenDetails,
  togglePending,
  deletePending,
}: {
  activities: ActivityListItemDto[];
  onToggle: (a: ActivityListItemDto) => void;
  onStart: (a: ActivityListItemDto) => void;
  onComplete: (a: ActivityListItemDto) => void;
  onDelete: (id: string) => void;
  onOpenDetails: (a: ActivityListItemDto) => void;
  togglePending: boolean;
  deletePending: boolean;
}) {
  return (
    <div className="relative pl-12">
      <svg
        className="pointer-events-none absolute left-[18px] top-3 h-[calc(100%-1.5rem)] w-3"
        preserveAspectRatio="none"
        viewBox="0 0 12 100"
        aria-hidden
      >
        <path
          d="M6 0 C 0 25, 12 50, 6 75 S 0 100, 6 100"
          fill="none"
          stroke="rgb(226 232 240)"
          strokeWidth="1.5"
          strokeDasharray="2 4"
          strokeLinecap="round"
        />
      </svg>

      <ul className="relative space-y-3">
        {activities.map((a) => {
          const visual = TYPE_VISUAL[a.type] ?? TYPE_VISUAL.OTHER;
          const Icon = visual.Icon;
          const assigneeLabel =
            a.department?.name ?? a.user?.name ?? "Sem responsável";
          const tone = taskVisualTone(a);
          return (
            <li key={a.id} className="group relative">
              <button
                type="button"
                onClick={() => onToggle(a)}
                disabled={togglePending}
                aria-label={a.completed ? "Marcar como pendente" : "Concluir"}
                className={cn(
                  "absolute -left-12 top-2 inline-flex size-9 items-center justify-center rounded-full ring-1 transition-transform active:scale-95",
                  tone === "done" &&
                    "bg-[var(--color-success-bg)] text-[var(--color-success-text)] ring-[var(--color-success)]/50",
                  tone === "late" &&
                    "bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] ring-[var(--color-danger)]/50",
                  tone === "running" &&
                    "bg-[var(--color-warn-bg)] text-[var(--color-warn-text)] ring-[var(--color-warn)]/50",
                  tone === "open" && cn(visual.bg, visual.ring, visual.fg),
                )}
              >
                {a.completed ? (
                  <CheckCircle2 className="size-4" strokeWidth={2.4} />
                ) : (
                  <Icon className="size-4" strokeWidth={2.2} />
                )}
              </button>

              <div
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetails(a)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenDetails(a);
                  }
                }}
                className={cn(
                  "cursor-pointer rounded-2xl border p-3.5",
                  "shadow-[var(--shadow-sm)] lumen-transition hover:shadow-[var(--shadow-md)]",
                  tone === "done" && "border-[var(--color-success)]/40 bg-[var(--color-success-bg)]",
                  tone === "late" && "border-[var(--color-danger)]/45 bg-[var(--color-danger-bg)]",
                  tone === "running" && "border-[var(--color-warn-border)] bg-[var(--color-warn-bg)]",
                  tone === "open" && "border-border bg-card",
                )}
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-1.5 py-0.5",
                          "text-[10px] font-semibold uppercase tracking-widest",
                          visual.bg,
                          visual.fg,
                        )}
                      >
                        {ACTIVITY_TYPES.find((t) => t.value === a.type)?.label ?? a.type}
                      </span>
                      {tone === "done" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--color-success-text)]">
                          <CheckCircle2 className="size-3" /> Concluida
                        </span>
                      ) : tone === "late" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--color-danger-text)]">
                          Atrasada
                        </span>
                      ) : (
                        <Circle className="size-3 text-[var(--text-faint)]" />
                      )}
                    </div>
                    <p
                      className={cn(
                        "mt-1 text-[14px] font-bold tracking-tight text-[var(--text-primary)]",
                        a.completed && "line-through decoration-[var(--color-border-strong)]",
                      )}
                    >
                      {a.title}
                    </p>
                    {a.description ? (
                      <p className="mt-0.5 line-clamp-2 text-[12px] tracking-tight text-[var(--text-muted)]">
                        {a.description}
                      </p>
                    ) : null}
                    <p className="mt-1.5 text-[11px] tracking-tight text-[var(--color-ink-muted)]">
                      {assigneeLabel} · {formatDateTime(a.scheduledAt ?? a.createdAt)}
                    </p>
                    {a.startedBy && !a.completed ? (
                      <div className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--color-warn-border)] bg-[var(--color-warn-bg)] px-2.5 py-2">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-warn)] text-[11px] font-bold text-white">
                          {personInitials(a.startedBy.name)}
                        </span>
                        <span className="min-w-0 text-[13px] font-semibold text-[var(--text-primary)]">
                          {a.startedBy.name} está executando
                        </span>
                      </div>
                    ) : null}
                    {a.completed && (a.startedBy || a.completedBy) ? (
                      <div className="mt-2 space-y-0.5 rounded-xl bg-[var(--color-success-bg)] px-2.5 py-2 text-[12px] text-[var(--text-primary)]">
                        {a.startedBy ? (
                          <p>
                            <span className="text-[var(--text-muted)]">Executou </span>
                            <span className="font-semibold">{a.startedBy.name}</span>
                          </p>
                        ) : null}
                        {a.completedBy ? (
                          <p>
                            <span className="text-[var(--text-muted)]">Concluiu </span>
                            <span className="font-semibold">{a.completedBy.name}</span>
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                    {!a.completed ? (
                      <div
                        className="mt-2 flex flex-wrap gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        {!a.startedBy ? (
                          <button
                            type="button"
                            disabled={togglePending}
                            onClick={() => onStart(a)}
                            className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--color-bg-subtle)] disabled:opacity-50"
                          >
                            <IconPlayerPlay className="size-3" />
                            Executar
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={togglePending}
                          onClick={() => onComplete(a)}
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary)] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          <CheckCircle2 className="size-3" />
                          Concluir
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <div
                    className="flex shrink-0 flex-col gap-1"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <TooltipHost label="Detalhes e notas" side="left">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(a)}
                        aria-label="Detalhes e notas"
                        className={cn(
                          "rounded-full p-1 text-[var(--color-ink-muted)]",
                          "transition-all hover:bg-[var(--color-primary)]/10 hover:text-[var(--color-primary)]",
                          "opacity-0 group-hover:opacity-100",
                        )}
                      >
                        <IconNotes className="size-3.5" strokeWidth={2} />
                      </button>
                    </TooltipHost>
                    <TooltipHost label="Excluir" side="left">
                      <button
                        type="button"
                        onClick={() => onDelete(a.id)}
                        disabled={deletePending}
                        aria-label="Excluir"
                        className={cn(
                          "rounded-full p-1 text-[var(--color-ink-muted)] opacity-0",
                          "transition-all hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger)]",
                          "group-hover:opacity-100",
                        )}
                      >
                        <Trash2 className="size-3.5" strokeWidth={2} />
                      </button>
                    </TooltipHost>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
