/** @vitest-environment jsdom */
/** Cobertura: a conta de "hora sem ninguém" é do departamento inteiro; a busca só filtra as linhas. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CoverageAgent } from "@/features/settings/coverage/schedule-data";

import type { DistTabContext } from "./tabs";

const sched = (startTime: string, endTime: string) => ({
  startTime,
  endTime,
  lunchStart: endTime,
  lunchEnd: endTime,
  timezone: "America/Sao_Paulo",
  weekdays: [1, 2, 3, 4, 5],
});
const agent = (id: string, name: string, startTime: string, endTime: string): CoverageAgent => ({
  id,
  name,
  email: `${id}@x.com`,
  role: "MEMBER",
  schedule: sched(startTime, endTime),
  participates: true,
  visibleInCoverage: true,
  agentStatus: null,
  departments: [{ id: "d1", name: "Comercial", color: "blue" }],
});

const h = vi.hoisted(() => ({ agents: [] as unknown[], openBulk: vi.fn() }));
vi.mock("@/features/settings/coverage/coverage-board", () => ({
  useCoverageAgents: () => ({ data: h.agents, isLoading: false, isError: false, refetch: vi.fn() }),
  useCoverageScheduleEditing: () => ({ openEdit: vi.fn(), openBulk: h.openBulk, dialogs: null }),
  DepartmentHoursControl: () => null,
}));
vi.mock("@/components/crm/d4", async (orig) => ({ ...(await orig<typeof import("@/components/crm/d4")>()) }));

import { TabCobertura } from "./tab-cobertura";

const ctx = {
  canManage: true,
  responsibles: [],
  departments: [{ id: "d1", name: "Comercial", color: "blue", operatingHours: { start: "08:00", end: "18:00", weekdays: [1, 2, 3, 4, 5] } }],
} as unknown as DistTabContext;

afterEach(() => cleanup());

describe("TabCobertura — hora sem ninguém", () => {
  it("achado 6: buscar um consultor não cria alerta de buraco no dia", () => {
    h.agents = [agent("a", "Ana Souza", "08:00", "12:00"), agent("b", "Bruno Lima", "12:00", "18:00")];
    render(<TabCobertura ctx={ctx} />);
    fireEvent.click(screen.getByRole("button", { name: "Segunda" }));
    expect(screen.queryByText(/Hora sem ninguém pelo expediente/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Buscar consultor por nome ou e-mail"), { target: { value: "ana" } });
    expect(screen.getByText("1 consultor")).toBeTruthy();
    expect(screen.queryByText(/Hora sem ninguém pelo expediente/)).toBeNull();
  });

  it("buraco real do expediente continua avisando", () => {
    h.agents = [agent("a", "Ana Souza", "08:00", "12:00"), agent("b", "Bruno Lima", "14:00", "18:00")];
    render(<TabCobertura ctx={ctx} />);
    fireEvent.click(screen.getByRole("button", { name: "Segunda" }));
    expect(screen.getByText(/Hora sem ninguém pelo expediente: 12h, 13h/)).toBeTruthy();
  });
});

describe("TabCobertura — Ajustar expedientes (volta 2, D)", () => {
  it("o aviso de hora sem ninguém traz o botão, que abre o lote com a equipe do departamento", () => {
    h.openBulk.mockReset();
    h.agents = [agent("a", "Ana Souza", "08:00", "12:00"), agent("b", "Bruno Lima", "14:00", "18:00")];
    render(<TabCobertura ctx={ctx} />);
    fireEvent.click(screen.getByRole("button", { name: "Segunda" }));
    fireEvent.click(screen.getByRole("button", { name: "Ajustar expedientes" }));
    expect(h.openBulk).toHaveBeenCalledWith(["a", "b"]);
  });

  it("sem permissão de gestão o botão não aparece", () => {
    h.agents = [agent("a", "Ana Souza", "08:00", "12:00"), agent("b", "Bruno Lima", "14:00", "18:00")];
    render(<TabCobertura ctx={{ ...ctx, canManage: false } as DistTabContext} />);
    fireEvent.click(screen.getByRole("button", { name: "Segunda" }));
    expect(screen.getByText(/Hora sem ninguém pelo expediente/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ajustar expedientes" })).toBeNull();
  });
});
