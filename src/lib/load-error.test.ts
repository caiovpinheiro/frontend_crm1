import { describe, expect, it } from "vitest";

import { errorStatus, isDeniedError, isNotFoundError, loadError } from "./load-error";
import { errorRetryAfterMs, isRateLimitError } from "./rate-limit";

describe("loadError", () => {
  it.each([400, 401, 403, 404, 429, 500, 503])("%i: mesma mensagem e classe Error, sem subclasse", (status) => {
    const e = loadError("Erro ao carregar quadro", status);
    expect(e.message).toBe("Erro ao carregar quadro");
    expect(String(e)).toBe("Error: Erro ao carregar quadro");
    expect(e.name).toBe("Error");
    expect(Object.getPrototypeOf(e)).toBe(Error.prototype);
  });

  it.each([401, 403])("%i: anota o status", (status) => {
    const e = loadError("x", status);
    expect(errorStatus(e)).toBe(status);
    expect(isDeniedError(e)).toBe(status === 403);
  });

  it.each([400, 404, 429, 500, 503])("%i: nenhum status anotado", (status) => {
    const e = loadError("x", status);
    expect(e).not.toHaveProperty("status");
    expect(isDeniedError(e)).toBe(false);
    expect(isNotFoundError(e)).toBe(status === 404);
  });

  it.each([400, 401, 403, 404, 429, 500, 503])("%i: não muda a espera da nova tentativa", (status) => {
    const e = loadError("x", status);
    expect(isRateLimitError(e)).toBe(isRateLimitError(new Error("x")));
    expect(errorRetryAfterMs(e)).toBeNull();
  });
});
