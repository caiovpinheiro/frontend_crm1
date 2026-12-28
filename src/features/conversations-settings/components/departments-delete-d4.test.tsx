/** @vitest-environment jsdom */
/** Excluir departamento (um e vários): nova interface e clássica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, calls: [] as string[] }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/app/(app)/settings/_v2-shell", () => ({ useSettingsHeaderSlots: () => null }));

import { DepartmentsTab } from "./DepartmentsTab";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;

beforeEach(() => {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  Object.assign(m, { d4: true, calls: [] });
  const dep = (id: string, name: string, conversations: number) => ({ id, name, color: "#2563eb", icon: "building", createdAt: "2026-01-01T10:00:00Z", _count: { conversations, members: 1 } });
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) => {
    m.calls.push(`${init?.method ?? "GET"} ${new URL(String(i), "http://x").pathname}`);
    return new Response(JSON.stringify(init?.method === "DELETE" ? {} : [dep("d1", "Comercial", 0), dep("d2", "Suporte", 3)]), { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function setup() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DepartmentsTab />
    </QueryClientProvider>,
  );
}
const del = async (name: string) => fireEvent.click(await screen.findByRole("button", { name: `Excluir ${name}` }));

it("nova interface, um: tabulações e regras no quadro; pessoas e conversas fora dele; exclui", async () => {
  setup();
  await del("Comercial");
  const dlg = await screen.findByRole("alertdialog");
  const list = within(dlg).getByRole("list").textContent;
  expect(list).toContain("As tabulações do departamento são apagadas.");
  expect(list).toContain("regras de distribuição");
  expect(list).not.toContain("Os usuários");
  expect(dlg.textContent).toContain("Com conversa aberta, o departamento não pode ser excluído.");
  fireEvent.click(within(dlg).getByRole("button", { name: "Excluir departamento" }));
  await waitFor(() => expect(m.calls).toContain("DELETE /api/settings/departments/d1"));
});

it("nova interface, um com conversas abertas: diz quantas e o que fazer", async () => {
  setup();
  await del("Suporte");
  const dlg = await screen.findByRole("alertdialog");
  expect(dlg.textContent).toContain("Há 3 conversas abertas neste departamento.");
  expect(dlg.textContent).toContain("passe para outro departamento antes");
});

it("nova interface, vários: diz o que vai junto e o que é pulado", async () => {
  setup();
  await screen.findByRole("button", { name: "Excluir Comercial" });
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de departamentos" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Selecionar vários" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Comercial" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Suporte" }));
  fireEvent.click(within(screen.getByRole("toolbar", { name: "Ações em massa nos departamentos" })).getByRole("button", { name: "Excluir" }));
  const dlg = await screen.findByRole("alertdialog");
  expect(within(dlg).getByRole("heading").textContent).toBe("Excluir 2 departamentos?");
  expect(within(dlg).getByRole("list").textContent).toContain("As tabulações são apagadas.");
  expect(dlg.textContent).toContain("Departamento com conversa aberta não é excluído");
  fireEvent.click(within(dlg).getByRole("button", { name: "Excluir 2 departamentos" }));
  await waitFor(() => expect(m.calls.filter((c) => c.startsWith("DELETE"))).toHaveLength(2));
});

it("clássica: texto igual ao de antes", async () => {
  m.d4 = false;
  setup();
  await del("Comercial");
  expect(await screen.findByText('"Comercial" será removido permanentemente. Esta ação não pode ser desfeita.')).toBeTruthy();
  expect(screen.queryByText(/tabulações do departamento/)).toBeNull();
});
