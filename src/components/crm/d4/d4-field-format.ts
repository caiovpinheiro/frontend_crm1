/**
 * Texto de campo da nova interface (D4): converte entre o que a pessoa digita
 * e o número/telefone. Não cria máscara: reaproveita `formatCurrency`
 * (`@/lib/utils`) e `normalizePhone`/`formatPhoneDisplay` (`@/lib/phone`).
 * Não valida nem grava: só devolve `null` quando não entende o texto.
 */
import { formatPhoneDisplay, normalizePhone } from "@/lib/phone";
import { formatCurrency } from "@/lib/utils";

/**
 * "18.400,50", "18400,50", "18400.50", "R$ 18.400" → número. Vazio ou
 * ilegível → `null`. Ponto sozinho é decimal ("18400.5"), exceto no formato
 * de milhar ("18.400" e "1.234.567").
 */
export function parseBrlText(raw: string): number | null {
  const s = raw.replace(/R\$|\s/g, "");
  if (!s || !/^-?[\d.,]+$/.test(s)) return null;
  let canon: string;
  if (s.includes(",")) {
    // Antes da vírgula só dígitos ou milhar certo: "18,400.50" não é 18,4.
    if (!/^-?(\d*|\d{1,3}(\.\d{3})+),\d*$/.test(s)) return null;
    canon = s.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    canon = s.replace(/\./g, "");
  } else {
    canon = s;
  }
  if (!/\d/.test(canon)) return null;
  if ((canon.match(/\./g) ?? []).length > 1) return null;
  const n = Number(canon);
  return Number.isFinite(n) ? n : null;
}

/** 18400.5 → "18.400,50" (sem o "R$": o campo mostra o prefixo à parte). */
export function formatBrlText(value: number): string {
  return formatCurrency(value).replace(/^-?R\$\s?/, (m) => (m.startsWith("-") ? "-" : ""));
}

/** Telefone digitado → "+55 (11) 98765-4321" quando é um número que o CRM reconhece; senão `null`. */
export function formatPhoneText(raw: string): string | null {
  const e164 = normalizePhone(raw);
  return e164 ? formatPhoneDisplay(e164) : null;
}
