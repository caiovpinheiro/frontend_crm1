import { apiFetch, parseApiResponse } from "@/lib/api";

/**
 * Kill switch de envio proativo (E0.1). Contrato do backend:
 * `GET/PUT /api/settings/proactive-sends` (permissão `settings:proactive_sends`).
 */
export type ProactiveSendsState = {
  /** true = envios proativos parados. */
  stopped: boolean;
  /**
   * false = o backend não conseguiu ler o estado. Por segurança, nesse caso os
   * envios proativos ficam retidos (falha fechada) — `stopped` vem true.
   */
  readable: boolean;
  /** Última mudança do acionamento (ISO) ou null. */
  updatedAt: string | null;
  /** Validade de um item retido, em horas (1–72; padrão 24). */
  holdMaxHours?: number;
};

export type ProactiveSendsChange = {
  stopped: boolean;
  /** Vai para a trilha de auditoria. */
  reason: string;
};

export type ProactiveSendsChangeResult = {
  stopped: boolean;
  previous: boolean;
  holdMaxHours?: number;
};

export const PROACTIVE_SENDS_PATH = "/api/settings/proactive-sends";

export async function getProactiveSends(): Promise<ProactiveSendsState> {
  const res = await apiFetch(PROACTIVE_SENDS_PATH);
  return parseApiResponse<ProactiveSendsState>(res, "Erro ao carregar o estado dos envios proativos.");
}

export async function setProactiveSends(input: ProactiveSendsChange): Promise<ProactiveSendsChangeResult> {
  const res = await apiFetch(PROACTIVE_SENDS_PATH, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stopped: input.stopped, reason: input.reason.trim() }),
  });
  return parseApiResponse<ProactiveSendsChangeResult>(res, "Erro ao alterar os envios proativos.");
}
