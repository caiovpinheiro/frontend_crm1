/*
 * Endpoints REST de conversas usados pelo /inbox-v2.
 *
 * Cada funcao aqui espelha exatamente uma linha das tabelas 2.1-2.2
 * do contrato Fase 1 (`frontend/docs/inbox-api-contract.md`). NAO
 * mudar URL, metodo, query params ou body shape sem antes mudar o
 * backend correspondente.
 */

import { apiUrl } from "@/lib/api";
import { loadError } from "@/lib/load-error";

import {
  INBOX_SELECT_ALL_BLOCKED_MESSAGE,
  inboxFiltersBlockSelectAll,
  type ConversationListResponse,
  type ConversationListRow,
  type InboxFilters,
  type InboxTab,
  type TabCounts,
} from "./types";

export interface ListConversationsParams extends InboxFilters {
  tab: InboxTab | readonly InboxTab[];
  search?: string;
  /** GET `contactId` — tickets daquele contato (já existe no backend). */
  contactId?: string;
  perPage?: number;
  page?: number;
  cursor?: string;
}

/** Anexa os filtros do funil (responsável, canal, estágio, tags, origem) —
 *  compartilhado entre a listagem e a contagem para que os badges reflitam
 *  exatamente o mesmo recorte da lista. */
function appendInboxServerFilters(
  q: URLSearchParams,
  p: Partial<InboxFilters>,
): void {
  if (p.withoutOwner) q.set("withoutOwner", "1");
  else if (p.ownerIds?.length) q.set("ownerIds", p.ownerIds.join(","));
  else if (p.ownerId) q.set("ownerId", p.ownerId);
  if (p.channelIds?.length) q.set("channelIds", p.channelIds.join(","));
  else if (p.channel) q.set("channel", p.channel);
  if (p.stageIds?.length) q.set("stageIds", p.stageIds.join(","));
  else if (p.stageId) q.set("stageId", p.stageId);
  if (p.tagIds?.length) q.set("tagIds", p.tagIds.join(","));
  if (p.sources?.length) q.set("sources", p.sources.join(","));
  if (p.sessionExpiresWithinHours != null) {
    q.set("sessionExpiresWithinHours", String(p.sessionExpiresWithinHours));
  }
  if (p.windowState === "open" || p.windowState === "closed") {
    q.set("windowState", p.windowState);
  }
  if (p.painelException) q.set("painel", p.painelException);
}

function buildConversationsUrl(p: ListConversationsParams): string {
  const tabParam = typeof p.tab === "string" ? p.tab : p.tab.join(",");
  const q = new URLSearchParams({
    perPage: String(p.perPage ?? 60),
    tab: tabParam,
  });
  if (p.cursor) q.set("cursor", p.cursor);
  else if (p.page && p.page > 1) q.set("page", String(p.page));
  appendInboxServerFilters(q, p);
  if (p.sortBy) q.set("sortBy", p.sortBy);
  if (p.sortOrder) q.set("sortOrder", p.sortOrder);
  if (p.contactId) q.set("contactId", p.contactId);
  const s = p.search?.trim();
  if (s) q.set("search", s);
  return `/api/conversations?${q.toString()}`;
}

function isOpenInboxTicket(row: ConversationListRow) {
  return row.status !== "RESOLVED" && !row.closedAt;
}

function inboxTicketRecency(row: ConversationListRow) {
  return Date.parse(row.lastMessageAt ?? row.updatedAt ?? "") || 0;
}

/**
 * Conversa atual do contato na inbox: ticket OPEN primeiro, senão o mais recente.
 */
export async function findCurrentInboxConversationForContact(
  contactId: string,
): Promise<ConversationListRow | null> {
  const page = await listConversations({
    tab: "todos",
    contactId,
    page: 1,
    perPage: 50,
  });
  const rows = (page.items ?? []).filter(Boolean);
  if (rows.length === 0) return null;
  return rows.reduce((best, row) => {
    const bestOpen = isOpenInboxTicket(best);
    const rowOpen = isOpenInboxTicket(row);
    if (bestOpen !== rowOpen) return rowOpen ? row : best;
    return inboxTicketRecency(row) > inboxTicketRecency(best) ? row : best;
  });
}

