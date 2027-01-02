/*
 * Endpoints do Kanban v2.
 *
 * Espelha exatamente as URLs usadas pela tela legada
 * (`/api/pipelines/:id/board` GET com `?status=OPEN`) — preserva o
 * cache compartilhado por query key.
 */

import { apiUrl } from "@/lib/api";
import { loadError } from "@/lib/load-error";

import { isStaleBoardResponse, postJsonConditional } from "./board-conditional";

import type { AdvancedDealFilters } from "@/components/pipeline/kanban-filters/types";

import type {
  BoardColumnPageDto,
  BoardStageDto,
  PipelineListItemDto,
  StatusFilter,
} from "./types";

/** Corpo de `GET /api/pipelines` → lista (também usado pelo bootstrap). */
export function normalizePipelineList(data: unknown): PipelineListItemDto[] {
  if (Array.isArray(data)) return data as PipelineListItemDto[];
  const rec = (data ?? {}) as { pipelines?: PipelineListItemDto[]; items?: PipelineListItemDto[] };
  return rec.pipelines ?? rec.items ?? [];
}

/** GET /api/pipelines */
export async function listPipelines(): Promise<PipelineListItemDto[]> {
  const res = await fetch(apiUrl("/api/pipelines"));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw loadError(
      typeof data?.message === "string" ? data.message : "Erro ao carregar pipelines",
      res.status,
    );
  }
  return normalizePipelineList(data);
}

/**
 * POST /api/pipelines/:id/archive — soft-archive do pipeline (ADMIN only).
 *
 * Exige senha de login no corpo (reautenticação); backend responde 403 se a
 * senha estiver errada e 409 se for o último pipeline restante. O pipeline
 * some das listagens (`listPipelines`/board) após sucesso, mas os dados
 * (stages/deals) permanecem no banco — não é um DELETE definitivo.
 */
