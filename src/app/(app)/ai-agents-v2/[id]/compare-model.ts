/** Comparar com a equipe: tipos, rótulos e contas usados pelas duas interfaces. */

import type * as React from "react";
import { IconBook, IconCheck, IconMessages, IconPhoto, IconPlugConnected } from "@tabler/icons-react";

import { apiFetch, parseApiResponse } from "@/lib/api";

import type { Tone } from "./ui";

export type Verdict = {
  desfecho: "igual" | "parcial" | "diferente";
  correto: "sim" | "nao" | "nao_verificavel";
  inventou: boolean;
  invencao: string;
  humanoConsultouSistema: boolean;
  causa: "ok" | "material" | "comportamento" | "integracao" | "midia";
  tom: "adequado" | "inadequado";
  assunto: string;
  explicacao: string;
};

export type Outcome =
  | "igual"
  | "parcial"
  | "transferiu_certo"
  | "inventou"
  | "incorreto"
  | "deveria_transferir"
  | "transferiu_sem_precisar"
  | "diferente";

export type Item = {
  id: string;
  conversationId: string;
  pointIndex: number;
  at: string | null;
  clientText: string;
  humanText: string;
  agentText: string | null;
  agentHandoff: boolean;
  themeName: string | null;
  sources: Array<{ title: string; content: string; similarity: number | null }>;
  verdict: Verdict | null;
  skipReason: string | null;
  error: string | null;
  outcome: Outcome | null;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  /** Por que o agente respondeu assim: decisão do modelo, causa da transferência e passos-chave. */
  why?: { reason: string | null; cause: string | null; forwardedTo: string | null; steps: string[] } | null;
};

export const HANDOFF_CAUSE: Record<string, string> = {
  model: "decisão do modelo",
  human_request: "cliente pediu pessoa",
  verification: "citava algo que não está nos materiais",
  no_source: "nada nos materiais",
  rule: "atalho",
  direct_theme: "assunto que só encaminha",
  sentiment: "cliente irritado",
  guard: "promessa de retorno",
  message_model_not_allowed: "mensagem pronta não liberada",
};

export type Metrics = {
  avaliados: number;
  resolveuComoHumano: number;
  resultados: Partial<Record<Outcome, number>>;
};

export type Summary = {
  pontos: number;
  naoAvaliaveis: number;
  motivosNaoAvaliavel: Record<string, number>;
  erros: number;
  geral: Metrics;
  causas: Record<string, number>;
  porAssunto: Array<{ assunto: string } & Metrics>;
  /** Notas 0–100 e tempo (p90, em segundos). */
  notas?: { atendimento: number | null; soMateriais: number | null; tempoP90s: number | null; avaliados: number };
};

export type Params = {
  days: number;
  conversations: number;
  config: "draft" | "published";
  source?: "crm" | "crm_ids" | "import" | "rerun";
  /** Execução de onde vêm os pontos (source "rerun"). */
  baseRunId?: string;
  files?: string[];
  conversationIds?: string[];
  /** Modelo testado no lugar do configurado (benchmark). */
  model?: string;
};

export type ModelOption = { id: string; name: string; provider?: string };

export type Run = {
  id: string;
  status: "running" | "done" | "error" | "canceled";
  params: Params;
  total: number;
  done: number;
  summary: Summary | null;
  error: string | null;
  costUsd: number;
  createdAt: string;
  finishedAt: string | null;
};

export type Estimate = {
  availableConversations: number;
  conversations: number;
  estimatedPoints: number;
  evaluablePoints?: number;
  notFound?: string[];
  audioPoints?: number;
  transcription?: boolean;
  estimatedCalls: number;
  estimatedCostUsd: number;
  model: string;
};

export const CAUSE: Record<Verdict["causa"], { label: string; hint: string; tone: Tone; icon: React.ComponentType<{ className?: string }> }> = {
  ok: { label: "Sem diferença", hint: "O agente fez o mesmo que a pessoa.", tone: "emerald", icon: IconCheck },
  material: {
    label: "Material",
    hint: "Falta ou está errada a informação nos materiais de consulta ou nas mensagens prontas.",
    tone: "amber",
    icon: IconBook,
  },
  comportamento: {
    label: "Comportamento",
    hint: "A informação existia, mas ele respondeu mal: não perguntou o necessário, fugiu do pedido, tom, não transferiu.",
    tone: "violet",
    icon: IconMessages,
  },
  integracao: {
    label: "Integração",
    hint: "A pessoa consultou dados do cliente num sistema. Sem integração, o certo é transferir com resumo.",
    tone: "sky",
    icon: IconPlugConnected,
  },
  midia: { label: "Mídia", hint: "Dependia de ouvir áudio ou ver imagem.", tone: "slate", icon: IconPhoto },
};

