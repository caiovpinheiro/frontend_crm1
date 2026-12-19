import type { DistributionResponsibleDto, PendingDistributionDto } from "@/features/distribution/types";
import type { LeadsPane } from "@/app/(app)/widgets/distribution/leads-view";

export type DistributionView = "team" | "coverage" | "queue" | "logs";

/**
 * Deep-link de aba (`?tab=coverage`). Usado pelo redirect da rota antiga
 * `/settings/coverage`, que virou a aba "Cobertura" aqui ao lado de "Equipe".
 */
export function parseViewParam(raw: string | null): DistributionView | null {
  if (raw === "team" || raw === "coverage" || raw === "queue" || raw === "logs") {
    return raw;
  }
  return null;
}

export const DIST_BASE_PATH = "/widgets/distribution";

export function parseLeadsPane(raw: string | null): LeadsPane {
  if (raw === "ranking" || raw === "history") return raw;
  return "consultants";
}

export function distributionHref(opts: {
  mode: "smart" | "leads";
  view?: DistributionView;
  pane?: LeadsPane;
  current: URLSearchParams;
}): string {
  const params = new URLSearchParams(opts.current.toString());
  if (opts.mode === "leads") {
    params.delete("tab");
    params.set("mode", "leads");
    if (opts.pane && opts.pane !== "consultants") params.set("pane", opts.pane);
    else params.delete("pane");
  } else {
    params.delete("mode");
    params.delete("pane");
    if (opts.view && opts.view !== "team") params.set("tab", opts.view);
    else params.delete("tab");
  }
  const qs = params.toString();
  return qs ? `${DIST_BASE_PATH}?${qs}` : DIST_BASE_PATH;
}

/** Presença efetiva de um responsável (para badge + filtro). */
export type PresenceKey = "ONLINE" | "AWAY" | "OFFLINE" | "INACTIVE";
export function classifyPresence(r: DistributionResponsibleDto): PresenceKey {
  if (!r.participates) return "INACTIVE";
  if (r.paused) return "AWAY";
  return (r.status ?? "OFFLINE") === "ONLINE" ? "ONLINE" : r.status === "AWAY" ? "AWAY" : "OFFLINE";
}

export type SchedulePresenceAlert = { label: string; title: string };

/**
 * Mostra aviso só perto do pré-corte:
 * - 10 min antes do pré-almoço → "N min para o almoço"
 * - dentro do pré-corte/almoço → "N min almoço"
 * - 10 min antes do pré-fim → "N min para a saída"
 * - dentro do pré-fim → "N min para a saída"
 * Fora dessas janelas: oculto (lista fica limpa).
 */
export function resolveSchedulePresenceAlert(input: {
  schedule: NonNullable<DistributionResponsibleDto["schedule"]>;
  preMinutes: number;
  now: Date;
}): SchedulePresenceAlert | null {
  const { schedule, now } = input;
  const pre = Math.max(0, Math.floor(input.preMinutes));
  const WARN_AHEAD = 10;

  const current = localMinutesInTimezone(schedule.timezone, now);
  if (current == null) return null;
  if (!isScheduleWeekday(schedule, now)) return null;

  const lunchStart = parseHhmmToMinutes(schedule.lunchStart);
  const lunchEnd = parseHhmmToMinutes(schedule.lunchEnd);
  const endTime = parseHhmmToMinutes(schedule.endTime);
  if (lunchStart == null || lunchEnd == null || endTime == null) return null;

  const lunchPreStart = lunchStart - pre;
  const lunchWarnStart = lunchPreStart - WARN_AHEAD;
  const endPreStart = endTime - pre;
  const endWarnStart = endPreStart - WARN_AHEAD;

  // Almoço tem prioridade sobre fim do expediente.
  if (pre > 0 && current >= lunchWarnStart && current < lunchPreStart) {
    const left = lunchPreStart - current;
    return {
      label: `${left} min para o almoço`,
      title: `Pré-corte de ${pre} min começa em ${left} min (almoço ${hhmm(schedule.lunchStart)}–${hhmm(schedule.lunchEnd)})`,
    };
  }
  if (current >= lunchPreStart && current < lunchEnd) {
    if (pre > 0 && current < lunchStart) {
      return {
        label: `${pre} min almoço`,
        title: `Pré-corte ativo — para de receber leads até o fim do almoço (${hhmm(schedule.lunchEnd)})`,
      };
    }
    return {
      label: "Pausa almoço",
      title: `Em almoço até ${hhmm(schedule.lunchEnd)} — sem receber leads`,
    };
  }

  if (pre > 0 && current >= endWarnStart && current < endPreStart) {
    const left = endPreStart - current;
    return {
      label: `${left} min para a saída`,
      title: `Pré-corte de ${pre} min antes do fim (${hhmm(schedule.endTime)}) começa em ${left} min`,
    };
  }
  if (pre > 0 && current >= endPreStart && current < endTime) {
    return {
      label: `${pre} min para a saída`,
      title: `Pré-fim de expediente ativo — para de receber leads até ${hhmm(schedule.endTime)}`,
    };
  }

  return null;
}

