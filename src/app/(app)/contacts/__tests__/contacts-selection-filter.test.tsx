/** @vitest-environment jsdom */
/** Nova interface: filtrar limpa a seleção, para a ação em massa nunca pegar contato escondido pelo filtro. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
const session = vi.hoisted(() => ({ data: { user: { id: "u1", role: "ADMIN" } }, status: "authenticated" as const }));
vi.mock("next-auth/react", () => ({ useSession: () => session }));
vi.mock("@/hooks/use-my-permissions", async (orig) => ({ ...(await orig<object>()), useCan: () => true }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/contacts",
  useSearchParams: () => new URLSearchParams(),
}));

import V2ContactsClientPage from "../client-page";

const CONTACT = { id: "c1", name: "Ana Beatriz", email: "ana@example.com", phone: null, tags: [], createdAt: "2026-05-22T12:00:00.000Z" };

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Contatos na nova interface", () => {
  it("trocar o filtro tira a seleção", async () => {
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      const list = /\/api\/contacts(\?|$)/.test(url);
      return new Response(JSON.stringify(list ? { items: [CONTACT], contacts: [CONTACT], total: 1, page: 1, perPage: 25 } : []), {
        headers: { "content-type": "application/json" },
      });
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <V2ContactsClientPage />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getAllByText("Ana Beatriz").length).toBeGreaterThan(0));
    // A busca inicial (300 ms) também limpa a seleção: espera passar antes de marcar.
    await new Promise((r) => setTimeout(r, 400));
    fireEvent.click(screen.getAllByRole("checkbox").at(-1)!);
    expect(await screen.findByText("1 selecionado")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Clientes/ })[0]);
    await waitFor(() => expect(screen.queryByText("1 selecionado")).toBeNull());
  });
});
