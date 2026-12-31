/**
 * Contas do seletor de período da nova interface (D4). Tudo puro e sem fuso:
 * a data é sempre o texto civil "aaaa-mm-dd" (o mesmo formato de `<input type="date">`
 * e do `PeriodCalendarButton`). A conta de dias usa `Date.UTC` só como régua, então
 * nenhuma virada de fuso (America/Sao_Paulo, UTC…) troca o dia. Só `todayIso` lê o
 * relógio local, e lê o dia que o usuário vê.
 */

/** Intervalo em texto civil "aaaa-mm-dd"; vazio = sem limite naquele lado. */
export type D4PeriodValue = { from: string; to: string };

export const EMPTY_PERIOD: D4PeriodValue = { from: "", to: "" };

/** Chaves iguais às do painel do dashboard (`PeriodKey`) e do período do sistema. */
export type D4PeriodPresetKey = "today" | "yesterday" | "last_7" | "last_30" | "last_90" | "this_month" | "last_month";

export const D4_PERIOD_PRESET_KEYS: readonly D4PeriodPresetKey[] = [
  "today",
  "yesterday",
  "last_7",
  "last_30",
  "this_month",
  "last_month",
];

/** Telas que já tinham o atalho de 90 dias (Funil, Inbox, Contatos, Empresas, Logs, Distribuição, agente). */
export const D4_PERIOD_PRESET_KEYS_90: readonly D4PeriodPresetKey[] = [
  "today",
  "yesterday",
  "last_7",
  "last_30",
  "last_90",
  "this_month",
  "last_month",
];

export const D4_PERIOD_PRESET_LABEL: Record<D4PeriodPresetKey, string> = {
  today: "Hoje",
  yesterday: "Ontem",
  last_7: "Últimos 7 dias",
  last_30: "Últimos 30 dias",
  last_90: "Últimos 90 dias",
  this_month: "Este mês",
  last_month: "Mês passado",
};

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const WEEKDAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
/** Cabeçalho do calendário: a semana começa no domingo, como `date-range-picker.tsx` (locale ptBR). */
export const D4_WEEKDAY_INITIALS = ["D", "S", "T", "Q", "Q", "S", "S"] as const;
export const D4_WEEKDAY_NAMES = WEEKDAYS;

const pad = (n: number, size = 2) => String(n).padStart(size, "0");
const DAY = 86_400_000;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type Ymd = { y: number; m: number; d: number };

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function toIso(y: number, m: number, d: number): string {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

/** "aaaa-mm-dd" real (31/02 não existe) ou `null`. */
export function parseIso(value: string | null | undefined): Ymd | null {
  const match = value ? ISO_RE.exec(value) : null;
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1000 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

export const isIso = (value: string | null | undefined): value is string => parseIso(value) !== null;

const dayNumber = (iso: string): number => {
  const p = parseIso(iso)!;
  return Math.round(Date.UTC(p.y, p.m - 1, p.d) / DAY);
};

const fromDayNumber = (n: number): string => {
  const dt = new Date(n * DAY);
  return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
};

export function addDays(iso: string, n: number): string {
  return fromDayNumber(dayNumber(iso) + n);
}

/** Soma meses mantendo o dia, ou o último dia do mês quando ele não existe (31/jan + 1 = 28/fev). */
export function addMonths(iso: string, n: number): string {
  const p = parseIso(iso)!;
  const index = p.y * 12 + (p.m - 1) + n;
  const y = Math.floor(index / 12);
  const m = (index % 12 + 12) % 12 + 1;
  return toIso(y, m, Math.min(p.d, daysInMonth(y, m)));
}

/** 0 = domingo. */
export function weekdayOf(iso: string): number {
  return (((dayNumber(iso) + 4) % 7) + 7) % 7;
}

/** Quantidade de dias do intervalo, contando as duas pontas. */
export function countDays(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from) + 1;
}

/** Dia local de um `Date` ("" sem data): ponte para telas que guardam `Date`. */
export function dateToIso(date: Date | null | undefined): string {
  return date ? toIso(date.getFullYear(), date.getMonth() + 1, date.getDate()) : "";
}

/** Meia-noite local do dia civil (`null` sem data). */
export function isoToDate(iso: string): Date | null {
  const p = parseIso(iso);
  return p ? new Date(p.y, p.m - 1, p.d) : null;
}

/** O dia que o usuário vê agora (relógio local). */
export function todayIso(now: Date = new Date()): string {
  return dateToIso(now);
}

export const monthOf = (iso: string): { y: number; m: number } => {
  const p = parseIso(iso)!;
  return { y: p.y, m: p.m };
};

export const firstOfMonth = (y: number, m: number): string => toIso(y, m, 1);
export const lastOfMonth = (y: number, m: number): string => toIso(y, m, daysInMonth(y, m));

export function presetRange(key: D4PeriodPresetKey, today: string): D4PeriodValue {
  switch (key) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const y = addDays(today, -1);
      return { from: y, to: y };
    }
    case "last_7":
      return { from: addDays(today, -6), to: today };
    case "last_30":
      return { from: addDays(today, -29), to: today };
    case "last_90":
      return { from: addDays(today, -89), to: today };
    case "this_month": {
      const { y, m } = monthOf(today);
      return { from: firstOfMonth(y, m), to: today };
    }
    case "last_month": {
      const { y, m } = monthOf(today);
      const py = m === 1 ? y - 1 : y;
      const pm = m === 1 ? 12 : m - 1;
      return { from: firstOfMonth(py, pm), to: lastOfMonth(py, pm) };
    }
  }
}

