import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "../route";

function req(body: unknown, cookie = "sess=abc") {
  return new Request("http://front.local/api/transcribe", {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify(body),
  }) as unknown as Parameters<typeof POST>[0];
}

describe("POST /api/transcribe (frontend) — só encaminha ao backend", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example");
    vi.stubEnv("GROQ_API_KEY", "nao-deve-ser-usada");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("chama o backend com o cookie da sessão e nunca o Groq", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ transcript: "oi" }), { status: 200 }));
    const res = await POST(req({ url: "/api/media/proxy?u=1" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ transcript: "oi" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [href, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(href).toBe("https://api.example/api/transcribe");
    expect((init.headers as Record<string, string>).Cookie).toBe("sess=abc");
    expect(String(init.headers && JSON.stringify(init.headers))).not.toContain("nao-deve-ser-usada");
  });

  it("repassa a recusa do backend (piloto sem credencial própria, limite)", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "Configure a credencial própria", code: "OWN_CREDENTIALS_REQUIRED" }), { status: 403 }),
    );
    const res = await POST(req({ url: "/api/media/proxy?u=1" }));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "OWN_CREDENTIALS_REQUIRED" });
  });

  it("valida o corpo antes de chamar o backend", async () => {
    const res = await POST(req({}));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
