/** @vitest-environment jsdom */
/** Tarefas da empresa: cartão e linha de tarefa da D4; a clássica segue com a lista de antes. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, query: {} as Record<string, unknown>, mutate: vi.fn(), refetch: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/components/crm/activities/activity-composer", () => ({
  ActivityComposer: (p: { open: boolean }) => (p.open ? <div data-testid="composer" /> : null),
}));
vi.mock("@/components/crm/activities/activity-detail-dialog", () => ({
  ActivityDetailDialog: (p: { open: boolean }) => (p.open ? <div data-testid="detail" /> : null),
}));
vi.mock("@/features/directory-v2/activity-adapter", () => ({
  activityKindToType: vi.fn(),
  dtoToActivity: (a: unknown) => a,
  localDateTimeToIso: vi.fn(),
}));
vi.mock("@/features/directory-v2/hooks", () => ({
  useActivities: () => m.query,
  useCreateActivity: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateActivity: () => ({ mutate: m.mutate, isPending: false }),
}));

import { CompanyTasks } from "../company-tasks";

const late = {
  id: "t1",
  type: "CALL",
  title: "Ligar para o financeiro",
  completed: false,
  scheduledAt: "2020-01-01T10:00:00Z",
  contact: { id: "c1", name: "Ana" },
  user: { id: "u1", name: "Rui" },
};
const ok = (items: unknown[]) => ({ data: { items, total: items.length }, isLoading: false, isError: false, refetch: m.refetch });
const view = () => render(<CompanyTasks companyId="co1" companyName="Acme" title={(n) => <h2>Tarefas ({n})</h2>} />);

beforeEach(() => {
  m.d4 = true;
  m.mutate.mockClear();
  m.refetch.mockClear();
});
afterEach(cleanup);

it("D4: linha de tarefa com selo de atraso, concluir e abrir", () => {
  m.query = ok([late]);
  const { container } = view();
  expect(container.querySelector(".d4-scard .d4-tk")).not.toBeNull();
  expect(container.innerHTML).not.toContain("glass");
  expect(screen.getByText("Atrasada")).toBeTruthy();
  expect(screen.getByText("Ligação · Ana · Rui")).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox", { name: "Concluída: Ligar para o financeiro" }));
  expect(m.mutate.mock.calls[0][0]).toMatchObject({ id: "t1", payload: { completed: true } });
  fireEvent.click(screen.getByRole("button", { name: "Ligar para o financeiro" }));
  expect(screen.getByTestId("detail")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
  expect(screen.getByTestId("composer")).toBeTruthy();
});

it("D4: vazio, carregando e erro no desenho padrão", () => {
  m.query = ok([]);
  const { rerender } = view();
  const again = () => rerender(<CompanyTasks companyId="co1" companyName="Acme" title={() => null} />);
  expect(screen.getByText("Nenhuma tarefa vinculada a esta empresa.").className).toBe("d4-state-title");
  m.query = { data: undefined, isLoading: true, isError: false };
  again();
  expect(screen.getByRole("status").className).toContain("d4-skel-list");
  m.query = { data: undefined, isLoading: false, isError: true, error: new Error("x"), refetch: m.refetch };
  again();
  fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
  expect(m.refetch).toHaveBeenCalledTimes(1);
});

it("clássica: sem classe da nova interface", () => {
  m.d4 = false;
  m.query = ok([late]);
  const { container } = view();
  expect(container.innerHTML).not.toMatch(/class="[^"]*\bd4-/);
  expect(screen.getByText("Tarefas (1)")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Concluir tarefa" })).toBeTruthy();
});