/** Qual atalho o intervalo é hoje (ou `null`). */
export function detectPreset(
  value: D4PeriodValue,
  today: string,
  keys: readonly D4PeriodPresetKey[] = D4_PERIOD_PRESET_KEYS,
): D4PeriodPresetKey | null {
  if (!value.from || !value.to) return null;
  return keys.find((k) => {
    const r = presetRange(k, today);
    return r.from === value.from && r.to === value.to;
  }) ?? null;
}

export function inBounds(iso: string, min?: string, max?: string): boolean {
  return (!min || iso >= min) && (!max || iso <= max);
}

/** O atalho inteiro cabe nos limites? Senão fica desligado (não corta o intervalo em silêncio). */
export function presetFits(key: D4PeriodPresetKey, today: string, min?: string, max?: string): boolean {
  const r = presetRange(key, today);
  return inBounds(r.from, min, max) && inBounds(r.to, min, max);
}

/** Clique no calendário: sem início marca o início; com início fecha o intervalo (clique antes do início inverte). */
export function pickDay(anchor: string | null, iso: string): { anchor: string | null; value: D4PeriodValue | null } {
  if (!anchor) return { anchor: iso, value: null };
  return iso < anchor
    ? { anchor: null, value: { from: iso, to: anchor } }
    : { anchor: null, value: { from: anchor, to: iso } };
}

/* ───────────── texto ───────────── */

export const monthTitle = (y: number, m: number): string => `${MONTHS[m - 1]} de ${y}`;

/** "12 dez" ou, em outro ano que não o de referência, "12 dez 2025". */
export function formatShort(iso: string, refYear?: number): string {
  const p = parseIso(iso)!;
  return `${p.d} ${MONTHS_SHORT[p.m - 1]}${refYear !== undefined && p.y !== refYear ? ` ${p.y}` : ""}`;
}

/** "sábado, 19 de dezembro de 2026" (rótulo de cada dia para leitor de tela). */
export function formatLong(iso: string): string {
  const p = parseIso(iso)!;
  return `${WEEKDAYS[weekdayOf(iso)]}, ${p.d} de ${MONTHS[p.m - 1]} de ${p.y}`;
}

export const formatBr = (iso: string): string => {
  const p = parseIso(iso);
  return p ? `${pad(p.d)}/${pad(p.m)}/${pad(p.y, 4)}` : "";
};

/** "dd/mm/aaaa" real → "aaaa-mm-dd"; qualquer outra coisa → `null`. */
export function parseBr(text: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const iso = toIso(Number(match[3]), Number(match[2]), Number(match[1]));
  return isIso(iso) ? iso : null;
}

