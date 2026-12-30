/** Falha de conexão do `fetch`, como o Node, o Chrome, o Safari e o Firefox a descrevem. Resposta do servidor nunca cai aqui. */
const NETWORK = /^(fetch failed|failed to fetch|load failed|networkerror when attempting to fetch resource)\.?$/i;

export function isNetworkFailure(error: unknown): boolean {
  return error instanceof Error && NETWORK.test(error.message.trim());
}

export const NETWORK_FAILURE_TEXT = "Não foi possível conectar. Tente de novo.";