/** GET /api/conversations?perPage&tab&ownerId&channel&stageId&tagIds&sortBy&sortOrder&search */
export async function listConversations(
  params: ListConversationsParams,
  signal?: AbortSignal,
): Promise<ConversationListResponse> {
  const res = await fetch(apiUrl(buildConversationsUrl(params)), signal ? { signal } : undefined);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw loadError(
      typeof data?.message === "string" ? data.message : "Erro ao carregar conversas",
      res.status,
    );
  }
  return data as ConversationListResponse;
}

const EMPTY_TAB_COUNTS: TabCounts = {
  todos: 0,
  abertas: 0,
  entrada: 0,
  esperando: 0,
  respondidas: 0,
  ligar: 0,
  agente_ia: 0,
  automacao: 0,
  resolvidos: 0,
  finalizados: 0,
  erro: 0,
};

function normalizeTabCounts(raw: unknown): TabCounts {
  const src =
    raw && typeof raw === "object" ? (raw as Partial<TabCounts>) : {};
  return { ...EMPTY_TAB_COUNTS, ...src };
}

/** GET /api/conversations?counts=1 (com filtros do funil + busca, para os
 *  badges refletirem o recorte ativo da lista). */
export async function fetchTabCounts(
  filters?: InboxFilters | null,
  search?: string | null,
  signal?: AbortSignal,
): Promise<TabCounts> {
  const q = new URLSearchParams({ counts: "1" });
  if (filters) appendInboxServerFilters(q, filters);
  const s = search?.trim();
  if (s) q.set("search", s);
  const res = await fetch(
    apiUrl(`/api/conversations?${q.toString()}`),
    signal ? { signal } : undefined,
  );
  if (!res.ok) {
    // Não gravar zeros no cache — um GET abortado/401 na navegação
    // zerava os badges com a lista ainda visível (keepPreviousData).
    throw new Error("Falha ao carregar contagem das abas.");
  }
  return normalizeTabCounts(await res.json());
}

/**
 * GET /api/conversations/:id — CUID ou número público (`?c=332843`).
 * O backend resolve dígitos pelo `number` da org (`getConversationById`).
 */
export async function getConversation(
  conversationId: string,
): Promise<ConversationListRow> {
  const id = conversationId.trim();
  if (!id) {
    throw new Error("Conversa não encontrada ou sem permissão");
  }
  const res = await fetch(apiUrl(`/api/conversations/${encodeURIComponent(id)}`));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string"
        ? data.message
        : "Conversa não encontrada ou sem permissão",
    );
  }
  return data as ConversationListRow;
}

/** GET /api/conversations?ids=a,b,c — hidrata cards em um round-trip (SSE). */
export async function getConversationsByIds(
  ids: string[],
): Promise<ConversationListRow[]> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))].slice(0, 80);
  if (unique.length === 0) return [];
  const q = new URLSearchParams({
    ids: unique.join(","),
    perPage: String(unique.length),
  });
  const res = await fetch(apiUrl(`/api/conversations?${q.toString()}`));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string" ? data.message : "Erro ao hidratar conversas",
    );
  }
  const items = Array.isArray((data as ConversationListResponse).items)
    ? (data as ConversationListResponse).items
    : [];
  return items.filter(Boolean) as ConversationListRow[];
}

/** GET /api/conversations?perPage=80&sortBy=updatedAt&sortOrder=desc — picker do Forward */
export async function listConversationsForForwardPicker(): Promise<ConversationListResponse> {
  const res = await fetch(
    apiUrl("/api/conversations?perPage=80&sortBy=updatedAt&sortOrder=desc"),
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string" ? data.message : "Erro ao carregar lista",
    );
  }
  return data as ConversationListResponse;
}

export type ConversationActionPayload =
  | {
      action: "resolve";
      tabulationId?: string | null;
      /** Só o backend aceita se o user for ADMIN. Agentes: ignorado. */
      skipAutomations?: boolean;
      /** Acompanhar: fica na aba Resolvendo e mantém o agente. */
      followUp?: boolean;
    }
  | { action: "reopen" }
  | {
      action: "assign";
      assignedToId: string | null;
      /** "Manter dono do negócio"; ausente = regra do departamento. */
      keepDealOwner?: boolean;
    }
  | {
      action: "transfer";
      assignedToId?: string | null;
      departmentId?: string | null;
      /** "Manter dono do negócio"; ausente = regra do departamento. */
      keepDealOwner?: boolean;
    };

