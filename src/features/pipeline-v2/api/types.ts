/*
 * Tipos compartilhados pela camada de API do /pipeline/kanban-v2.
 * Espelham os DTOs reais do backend (mantemos o shape exato usado
 * pelo `/api/pipelines/:id/board` para preservar invalidação cruzada
 * com a tela legada).
 */

export type StatusFilter = "OPEN" | "WON" | "LOST" | "ALL";

export interface BoardDealDto {
  id: string;
  number?: number;
  title: string;
  value: number | string;
  status: string;
  /** Motivo da perda (tabulação) — preenchido quando status = LOST. */
  lostReason?: string | null;
  position: number;
  expectedClose: string | null;
  createdAt: string;
  updatedAt: string;
  isRotting: boolean;
  priority?: "HIGH" | "MEDIUM" | "LOW";
  contact: {
    id: string;
    /** Número sequencial do contato por org (1, 2, 3…). */
    number?: number | null;
    name: string;
    email: string | null;
    phone?: string | null;
    avatarUrl?: string | null;
  } | null;
  owner: { id: string; name: string; avatarUrl?: string | null; type?: string | null } | null;
  lastMessage: {
    /** Id interno da Message — casa com `internalId` do SSE message_status. */
    id?: string;
    /** wamid / externalId — casa com `messageId` do SSE (bolha no chat). */
    externalId?: string | null;
    content: string;
    createdAt: string;
    direction: string;
    /** Status de entrega (outbound). Espelha Message.sendStatus. */
    sendStatus?: string | null;
    /** Motivo quando sendStatus=failed. */
    sendError?: string | null;
  } | null;
  /**
   * Inbounds aguardando resposta (até 5), ordem cronológica.
   * Alimenta o tooltip em balões no DealCard quando unread > 1.
   */
  awaitingMessages?: Array<{ content: string; createdAt: string }> | null;
  /** Última mensagem do CLIENTE — texto exibido no card (kanban/Flow). */
  lastInboundMessage?: { content: string; createdAt: string } | null;
  channel?: string | null;
  productName?: string | null;
  productType?: "PRODUCT" | "SERVICE" | null;
  tags?: { id: string; name: string; color: string }[];
  pendingActivities?: number;
  hasOverdueActivity?: boolean;
  unreadCount?: number;
  /*
   * Campos do board para o card da nova interface (backend #449). Opcionais:
   * backend antigo não manda, e o card não mostra a linha correspondente.
   */
  /** Entrada na etapa atual (ISO). `null` = histórico não fecha. */
  stageEnteredAt?: string | null;
  /** Próxima tarefa pendente do negócio. */
  nextActivity?: BoardNextActivityDto | null;
  /** Automação em andamento para o contato do negócio. */
  automationRun?: BoardAutomationRunDto | null;
  /** Data do ganho/perda (ISO). */
  closedAt?: string | null;
  /**
   * Campos personalizados marcados para o card (ponto de backend: marcação `customFields.kanbanCard` nas
   * configurações da organização; o board manda os valores já filtrados, na ordem da marcação). Ausente
   * (backend atual) = o card fica como hoje.
   */
  cardFields?: BoardCardFieldDto[];
}

export interface BoardCardFieldDto {
  fieldId: string;
  label: string;
  /** Tipo do campo (TEXT, NUMBER, DATE, BOOLEAN, SELECT, MULTI_SELECT, URL…), como em `dealPanelFields`. */
  type?: string | null;
  value: string | null;
}

export interface BoardNextActivityDto {
  id: string;
  type: "CALL" | "EMAIL" | "MEETING" | "TASK" | "NOTE" | "WHATSAPP" | "OTHER" | string;
  title: string;
  dueAt: string | null;
  overdue: boolean;
}

export interface BoardAutomationRunDto {
  automationId: string;
  automationName: string;
  /** 1…stepCount; `null` quando o passo não é conhecido. */
  stepIndex: number | null;
  stepCount: number;
  status: "RUNNING" | "PAUSED" | string;
}

export interface BoardStageDto {
  id: string;
  name: string;
  /** Número sequencial no funil para `?stage=3`. */
  number?: number;
  /** Slug legado — leitura de bookmarks antigos; não gravar na URL. */
  slug?: string;
  color: string;
  position: number;
  winProbability: number;
  rottingDays: number;
  pipelineId?: string;
  isIncoming?: boolean;
  /** Estágios terminais fixos (estilo Kommo) — sempre os 2 últimos. */
  isWon?: boolean;
  isLost?: boolean;
  /** Custom fields do negócio exigidos para entrar nesta etapa. */
  requiredDealFieldIds?: string[];
  conversionRate?: number;
  avgDaysInStage?: number;
  totalCount?: number;
  /**
   * Valor (reais) de TODOS os negócios da etapa com os filtros do board, não
   * só dos cards carregados (backend #449). Ausente = backend antigo.
   */
  totalValue?: number;
  loadedCount?: number;
  hasMore?: boolean;
  offset?: number;
  /**
   * Cursor opaco depois do último card carregado — "carregar mais" pede só
   * os próximos cards desta etapa (POST /board/columns). `null` = nada a
   * carregar por cursor; ausente = backend antigo (usa `offsetByStage`).
   */
  nextCursor?: string | null;
  deals: BoardDealDto[];
}

/** Uma página de cards de UMA etapa (POST /api/pipelines/:id/board/columns). */
export interface BoardColumnPageDto {
  stageId: string;
  deals: BoardDealDto[];
  /** Total atual da etapa com os mesmos filtros do board. */
  totalCount?: number;
  /** Valor de todos os negócios da etapa, com os mesmos filtros (backend #449). */
  totalValue?: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface PipelineListItemDto {
  id: string;
  name: string;
  /** Número sequencial por org para `?pipeline=12`. */
  number?: number;
  /** Slug legado — leitura de bookmarks antigos; não gravar na URL. */
  slug?: string;
  isDefault?: boolean;
  /**
   * Estágios do funil (retornados pelo GET /api/pipelines) — usados
   * pelo MoveToStageMenu para permitir troca cross-pipeline sem uma
   * segunda requisição por funil.
   */
  stages?: PipelineListStageDto[];
}

export interface PipelineListStageDto {
  id: string;
  name: string;
  /** Número sequencial no funil para `?stage=3`. */
  number?: number;
  /** Slug legado — leitura de bookmarks antigos; não gravar na URL. */
  slug?: string;
  color: string | null;
  position: number;
  isWon?: boolean;
  isLost?: boolean;
  /** Total de negócios na etapa (GET /api/pipelines). */
  dealCount?: number;
  /** Campos do negócio exigidos para entrar na etapa (GET /api/pipelines). */
  requiredDealFieldIds?: string[];
}
