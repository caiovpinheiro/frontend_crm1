/** Tipos e textos da lista de Agentes de IA, usados pelas duas interfaces. */

export type V2AgentRow = {
  id: string;
  name: string;
  flow: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  lastVersionNumber?: number;
  hasUnpublishedChanges?: boolean;
  channelCount?: number;
  testPhoneCount?: number;
  autonomyMode?: string;
  themeCount?: number;
  conversationsToday?: number;
  handoffsToday?: number;
  /** Modelo em uso (id). */
  model?: string;
  /** Gasto estimado de hoje (US$) pelo preço do modelo; "unknown" = teto do provedor. */
  costTodayUsd?: number;
  costPriceSource?: "builtin" | "org" | "unknown";
};

export type AgentsFilter = "all" | "on" | "off";

export function formatUsdToday(v: number): string {
  return `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: v > 0 && v < 0.01 ? 4 : 2 })}`;
}

/** % das conversas de hoje que passaram para a equipe (cada transferência conta uma vez por turno). */
export function handoffShare(a: { conversationsToday?: number; handoffsToday?: number }): number | null {
  const c = a.conversationsToday ?? 0;
  if (c <= 0) return null;
  return Math.min(100, Math.round(((a.handoffsToday ?? 0) / c) * 100));
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `há ${d} dia${d > 1 ? "s" : ""}`;
  return new Date(iso).toLocaleDateString("pt-BR");
}
