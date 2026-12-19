/*
 * Camada de API da Distribuição Inteligente (frontend).
 *
 * Endpoints (backend, todos gateados por widget `smart_distribution`):
 *   GET   /api/distribution/responsibles            -> { responsibles }
 *   PATCH /api/distribution/responsibles/[userId]   -> { responsible }
 *   POST  /api/distribution/simulate                -> DistributionResult
 *   POST  /api/distribution/execute                 -> DistributionResult
 *   POST  /api/agents/[userId]/status               -> presença online/offline
 */

import { apiUrl } from "@/lib/api";
import { isPageMockMode } from "@/lib/page-mock-mode";
import { isPreviewMode } from "@/lib/preview-mode";
import { isUiD4Now } from "@/lib/ui-variant";

import type {
  AgentOnlineStatus,
  DistributionResult,
  PendingResponse,
  RedistributeInput,
  RedistributeResult,
  ResponsiblesResponse,
  RetryResult,
  UpdateResponsibleInput,
} from "./types";
import { normalizeExecuteDistributionResult } from "./outcome-toast";
import {
  MOCK_DISTRIBUTION_PENDING,
  MOCK_DISTRIBUTION_RESPONSIBLES,
} from "./mock";

async function getJson<T>(path: string, errLabel: string): Promise<T> {
  const res = await fetch(apiUrl(path));
  const text = await res.text();
  if (!res.ok) {
    let message = errLabel;
    try {
      const parsed = JSON.parse(text) as { message?: unknown };
      if (typeof parsed?.message === "string") message = parsed.message;
    } catch {
      /* corpo nao-JSON */
    }
    throw new Error(message);
  }
  if (!text.trim()) {
    throw new Error("Sessão expirada ou backend indisponível. Recarregue e faça login.");
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("Sessão não reconhecida pelo backend. Recarregue e faça login.");
  }
}

async function sendJson<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body: unknown,
  errLabel: string,
): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = errLabel;
    try {
      const parsed = JSON.parse(text) as { message?: unknown };
      if (typeof parsed?.message === "string") message = parsed.message;
    } catch {
      /* corpo nao-JSON */
    }
    throw new Error(message);
  }
  if (!text.trim()) return undefined as unknown as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined as unknown as T;
  }
}

export function fetchResponsibles(): Promise<ResponsiblesResponse> {
  // Só na D4 e no preview o `fetch` é atendido por `preview-mocks` (mudanças ficam em memória); a clássica mostra o que sempre mostrou.
  if (isPageMockMode() && !(isPreviewMode() && isUiD4Now())) {
    return Promise.resolve(MOCK_DISTRIBUTION_RESPONSIBLES);
  }
  return getJson<ResponsiblesResponse>(
    "/api/distribution/responsibles",
    "Erro ao carregar responsáveis.",
  );
}

export function updateResponsible(
  userId: string,
  input: UpdateResponsibleInput,
): Promise<{ responsible: unknown }> {
  return sendJson(
    `/api/distribution/responsibles/${userId}`,
    "PATCH",
    input,
    "Erro ao atualizar responsável.",
  );
}

export function redistributeResponsible(
  userId: string,
  input: RedistributeInput,
): Promise<{ result: RedistributeResult }> {
  return sendJson(
    `/api/distribution/responsibles/${userId}/redistribute`,
    "POST",
    input,
    "Erro ao redistribuir fila.",
  );
}

export function simulateDistribution(): Promise<DistributionResult> {
  return sendJson<DistributionResult>(
    "/api/distribution/simulate",
    "POST",
    {},
    "Erro ao simular distribuição.",
  );
}

export type ExecuteDistributionInput = {
  dealId?: string;
  contactId?: string;
  conversationId?: string;
  distributionType?: string | null;
  departmentId?: string;
  departmentIds?: string[];
  /** Redistribui mesmo com responsável atual (handoff manual). */
  reassign?: boolean;
  /** "Manter dono do negócio" (só a conversa); ausente = regra do departamento. */
  keepDealOwner?: boolean;
};

export async function executeDistribution(
  input: ExecuteDistributionInput,
): Promise<DistributionResult> {
  const raw = await sendJson<unknown>(
    "/api/distribution/execute",
    "POST",
    input,
    "Erro ao executar distribuição.",
  );
  const normalized = normalizeExecuteDistributionResult(raw);
  if (normalized) return normalized;
  throw new Error("Erro ao executar distribuição.");
}

