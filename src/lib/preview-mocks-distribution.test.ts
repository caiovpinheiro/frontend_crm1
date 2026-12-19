import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { findMockResponse } from "./preview-mocks";

const call = async (path: string, method = "GET", body?: unknown) => {
  const res = findMockResponse(
    new URL(path, "http://x"),
    body === undefined ? { method } : { method, body: JSON.stringify(body) },
  );
  expect(res).not.toBeNull();
  return res!.json();
};

const html = (on: boolean) => ({ documentElement: { classList: { contains: (c: string) => on && c === "ui-d4" } } });

describe("dados fictícios da Distribuição", () => {
  beforeAll(() => {
    vi.stubGlobal("document", html(true));
    vi.stubGlobal("window", { location: { pathname: "/widgets/distribution" } });
  });
  afterAll(() => vi.unstubAllGlobals());

  it("há um responsável para cada motivo de bloqueio", async () => {
    const { responsibles } = await call("/api/distribution/responsibles");
    const reasons = new Set(responsibles.flatMap((r: { blockedReasons: string[] }) => r.blockedReasons));
    for (const k of [
      "INACTIVE",
      "OFFLINE",
      "ON_PAUSE",
      "OUTSIDE_WORKING_HOURS",
      "PRE_LUNCH",
      "PRE_END",
      "QUEUE_LIMIT_REACHED",
      "TYPE_INCOMPATIBLE",
      "DEPARTMENT_MISMATCH",
    ]) {
      expect(reasons.has(k), k).toBe(true);
    }
    expect(responsibles.some((r: { eligible: boolean }) => r.eligible)).toBe(true);
  });

  it("pausar e despausar muda a elegibilidade em memória", async () => {
    await call("/api/distribution/responsibles/u-mock-2", "PATCH", { paused: true });
    let { responsibles } = await call("/api/distribution/responsibles");
    const bruno = () => responsibles.find((r: { userId: string }) => r.userId === "u-mock-2");
    expect(bruno().blockedReasons).toContain("ON_PAUSE");
    await call("/api/distribution/responsibles/u-mock-2", "PATCH", { paused: false });
    ({ responsibles } = await call("/api/distribution/responsibles"));
    expect(bruno().eligible).toBe(true);
  });

  it("o interruptor geral vale para a simulação", async () => {
    await call("/api/distribution/settings", "PUT", { enabled: false });
    expect((await call("/api/distribution/simulate", "POST", {})).reason).toBe("DISTRIBUTION_DISABLED");
    await call("/api/distribution/settings", "PUT", { enabled: true });
    const ok = await call("/api/distribution/simulate", "POST", {});
    expect(ok.success).toBe(true);
    expect(ok.evaluated.length).toBeGreaterThan(5);
  });

  it("redistribuir move a fila para quem pode receber", async () => {
    const before = (await call("/api/distribution/responsibles")).responsibles;
    const src = before.find((r: { userId: string }) => r.userId === "u-mock-1");
    const out = await call("/api/distribution/responsibles/u-mock-1/redistribute", "POST", { mode: "equal", queueScope: "all" });
    expect(out.result.total).toBe(src.queueCount);
    expect(out.result.moved + out.result.skipped).toBe(src.queueCount);
    const after = (await call("/api/distribution/responsibles")).responsibles;
    expect(after.find((r: { userId: string }) => r.userId === "u-mock-1").queueCount).toBe(src.queueCount - out.result.moved);
  });

  it("departamentos, logs, estatísticas e expediente respondem", async () => {
    expect((await call("/api/settings/departments")).length).toBe(4);
    expect((await call("/api/distribution/logs?limit=40")).items.length).toBeGreaterThan(8);
    expect((await call("/api/distribution/department-stats")).departments.length).toBe(4);
    expect((await call("/api/agents/schedules")).agents.length).toBeGreaterThan(8);
  });
});

describe("interface atual (sem D4)", () => {
  it("não recebe os dados fictícios da Distribuição nem a lista nova de departamentos", async () => {
    vi.stubGlobal("document", html(false));
    vi.stubGlobal("window", { location: { pathname: "/widgets/distribution" } });
    try {
      const resp = findMockResponse(new URL("/api/distribution/responsibles", "http://x"), { method: "GET" });
      expect(resp!.headers.get("X-Preview-Mock")).toBe("1-fallback");
      const depts = await findMockResponse(new URL("/api/settings/departments", "http://x"), { method: "GET" })!.json();
      expect(depts.map((d: { name: string }) => d.name)).toEqual(["Vendas", "Suporte"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("na D4, fora da tela de Distribuição, os departamentos seguem Vendas e Suporte", async () => {
    vi.stubGlobal("document", html(true));
    vi.stubGlobal("window", { location: { pathname: "/contacts" } });
    try {
      const depts = await findMockResponse(new URL("/api/settings/departments", "http://x"), { method: "GET" })!.json();
      expect(depts.map((d: { name: string }) => d.name)).toEqual(["Vendas", "Suporte"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
