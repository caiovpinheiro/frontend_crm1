/** @vitest-environment jsdom */
/** Excluir usuários em massa na nova interface: confirmação canônica; só exclui ao confirmar, uma chamada por pessoa. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "u1", role: "ADMIN" } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/settings/team",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import TeamV2ClientPage from "../client-page";

const users = ["Ana", "Bia", "Caio"].map((name, i) => ({ id: `u${i + 1}`, name, role: i ? "MEMBER" : "ADMIN", assignedRoles: [], email: `u${i + 1}@exemplo.test`, telephony: null }));
let deletes: string[] = [];

beforeEach(() => {
  deletes = [];
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input), "http://x").pathname;
    if (init?.method === "DELETE") deletes.push(path);
    return new Response(JSON.stringify(path === "/api/users" ? users : []), { headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("dois marcados: título, consequências, foco em Cancelar; Cancelar não exclui, confirmar exclui os dois", async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TeamV2ClientPage />
    </QueryClientProvider>,
  );
  await screen.findByRole("button", { name: "Bia" });
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de usuários e equipes" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: /Selecionar/ }));
  for (const nome of ["Bia", "Caio"]) fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(nome) }));
  const abrir = async () => {
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Ações em massa nos usuários" })).getByRole("button", { name: "Excluir" }));
    return screen.findByRole("alertdialog", { name: "Excluir 2 usuários?" });
  };
  const dlg = await abrir();
  expect(within(dlg).getByRole("list").textContent).toContain("Essas pessoas perdem o acesso ao CRM.");
  expect(dlg.textContent).toContain("Esta ação não pode ser desfeita.");
  await waitFor(() => expect(document.activeElement?.textContent).toBe("Cancelar"));
  fireEvent.click(within(dlg).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(deletes).toEqual([]);

  fireEvent.click(within(await abrir()).getByRole("button", { name: "Excluir 2 usuários" }));
  await waitFor(() => expect(deletes).toEqual(["/api/users/u2", "/api/users/u3"]));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
});
