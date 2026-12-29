"use client";

/**
 * Aba Tarefas da conversa e do negócio na nova interface (protótipo d4-b.js, `flTabBody` "tasks"):
 * uma linha por tarefa com ícone do tipo, hora · responsável e situação. Só desenho: buscar,
 * criar, executar, concluir e excluir são os de `ActivitiesPanel`. Sem botão dentro de botão:
 * o título é o botão que abre os detalhes e a área dele cobre a linha; o ícone conclui e reabre.
 */
import {
  IconAlertTriangle,
  IconCheck,
  IconDots,
  IconListCheck,
  IconNotes,
  IconPlayerPlay,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";

import { typeOf } from "@/app/(app)/activities/tasks-d4-meta";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { formatCalendarDateD4 } from "@/components/crm/d4/format";
import { D4Menu, type D4MenuItem } from "@/components/crm/d4/d4-menu";
import { D4State } from "@/components/crm/d4/d4-state";
import { dtoToActivity } from "@/features/directory-v2/activity-adapter";
import type { ActivityListItemDto } from "@/features/directory-v2/api";

/** "09:00" hoje, "amanhã 10:00", "ontem 18:00" e "02/12 10:00" nos outros dias. */
export function taskWhenD4(iso: string | null, now = new Date()): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86_400_000);
  if (diff === 0) return time;
  if (diff === 1) return `amanhã ${time}`;
  if (diff === -1) return `ontem ${time}`;
  return `${formatCalendarDateD4(d, now)} ${time}`;
}

function isLateD4(a: ActivityListItemDto, now = Date.now()): boolean {
  const due = a.scheduledAt ? Date.parse(a.scheduledAt) : NaN;
  return !a.completed && Number.isFinite(due) && due < now;
}

export function ActivitiesListD4({
  activities,
  isLoading,
  isError,
  onRetry,
  onCreate,
  onToggle,
  onStart,
  onComplete,
  onDelete,
  onOpenDetails,
  togglePending,
  deletePending,
}: {
  activities: ActivityListItemDto[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onCreate: () => void;
  onToggle: (a: ActivityListItemDto) => void;
  onStart: (a: ActivityListItemDto) => void;
  onComplete: (a: ActivityListItemDto) => void;
  onDelete: (id: string) => void;
  onOpenDetails: (a: ActivityListItemDto) => void;
  togglePending: boolean;
  deletePending: boolean;
}) {
  const newButton = (
    <button type="button" className="d4-btn d4-dtab-new" aria-haspopup="dialog" onClick={onCreate}>
      <IconPlus aria-hidden />
      Nova tarefa
    </button>
  );
  if (isLoading) return <D4State kind="loading" title="Carregando tarefas" />;
  if (isError) {
    return (
      <D4State
        kind="error"
        title="Não foi possível carregar as tarefas"
        text="Confira a conexão e tente de novo."
        actions={
          <button type="button" className="d4-btn" onClick={onRetry}>
            Tentar de novo
          </button>
        }
      />
    );
  }
  if (activities.length === 0) {
    return (
      <D4State
        icon={IconListCheck}
        title="Nenhuma tarefa neste negócio"
        text="Crie uma tarefa para não perder o próximo passo."
        actions={newButton}
      />
    );
  }
  return (
    <div className="d4-dtab">
      <div className="d4-dtab-bar">{newButton}</div>
      <ul className="d4-dtab-list">
        {activities.map((a) => {
          const ty = typeOf(dtoToActivity(a));
          const late = isLateD4(a);
          const who = a.visibleToAll ? "Todos" : (a.department?.name ?? a.user?.name ?? "Sem responsável");
          const meta = [
            taskWhenD4(a.scheduledAt ?? a.createdAt),
            who,
            a.startedBy ? (a.completed ? `executou: ${a.startedBy.name}` : `${a.startedBy.name} está executando`) : null,
            a.completed && a.completedBy ? `concluiu: ${a.completedBy.name}` : null,
          ].filter(Boolean);
          const items: D4MenuItem[] = [
            { label: "Detalhes e notas", icon: IconNotes, onSelect: () => onOpenDetails(a) },
            ...(!a.completed && !a.startedBy
              ? [{ label: "Executar", icon: IconPlayerPlay, disabled: togglePending, onSelect: () => onStart(a) }]
              : []),
            {
              label: "Excluir",
              icon: IconTrash,
              tone: "danger" as const,
              disabled: deletePending,
              onSelect: () => onDelete(a.id),
            },
          ];
          return (
            <li key={a.id} className="d4-dtab-row">
              {/* Conclui e reabre com um clique, como o ícone da interface clássica. */}
              <button
                type="button"
                className="d4-dtab-tile"
                data-tone={late ? "danger" : a.completed ? "success" : undefined}
                aria-label={`${a.completed ? "Marcar como pendente" : "Marcar como concluída"}: ${a.title}`}
                title={`${ty.label} · ${a.completed ? "Marcar como pendente" : "Marcar como concluída"}`}
                disabled={togglePending}
                onClick={() => onToggle(a)}
              >
                <ty.icon aria-hidden />
              </button>
              <div className="d4-dtab-main">
                <button type="button" className="d4-dtab-title" aria-haspopup="dialog" onClick={() => onOpenDetails(a)}>
                  {a.title}
                </button>
                <span className="d4-dtab-meta">{meta.join(" · ")}</span>
                {a.description ? <span className="d4-dtab-meta">{a.description}</span> : null}
              </div>
              <div className="d4-dtab-end">
                {a.completed ? (
                  <D4Badge tone="success" icon={<IconCheck aria-hidden />}>
                    Concluída
                  </D4Badge>
                ) : late ? (
                  <D4Badge tone="danger" icon={<IconAlertTriangle aria-hidden />}>
                    Atrasada
                  </D4Badge>
                ) : (
                  <D4Badge>A fazer</D4Badge>
                )}
                {!a.completed ? (
                  <button
                    type="button"
                    className="d4-btn"
                    aria-label={`Concluir: ${a.title}`}
                    disabled={togglePending}
                    onClick={() => onComplete(a)}
                  >
                    <IconCheck aria-hidden />
                    Concluir
                  </button>
                ) : null}
                <D4Menu label={`Mais ações: ${a.title}`} menuLabel="Ações da tarefa" icon={IconDots} align="end" items={items} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
