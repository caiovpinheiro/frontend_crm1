import { formatPhoneDisplay, normalizePhone } from "@/lib/phone";

/**
 * Número pronto para discar. `raw` é o que vai para o softphone, sem mexer: a produção manda o
 * telefone como está e quem normaliza é o servidor. `e164` e `display` dizem o que ele vai discar.
 */
export type DialNumber = { raw: string; e164: string; display: string };

/**
 * A regra é a de `normalizePhone`, a mesma do servidor (`dial-api4com`): nulo é o que ele recusa.
 * Vale para o número digitado, o do contato e o da ligação recebida.
 */
export function parseDialNumber(phone: string | null | undefined): DialNumber | null {
  const raw = phone?.trim() ?? "";
  const e164 = normalizePhone(raw);
  if (!e164) return null;
  // `formatPhoneDisplay` escreveria +55 na frente de um número estrangeiro de 10 ou 11 dígitos.
  return { raw, e164, display: /^\+55\d{10,11}$/.test(e164) ? formatPhoneDisplay(e164) : e164 };
}

/** Só o leitor de tela recebe, enquanto não há número nem erro. */
export const DIAL_FORMAT = "Use DDD e número (11\u00a098765-4321) ou + e o código do país.";
/** Texto do protótipo; aparece ao tentar ligar. */
export const DIAL_ERROR = "Digite um número com DDD (10 ou 11 dígitos) ou escolha um contato.";
