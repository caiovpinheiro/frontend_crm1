"use client";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { useMemo } from "react";
import type { LucideIcon } from "lucide-react";
import {
  IconArrowRight,
  IconArrowsShuffle,
  IconArrowsSplit,
  IconCircleCheck,
  IconFileText,
  IconListCheck,
  IconLogout,
  IconSparkles,
  IconTag,
  IconUserPlus,
  type Icon as TablerIcon,
} from "@tabler/icons-react";
import {
  ArrowRightLeft,
  CircleCheck,
  ListChecks,
  LogIn,
  LogOut,
  FileText,
  Sparkles,
  Tag,
  UserPlus,
} from "lucide-react";

import { useTeamUsersQuery } from "@/features/shared/queries/team-users";
import { cn } from "@/lib/utils";

import {
  eventActorIsSubject,
  isConversationActorAsAuthorText,
  normalizeConversationEventText,
} from "./classify";
import {
  isGenericHumanEventActor,
  resolveEventActorLabel,
} from "./event-actor";
import type { ConversationEventAction } from "./types";

const ACTION_ICON: Record<ConversationEventAction, LucideIcon> = {
  distribuicao: UserPlus,
  atribuicao: UserPlus,
  transferencia: ArrowRightLeft,
  status: CircleCheck,
  tabulacao: ListChecks,
  tag: Tag,
  entrada: LogIn,
  saida: LogOut,
  ia: Sparkles,
  template: FileText,
};

const ACTION_ICON_CLASS: Record<ConversationEventAction, string> = {
  distribuicao: "text-[var(--color-info)]",
  atribuicao: "text-[var(--color-info)]",
  transferencia: "text-[var(--color-warning)]",
  status: "text-[var(--color-success)]",
  tabulacao: "text-[var(--color-primary)]",
  tag: "text-[var(--color-lavender)]",
  entrada: "text-[var(--color-success)]",
  saida: "text-[var(--color-danger)]",
  ia: "text-[var(--color-lavender)]",
  template: "text-[var(--color-info)]",
};

/** Ícones do protótipo (`THREAD_START`: arrow-right, arrows-split, user-plus…). */
const D4_ACTION_ICON: Record<ConversationEventAction, TablerIcon> = {
  distribuicao: IconArrowsSplit,
  atribuicao: IconUserPlus,
  transferencia: IconArrowsShuffle,
  status: IconCircleCheck,
  tabulacao: IconListCheck,
  tag: IconTag,
  entrada: IconArrowRight,
  saida: IconLogout,
  ia: IconSparkles,
  template: IconFileText,
};

/** D4: o ator some quando o próprio texto já o nomeia ("… por Larissa") ou é o "Sistema". */
function d4ActorIsRedundant(text: string, actor: string): boolean {
  const a = actor.trim().toLowerCase();
  return a === "sistema" || text.toLowerCase().includes(a);
}

export type EventRowProps = {
  action?: ConversationEventAction;
  /** Override do ícone (ex.: ligação atendida / não atendida). */
  icon?: LucideIcon;
  /** Override da cor do ícone (ex.: ligação iniciada vs encerrada). */
  iconClassName?: string;
  text: string;
  actor: string;
  /** User.id do agente — usado quando `actor` veio genérico ("Agente"). */
  actorId?: string | null;
  time: string;
  className?: string;
};

export function EventRow({
  action,
  icon,
  iconClassName,
  text,
  actor,
  actorId,
  time,
  className,
}: EventRowProps) {
  const d4 = useUiD4Active();
  const hasActor = Boolean(actor?.trim()) || Boolean(actorId);
  const needsLookup = hasActor && isGenericHumanEventActor(actor) && Boolean(actorId);
  const { data: teamUsers } = useTeamUsersQuery(needsLookup);
  const displayActor = useMemo(() => {
    if (!hasActor) return "";
    const fromUser = actorId
      ? teamUsers?.find((u) => u.id === actorId)
      : undefined;
    return resolveEventActorLabel(actor, {
      name: fromUser?.name,
      email: fromUser?.email,
    });
  }, [actor, actorId, hasActor, teamUsers]);
  const Icon = icon ?? (action ? ACTION_ICON[action] : undefined) ?? Sparkles;
  const displayText = normalizeConversationEventText(text, displayActor);
  const showActor =
    Boolean(displayActor) && !eventActorIsSubject(displayText, displayActor);
  const actorSep = isConversationActorAsAuthorText(displayText) ? "por" : "·";
  const iconTone =
    iconClassName ??
    (action ? ACTION_ICON_CLASS[action] : undefined) ??
    "text-[var(--color-primary)]";

  if (d4) {
    // Nova interface (D4): `.th-sys` do protótipo — pílula neutra centrada,
    // ícone Tabler na cor do tipo (`data-ev` no CSS) e uma linha só:
    // "texto · ator · hora" (ator com "por" quando é quem fez).
    const D4Icon = action && !icon ? D4_ACTION_ICON[action] : null;
    const d4Actor = showActor && !d4ActorIsRedundant(displayText, displayActor);
    const label = `${displayText}${d4Actor ? `${actorSep === "por" ? " por " : " · "}${displayActor}` : ""}`;
    return (
      <div className={cn("d4-th-row", className)}>
        <p className="d4-th-sys" data-ev={action ?? undefined}>
          {D4Icon ? (
            <D4Icon className="d4-th-ic" aria-hidden />
          ) : (
            <Icon className={cn("d4-th-ic", iconClassName)} strokeWidth={2} aria-hidden />
          )}
          <span>
            {label}
            {time ? (
              <>
                {" · "}
                <time>{time}</time>
              </>
            ) : null}
          </span>
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex w-full items-center gap-2 py-1.5 sm:gap-3",
        className,
      )}
    >
      <span className="h-px min-w-4 flex-1 bg-border" aria-hidden />
      <p
        className="flex min-w-0 max-w-[min(100%,36rem)] flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center text-[10px] leading-snug text-muted-foreground"
        aria-label={
          showActor ? `${displayText} ${actorSep} ${displayActor}` : displayText
        }
      >
        <Icon
          className={cn("size-3 shrink-0", iconTone)}
          strokeWidth={2}
          aria-hidden
        />
        <span className="text-foreground/80">{displayText}</span>
        {showActor ? (
          <span className="text-muted-foreground">
            {actorSep} {displayActor}
          </span>
        ) : null}
        {time ? (
          <time className="text-[9px] tabular-nums text-muted-foreground">
            {time}
          </time>
        ) : null}
      </p>
      <span className="h-px min-w-4 flex-1 bg-border" aria-hidden />
    </div>
  );
}