/** Resultado da Distribuição Inteligente acionada por uma transferência para departamento. */
export interface TransferDistributionResult {
  success: boolean;
  reason: string;
  selectedUserId: string | null;
  selectedUserName: string | null;
}

export type TabulationNode = {
  id: string;
  /** ID amigável sequencial por organização (não o CUID). */
  number?: number;
  parentId: string | null;
  name: string;
  color: string | null;
  position: number;
  active: boolean;
  children: TabulationNode[];
};

export interface TabulationDepartmentGroup {
  departmentId: string;
  departmentName: string;
  requireTabulationOnClose: boolean;
  tree: TabulationNode[];
}

export interface TabulationsResponse {
  departmentId: string | null;
  userId?: string | null;
  requireTabulationOnClose: boolean;
  tree: TabulationNode[];
  groups?: TabulationDepartmentGroup[];
}

/** GET /api/tabulations?departmentId= | ?userId= — leitura para agentes */
export async function getTabulations(scope: {
  departmentId?: string | null;
  userId?: string | null;
}): Promise<TabulationsResponse> {
  async function load(departmentId?: string | null, userId?: string | null) {
    const params = new URLSearchParams();
    if (departmentId) params.set("departmentId", departmentId);
    else if (userId) params.set("userId", userId);
    else {
      throw new Error("departmentId ou userId eh obrigatorio.");
    }
    const res = await fetch(apiUrl(`/api/tabulations?${params.toString()}`));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof data?.message === "string" ? data.message : "Erro ao carregar tabulacoes",
      );
    }
    return data as TabulationsResponse;
  }

  const primary = await load(
    scope.departmentId,
    scope.departmentId ? null : scope.userId,
  );
  const groups = primary.groups ?? [];
  const hasLeaves =
    groups.some((g) => g.tree.length > 0) || primary.tree.length > 0;
  if (!hasLeaves && scope.departmentId && scope.userId) {
    return load(null, scope.userId);
  }
  return primary;
}

/**
 * Retorno de POST /api/conversations/:id/actions.
 * - `resolve`: `conversation` traz o estado atualizado (status=RESOLVED).
 * - `reopen`: modelo de ticket — o backend cria uma NOVA conversa vinculada
 *   ao mesmo contato/canal e retorna o novo id em `conversation.id`; o id
 *   antigo vem em `previousConversationId` para logs/navegacao.
 * - `assign`: `conversation` traz o novo assignedTo.
 */
export interface ConversationActionResponse {
  conversation: ConversationListRow;
  /** Presente apenas em `reopen` (modelo de ticket). */
  previousConversationId?: string;
  /** Presente em `transfer` quando um departamento foi definido (distribuição). */
  distribution?: TransferDistributionResult | null;
}

/** Erro tipado de ação de conversa (ex.: TABULATION_REQUIRED). */
export class ConversationActionError extends Error {
  code?: string;
  departmentId?: string | null;
  userId?: string | null;

  constructor(
    message: string,
    opts?: { code?: string; departmentId?: string | null; userId?: string | null },
  ) {
    super(message);
    this.name = "ConversationActionError";
    this.code = opts?.code;
    this.departmentId = opts?.departmentId ?? null;
    this.userId = opts?.userId ?? null;
  }
}

