import { describe, expect, it } from "vitest";

import type { CoverageAgent } from "@/features/settings/coverage/schedule-data";
import type { Schedule } from "@/features/settings/schedules/schedule-shared";

import { deptWindow, hourCells, hourShort, trackSegments } from "./cobertura-derive";
import { filterCoverageAgents } from "./tab-cobertura";

const sched: Schedule = {
  startTime: "09:00",
  lunchStart: "12:00",
  lunchEnd: "13:00",
  endTime: "18:00",
  timezone: "America/Sao_Paulo",
  weekdays: [1, 2, 3, 4, 5],
  saturdayEnabled: true,
  saturdayStart: "09:00",
  saturdayEnd: "13:00",
};

function agent(over: Partial<CoverageAgent> & { id: string }): CoverageAgent {
  return {
    name: over.id,
    email: `${over.id}@x.com`,
    role: "MEMBER",
    schedule: sched,
    agentStatus: null,
    departments: [],
    ...over,
  };
}

describe("trackSegments", () => {
  it("divide o dia em recebe, para antes, almoço, recebe, para antes", () => {
    expect(trackSegments(sched, 2, 30)).toEqual([
      { kind: "work", from: 9, to: 11.5 },
      { kind: "stop", from: 11.5, to: 12 },
      { kind: "lunch", from: 12, to: 13 },
      { kind: "work", from: 13, to: 17.5 },
      { kind: "stop", from: 17.5, to: 18 },
    ]);
  });
  it("sem pré-corte só tem recebe e almoço", () => {
    expect(trackSegments(sched, 2, 0).map((s) => s.kind)).toEqual(["work", "lunch", "work"]);
  });
  it("sábado não tem almoço; dia sem expediente e sem horário ficam vazios", () => {
    expect(trackSegments(sched, 6, 30)).toEqual([
      { kind: "work", from: 9, to: 12.5 },
      { kind: "stop", from: 12.5, to: 13 },
    ]);
    expect(trackSegments(sched, 0, 30)).toEqual([]);
    expect(trackSegments(null, 2, 30)).toEqual([]);
  });
});

describe("deptWindow", () => {
  it("usa o horário salvo; sem ele, o padrão seg–sex 09–18", () => {
    expect(deptWindow({ start: "08:00", end: "20:00", weekdays: [1, 2] }, 2)).toEqual({ open: true, start: 8, end: 20 });
    expect(deptWindow({ start: "08:00", end: "20:00", weekdays: [1, 2] }, 3).open).toBe(false);
    expect(deptWindow(null, 3)).toEqual({ open: true, start: 9, end: 18 });
    expect(deptWindow(null, 6).open).toBe(false);
  });
});

describe("hourCells", () => {
  it("marca lacuna só dentro do horário do departamento e sem ninguém", () => {
    const hours = [8, 9, 12, 17, 18, 19];
    const cells = hourCells([agent({ id: "a" })], 2, hours, { open: true, start: 9, end: 19 });
    const by = Object.fromEntries(cells.map((c) => [c.hour, c]));
    expect(by[8]).toMatchObject({ closed: true, gap: false });
    expect(by[9]).toMatchObject({ closed: false, gap: false, work: 1 });
    expect(by[12]).toMatchObject({ gap: true, work: 0 });
    expect(by[18]).toMatchObject({ gap: true });
    expect(by[19]).toMatchObject({ closed: true, gap: false });
  });
  it("dia fechado do departamento nunca tem lacuna", () => {
    const cells = hourCells([], 0, [10, 11], { open: false, start: 9, end: 18 });
    expect(cells.every((c) => c.closed && !c.gap)).toBe(true);
  });
  it("hourShort completa com zero", () => {
    expect(hourShort(7)).toBe("07h");
    expect(hourShort(18)).toBe("18h");
  });
});

describe("filterCoverageAgents", () => {
  const base = { search: "", deptId: "", presence: "" as const, showHidden: false };
  const list = [
    agent({ id: "ana", departments: [{ id: "d1", name: "Comercial", color: null }] as never, agentStatus: { status: "ONLINE", updatedAt: "" } }),
    agent({ id: "bia", visibleInCoverage: false }),
    agent({ id: "caio", departments: [{ id: "d2", name: "Suporte", color: null }] as never }),
  ];
  it("esconde os ocultos, mas a busca ainda os acha", () => {
    expect(filterCoverageAgents(list, base).map((a) => a.id)).toEqual(["ana", "caio"]);
    expect(filterCoverageAgents(list, { ...base, search: "bia" }).map((a) => a.id)).toEqual(["bia"]);
    expect(filterCoverageAgents(list, { ...base, showHidden: true })).toHaveLength(3);
  });
  it("filtra por departamento e por presença (sem status = offline)", () => {
    expect(filterCoverageAgents(list, { ...base, deptId: "d2" }).map((a) => a.id)).toEqual(["caio"]);
    expect(filterCoverageAgents(list, { ...base, presence: "ONLINE" }).map((a) => a.id)).toEqual(["ana"]);
    expect(filterCoverageAgents(list, { ...base, presence: "OFFLINE" }).map((a) => a.id)).toEqual(["caio"]);
  });
});
