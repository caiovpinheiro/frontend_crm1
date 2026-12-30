import { afterEach, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { getDeal } from "@/features/pipeline-v2/api/deals";

afterEach(() => vi.unstubAllGlobals());

it("GET /api/deals/:id com 404: o erro leva o status e a mensagem do servidor", async () => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ message: "Negócio não encontrado." }), { status: 404 }));
  const err = await getDeal("x").catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiError).status).toBe(404);
  expect((err as ApiError).message).toBe("Negócio não encontrado.");
});

it("GET /api/deals/:id com outro erro (429, 500): erro comum, sem status, como antes", async () => {
  for (const status of [429, 500]) {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ message: "Falhou." }), { status }));
    const err = await getDeal("x").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(ApiError);
    expect((err as { status?: unknown }).status).toBeUndefined();
    expect((err as Error).message).toBe("Falhou.");
  }
});