export async function setAgentStatus(
  userId: string,
  status: AgentOnlineStatus,
): Promise<void> {
  const res = await fetch(apiUrl(`/api/agents/${userId}/status`), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = "Erro ao alterar status.";
    try {
      const parsed = JSON.parse(text) as { message?: unknown };
      if (typeof parsed?.message === "string") message = parsed.message;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  if (text.trim()) {
    try {
      const body = JSON.parse(text) as { _migrationPending?: boolean };
      if (body._migrationPending) {
        throw new Error(
          "Não foi possível gravar o status. Tente novamente ou recarregue a página.",
        );
      }
    } catch (e) {
      if (e instanceof Error && e.message.includes("Não foi possível")) throw e;
    }
  }
}

export const PENDING_PAGE_SIZE = 50;

export function fetchPending(opts?: {
  cursor?: string | null;
  limit?: number;
}): Promise<PendingResponse> {
  // Só na D4 e no preview o `fetch` é atendido por `preview-mocks` (mudanças ficam em memória); a clássica mostra o que sempre mostrou.
  if (isPageMockMode() && !(isPreviewMode() && isUiD4Now())) {
    return Promise.resolve(MOCK_DISTRIBUTION_PENDING);
  }
  const sp = new URLSearchParams();
  sp.set("limit", String(opts?.limit ?? PENDING_PAGE_SIZE));
  if (opts?.cursor) sp.set("cursor", opts.cursor);
  return getJson<PendingResponse>(
    `/api/distribution/pending?${sp.toString()}`,
    "Erro ao carregar a fila de espera.",
  );
}

export function retryPending(): Promise<RetryResult> {
  return sendJson<RetryResult>(
    "/api/distribution/pending/retry",
    "POST",
    {},
    "Erro ao reprocessar a fila de espera.",
  );
}

export type OrgDistributionMode = "smart" | "leads";

export interface DistributionSettings {
  respectDepartment: boolean;
  autoOnInbound: boolean;
  /** Kill switch do motor. Default true quando a API ainda não manda o campo. */
  enabled: boolean;
  /**
   * Departamento que recebe os leads sem departamento (só vale com
   * `respectDepartment` ligado). null = distribui para todos os elegíveis.
   */
  fallbackDepartmentId: string | null;
  /** Motor do bloco Executar distribuição. Default smart. */
  mode: OrgDistributionMode;
}

function parseMode(value: unknown): OrgDistributionMode {
  return value === "leads" ? "leads" : "smart";
}

export function fetchDistributionSettings(): Promise<DistributionSettings> {
  return getJson<DistributionSettings>(
    "/api/distribution/settings",
    "Erro ao carregar configurações de distribuição.",
  ).then((s) => ({
    respectDepartment: Boolean(s.respectDepartment),
    autoOnInbound: s.autoOnInbound !== false,
    enabled: s.enabled !== false,
    fallbackDepartmentId: s.fallbackDepartmentId ?? null,
    mode: parseMode(s.mode),
  }));
}

/** Atualização parcial: envie só as chaves que quer alterar. */
export async function updateDistributionSettings(
  input: Partial<DistributionSettings>,
): Promise<DistributionSettings> {
  const raw = await sendJson<Partial<DistributionSettings> | undefined>(
    "/api/distribution/settings",
    "PUT",
    input,
    "Erro ao salvar configurações de distribuição.",
  );
  // Backend antigo devolve o objeto SEM `enabled` e ignora a chave em silêncio.
  // Sem esta checagem o botão diz "desligada" e o motor continua rodando.
  if (input.enabled !== undefined && typeof raw?.enabled !== "boolean") {
    throw new Error(
      "Backend ainda não suporta ligar/desligar a distribuição. Atualize a API.",
    );
  }
  if (input.mode !== undefined && raw?.mode !== input.mode) {
    throw new Error(
      "Backend ainda não suporta o modo Por Leads. Atualize a API.",
    );
  }
  return {
    respectDepartment: Boolean(raw?.respectDepartment),
    autoOnInbound: raw?.autoOnInbound !== false,
    enabled: raw?.enabled !== false,
    fallbackDepartmentId: raw?.fallbackDepartmentId ?? null,
    mode: parseMode(raw?.mode),
  };
}

export interface DistributionLog {
  id: string;
  createdAt: string;
  success: boolean;
  reason: string;
  triggerSource: string;
  selectedUserId: string | null;
  selectedUserName: string | null;
  contactId: string | null;
  contactName: string | null;
  contactPhone: string | null;
  conversationId: string | null;
  conversationNumber?: number | null;
  departmentId: string | null;
  departmentName: string | null;
}

export interface DistributionLogsPage {
  items: DistributionLog[];
  nextCursor: string | null;
}

export interface DepartmentDistributionStat {
  departmentId: string | null;
  departmentName: string;
  distributed: number;
  distributedByAi: number;
  pending: number;
}

export interface DepartmentDistributionStatsResponse {
  departments: DepartmentDistributionStat[];
}

export function fetchDistributionLogs(
  cursor?: string | null,
  limit = 40,
): Promise<DistributionLogsPage> {
  const sp = new URLSearchParams();
  if (cursor) sp.set("cursor", cursor);
  sp.set("limit", String(limit));
  return getJson<DistributionLogsPage>(
    `/api/distribution/logs?${sp.toString()}`,
    "Erro ao carregar o histórico de distribuições.",
  );
}

export function fetchDistributionDepartmentStats(): Promise<DepartmentDistributionStatsResponse> {
  return getJson<DepartmentDistributionStatsResponse>(
    "/api/distribution/department-stats",
    "Erro ao carregar estatísticas por departamento.",
  );
}