export function hhmm(v: string): string {
  return (v || "").slice(0, 5);
}

function parseHhmmToMinutes(v: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec((v || "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null;
  return h * 60 + min;
}

function localMinutesInTimezone(timezone: string, now: Date): number | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "NaN");
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "NaN");
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
    // Intl pode devolver "24" em alguns engines à meia-noite.
    const h = hour === 24 ? 0 : hour;
    return h * 60 + minute;
  } catch {
    return null;
  }
}

function isScheduleWeekday(
  schedule: NonNullable<DistributionResponsibleDto["schedule"]>,
  now: Date,
): boolean {
  try {
    const weekdayStr = new Intl.DateTimeFormat("en-US", {
      timeZone: schedule.timezone || "America/Sao_Paulo",
      weekday: "short",
    }).format(now);
    const map: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const day = map[weekdayStr];
    if (day == null) return true;
    return (schedule.weekdays ?? []).includes(day);
  } catch {
    return true;
  }
}


/** Contas dos quatro indicadores (movidas do mini-painel da clássica, sem alteração). */
export function computeDistributionStats(
  responsibles: DistributionResponsibleDto[],
  pending: PendingDistributionDto[],
  waitingCount?: number,
) {
  const participating = responsibles.filter((r) => r.participates);
  const eligible = responsibles.filter((r) => r.eligible).length;
  const blocked = participating.length - eligible;
  const inService = responsibles.reduce((acc, r) => acc + (r.queueCount ?? 0), 0);
  const waitingKnown = waitingCount !== undefined || pending.length > 0;
  const waiting = waitingCount ?? pending.length;
  // Taxa de cobertura: elegíveis / participantes (capacidade de receber agora).
  const coverage =
    participating.length > 0
      ? Math.round((eligible / participating.length) * 100)
      : 0;
  // Sem total da fila (aba Equipe, 1ª visita) não inventa 100%.
  const successRate = !waitingKnown
    ? undefined
    : inService + waiting > 0
      ? Math.round((inService / (inService + waiting)) * 100)
      : 100;
  return { eligible, blocked, inService, waiting, coverage, successRate };
}

export interface ResponsibleFilters {
  search: string;
  presence: PresenceKey[];
  eligibility: ("eligible" | "blocked")[];
  types: string[];
  showAdmins: boolean;
}

/** Filtro da lista de responsáveis (movido da clássica, sem alteração; a ordenação por presença continua no chamador). */
export function filterResponsibles(
  responsibles: DistributionResponsibleDto[],
  { search, presence, eligibility, types, showAdmins }: ResponsibleFilters,
): DistributionResponsibleDto[] {
  const q = search.trim().toLowerCase();
  return responsibles.filter((r) => {
    if (!showAdmins && r.role === "ADMIN") return false;
    if (q) {
      const hay = `${r.name ?? ""} ${r.email ?? ""} ${r.type ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (presence.length > 0 && !presence.includes(classifyPresence(r))) return false;
    if (eligibility.length === 1) {
      if (eligibility[0] === "eligible" && !r.eligible) return false;
      if (eligibility[0] === "blocked" && r.eligible) return false;
    }
    if (types.length > 0 && (!r.type || !types.includes(r.type))) return false;
    return true;
  });
}