/** Máscara enquanto digita: só dígitos, com as barras no lugar. */
export function maskBr(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** Quando o ano muda, ele aparece. Mesmo mês: "12 a 19 dez". Meses diferentes: "28 nov a 3 dez". */
export function formatRangeShort(from: string, to: string, today: string): string {
  const ref = monthOf(today).y;
  const a = parseIso(from)!;
  const b = parseIso(to)!;
  if (from === to) return formatShort(from, ref);
  if (a.y === b.y && a.m === b.m) {
    return `${a.d} a ${b.d} ${MONTHS_SHORT[b.m - 1]}${b.y !== ref ? ` ${b.y}` : ""}`;
  }
  if (a.y === b.y) return `${formatShort(from)} a ${formatShort(to, ref)}`;
  return `${formatShort(from, -1)} a ${formatShort(to, -1)}`;
}

/** Nomes de atalho próprios de uma tela (o protótipo do dashboard diz "Mês atual"). */
export type D4PeriodPresetLabels = Partial<Record<D4PeriodPresetKey, string>>;

/** Texto do gatilho: "Período" vazio, nome do atalho, ou o intervalo. */
export function triggerLabel(
  value: D4PeriodValue,
  today: string,
  keys: readonly D4PeriodPresetKey[] = D4_PERIOD_PRESET_KEYS,
  empty = "Período",
  labels?: D4PeriodPresetLabels,
): string {
  if (!value.from && !value.to) return empty;
  const key = detectPreset(value, today, keys);
  if (key) return labels?.[key] ?? D4_PERIOD_PRESET_LABEL[key];
  if (value.from && value.to) return formatRangeShort(value.from, value.to, today);
  if (value.from) return `A partir de ${formatShort(value.from, monthOf(today).y)}`;
  return `Até ${formatShort(value.to, monthOf(today).y)}`;
}

/** Resumo do rodapé: "12 a 19 de dez · 8 dias". */
export function summaryText(value: D4PeriodValue, today: string, pendingFrom?: string | null): string {
  const ref = monthOf(today).y;
  if (pendingFrom) return `${formatShort(pendingFrom, ref)} · escolha o último dia`;
  if (!value.from && !value.to) return "Nenhum período escolhido";
  if (!value.to) return `A partir de ${formatShort(value.from, ref)}`;
  if (!value.from) return `Até ${formatShort(value.to, ref)}`;
  const n = countDays(value.from, value.to);
  const a = parseIso(value.from)!;
  const b = parseIso(value.to)!;
  const unit = n === 1 ? "1 dia" : `${n} dias`;
  if (n === 1) return `${formatShort(value.from, ref)} · ${unit}`;
  if (a.y === b.y && a.m === b.m) {
    return `${a.d} a ${b.d} de ${MONTHS_SHORT[b.m - 1]}${b.y !== ref ? ` ${b.y}` : ""} · ${unit}`;
  }
  return `${formatRangeShort(value.from, value.to, today)} · ${unit}`;
}

/* ───────────── grade do mês ───────────── */

/** Semanas do mês começando no domingo; células fora do mês vêm `null`. */
export function monthGrid(y: number, m: number): (string | null)[][] {
  const lead = weekdayOf(firstOfMonth(y, m));
  const total = daysInMonth(y, m);
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= total; d++) cells.push(toIso(y, m, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Para onde a tecla leva o foco; `null` = tecla que não é de movimento. Nunca sai de min/max. */
export function moveFocus(iso: string, key: string, min?: string, max?: string): string | null {
  let next: string;
  switch (key) {
    case "ArrowLeft":
      next = addDays(iso, -1);
      break;
    case "ArrowRight":
      next = addDays(iso, 1);
      break;
    case "ArrowUp":
      next = addDays(iso, -7);
      break;
    case "ArrowDown":
      next = addDays(iso, 7);
      break;
    case "Home":
      next = addDays(iso, -weekdayOf(iso));
      break;
    case "End":
      next = addDays(iso, 6 - weekdayOf(iso));
      break;
    case "PageUp":
      next = addMonths(iso, -1);
      break;
    case "PageDown":
      next = addMonths(iso, 1);
      break;
    default:
      return null;
  }
  if (min && next < min) next = min;
  if (max && next > max) next = max;
  return next;
}