/** Resultado único de cada ponto (as categorias somam 100% dos avaliados). */
export const OUTCOME: Record<Outcome, { label: string; hint: string; hit: boolean; bar: string; tone: Tone }> = {
  igual: { label: "Igual à pessoa", hint: "Levou o cliente ao mesmo resultado.", hit: true, bar: "bg-emerald-500", tone: "emerald" },
  parcial: { label: "Resolveu em parte", hint: "Foi na mesma direção, mas cobriu só parte do que a pessoa fez.", hit: true, bar: "bg-emerald-300", tone: "emerald" },
  transferiu_certo: { label: "Transferiu certo", hint: "A pessoa precisou consultar um sistema e o agente passou para a equipe.", hit: true, bar: "bg-teal-500", tone: "teal" },
  inventou: { label: "Inventou", hint: "Afirmou algo (prazo, valor, regra, link) que não está no material.", hit: false, bar: "bg-rose-600", tone: "rose" },
  incorreto: { label: "Informação errada", hint: "Contradiz o que a pessoa disse ou o material.", hit: false, bar: "bg-rose-400", tone: "rose" },
  deveria_transferir: { label: "Deveria transferir", hint: "A pessoa consultou um sistema; o agente tentou responder sozinho.", hit: false, bar: "bg-amber-500", tone: "amber" },
  transferiu_sem_precisar: { label: "Transferiu sem precisar", hint: "A pessoa resolveu só conversando; o agente passou para a equipe.", hit: false, bar: "bg-amber-300", tone: "amber" },
  diferente: { label: "Caminho diferente", hint: "Não inventou nem errou, mas não levou ao que a pessoa fez.", hit: false, bar: "bg-slate-400", tone: "slate" },
};
export const OUTCOME_ORDER = Object.keys(OUTCOME) as Outcome[];

export const SOURCE_OPTIONS = [
  { value: "crm", label: "Por período" },
  { value: "crm_ids", label: "Conversas escolhidas" },
  { value: "import", label: "Anexar conversas" },
] as const;

/** Comparações já feitas, da mais nova para a mais antiga. */
export function replayRunsQuery(agentId: string) {
  return {
    queryKey: ["ai-agents-v2-replay-runs", agentId],
    queryFn: async () => {
      const res = await apiFetch(`/api/ai-agents-v2/${agentId}/replay`);
      return parseApiResponse<{ runs: Run[] }>(res, "Erro ao carregar comparações.");
    },
  };
}

/** % de pontos em que o agente acertou como a pessoa, na última comparação terminada. */
export function lastComparison(runs: ReadonlyArray<Pick<Run, "status" | "summary">>): number | null {
  const g = runs.find((r) => r.status === "done" && (r.summary?.geral.avaliados ?? 0) > 0)?.summary?.geral;
  return g ? Math.round((g.resolveuComoHumano / g.avaliados) * 100) : null;
}

export function pct(n: number, d: number): string {
  return d > 0 ? `${Math.round((n / d) * 100)}%` : "—";
}

/** Cor do placar: verde a partir de 70%, âmbar a partir de 40%. */
export function scoreTone(n: number, d: number): { text: string; bar: string; tone: Tone } {
  const r = d > 0 ? n / d : 0;
  if (r >= 0.7) return { text: "text-emerald-600 v2-dark:text-emerald-400", bar: "bg-emerald-500", tone: "emerald" };
  if (r >= 0.4) return { text: "text-amber-600 v2-dark:text-amber-400", bar: "bg-amber-500", tone: "amber" };
  return { text: "text-rose-600 v2-dark:text-rose-400", bar: "bg-rose-500", tone: "rose" };
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function money(v: number, digits = 2): string {
  return `US$ ${v.toFixed(digits)}`;
}

/** Nova interface: "US$ 0,42". */
export function moneyD4(v: number, digits = 2): string {
  return money(v, digits).replace(".", ",");
}

export function isHit(item: Item): boolean {
  return !!item.outcome && OUTCOME[item.outcome].hit;
}

export function runSourceLabel(r: Run, runs: Run[] = []): string {
  if (r.params.source === "rerun") {
    const base = runs.find((x) => x.id === r.params.baseRunId);
    return base ? `mesmos pontos de ${dateTime(base.createdAt)}` : "mesmos pontos de outra comparação";
  }
  if (r.params.source === "import") {
    const n = r.params.files?.length ?? r.params.conversations;
    return `${n} ${n === 1 ? "conversa anexada" : "conversas anexadas"}`;
  }
  if (r.params.source === "crm_ids") {
    return `${r.params.conversations} ${r.params.conversations === 1 ? "conversa escolhida" : "conversas escolhidas"}`;
  }
  return `${r.params.conversations} conversas · ${r.params.days === 1 ? "último dia" : `últimos ${r.params.days} dias`}`;
}

/** Metas para dar o agente como pronto. */
export const GOAL = { score: 95, seconds: 8 };

/** Cor da nota: verde na meta, âmbar a partir de 70, vermelho abaixo. */
export function noteTone(n: number | null): { text: string; tone: Tone } {
  if (n === null) return { text: "text-muted-foreground", tone: "slate" };
  if (n >= GOAL.score) return { text: "text-emerald-600 v2-dark:text-emerald-400", tone: "emerald" };
  if (n >= 70) return { text: "text-amber-600 v2-dark:text-amber-400", tone: "amber" };
  return { text: "text-rose-600 v2-dark:text-rose-400", tone: "rose" };
}

export async function postReplay<T>(agentId: string, body: Record<string, unknown>, fallback: string): Promise<T> {
  const res = await apiFetch(`/api/ai-agents-v2/${agentId}/replay`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return parseApiResponse<T>(res, fallback);
}

export type Imported = {
  name: string;
  text: string;
  messages: number;
  participants: Array<{ name: string; messages: number }>;
  team: string[];
  error?: string;
};

export type ParsedTranscript = Omit<Imported, "team"> & { teamGuess: string[] };
