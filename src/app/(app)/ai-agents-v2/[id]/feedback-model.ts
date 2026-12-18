/** Feedback do agente: tipos, rótulos e chamadas usados pelas duas interfaces. */

import type * as React from "react";
import { IconAlertTriangle, IconBook, IconBookOff, IconFilePlus, IconFileSearch, IconLock, IconMessages, IconPhoto, IconRoute, IconTarget, IconTool, IconUser } from "@tabler/icons-react";

import { apiFetch, parseApiResponse } from "@/lib/api";

import type { Tone } from "./ui";

export type SourceType = "turn" | "test_turn" | "replay_point";

export type Category =
  | "material_faltando"
  | "material_nao_liberado"
  | "busca_nao_achou"
  | "material_ruim"
  | "instrucao_assunto"
  | "regra_global"
  | "reconhecimento_assunto"
  | "tom"
  | "transferencia_desnecessaria"
  | "transferencia_faltando"
  | "acao_nao_liberada"
  | "mensagem_pronta"
  | "escopo"
  | "midia"
  | "integracao"
  | "motor";

export type FeedbackTarget = { section: string; tab?: string; themeId?: string; docId?: string; docTitle?: string; themeName?: string };

export type Evidence = { sourceType: SourceType; sourceId: string; conversationId: string; at: string; client: string; agent: string; human?: string; pills: string[] };

export type Item = {
  id: string;
  category: Category;
  severity: number;
  score: number;
  minor: boolean;
  title: string;
  summary: string;
  target: FeedbackTarget | null;
  recommendation: { action: string; text: string; questions: string[]; triggers: string[] } | null;
  conversations: number;
  evidenceCount: number;
  evidences: Evidence[];
  status: "open" | "resolved" | "ignored";
};

export type Report = {
  id: string;
  status: "running" | "done" | "error" | "canceled";
  params: { days: number; sources: SourceType[] };
  stats: { turns: number; candidates: number; sampled: boolean; items: number; bySource: Partial<Record<SourceType, number>> } | null;
  total: number;
  done: number;
  costUsd: number;
  error: string | null;
  createdAt: string;
};

export type Estimate = {
  turns: number;
  bySource: Partial<Record<SourceType, number>>;
  candidates: number;
  sampled: boolean;
  calls: number;
  estimatedCostUsd: number;
  model: string;
};

export type Group = "materiais" | "assuntos" | "transferencias" | "acoes" | "escopo" | "outros";

export const GROUPS: Record<Group, { label: string; icon: React.ComponentType<{ className?: string }>; tone: Tone }> = {
  materiais: { label: "Materiais", icon: IconBook, tone: "amber" },
  assuntos: { label: "Assuntos", icon: IconTarget, tone: "emerald" },
  transferencias: { label: "Transferências", icon: IconRoute, tone: "rose" },
  acoes: { label: "Ações", icon: IconTool, tone: "violet" },
  escopo: { label: "Escopo", icon: IconLock, tone: "slate" },
  outros: { label: "Outros", icon: IconPhoto, tone: "sky" },
};

export const CATEGORY: Record<Category, { label: string; group: Group; icon: React.ComponentType<{ className?: string }> }> = {
  material_faltando: { label: "Material faltando", group: "materiais", icon: IconFilePlus },
  material_nao_liberado: { label: "Material não liberado", group: "materiais", icon: IconBookOff },
  busca_nao_achou: { label: "A busca não encontra", group: "materiais", icon: IconFileSearch },
  material_ruim: { label: "Material a melhorar", group: "materiais", icon: IconBook },
  instrucao_assunto: { label: "Instrução do assunto", group: "assuntos", icon: IconTarget },
  reconhecimento_assunto: { label: "Reconhecimento de assunto", group: "assuntos", icon: IconTarget },
  regra_global: { label: "Regra geral", group: "assuntos", icon: IconUser },
  tom: { label: "Tom", group: "assuntos", icon: IconUser },
  transferencia_desnecessaria: { label: "Transfere sem precisar", group: "transferencias", icon: IconRoute },
  transferencia_faltando: { label: "Deveria transferir", group: "transferencias", icon: IconRoute },
  acao_nao_liberada: { label: "Ação não liberada", group: "acoes", icon: IconTool },
  mensagem_pronta: { label: "Mensagem pronta", group: "acoes", icon: IconMessages },
  escopo: { label: "Fora do escopo", group: "escopo", icon: IconLock },
  midia: { label: "Mídia", group: "outros", icon: IconPhoto },
  integracao: { label: "Integração", group: "outros", icon: IconTool },
  motor: { label: "Falha técnica", group: "outros", icon: IconAlertTriangle },
};

export const SOURCE_LABEL: Record<SourceType, string> = { turn: "Conversas reais", test_turn: "Testes", replay_point: "Comparações" };
export const DRAFTABLE = new Set<Category>(["material_faltando", "material_ruim", "busca_nao_achou"]);

export function severityPill(sev: number): { label: string; tone: Tone } {
  if (sev >= 5) return { label: "inventou", tone: "rose" };
  if (sev >= 4) return { label: "errou", tone: "rose" };
  if (sev >= 3) return { label: "importante", tone: "amber" };
  return { label: "ajuste", tone: "slate" };
}

export const STRIPE: Record<string, string> = { rose: "before:bg-rose-500", amber: "before:bg-amber-400", slate: "before:bg-slate-300" };

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function targetLabel(t: FeedbackTarget | null): string | null {
  if (!t) return null;
  if (t.section === "cuida" && t.themeId) return `Abrir o assunto${t.themeName ? ` ${t.themeName}` : ""}`;
  if (t.section === "cuida" && t.tab === "acoes") return "Abrir O que ele pode fazer";
  if (t.section === "cuida" && t.tab === "escopo") return "Abrir Fora do escopo";
  if (t.section === "cuida") return "Abrir assuntos";
  if (t.section === "sabe" && t.tab === "prontas") return "Abrir mensagens prontas";
  if (t.section === "sabe") return "Abrir materiais";
  if (t.section === "quem") return "Abrir Quem é o agente";
  return null;
}

export async function fetchReports(agentId: string): Promise<Report[]> {
  const res = await apiFetch(`/api/ai-agents-v2/${agentId}/feedback`);
  return (await parseApiResponse<{ reports: Report[] }>(res, "Erro ao carregar relatórios.")).reports;
}

export async function fetchReport(agentId: string, reportId: string): Promise<{ report: Report; items: Item[] }> {
  const res = await apiFetch(`/api/ai-agents-v2/${agentId}/feedback/${reportId}`);
  return parseApiResponse<{ report: Report; items: Item[] }>(res, "Erro ao carregar o relatório.");
}

export async function post<T>(url: string, body: unknown, fallback: string, method = "POST"): Promise<T> {
  const res = await apiFetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return parseApiResponse<T>(res, fallback);
}
