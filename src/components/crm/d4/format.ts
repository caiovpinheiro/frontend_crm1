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

/** Cabeçalho da coluna do Kanban: sempre sem centavos, como o protótipo (R$ 6.400). */
export function formatBrlWholeD4(value: number): string {
  return BRL_WHOLE.format(Math.round(value));
}

/** Títulos que o protótipo ignora ao montar as iniciais ("Dra. Helena Prado" → HP). */
const NAME_TITLES = /^(dra?|sra?|srta|prof|profa)\.?$/i;

/** Nome sem título de tratamento no começo; sobra o nome original se só houver o título. */
export function stripNameTitleD4(name: string): string {
  const parts = name.trim().split(/\s+/);
  while (parts.length > 1 && NAME_TITLES.test(parts[0])) parts.shift();
  return parts.join(" ");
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

/**
 * Prazo da próxima ação no card (protótipo, `next.when`): "hoje, 16:00",
 * "amanhã, 10:00", "sex., 11/12" nos próximos 6 dias e "11/12" depois.
 * A hora some quando é meia-noite (tarefa sem horário). Vencida:
 * "atrasada · 07/12". Sem prazo: "" (ou "atrasada" se vencida).
 */
export function formatDueD4(
  value: Date | string | null | undefined,
  overdue = false,
  now: Date = new Date(),
): string {
  const d = value ? toDate(value) : null;
  if (overdue) return d ? `atrasada · ${formatCalendarDateD4(d, now)}` : "atrasada";
  if (!d) return "";
  const hasTime = d.getHours() !== 0 || d.getMinutes() !== 0;
  const time = hasTime ? `, ${pad2(d.getHours())}:${pad2(d.getMinutes())}` : "";
  if (sameDay(d, now)) return `hoje${time}`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (sameDay(d, tomorrow)) return `amanhã${time}`;
  const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
  if (d > now && d < weekEnd) {
    const wd = d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(/\.$/, "");
    return `${wd}., ${formatCalendarDateD4(d, now)}`;
  }
  return formatCalendarDateD4(d, now);
}

/**
 * Dias inteiros desde uma data (ex.: entrada na etapa), por dia de
 * calendário local. Data inválida, ausente ou no futuro → null.
 */
export function daysSinceD4(value: Date | string | null | undefined, now: Date = new Date()): number | null {
  const d = value ? toDate(value) : null;
  if (!d) return null;
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((b - a) / 86_400_000);
  return days >= 0 ? days : null;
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

/** Etapa do funil como chega das telas; `isWon`/`isLost` marcam as etapas de fim. */
export type D4FunnelStage = { id: string; name: string; isWon?: boolean; isLost?: boolean };

/**
 * Mesma legenda, a partir das etapas do funil na ordem (protótipo): só as etapas abertas contam;
 * na etapa de ganho ou de perda, o lugar de "Etapa X de Y" diz "Ganho" ou "Perdido".
 */
export function formatDealStageCaptionD4(
  number: number | string,
  funnel: string,
  stages: readonly D4FunnelStage[],
  stageIndex: number,
): string {
  const current = stages[stageIndex];
  if (!current) return `#${number} · ${funnel}`;
  if (current.isWon) return `#${number} · ${funnel} · Ganho`;
  if (current.isLost) return `#${number} · ${funnel} · Perdido`;
  const open = stages.filter((s) => !s.isWon && !s.isLost);
  return formatDealHeaderCaptionD4(number, funnel, open.indexOf(current) + 1, open.length);
}

/** K07 — responsável: primeiro nome à vista; o nome completo fica no menu e na dica. */
export function firstNameD4(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

/**
 * K08 — selo de negócio parado: "Parado há 12 d". Sem a contagem de dias
 * (o board hoje só manda `isRotting`), fica "Parado".
 */
export function staleLabelD4(days?: number | null): string {
  return days != null && days > 0 ? `Parado há ${days} d` : "Parado";
}

/**
 * K12 — selo de negócio fechado: "Ganho · 08/12" ou "Perdido · Preço".
 * Sem a data do ganho, fica "Ganho".
 */
export function closedLabelD4(
  status: { won: Date | string | null } | { lostReason: string | null },
  now: Date = new Date(),
): string {
  if ("won" in status) {
    const date = status.won ? formatCalendarDateD4(status.won, now) : "";
    return date ? `Ganho · ${date}` : "Ganho";
  }
  return status.lostReason ? `Perdido · ${status.lostReason}` : "Perdido";
}

/**
 * Cor do texto sobre o fundo sólido de uma tag (`#rgb` ou `#rrggbb`):
 * escuro em cor clara, branco em cor escura (contraste WCAG). Cor inválida → null.
 */
export function readableOnD4(hex: string | null | undefined): "dark" | "light" | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((hex ?? "").trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  const lin = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
  // Contraste com branco (1.05/(l+.05)) vs com quase preto (≈ (l+.05)/.05).
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.06 ? "light" : "dark";
}

/** K11 — tags em card, linha e fila: até 2 à vista e "+N" para o resto. */
export const D4_TAGS_VISIBLE = 2;

export function splitTagsD4<T>(tags: readonly T[]): { visible: T[]; hidden: number } {
  return {
    visible: tags.slice(0, D4_TAGS_VISIBLE),
    hidden: Math.max(0, tags.length - D4_TAGS_VISIBLE),
  };
}
