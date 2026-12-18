import { apiFetch, parseApiResponse } from "@/lib/api";

import type { V2AgentRow } from "./agents-list-meta";

/** Lista de agentes com o uso de hoje. Cache em `["ai-agents-v2"]`, usada na lista e na Visão geral. */
export async function fetchAgents(): Promise<V2AgentRow[]> {
  const res = await apiFetch("/api/ai-agents-v2");
  const data = await parseApiResponse<{ agents: V2AgentRow[] }>(res, "Erro ao carregar agentes.");
  return data.agents;
}
