/** @vitest-environment jsdom */
/** Excluir departamento (um e vários): nova interface e clássica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, calls: [] as string[], open: [0, 3] as (number | undefined)[] }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/app/(app)/settings/_v2-shell", () => ({ useSettingsHeaderSlots: () => null }));

import { TooltipProvider } from "@/components/ui/tooltip";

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
  Object.assign(m, { d4: true, calls: [], open: [0, 3] });
  const dep = (id: string, name: string, conversations: number | undefined) => ({ id, name, color: "#2563eb", icon: "building", createdAt: "2026-01-01T10:00:00Z", _count: { conversations, members: 1 } });
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) => {
    m.calls.push(`${init?.method ?? "GET"} ${new URL(String(i), "http://x").pathname}`);
    return new Response(JSON.stringify(init?.method === "DELETE" ? {} : [dep("d1", "Comercial", m.open[0]), dep("d2", "Suporte", m.open[1])]), { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function setup() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>
        <DepartmentsTab />
      </TooltipProvider>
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

it("nova interface, um com conversas abertas: aviso no lugar da lista e botão desligado com o motivo", async () => {
  setup();
  await del("Suporte");
  const dlg = await screen.findByRole("alertdialog");
  expect(within(dlg).getByRole("status").textContent).toContain("Há 3 conversas abertas neste departamento");
  expect(within(dlg).getByRole("status").textContent).toContain("Passe as conversas para outro departamento antes de excluir.");
  expect(within(dlg).queryByRole("list")).toBeNull();
  expect(dlg.textContent).not.toContain("tabulações");
  const go = within(dlg).getByRole("button", { name: "Excluir departamento" });
  expect(go.getAttribute("aria-disabled")).toBe("true");
  fireEvent.focus(go);
  expect((await screen.findByRole("tooltip")).textContent).toContain("Há 3 conversas abertas neste departamento. Passe as conversas");
  fireEvent.click(go);
  expect(m.calls.some((c) => c.startsWith("DELETE"))).toBe(false);
});

it("nova interface: a contagem é atualizada ao abrir e o botão liga quando não há mais conversa aberta", async () => {
  setup();
  await screen.findByRole("button", { name: "Excluir Suporte" });
  m.open = [0, 0];
  await del("Suporte");
  await waitFor(() => expect(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Excluir departamento" }).getAttribute("aria-disabled")).toBeNull());
});

it("nova interface, sem a contagem: não inventa número, diz a regra", async () => {
  m.open = [undefined, undefined];
  setup();
  await del("Suporte");
  const dlg = await screen.findByRole("alertdialog");
  expect(dlg.textContent).toContain("Com conversa aberta, o departamento não pode ser excluído.");
  expect(within(dlg).queryByRole("status")).toBeNull();
});

async function many() {
  setup();
  await screen.findByRole("button", { name: "Excluir Comercial" });
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de departamentos" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Selecionar vários" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Comercial" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Suporte" }));
  fireEvent.click(within(screen.getByRole("toolbar", { name: "Ações em massa nos departamentos" })).getByRole("button", { name: "Excluir" }));
  return screen.findByRole("alertdialog");
}

it("nova interface, vários misto: só os livres recebem o pedido, mesmo se a conversa do outro fechar com a janela aberta", async () => {
  const dlg = await many();
  expect(within(dlg).getByRole("heading").textContent).toBe("Excluir 1 de 2 departamentos?");
  expect(dlg.textContent).toContain("1 departamento será excluído e 1 fica. Não dá para desfazer.");
  expect(within(dlg).getByRole("status").textContent).toContain("1 departamento com conversa aberta não será excluído");
  expect(within(dlg).getByRole("status").textContent).toContain("Suporte");
  m.open = [0, 0];
  fireEvent.click(within(dlg).getByRole("button", { name: "Excluir departamento" }));
  await waitFor(() => expect(m.calls.some((c) => c.startsWith("DELETE"))).toBe(true));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(m.calls.filter((c) => c.startsWith("DELETE"))).toEqual(["DELETE /api/settings/departments/d1"]);
});

it("nova interface, vários sem conversa aberta: todos saem", async () => {
  m.open = [0, 0];
  const dlg = await many();
  expect(within(dlg).getByRole("heading").textContent).toBe("Excluir 2 departamentos?");
  expect(within(dlg).getByRole("button", { name: "Excluir 2 departamentos" }).getAttribute("aria-disabled")).toBeNull();
});

it("nova interface, vários sem a contagem: o pedido vai para todos", async () => {
  m.open = [undefined, undefined];
  const dlg = await many();
  fireEvent.click(within(dlg).getByRole("button", { name: "Excluir 2 departamentos" }));
  await waitFor(() => expect(m.calls.filter((c) => c.startsWith("DELETE"))).toHaveLength(2));
});

it("nova interface, vários todos com conversa aberta: botão desligado", async () => {
  m.open = [1, 3];
  const dlg = await many();
  expect(within(dlg).getByRole("status").textContent).toContain("Todos têm conversa aberta (4 conversas abertas no total)");
  const go = within(dlg).getByRole("button", { name: "Excluir 2 departamentos" });
  expect(go.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(go);
  expect(m.calls.some((c) => c.startsWith("DELETE"))).toBe(false);
});

it("clássica: texto igual ao de antes", async () => {
  m.d4 = false;
  setup();
  await del("Comercial");
  expect(await screen.findByText('"Comercial" será removido permanentemente. Esta ação não pode ser desfeita.')).toBeTruthy();
  expect(screen.queryByText(/tabulações do departamento/)).toBeNull();
});
