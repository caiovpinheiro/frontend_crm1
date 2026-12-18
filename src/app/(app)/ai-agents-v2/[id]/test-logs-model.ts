/** Conversas de teste: tipos, rótulos e chamadas usados pelas duas interfaces. */

import { apiFetch, parseApiResponse } from "@/lib/api";

export type TraceStep = { step: string; detail: string; at: number; data?: Record<string, unknown> };

export type Diagnosis = {
  resumo: string;
  causa: string;
  categoria: "configuracao" | "material" | "modelo" | "motor";
  correcoes: Array<{ onde: string; oque: string }>;
  pedidoParaDev: string | null;
  confianca: "alta" | "media" | "baixa";
};

export type Feedback = {
  comment: string;
  createdAt: string;
  diagnosis: Diagnosis | null;
  diagnosisError?: string;
};

export type TestTurn = {
  id: string;
  createdAt: string;
  isReset: boolean;
  inbound: string;
  reply: string | null;
  handoff: boolean;
  closed: boolean;
  error: string | null;
  stage: string | null;
  theme: string | null;
  rule: string | null;
  llmReason: string | null;
  trace: TraceStep[];
  /** Texto dos trechos da base que o modelo leu no turno. */
  sources?: Array<{ title: string; content: string; similarity: number | null }>;
  discardedActions: string[];
  latencyMs: number | null;
  tokens: number;
  feedback: Feedback | null;
  /** O que saiu de fato para o WhatsApp neste turno (texto e anexos). */
  deliveries?: Delivery[];
};

export type Delivery = { at: string; type: string; preview: string; status: string | null; error: string | null };

export const DELIVERY_TYPE: Record<string, string> = { text: "Texto", image: "Imagem", video: "Vídeo", audio: "Áudio", ptt: "Áudio", document: "Documento", interactive: "Botões" };

export function deliveryState(d: Delivery): { label: string; tone: "ok" | "fail" | "wait" } {
  const s = (d.status ?? "").toLowerCase();
  if (s === "failed" || s === "error") return { label: "falhou", tone: "fail" };
  if (s === "read") return { label: "lida", tone: "ok" };
  if (s === "delivered") return { label: "entregue", tone: "ok" };
  if (s === "sent") return { label: "enviada", tone: "ok" };
  if (s === "pending" || s === "queued") return { label: "na fila de envio", tone: "wait" };
  return { label: s || "sem situação", tone: "wait" };
}

export type TestContact = {
  contactId: string;
  name: string | null;
  phone: string | null;
  sessions: Array<{ startedAt: string; turns: TestTurn[] }>;
};

export type TestLogsResponse = { testNumbers: string[]; scope?: "test" | "all"; contacts: TestContact[] };

export const CATEGORY_LABEL: Record<Diagnosis["categoria"], string> = {
  configuracao: "Ajuste na configuração",
  material: "Ajuste no material de consulta",
  modelo: "Instrução mais clara para o modelo",
  motor: "Correção no motor (pedir ao dev)",
};

export const CONFIDENCE_LABEL: Record<Diagnosis["confianca"], string> = {
  alta: "confiança alta",
  media: "confiança média",
  baixa: "confiança baixa",
};

export function time(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function hourMinute(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** Última mensagem da sessão (o #reset abre a sessão, mas a conversa pode ser bem depois). */
export function lastActivity(session: { startedAt: string; turns: TestTurn[] }): string {
  return session.turns[session.turns.length - 1]?.createdAt ?? session.startedAt;
}

/** "27/09, 12:03 → 12:37": início (o #reset) e a última mensagem, quando não é o mesmo minuto. */
export function sessionLabel(session: { startedAt: string; turns: TestTurn[] }): string {
  const start = dateTime(session.startedAt);
  const end = lastActivity(session);
  const endLabel = new Date(end).toDateString() === new Date(session.startedAt).toDateString() ? hourMinute(end) : dateTime(end);
  return dateTime(end) === start ? start : `${start} → ${endLabel}`;
}

/** Passos que indicam problema — aparecem mesmo com o rastro recolhido. */
export function isProblem(step: TraceStep): boolean {
  if (step.step === "parada" || step.step === "limites") return true;
  if (step.step === "resposta" && step.detail.startsWith("NÃO enviada")) return true;
  if (step.step === "llm" && step.detail.startsWith("O modelo não respondeu")) return true;
  if (step.step === "base" && step.detail.startsWith("Falha")) return true;
  return false;
}

export async function fetchTestLogs(agentId: string): Promise<TestLogsResponse> {
  const res = await apiFetch(`/api/ai-agents-v2/${agentId}/test-logs?days=7`);
  return parseApiResponse<TestLogsResponse>(res, "Erro ao carregar conversas de teste.");
}

export async function sendFeedback(agentId: string, logId: string, comment: string): Promise<Feedback> {
  const res = await apiFetch(`/api/ai-agents-v2/${agentId}/test-logs/${logId}/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comment }),
  });
  const data = await parseApiResponse<{ feedback: Feedback }>(res, "Erro ao diagnosticar.");
  return data.feedback;
}