export async function archivePipeline(pipelineId: string, password: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/pipelines/${pipelineId}/archive`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const fallback =
      res.status === 403
        ? "Senha incorreta."
        : res.status === 409
          ? "Não é possível apagar o único pipeline restante."
          : "Erro ao apagar pipeline.";
    throw new Error(typeof data?.message === "string" ? data.message : fallback);
  }
}

/**
 * Ordenação opcional dos cards dentro de cada coluna. Quando omitida,
 * o backend cai no default histórico (`position asc` = ordem manual
 * de drag-and-drop). Espelha os params aceitos pelo route handler em
 * `backend_crm1/src/app/api/pipelines/[id]/board/route.ts`.
 *
 * Hoje o frontend usa dois campos server-side:
 *   - `field: "createdAt"` — opções `created_newest`/`created_oldest`
 *     do kebab "Ordenar cards".
 *   - `field: "lastInteraction"` — opções `interaction_newest`/
 *     `interaction_oldest` (última atualização da conversa do contato).
 *
 * Para os demais sorts (`name_*`) a ordenação continua client-side
 * porque o backend ainda não suporta esses campos.
 */
export interface BoardSortParam {
  field: "createdAt" | "lastInteraction";
  direction: "asc" | "desc";
}

/** GET /api/pipelines/:id/board?status=OPEN[&sort=createdAt&direction=desc][&perStage=50] */
export async function getBoard(
  pipelineId: string,
  status: StatusFilter = "OPEN",
  sort?: BoardSortParam,
  perStage?: number,
  signal?: AbortSignal,
  /** Aviso `X-Board-Stale` da resposta (ver `isStaleBoardResponse`). */
  onStale?: (stale: boolean) => void,
): Promise<BoardStageDto[]> {
  const params = new URLSearchParams();
  if (status !== "OPEN") params.set("status", status);
  if (sort) {
    params.set("sort", sort.field);
    params.set("direction", sort.direction);
  }
  if (perStage) {
    params.set("perStage", String(perStage));
    // Nome novo do mesmo parâmetro (backend com `limit` por etapa). O
    // backend atual ignora; o novo pode ler qualquer um dos dois.
    params.set("limit", String(perStage));
  }
  const q = params.toString();
  // ETag (gate C): o navegador guarda o corpo e revalida com `If-None-Match`;
  // 304 vira o 200 guardado sem o JS ver.
  const res = await fetch(apiUrl(`/api/pipelines/${pipelineId}/board${q ? `?${q}` : ""}`), {
    cache: "no-cache",
    ...(signal ? { signal } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw loadError(
      typeof data?.message === "string" ? data.message : "Erro ao carregar quadro",
      res.status,
    );
  }
  onStale?.(isStaleBoardResponse(res));
  if (Array.isArray(data)) return data as BoardStageDto[];
  return (Array.isArray(data.stages) ? data.stages : []) as BoardStageDto[];
}

/**
 * POST /api/pipelines/:id/board — busca/filtragem server-side varrendo
 * TODO o pipeline (não só os 100 primeiros por coluna do GET).
 *
 * Por que existe: o GET pagina 100 deals por coluna; quando a busca é
 * client-side em cima do que já carregou, deals nas posições 101+ nunca
 * aparecem (ex.: deal #4129 em coluna com 671 cards). O POST aceita
 * `filters.search` e usa `findContactIdsByPhoneDigits` server-side
 * (telefone normalizado) + match em `Deal.number` quando numérico —
 * achados que o filtro client-side jamais conseguiria.
 *
 * Modo de uso (de `useBoardSearch`): ativar SÓ quando há termo de busca
 * digitado (≥3 chars + debounce). Sem busca, continuar usando `getBoard`.
 */
export async function getBoardFiltered(
  pipelineId: string,
  opts: {
    status?: StatusFilter;
    filters?: AdvancedDealFilters;
    sort?: BoardSortParam;
    perStage?: number;
    /** "Carregar mais" cumulativo: stageId → quantos cards além de `perStage`. */
    offsetByStage?: Record<string, number>;
    signal?: AbortSignal;
    /** Aviso `X-Board-Stale` da resposta (ver `isStaleBoardResponse`). */
    onStale?: (stale: boolean) => void;
  },
): Promise<BoardStageDto[]> {
  const body: Record<string, unknown> = {};
  // Espelha o GET /board: default OPEN. Nunca promover OPEN → ALL
  // (bug 24/jul/26: isso varria WON+LOST e explodia CPU/DB no POST).
  body.status = opts.status ?? "OPEN";
  if (opts.filters) body.filters = opts.filters;
  if (opts.sort) {
    body.sort = opts.sort.field;
    body.direction = opts.sort.direction;
  }
  if (opts.perStage) {
    body.perStage = opts.perStage;
    // Idem GET: `limit` é o nome novo do tamanho da página por etapa.
    body.limit = opts.perStage;
  }
  if (opts.offsetByStage && Object.keys(opts.offsetByStage).length > 0) {
    body.offsetByStage = opts.offsetByStage;
  }

  // POST condicional (gate C): `If-None-Match` do último 200 deste pedido;
  // 304 = mesmo quadro, reaproveita o corpo guardado.
  const res = await postJsonConditional(
    apiUrl(`/api/pipelines/${pipelineId}/board`),
    JSON.stringify(body),
    opts.signal,
  );
  const data = (res.data ?? {}) as { message?: unknown; stages?: unknown };
  if (!res.ok) {
    throw new Error(
      typeof data?.message === "string" ? data.message : "Erro ao buscar no quadro",
    );
  }
  opts.onStale?.(res.stale);
  if (Array.isArray(data)) return data as BoardStageDto[];
  return (Array.isArray(data.stages) ? data.stages : []) as BoardStageDto[];
}

/**
 * Falha do "carregar mais" por cursor. `fallback: true` = o backend não
 * sabe atender por cursor (rota inexistente, cursor recusado) e o chamador
 * deve voltar ao `offsetByStage`; `routeMissing` = nem adianta tentar de novo.
 */
export class BoardColumnsError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
  ) {
    super(message);
    this.name = "BoardColumnsError";
  }

  get routeMissing(): boolean {
    return this.status === 404 || this.status === 405;
  }

  get fallback(): boolean {
    return this.status >= 400 && this.status < 500;
  }
}

/**
 * POST /api/pipelines/:id/board/columns — próximos cards de uma ou mais
 * etapas a partir do `nextCursor` de cada uma. Não recarrega o board.
 * `status`/`filters`/`sort` têm de ser os mesmos do board que deu o cursor.
 */
export async function getBoardColumns(
  pipelineId: string,
  opts: {
    status?: StatusFilter;
    filters?: AdvancedDealFilters;
    sort?: BoardSortParam;
    columns: { stageId: string; cursor: string; limit: number }[];
    signal?: AbortSignal;
  },
): Promise<BoardColumnPageDto[]> {
  const body: Record<string, unknown> = {
    status: opts.status ?? "OPEN",
    columns: opts.columns,
  };
  if (opts.filters) body.filters = opts.filters;
  if (opts.sort) {
    body.sort = opts.sort.field;
    body.direction = opts.sort.direction;
  }
  // POST condicional (gate C), como o do board.
  const res = await postJsonConditional(
    apiUrl(`/api/pipelines/${pipelineId}/board/columns`),
    JSON.stringify(body),
    opts.signal,
  );
  const data = (res.data ?? {}) as { message?: unknown; code?: unknown; columns?: unknown };
  if (!res.ok) {
    throw new BoardColumnsError(
      typeof data?.message === "string" ? data.message : "Erro ao carregar mais cards",
      res.status,
      typeof data?.code === "string" ? data.code : null,
    );
  }
  const columns = (data as { columns?: unknown }).columns;
  if (!Array.isArray(columns)) {
    // 200 sem `columns`: não é a rota nova (proxy/backend antigo).
    throw new BoardColumnsError("Resposta inesperada ao carregar mais cards", 404, null);
  }
  return columns as BoardColumnPageDto[];
}
