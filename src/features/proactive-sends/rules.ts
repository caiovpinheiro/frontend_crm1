/**
 * Regras puras da tela do kill switch de envio proativo (E0.1). Sem React:
 * testáveis no ambiente node.
 */

/** Permissão que mostra a tela e o item do menu (backend: `settings:proactive_sends`). */
export const PROACTIVE_SENDS_PERMISSION = "settings:proactive_sends";

/** Motivo mínimo: vai para a trilha de auditoria (backend aceita até 500). */
export const REASON_MIN = 5;
export const REASON_MAX = 500;

/** O que para com o acionamento. Espelha a matriz da E0.1 no backend. */
export const STOPPED_WHEN_ON = [
  "Régua e retomadas agendadas pelo agente de IA",
  "Lembretes e encerramento por inatividade",
  "Automações que não respondem a uma mensagem recebida (etapa, etiqueta, tempo, manual), e-mail, aviso a terceiros e envio a grupos pela automação",
  "Campanhas",
  "Mensagens agendadas",
  "Formulário (flow) e modelo enviados pelo agente de IA",
  "Oferta automática após chamada perdida",
  "Envio por integração externa (token de API, ex.: n8n)",
  "Encaminhamento automático de e-mail por regra da caixa",
] as const;

/** O que continua funcionando com o acionamento. */
export const KEEPS_WORKING = [
  "Respostas do agente de IA a quem escreveu",
  "Atendentes respondendo na conversa (inclusive em grupos)",
  "Automações disparadas por mensagem recebida",
] as const;

export type ToggleDraft = { reason: string; confirmed: boolean };

/** Erro de validação do pedido ou null se pode enviar. */
export function validateToggleDraft(draft: ToggleDraft): string | null {
  const reason = draft.reason.trim();
  if (reason.length < REASON_MIN) return `Descreva o motivo (pelo menos ${REASON_MIN} caracteres). Ele fica registrado na trilha de auditoria.`;
  if (reason.length > REASON_MAX) return `O motivo pode ter no máximo ${REASON_MAX} caracteres.`;
  if (!draft.confirmed) return "Marque a confirmação para continuar.";
  return null;
}

type ErrorLike = { status?: unknown; message?: unknown } | null | undefined;

/**
 * Mensagem para o operador. 403/409/503 têm texto próprio; o resto usa a
 * mensagem da API. `refetch` = recarregar o estado (pode ter mudado).
 */
export function describeToggleError(err: unknown): { message: string; refetch: boolean } {
  const e = (typeof err === "object" ? err : null) as ErrorLike;
  const status = typeof e?.status === "number" ? e.status : null;
  if (status === 403) {
    return { message: "Você não tem permissão para parar ou retomar os envios proativos. Peça a um administrador.", refetch: false };
  }
  if (status === 409) {
    return { message: "O estado mudou enquanto você decidia. Recarregamos o estado atual: confira antes de tentar de novo.", refetch: true };
  }
  if (status === 503 || status === 502 || status === 504) {
    return { message: "Serviço indisponível agora. Nada foi alterado: tente de novo em instantes.", refetch: true };
  }
  const msg = typeof e?.message === "string" && e.message ? e.message : "Não foi possível alterar os envios proativos.";
  return { message: msg, refetch: false };
}

/** Texto do estado lido para exibição. */
export function describeState(state: { stopped: boolean; readable: boolean }): {
  label: string;
  tone: "danger" | "success" | "warning";
} {
  if (!state.readable) return { label: "Estado ilegível — envios proativos retidos por segurança", tone: "warning" };
  return state.stopped
    ? { label: "Envios proativos parados", tone: "danger" }
    : { label: "Envios proativos liberados", tone: "success" };
}