/** POST /api/conversations/:id/actions */
export async function postConversationAction(
  conversationId: string,
  payload: ConversationActionPayload,
): Promise<ConversationActionResponse> {
  const res = await fetch(apiUrl(`/api/conversations/${conversationId}/actions`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ConversationActionError(
      typeof data?.message === "string" ? data.message : "Erro ao executar acao",
      {
        code: typeof data?.code === "string" ? data.code : undefined,
        departmentId:
          typeof data?.departmentId === "string" ? data.departmentId : null,
        userId: typeof data?.userId === "string" ? data.userId : null,
      },
    );
  }
  return data as ConversationActionResponse;
}

/** POST /api/conversations/:id/read */
export async function markConversationRead(conversationId: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/conversations/${conversationId}/read`), {
    method: "POST",
  });
  if (!res.ok) throw new Error("Falha ao marcar como lida");
}

/** POST /api/conversations/:id/typing — fire-and-forget */
export function postTyping(conversationId: string): void {
  void fetch(apiUrl(`/api/conversations/${conversationId}/typing`), {
    method: "POST",
  }).catch(() => {});
}

/** POST /api/conversations/:id/pin-note */
export async function pinConversationNote(
  conversationId: string,
  messageId: string | null,
): Promise<void> {
  const res = await fetch(apiUrl(`/api/conversations/${conversationId}/pin-note`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messageId }),
  });
  if (!res.ok) throw new Error("Falha ao fixar nota");
}

export type BulkAction = "resolve" | "reopen" | "delete" | "assign";

export interface BulkActionResult {
  updated?: number;
  /** IDs pulados por regra do backend (ex.: dept exige tabulacao). */
  skipped?: string[];
  /**
   * Presente quando a acao roda de forma ASSINCRONA no leads-worker
   * (lote acima do teto sync). O frontend polla `/api/bulk-operations/[id]`
   * e usa toast.loading até o persist.
   */
  operationId?: string;
  /** Total de conversas que serao processadas pelo worker (modo async). */
  total?: number;
}

/** POST /api/conversations/bulk */
export async function postBulkAction(
  ids: string[],
  action: BulkAction,
  extra?: Record<string, unknown> & { allInFilter?: boolean; filters?: InboxFilters },
): Promise<BulkActionResult> {
  // Última trava: o servidor ignora estes filtros e o lote agiria sobre
  // conversas que a pessoa não está vendo. Encerrar em massa não tem volta.
  if (extra?.allInFilter && inboxFiltersBlockSelectAll(extra.filters ?? {})) {
    throw new Error(INBOX_SELECT_ALL_BLOCKED_MESSAGE);
  }
  // Ordenação não faz parte do contrato do lote (undefined some no JSON).
  const filters = extra?.filters && {
    ...extra.filters,
    sortBy: undefined,
    sortOrder: undefined,
  };
  const res = await fetch(apiUrl("/api/conversations/bulk"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, action, ...extra, filters }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string" ? data.message : "Falha em acao em lote",
    );
  }
  return (data ?? {}) as BulkActionResult;
}

export type ActiveAutomationDto = {
  contextId: string;
  automationId: string;
  name: string;
  status: "RUNNING" | "PAUSED";
  stepLabel: string | null;
  timeoutAt: string | null;
  updatedAt: string;
};

/** GET /api/conversations/:id/active-automations — chip "robô em execução" */
export async function getActiveAutomations(
  conversationId: string,
): Promise<{ items: ActiveAutomationDto[] }> {
  const res = await fetch(
    apiUrl(`/api/conversations/${conversationId}/active-automations`),
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string" ? data.message : "Erro ao carregar automações ativas",
    );
  }
  return data as { items: ActiveAutomationDto[] };
}

/** GET /api/contacts/:id/active-automations — botão "Robôs ativos" (inbox/deal) */
export async function getContactActiveAutomations(
  contactId: string,
): Promise<{ items: ActiveAutomationDto[] }> {
  const res = await fetch(
    apiUrl(`/api/contacts/${contactId}/active-automations`),
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string" ? data.message : "Erro ao carregar automações ativas",
    );
  }
  return data as { items: ActiveAutomationDto[] };
}

export type AutomationHistoryDto = {
  contextId: string;
  automationId: string;
  name: string;
  status: "COMPLETED" | "TIMED_OUT";
  startedAt: string;
  finishedAt: string;
};

/** GET /api/contacts/:id/automation-history — histórico de execuções encerradas */
export async function getContactAutomationHistory(
  contactId: string,
): Promise<{ items: AutomationHistoryDto[] }> {
  const res = await fetch(
    apiUrl(`/api/contacts/${contactId}/automation-history`),
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string" ? data.message : "Erro ao carregar histórico",
    );
  }
  return data as { items: AutomationHistoryDto[] };
}

/** DELETE /api/contacts/:id/active-automations/:contextId — interromper automação */
export async function cancelContactAutomation(
  contactId: string,
  contextId: string,
): Promise<void> {
  const res = await fetch(
    apiUrl(`/api/contacts/${contactId}/active-automations/${contextId}`),
    { method: "DELETE" },
  );
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      typeof data?.message === "string" ? data.message : "Erro ao interromper o robô",
    );
  }
}

/** POST /api/conversations/create */
export async function createConversation(payload: {
  contactId?: string;
  phone?: string;
  channelId: string;
  message?: string;
}): Promise<{ conversation: { id: string } }> {
  const res = await fetch(apiUrl("/api/conversations/create"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string" ? data.message : "Erro ao criar conversa",
    );
  }
  return data as { conversation: { id: string } };
}
