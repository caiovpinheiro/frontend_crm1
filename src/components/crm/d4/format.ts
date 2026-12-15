/**
 * Formatos canônicos da nova interface (D4). Fonte: página "Peças sem padrão"
 * do protótipo (`site/proto/d4-canonicos.html`, itens K03–K05).
 *
 * Funções puras e com `now` injetável, para teste. Nenhuma tela da interface
 * atual usa estes formatos: eles entram tela a tela quando a D4 for portada.
 */

const BRL_CENTS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const BRL_WHOLE = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

/**
 * K03 — valor do negócio: centavos só quando não são zero
 * (R$ 18.400 e R$ 18.400,50). Campo em edição continua com centavos: use
 * `formatCurrency` de `@/lib/utils` ali.
 */
export function formatBrlD4(value: number): string {
  const hasCents = Math.round(Math.abs(value) * 100) % 100 !== 0;
  return (hasCents ? BRL_CENTS : BRL_WHOLE).format(value);
}

function toDate(value: Date | string): Date | null {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * K04 — data de calendário: "02/12" em card, linha, fila, painel e campo; o ano
 * aparece só quando não é o atual ("02/12/2025"). Entrada inválida → "".
 */
export function formatCalendarDateD4(value: Date | string, now: Date = new Date()): string {
  const d = toDate(value);
  if (!d) return "";
  const base = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base}/${d.getFullYear()}`;
}

/**
 * K04 — horário de mensagem, a regra que a Inbox já usa: "14:22" hoje,
 * "ontem", dia da semana nos últimos 7 dias ("seg") e a data de calendário
 * depois disso.
 */
export function formatMessageTimeD4(value: Date | string, now: Date = new Date()): string {
  const d = toDate(value);
  if (!d) return "";
  if (sameDay(d, now)) return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return "ontem";
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  if (d >= weekStart && d < now) {
    return d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
  }
  return formatCalendarDateD4(d, now);
}

/** K05 — legenda do negócio em card, linha e fila: "#N · 02/12". */
export function formatDealCaptionD4(
  number: number | string,
  createdAt: Date | string | null | undefined,
  now: Date = new Date(),
): string {
  const date = createdAt ? formatCalendarDateD4(createdAt, now) : "";
  return date ? `#${number} · ${date}` : `#${number}`;
}

/**
 * K05 — legenda de todo cabeçalho de negócio (Inbox, Flow, painel):
 * "#N · funil · Etapa X de Y".
 */
export function formatDealHeaderCaptionD4(
  number: number | string,
  funnel: string,
  stagePosition: number,
  stageCount: number,
): string {
  return `#${number} · ${funnel} · Etapa ${stagePosition} de ${stageCount}`;
}

/** K07 — responsável: primeiro nome à vista; o nome completo fica no menu e na dica. */
export function firstNameD4(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

/** K08 — selo de negócio parado: "Parado há 12 d". */
export function staleLabelD4(days: number): string {
  return `Parado há ${days} d`;
}

/** K12 — selo de negócio fechado: "Ganho · 08/12" ou "Perdido · Preço". */
export function closedLabelD4(
  status: { won: Date | string } | { lostReason: string | null },
  now: Date = new Date(),
): string {
  if ("won" in status) return `Ganho · ${formatCalendarDateD4(status.won, now)}`;
  return status.lostReason ? `Perdido · ${status.lostReason}` : "Perdido";
}

/** K11 — tags em card, linha e fila: até 2 à vista e "+N" para o resto. */
export const D4_TAGS_VISIBLE = 2;

export function splitTagsD4<T>(tags: readonly T[]): { visible: T[]; hidden: number } {
  return {
    visible: tags.slice(0, D4_TAGS_VISIBLE),
    hidden: Math.max(0, tags.length - D4_TAGS_VISIBLE),
  };
}
