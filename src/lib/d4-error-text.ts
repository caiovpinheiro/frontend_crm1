/**
 * Texto de erro da nova interface (Unidades, MCP, IA e Envios proativos).
 * Mensagens genéricas de falha (500, proxy, vazia) viram um texto sem termo
 * técnico; falha de rede do navegador vira um pedido para conferir a conexão;
 * mensagem específica da API passa como veio.
 */
export const D4_GENERIC_ERROR_TEXT = "Tente de novo em alguns instantes.";

const GENERIC =
  /^(erro interno( (no|do) servidor)?|internal( server)? error|servidor temporariamente indisponível\. tente novamente em instantes|http 5\d\d)\.?$/i;

export const D4_NETWORK_ERROR_TEXT = "Verifique a conexão e tente de novo.";

/** Como cada navegador descreve a falha de rede do `fetch` (Chrome, Safari, Firefox). */
const NETWORK = /^(failed to fetch|load failed|networkerror when attempting to fetch resource)\.?$/i;

export function d4ErrorText(message: string | null | undefined): string {
  const text = message?.trim() ?? "";
  if (NETWORK.test(text)) return D4_NETWORK_ERROR_TEXT;
  return !text || GENERIC.test(text) ? D4_GENERIC_ERROR_TEXT : text;
}
