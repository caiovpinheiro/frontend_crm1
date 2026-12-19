/**
 * Contas da aba Cobertura (leitura): trechos da trilha de cada pessoa e horas sem
 * ninguém. Tudo "pelo expediente" cadastrado: nunca é presença real. Usa as mesmas
 * funções da grade clássica (`shiftHours`, `coverageAt`) para contar quem trabalha.
 */
import type { DepartmentOperatingHours } from "@/features/conversations-settings/hooks/use-departments";
import {
  coverageAt,
  parseTime,
  shiftHours,
  type CoverageAgent,
} from "@/features/settings/coverage/schedule-data";
import type { Schedule } from "@/features/settings/schedules/schedule-shared";

export type TrackKind = "work" | "stop" | "lunch";
export interface TrackSegment {
  kind: TrackKind;
  /** Horas decimais (9.5 = 09:30). */
  from: number;
  to: number;
}

const DEFAULT_DEPT_HOURS: DepartmentOperatingHours = { start: "09:00", end: "18:00", weekdays: [1, 2, 3, 4, 5] };

/**
 * Trechos do dia: recebe lead (work), para antes do almoço/fim por `preMinutes` (stop)
 * e almoço (lunch). Sem expediente no dia = lista vazia.
 */
export function trackSegments(schedule: Schedule | null, weekday: number, preMinutes: number): TrackSegment[] {
  const sh = shiftHours(schedule, weekday);
  if (!sh) return [];
  const pre = Math.max(0, preMinutes) / 60;
  const out: TrackSegment[] = [];
  const push = (kind: TrackKind, from: number, to: number) => {
    if (to > from) out.push({ kind, from, to });
  };
  if (sh.lunchStart === null || sh.lunchEnd === null) {
    const stopFrom = Math.max(sh.start, sh.end - pre);
    push("work", sh.start, stopFrom);
    push("stop", stopFrom, sh.end);
    return out;
  }
  const lunchStop = Math.max(sh.start, sh.lunchStart - pre);
  push("work", sh.start, lunchStop);
  push("stop", lunchStop, sh.lunchStart);
  push("lunch", sh.lunchStart, sh.lunchEnd);
  const endStop = Math.max(sh.lunchEnd, sh.end - pre);
  push("work", sh.lunchEnd, endStop);
  push("stop", endStop, sh.end);
  return out;
}

/** Janela do departamento no dia: padrão da clássica (seg–sex 09:00–18:00) quando não há horário salvo. */
export function deptWindow(
  hours: DepartmentOperatingHours | null | undefined,
  weekday: number,
): { open: boolean; start: number; end: number } {
  const h =
    hours && typeof hours.start === "string" && typeof hours.end === "string" && Array.isArray(hours.weekdays) && hours.weekdays.length
      ? hours
      : DEFAULT_DEPT_HOURS;
  return { open: h.weekdays.includes(weekday), start: parseTime(h.start) / 60, end: parseTime(h.end) / 60 };
}

export interface HourCell {
  hour: number;
  /** Quantas pessoas trabalham nessa hora pelo expediente. */
  work: number;
  /** Dentro do horário do departamento e sem ninguém. */
  gap: boolean;
  /** Fora do horário do departamento. */
  closed: boolean;
}

export function hourCells(
  agents: CoverageAgent[],
  weekday: number,
  hours: number[],
  window: { open: boolean; start: number; end: number },
): HourCell[] {
  return hours.map((hour) => {
    const inside = window.open && hour >= Math.floor(window.start) && hour < Math.ceil(window.end);
    const { work } = coverageAt(agents, weekday, hour);
    return { hour, work, closed: !inside, gap: inside && work === 0 };
  });
}

export const hourShort = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}h`;
