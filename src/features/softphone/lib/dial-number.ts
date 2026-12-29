import { formatPhoneDisplay } from "@/lib/phone";

/** Número pronto para discar: `e164` vai para o softphone, `display` é o que a pessoa vê. */
export type DialNumber = { e164: string; display: string };

const BR_LOCAL = /^[1-9][1-9]\d{8,9}$/;

function brazil(local: string): DialNumber {
  const e164 = `+55${local}`;
  return { e164, display: formatPhoneDisplay(e164) };
}

/**
 * Regra do discador da nova interface: com DDD (10 ou 11 dígitos) ou começando com "+".
 * O resto é recusado na tela. Não usa `normalizePhone` porque ele lê os 11 dígitos do
 * DDD 55 como se o começo fosse o código do país.
 */
export function parseDialNumber(raw: string): DialNumber | null {
  const text = raw.trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  if (!text.startsWith("+")) return BR_LOCAL.test(digits) ? brazil(digits) : null;
  if (digits.startsWith("55")) return BR_LOCAL.test(digits.slice(2)) ? brazil(digits.slice(2)) : null;
  // `formatPhoneDisplay` escreveria +55 na frente de um número estrangeiro de 10 ou 11 dígitos.
  return /^[1-9]\d{7,14}$/.test(digits) ? { e164: `+${digits}`, display: `+${digits}` } : null;
}

/**
 * Telefone que já está no CRM (contato, histórico, ligação recebida): além da regra acima,
 * aceita 12 ou 13 dígitos com o 55 na frente e sem "+", como parte da base foi gravada.
 */
export function parseSavedNumber(raw: string | null | undefined): DialNumber | null {
  if (!raw) return null;
  return parseDialNumber(raw) ?? (/^\s*55/.test(raw) ? parseDialNumber(`+${raw.trim()}`) : null);
}
