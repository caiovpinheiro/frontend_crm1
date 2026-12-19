import { describe, expect, it } from "vitest";

import {
  classifyPresence,
  computeDistributionStats,
  filterResponsibles,
  parseLeadsPane,
  parseViewParam,
  resolveSchedulePresenceAlert,
  type ResponsibleFilters,
} from "../derive";
import type { DistributionResponsibleDto } from "../types";

function r(over: Partial<DistributionResponsibleDto> & { userId: string }): DistributionResponsibleDto {
  return {
    name: over.userId,
    email: `${over.userId}@x.com`,
    role: "AGENT",
    participates: true,
    queueLimit: 5,
    volume: 1,
    type: null,
    paused: false,
    lastExecutionAt: null,
    status: "ONLINE",
    hasSchedule: false,
    queueCount: 0,
    eligible: true,
    blockedReasons: [],
    ...over,
  };
}

describe("classifyPresence", () => {
  it("segue a ordem inativo, pausa, online, ausente, offline", () => {
    expect(classifyPresence(r({ userId: "a", participates: false }))).toBe("INACTIVE");
    expect(classifyPresence(r({ userId: "a", paused: true }))).toBe("AWAY");
    expect(classifyPresence(r({ userId: "a" }))).toBe("ONLINE");
    expect(classifyPresence(r({ userId: "a", status: "AWAY" }))).toBe("AWAY");
    expect(classifyPresence(r({ userId: "a", status: null }))).toBe("OFFLINE");
  });
});

describe("computeDistributionStats (contas da clássica)", () => {
  const team = [
    r({ userId: "a", queueCount: 3 }),
    r({ userId: "b", queueCount: 5, eligible: false, blockedReasons: ["QUEUE_LIMIT_REACHED"] }),
    r({ userId: "c", participates: false, eligible: false, blockedReasons: ["INACTIVE"] }),
  ];

  it("elegíveis sobre todos; indisponíveis = participantes − elegíveis", () => {
    const s = computeDistributionStats(team, [], 2);
    expect(s.eligible).toBe(1);
    expect(s.blocked).toBe(1);
    expect(s.inService).toBe(8);
    expect(s.coverage).toBe(50);
    expect(s.waiting).toBe(2);
    expect(s.successRate).toBe(80);
  });

  it("sem total da fila e sem itens a taxa de sucesso fica indefinida", () => {
    expect(computeDistributionStats(team, [], undefined).successRate).toBeUndefined();
  });

  it("sem total, a espera cai para o tamanho da lista", () => {
    const pend = [{ id: "p" }] as never;
    expect(computeDistributionStats(team, pend, undefined).waiting).toBe(1);
  });

  it("equipe vazia não divide por zero e fila vazia dá 100%", () => {
    const s = computeDistributionStats([], [], 0);
    expect(s.coverage).toBe(0);
    expect(s.successRate).toBe(100);
  });
});

describe("filterResponsibles", () => {
  const team = [
    r({ userId: "ana", name: "Ana", type: "vendas" }),
    r({ userId: "adm", name: "Admin", role: "ADMIN" }),
    r({ userId: "bia", name: "Bia", paused: true, eligible: false }),
  ];
  const base: ResponsibleFilters = { search: "", presence: [], eligibility: [], types: [], showAdmins: false };

  it("esconde administradores por padrão", () => {
    expect(filterResponsibles(team, base).map((x) => x.userId)).toEqual(["ana", "bia"]);
    expect(filterResponsibles(team, { ...base, showAdmins: true })).toHaveLength(3);
  });

  it("busca por nome, e-mail ou tipo; filtra presença e elegibilidade", () => {
    expect(filterResponsibles(team, { ...base, search: "vend" }).map((x) => x.userId)).toEqual(["ana"]);
    expect(filterResponsibles(team, { ...base, presence: ["AWAY"] }).map((x) => x.userId)).toEqual(["bia"]);
    expect(filterResponsibles(team, { ...base, eligibility: ["blocked"] }).map((x) => x.userId)).toEqual(["bia"]);
  });
});

describe("resolveSchedulePresenceAlert", () => {
  const schedule = {
    startTime: "08:00",
    lunchStart: "12:00",
    lunchEnd: "13:00",
    endTime: "18:00",
    timezone: "UTC",
    weekdays: [0, 1, 2, 3, 4, 5, 6],
  };
  const at = (hhmm: string) => new Date(`2026-06-03T${hhmm}:00Z`);

  it("avisa 10 min antes do pré-almoço e no pré-fim", () => {
    expect(resolveSchedulePresenceAlert({ schedule, preMinutes: 30, now: at("11:25") })?.label).toBe("5 min para o almoço");
    expect(resolveSchedulePresenceAlert({ schedule, preMinutes: 30, now: at("17:45") })?.label).toBe("30 min para a saída");
  });

  it("fora das janelas não mostra nada", () => {
    expect(resolveSchedulePresenceAlert({ schedule, preMinutes: 30, now: at("09:30") })).toBeNull();
  });
});

describe("parâmetros de URL", () => {
  it("aceita só valores conhecidos", () => {
    expect(parseViewParam("coverage")).toBe("coverage");
    expect(parseViewParam("x")).toBeNull();
    expect(parseLeadsPane("ranking")).toBe("ranking");
    expect(parseLeadsPane(null)).toBe("consultants");
  });
});
