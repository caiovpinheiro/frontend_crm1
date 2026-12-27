/**
 * Texto de erro da nova interface (Unidades, MCP, IA e Envios proativos).
 * Mensagens genéricas de falha (500, proxy, vazia) viram um texto sem termo
 * técnico; mensagem específica da API passa como veio.
 */
export const D4_GENERIC_ERROR_TEXT = "Tente de novo em alguns instantes.";

const GENERIC =
  /^(erro interno( (no|do) servidor)?|internal( server)? error|servidor temporariamente indisponível\. tente novamente em instantes|http 5\d\d)\.?$/i;

export function d4ErrorText(message: string | null | undefined): string {
  const text = message?.trim() ?? "";
  return !text || GENERIC.test(text) ? D4_GENERIC_ERROR_TEXT : text;
}
