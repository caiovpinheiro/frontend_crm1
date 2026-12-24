/**
 * "Falhas por motivo" (D4): ícone e linha de explicação por código de erro da Meta.
 * Os códigos são os que `GET /api/campaigns/:id/stats` devolve em `failureReasons[].code`
 * (catálogo `lib/meta-whatsapp/error-catalog.ts` do backend). Código desconhecido ou sem
 * código: o `action` que a API mandar, senão um texto genérico.
 */
import {
  IconAlertTriangle,
  IconBan,
  IconBuildingStore,
  IconClockPause,
  IconGauge,
  IconMessageOff,
  IconPhoneOff,
  IconPlugConnectedX,
  IconRefresh,
  IconTemplate,
  type Icon,
} from "@tabler/icons-react";

export interface FailureReasonInfo {
  icon: Icon;
  /** Rótulo curto (protótipo); código desconhecido: o `reason` da API. */
  label: string;
  text: string;
  /** Falha passageira: a barra fica em âmbar (pode receber de novo), como no protótipo. */
  temporary: boolean;
}

const GROUPS: { codes: number[]; info: FailureReasonInfo }[] = [
  {
    codes: [131026, 133010, 131021],
    info: { icon: IconPhoneOff, label: "Número inválido", text: "O número não existe ou não tem WhatsApp. Corrija o telefone no contato.", temporary: false },
  },
  {
    codes: [131050],
    info: { icon: IconBan, label: "Pediu para não receber", text: "O contato saiu da lista (opt-out) e não recebe campanhas.", temporary: false },
  },
  {
    codes: [131049, 130472],
    info: { icon: IconMessageOff, label: "Marketing limitado pela Meta", text: "A Meta segurou a mensagem de marketing para este contato. Espace os envios para ele.", temporary: false },
  },
  {
    codes: [131047],
    info: { icon: IconClockPause, label: "Fora da janela de 24 h", text: "Fora da janela de 24 h: só um template aprovado reabre a conversa.", temporary: false },
  },
  {
    codes: [1, 2, 131000, 131016, 133004],
    info: { icon: IconRefresh, label: "Falha temporária do canal", text: "O canal não respondeu na hora do envio. Estes contatos podem receber de novo.", temporary: true },
  },
  {
    codes: [4, 80007, 130429, 131048, 131056],
    info: { icon: IconGauge, label: "Limite de envio atingido", text: "O limite de envio da Meta foi atingido. Reduza a velocidade e envie de novo.", temporary: true },
  },
  {
    codes: [0, 3, 10, 190, 200],
    info: { icon: IconPlugConnectedX, label: "Canal sem permissão", text: "O canal perdeu a permissão ou o acesso expirou. Reconecte o WhatsApp nas configurações.", temporary: false },
  },
  {
    codes: [131042, 131031, 368],
    info: { icon: IconBuildingStore, label: "Conta do WhatsApp bloqueada", text: "A conta do WhatsApp Business está bloqueada ou sem pagamento. Confira no Gerenciador da Meta.", temporary: false },
  },
  {
    codes: [132000, 132001, 132005, 132007, 132012, 132015, 132016],
    info: { icon: IconTemplate, label: "Template recusado", text: "A Meta recusou o template. Troque o template para enviar a estes contatos.", temporary: false },
  },
];

const BY_CODE = new Map<number, FailureReasonInfo>(GROUPS.flatMap((g) => g.codes.map((c) => [c, g.info] as const)));

export const FAILURE_GENERIC_TEXT = "Motivo sem explicação conhecida. Veja o erro de cada contato em “Ver dados em tabela”.";

/** Código conhecido: rótulo curto e explicação do mapa. Desconhecido: `reason` da API como rótulo e `action` (ou o genérico) como explicação. */
export function failureReasonInfo(code: number | null | undefined, reason: string, action?: string | null): FailureReasonInfo {
  const known = typeof code === "number" ? BY_CODE.get(code) : undefined;
  if (known) return known;
  return { icon: IconAlertTriangle, label: reason, text: action?.trim() || FAILURE_GENERIC_TEXT, temporary: false };
}
