import { normalizePhone } from "@/lib/phone";

/**
 * Comparação de telefone e e-mail para o aviso de contato repetido.
 *
 * O servidor grava o telefone em E.164 (`+55DDXXXXXXXXX`; outro país: `+<dígitos>`),
 * mas o mesmo celular brasileiro pode estar gravado com ou sem o 9 depois do DDD
 * (importações antigas e números antigos do WhatsApp). A regra das duas formas é a
 * mesma do backend (`phoneMatchVariants`).
 */

/** Todas as formas gravadas que são o mesmo telefone. Vazio = número incompleto. */
export function phoneForms(raw: string | null | undefined): string[] {
  const n = normalizePhone(raw);
  if (!n) return [];
  if (!n.startsWith("+55")) return [n];
  const ddd = n.slice(3, 5);
  const sub = n.slice(5);
  if (sub.length === 9 && sub.startsWith("9")) return [n, `+55${ddd}${sub.slice(1)}`];
  if (sub.length === 8 && /^[6-9]/.test(sub)) return [n, `+55${ddd}9${sub}`];
  return [n];
}

/**
 * O que mandar em `?phone=`. A busca do servidor é "igual, ou termina com estes
 * dígitos": sem o 55 ela também acha cadastro antigo gravado sem o DDI.
 */
export function phoneQueries(raw: string | null | undefined): string[] {
  return phoneForms(raw).map((f) => (f.startsWith("+55") ? f.slice(3) : f.slice(1)));
}

/** "Termina com" também traz outros números: só vale se for o mesmo de verdade. */
export function samePhone(a: string | null | undefined, b: string | null | undefined): boolean {
  const forms = phoneForms(a);
  const other = normalizePhone(b);
  return other !== null && forms.includes(other);
}

export function emailKey(raw: string | null | undefined): string {
  return (raw ?? "").trim().toLowerCase();
}
