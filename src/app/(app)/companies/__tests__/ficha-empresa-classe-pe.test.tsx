/** @vitest-environment jsdom */
/** Ficha da empresa: moldura da ficha do contato na nova interface; a clássica mantém a marcação de antes. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const LONG = "Companhia Brasileira de Distribuição e Logística Integrada do Triângulo Mineiro Ltda";
const company = {
  id: "co1",
  number: 7,
  name: LONG,
  domain: "contato@empresa.com",
  industry: "Varejo",
  size: "00.000.000/0001-00",
  phone: null,
  address: null,
  cep: null,
  city: null,
  state: null,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  contacts: [
    { id: "ct1", number: 3, name: "Ana Costa", email: "ana@empresa.com", phone: null },
    { id: "ct2", number: 4, name: "Bia", email: null, phone: null },
  ],
};

const m = vi.hoisted(() => ({
  d4: false,
  query: {} as Record<string, unknown>,
  update: vi.fn(async (_: unknown) => ({})),
  confirm: vi.fn(async (_: unknown) => true),
  del: vi.fn(async (_: unknown) => ({})),
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/use-confirm", () => ({ useConfirm: () => m.confirm }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/components/crm/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/companies/company-tasks", () => ({ CompanyTasks: () => null }));
vi.mock("@/features/directory-v2/hooks", () => ({
  useCompany: () => m.query,
  useUpdateCompany: () => ({ mutateAsync: m.update, isPending: false }),
  useDeleteCompany: () => ({ mutateAsync: m.del, isPending: false }),
}));

import CompanyDetailClientPage from "@/app/(app)/companies/[id]/client-page";

const LOADING = { data: undefined, isLoading: true, isError: false, error: null };
const FAILED = { data: undefined, isLoading: false, isError: true, error: new Error("Empresa inexistente") };
const READY = { data: company, isLoading: false, isError: false, error: null };

beforeEach(() => {
  m.update.mockClear();
  m.confirm.mockClear();
  m.del.mockClear();
});
afterEach(cleanup);

const SCROLLER = "flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto pr-2";

it.each([
  ["carregando", LOADING],
  ["não encontrada", FAILED],
  ["com dados", READY],
])("clássica (%s): sem classe da nova interface e com a área que rola de antes", (_, query) => {
  m.d4 = false;
  m.query = query;
  const { container } = render(<CompanyDetailClientPage id="1" />);
  expect(container.innerHTML).not.toMatch(/class="[^"]*\bd4-/);
  expect(container.querySelector("main > div")?.className).toBe(SCROLLER);
});

it("nova interface: a página usa a moldura da ficha do contato, com a folga do pé", () => {
  m.d4 = true;
  m.query = READY;
  const { container } = render(<CompanyDetailClientPage id="1" />);
  expect(container.querySelector(".v2-screen")?.classList.contains("d4-scr-under")).toBe(true);
  expect(container.querySelector("main")?.classList.contains("d4-ct-page")).toBe(true);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(LONG);
  expect(container.innerHTML).not.toContain("glass");
  expect(container.innerHTML).not.toContain("Dado pendente");
  const rows = container.querySelectorAll(".d4-est-rows .d4-ct-row");
  expect([...rows].map((r) => r.getAttribute("href"))).toEqual(["/contacts/3", "/contacts/4"]);
  expect(rows[1].textContent).toContain("—");
});

it("nova interface: Salvar só aparece com mudança e grava o mesmo corpo de antes", async () => {
  m.d4 = true;
  m.query = READY;
  render(<CompanyDetailClientPage id="1" />);
  expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Setor"), { target: { value: "Logística" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await vi.waitFor(() => expect(m.update).toHaveBeenCalledTimes(1));
  expect(m.update).toHaveBeenCalledWith({
    id: "1",
    body: {
      name: LONG,
      domain: "contato@empresa.com",
      industry: "Logística",
      size: "00.000.000/0001-00",
      phone: null,
      address: null,
    },
  });
});

it("nova interface: Excluir pede confirmação antes", async () => {
  m.d4 = true;
  m.query = READY;
  render(<CompanyDetailClientPage id="1" />);
  fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
  await vi.waitFor(() => expect(m.del).toHaveBeenCalledWith("1"));
  expect(m.confirm).toHaveBeenCalledTimes(1);
});

it("nova interface: carregando é esqueleto e o erro é o estado padrão com volta à lista", () => {
  m.d4 = true;
  m.query = LOADING;
  const view = render(<CompanyDetailClientPage id="1" />);
  expect(screen.getByRole("status").textContent).toContain("Carregando empresa");
  m.query = FAILED;
  view.rerender(<CompanyDetailClientPage id="1" />);
  const alert = screen.getByRole("alert");
  expect(alert.className).toBe("d4-state");
  expect(alert.textContent).toContain("Empresa não encontrada");
  expect(alert.textContent).toContain("Empresa inexistente");
  expect(screen.getByRole("link", { name: "Voltar a Empresas" }).getAttribute("href")).toBe("/companies");
});
