/** @vitest-environment jsdom */
/**
 * Usuários na nova interface: a coluna "Função" mostra o nome da função, como na produção
 * (9d527c29, settings/team/client-page.tsx:119-137 e 688-691): Administrador para o ADMIN, a
 * personalizada antes da pronta e "Sem função" quando não há nenhuma.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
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

const role = (name: string, systemPreset: string | null) => ({ id: name, name, systemPreset });
const users = [
  { id: "u1", name: "Ana", role: "ADMIN", assignedRoles: [] },
  { id: "u2", name: "Bia", role: "MANAGER", assignedRoles: [role("Gestor", "MANAGER")] },
  { id: "u3", name: "Caio", role: "MEMBER", assignedRoles: [role("Operador", "MEMBER")] },
  { id: "u4", name: "Davi", role: "MEMBER", assignedRoles: [role("Operador", "MEMBER"), role("Financeiro", null)] },
  { id: "u5", name: "Eva", role: "MEMBER", assignedRoles: [] },
].map((u) => ({ ...u, email: `${u.id}@exemplo.test`, telephony: null }));

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) =>
    new Response(JSON.stringify(new URL(String(input), "http://x").pathname === "/api/users" ? users : []), { headers: { "content-type": "application/json" } }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("coluna Função com o nome da função de cada pessoa", async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TeamV2ClientPage />
    </QueryClientProvider>,
  );
  await screen.findByRole("button", { name: "Ana" });
  expect(screen.getByRole("columnheader", { name: "Função" })).toBeTruthy();
  expect(screen.queryByRole("columnheader", { name: "Papel" })).toBeNull();
  const of = (name: string) => screen.getByRole("button", { name }).closest("tr")!.querySelector('[data-label="Função"]')!.textContent;
  expect(["Ana", "Bia", "Caio", "Davi", "Eva"].map(of)).toEqual(["Administrador", "Gestor", "Operador", "Financeiro", "Sem função"]);
});
