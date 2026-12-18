/**
 * Peças comuns da tela de Tarefas D4 (lista e calendário): tipos, rótulos e
 * datas. Separadas para `tasks-d4.tsx` e `tasks-d4-cal.tsx` usarem sem import
 * circular.
 */
import {
  IconCalendarEvent,
  IconFlag,
  IconListCheck,
  IconMail,
  IconPhone,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import type { Activity, ActivityKind } from "@/lib/activities-data";
import { dateKey, taskStart, type Task } from "@/lib/tasks-data";

export type Item = { activity: Activity; task: Task };

export const TYPE_ONE: Record<ActivityKind, { label: string; icon: TablerIcon }> = {
  ligacao: { label: "Ligação", icon: IconPhone },
  reuniao: { label: "Reunião", icon: IconCalendarEvent },
  email: { label: "E-mail", icon: IconMail },
  tarefa: { label: "Tarefa", icon: IconListCheck },
  evento: { label: "Evento", icon: IconFlag },
};

export function typeOf(a: Activity) {
  return TYPE_ONE[a.kind] ?? TYPE_ONE.tarefa;
}

export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function keyOf(t: Task) {
  return dateKey(taskStart(t));
}

export function hhmm(d: Date) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function byStart(a: Item, b: Item) {
  return taskStart(a.task).getTime() - taskStart(b.task).getTime();
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** "sexta-feira, 18 de dezembro" (sem o ano), já com maiúscula. */
export function shortDay(d: Date) {
  return cap(d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }));
}

/** "Sexta-feira, 18 de dezembro de 2026". */
export function longDay(d: Date) {
  return cap(d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
}
