import { describe, expect, it } from "vitest";

import { D4_GENERIC_ERROR_TEXT, D4_NETWORK_ERROR_TEXT, d4ErrorText } from "./d4-error-text";

describe("d4ErrorText", () => {
  it.each([
    "Erro interno no servidor.",
    "Erro interno do servidor",
    "Erro interno.",
    "Internal Server Error",
    "Internal server error.",
    "Internal error",
    "Servidor temporariamente indisponível. Tente novamente em instantes.",
    "HTTP 500",
    "HTTP 502",
    "",
    "   ",
    null,
    undefined,
  ])("genérica (%s) vira o texto neutro", (m) => {
    expect(d4ErrorText(m)).toBe(D4_GENERIC_ERROR_TEXT);
  });

  it.each([
    "Failed to fetch",
    "Load failed",
    "NetworkError when attempting to fetch resource.",
  ])("falha de rede (%s) pede para conferir a conexão", (m) => {
    expect(d4ErrorText(m)).toBe(D4_NETWORK_ERROR_TEXT);
  });

  it.each([
    "A OpenAI recusou a chave.",
    "Você não tem permissão para isso.",
    "Erro interno ao importar.",
    "Já existe uma unidade com este CNPJ.",
    "HTTP 404",
  ])("específica (%s) continua como veio", (m) => {
    expect(d4ErrorText(m)).toBe(m);
  });
});
