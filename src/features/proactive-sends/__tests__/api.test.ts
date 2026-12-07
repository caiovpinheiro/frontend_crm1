import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@/lib/api", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/api")>();
  return { ...real, apiFetch: (...a: unknown[]) => h.fetch(...a) };
});

import { getProactiveSends, PROACTIVE_SENDS_PATH, setProactiveSends } from "../api";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => h.fetch.mockReset());

describe("cliente da API do kill switch", () => {
  it("GET lê o estado do backend", async () => {
    h.fetch.mockResolvedValueOnce(json(200, { stopped: true, readable: true, updatedAt: "2026-11-30T12:00:00Z", holdMaxHours: 24 }));
    expect(await getProactiveSends()).toEqual({ stopped: true, readable: true, updatedAt: "2026-11-30T12:00:00Z", holdMaxHours: 24 });
    expect(h.fetch).toHaveBeenCalledWith(PROACTIVE_SENDS_PATH);
  });

  it("PUT envia estado e motivo (aparado) — o motivo vai para a trilha", async () => {
    h.fetch.mockResolvedValueOnce(json(200, { stopped: true, previous: false, holdMaxHours: 24 }));
    await setProactiveSends({ stopped: true, reason: "  campanha errada  " });
    const [path, init] = h.fetch.mock.calls[0] as [string, RequestInit];
    expect(path).toBe("/api/settings/proactive-sends");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ stopped: true, reason: "campanha errada" });
  });

  it("erros 403/409/503 chegam com o status para a tela tratar", async () => {
    for (const status of [403, 409, 503]) {
      h.fetch.mockResolvedValueOnce(json(status, { message: "m", code: "c" }));
      await expect(setProactiveSends({ stopped: false, reason: "retomar após revisão" })).rejects.toMatchObject({ status });
    }
  });
});
