import { describe, expect, it } from "vitest";

import type { DistributionLog } from "@/features/distribution/api";

import { filterDistributionLogs, logDepartmentOptions, logOrigins, logResultLabel, type LogFilters } from "./logs-filter";

const log = (over: Partial<DistributionLog> & { id: string }): DistributionLog => ({
  createdAt: "2026-03-10T15:00:00.000Z",
  success: true,
  reason: "ASSIGNED",
  triggerSource: "INBOUND",
  selectedUserId: "u1",
  selectedUserName: "Ana Souza",
  contactId: null,
  contactName: "Marina Duarte",
  contactPhone: "+5511999990101",
  conversationId: null,
  departmentId: "d1",
  departmentName: "Comercial",
  ...over,
});

const none: LogFilters = { search: "", result: "all", origin: "all", department: "all", dateFrom: "", dateTo: "" };
const items = [
  log({ id: "1" }),
  log({ id: "2", success: false, reason: "NO_ELIGIBLE_RESPONSIBLE", selectedUserName: null, departmentId: null, departmentName: null, triggerSource: "RETRY+INBOUND" }),
  log({ id: "3", createdAt: "2026-03-12T10:00:00.000Z", contactName: "Sérgio Paiva", contactPhone: "+5511999990103", departmentId: "d2", departmentName: "Suporte", triggerSource: "AI_AGENT" }),
];
const ids = (l: DistributionLog[]) => l.map((x) => x.id);

describe("filterDistributionLogs", () => {
  it("busca em contato, telefone, responsável e departamento sem diferenciar maiúsculas", () => {
    expect(ids(filterDistributionLogs(items, { ...none, search: "sérgio" }))).toEqual(["3"]);
    expect(ids(filterDistributionLogs(items, { ...none, search: "0101" }))).toEqual(["1", "2"]);
    expect(ids(filterDistributionLogs(items, { ...none, search: "suporte" }))).toEqual(["3"]);
  });
  it("resultado, departamento (inclui sem departamento) e origem composta", () => {
    expect(ids(filterDistributionLogs(items, { ...none, result: "failure" }))).toEqual(["2"]);
    expect(ids(filterDistributionLogs(items, { ...none, department: "__none__" }))).toEqual(["2"]);
    expect(ids(filterDistributionLogs(items, { ...none, origin: "RETRY" }))).toEqual(["2"]);
    expect(ids(filterDistributionLogs(items, { ...none, origin: "INBOUND" }))).toEqual(["1", "2"]);
  });
  it("período vale o dia inteiro nas duas pontas", () => {
    expect(ids(filterDistributionLogs(items, { ...none, dateFrom: "2026-03-11" }))).toEqual(["3"]);
    expect(ids(filterDistributionLogs(items, { ...none, dateTo: "2026-03-10" }))).toEqual(["1", "2"]);
  });
});

describe("opções e rótulos", () => {
  it("origens únicas separadas por +; departamentos com sem departamento", () => {
    expect(logOrigins(items)).toEqual(["AI_AGENT", "INBOUND", "RETRY"]);
    const opts = logDepartmentOptions([], items);
    expect(opts.map((o) => o.value).sort()).toEqual(["__none__", "d1", "d2"]);
  });
  it("rótulo do resultado", () => {
    expect(logResultLabel({ reason: "QUEUED", success: false })).toBe("Na fila de espera");
    expect(logResultLabel({ reason: "XYZ", success: true })).toBe("Distribuído");
    expect(logResultLabel({ reason: "XYZ", success: false })).toBe("XYZ");
  });
});
