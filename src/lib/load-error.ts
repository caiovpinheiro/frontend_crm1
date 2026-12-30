/**
 * Erro de leitura com o status do servidor anotado só em 401 e 403, para a nova
 * interface separar "sessão expirou" e "sem acesso" de uma falha comum. A mensagem
 * e a classe do erro não mudam, e nenhum outro status é anotado (429 mudaria a espera
 * da nova tentativa em `lib/rate-limit.ts`).
 */
export function loadError(message: string, status: number): Error {
  const err = new Error(message);
  return status === 401 || status === 403 ? Object.assign(err, { status }) : err;
}

/** O servidor recusou a leitura por falta de permissão (403)? */
export function isDeniedError(error: unknown): boolean {
  return errorStatus(error) === 403;
}

export function errorStatus(error: unknown): number | undefined {
  const status = error && typeof error === "object" ? (error as { status?: unknown }).status : undefined;
  return typeof status === "number" ? status : undefined;
}
