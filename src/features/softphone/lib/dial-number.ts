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

/** Os dois formatos aceitos, com exemplo. Só o leitor de tela recebe, enquanto não há número nem recusa. */
export const DIAL_FORMAT = "Use DDD e número (11\u00a098765-4321) ou + e o código do país.";

/**
 * Por que o texto não serve para discar; nulo quando serve. `final` = continuar digitando não
 * resolve, então a tela avisa na hora; o resto só depois que a pessoa tenta ligar.
 */
export function dialProblem(raw: string): { text: string; final: boolean } | null {
  const text = raw.trim();
  if (parseDialNumber(text)) return null;
  if (!text) return { text: "Digite um número ou escolha um contato.", final: false };
  if (/\p{L}/u.test(text)) return { text: "Isto não é um número. Escolha um contato da lista ou digite o telefone.", final: false };
  if (!/^\+?[\d\s().-]*$/.test(text)) return { text: "O telefone só pode ter números e um + no começo.", final: true };
  const digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) {
    if (digits.startsWith("0")) return { text: "O código do país não começa com zero. Tire o zero depois do +.", final: true };
    if (digits.startsWith("55")) return local(digits.slice(2), "Depois do +55, faltam números: são o DDD e o telefone.");
    return digits.length > 15 ? { text: "Há números demais. Apague os que sobram.", final: true } : { text: "Faltam números depois do código do país.", final: false };
  }
  if (digits.startsWith("55") && digits.length > 11) {
    return { text: "Para usar o código do país, comece com +. Ou tire o 55 e deixe só o DDD e o número.", final: true };
  }
  return local(digits, "Faltam números: confira se o DDD está no começo.");
}

function local(digits: string, short: string): { text: string; final: boolean } {
  if (/^\d?0/.test(digits)) return { text: "O DDD não tem zero. Digite os dois números do DDD e o telefone.", final: true };
  return digits.length > 11 ? { text: "Há números demais. Deixe só o DDD e o telefone, com 10 ou 11 números.", final: true } : { text: short, final: false };
}

/**
 * Telefone que já está no CRM (contato, histórico, ligação recebida): além da regra acima,
 * aceita 12 ou 13 dígitos com o 55 na frente e sem "+", como parte da base foi gravada.
 */
export function parseSavedNumber(raw: string | null | undefined): DialNumber | null {
  if (!raw) return null;
  return parseDialNumber(raw) ?? (/^\s*55/.test(raw) ? parseDialNumber(`+${raw.trim()}`) : null);
}
