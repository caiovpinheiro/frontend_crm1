/**
 * Resumo legível dos filtros de uma audiência ("Tags: VIP, Lead · Com telefone").
 * Os nomes vêm das opções já carregadas (tags, pipelines, responsáveis); um id
 * que não está nelas nunca aparece cru: vira só a contagem ("2 tags").
 */

export type DescribeFiltersOptions = {
  tags?: { id: string; name: string }[];
  pipelines?: { id: string; name: string; stages?: { id: string; name: string }[] }[];
  users?: { id: string; name: string }[];
};

export const LIFECYCLE_LABELS: Record<string, string> = {
  SUBSCRIBER: "Subscriber",
  LEAD: "Lead",
  MQL: "MQL",
  SQL: "SQL",
  OPPORTUNITY: "Opportunity",
  CUSTOMER: "Customer",
  EVANGELIST: "Evangelist",
};

const DEAL_STATUS: Record<string, string> = {
  OPEN: "Negócio aberto",
  WON: "Negócio ganho",
  LOST: "Negócio perdido",
};

function asStrings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x !== "") : [];
}

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

/** Nomes conhecidos de `ids`; o que não for achado entra só como contagem. */
function names(
  ids: string[],
  known: { id: string; name: string }[] | undefined,
  one: string,
  many: string,
): string {
  const found: string[] = [];
  let unknown = 0;
  for (const id of ids) {
    const hit = known?.find((k) => k.id === id);
    if (hit?.name) found.push(hit.name);
    else unknown += 1;
  }
  const parts = [...found];
  if (unknown > 0) parts.push(found.length ? `+${unknown}` : unknown === 1 ? `1 ${one}` : `${unknown} ${many}`);
  return parts.join(", ").replace(", +", " e +");
}

function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

export function describeFilters(
  filters: object | null | undefined,
  opts: DescribeFiltersOptions = {},
): string {
  const f = (filters ?? {}) as Record<string, unknown>;
  const out: string[] = [];

  const tagIds = asStrings(f.tagIds);
  if (tagIds.length) out.push(`Tags: ${names(tagIds, opts.tags, "tag", "tags")}`);

  for (const key of ["dealOwnerId", "assignedToId"] as const) {
    const id = asString(f[key]);
    if (!id) continue;
    const label = key === "dealOwnerId" ? "Responsável" : "Atendente";
    const hit = opts.users?.find((u) => u.id === id);
    out.push(hit?.name ? `${label}: ${hit.name}` : `${label} definido`);
  }

  const pipelineId = asString(f.pipelineId);
  const pipeline = opts.pipelines?.find((p) => p.id === pipelineId);
  if (pipelineId) out.push(pipeline?.name ? `Pipeline: ${pipeline.name}` : "Um pipeline");

  const stageIds = asStrings(f.stageIds);
  if (stageIds.length) {
    out.push(`Etapas: ${names(stageIds, pipeline?.stages, "etapa", "etapas")}`);
  }

  const dealStatus = DEAL_STATUS[asString(f.dealStatus)];
  if (dealStatus) out.push(dealStatus);

  const stage = asString(f.lifecycleStage);
  if (stage) out.push(`Estágio: ${LIFECYCLE_LABELS[stage] ?? stage}`);

  const since = formatDate(asString(f.createdAfter));
  if (since) out.push(`Criados desde ${since}`);

  const search = asString(f.search).trim();
  if (search) out.push(`Busca “${search}”`);

  if (f.hasPhone === true) out.push("Com telefone");

  return out.length ? out.join(" · ") : "Todos os contatos";
}
