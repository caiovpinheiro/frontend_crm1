/** @vitest-environment jsdom */
/** Convites pendentes na nova interface: só administrador busca; reenviar sai uma vez, no clique. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ role: "ADMIN", d4: true, ok: vi.fn(), err: vi.fn() }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "u-0", role: h.role } }, status: "authenticated" }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/settings/team",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
}));
vi.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: () => true,
  useIsDesktop: () => true,
  useIsMobile: () => false,
  useIsTablet: () => false,
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("sonner", () => ({ toast: { success: h.ok, error: h.err } }));

import TeamV2ClientPage from "../client-page";

let calls: { path: string; method: string; body?: unknown }[] = [];
let resend: () => Promise<Response>;
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
const of = (path: string) => calls.filter((c) => c.path === path);

beforeEach(() => {
  calls = [];
  h.role = "ADMIN";
  h.d4 = true;
  h.ok.mockReset();
  h.err.mockReset();
  resend = async () => json({ id: "i-2", email: "ana@exemplo.test", sent: true });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input), "http://localhost").pathname;
    calls.push({ path, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (path === "/api/users") return json([{ id: "u-0", name: "Pessoa", email: "p@exemplo.test", role: "ADMIN", telephony: null }]);
    if (path === "/api/roles") return json([]);
    if (path === "/api/invites") return json({ invites: [{ id: "i-1", email: "ana@exemplo.test", role: "MEMBER", inviteeName: null }] });
    if (path === "/api/invites/resend") return resend();
    return json({});
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const setup = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TeamV2ClientPage />
    </QueryClientProvider>,
  );

it("administrador vê o convite; reenviar chama uma vez e trava o botão enquanto envia", async () => {
  let done!: (r: Response) => void;
  resend = () => new Promise((r) => (done = r));
  setup();
  const btn = await screen.findByRole("button", { name: "Reenviar convite para ana@exemplo.test" });
  expect(screen.getByText("Convite pendente")).toBeTruthy();
  expect(of("/api/invites/resend")).toHaveLength(0);
  fireEvent.click(btn);
  fireEvent.click(btn);
  const busy = (await screen.findByRole("button", { name: /^Reenviando convite/ })) as HTMLButtonElement;
  expect(busy.disabled).toBe(true);
  fireEvent.click(busy);
  expect(h.ok).not.toHaveBeenCalled();
  await act(async () => done(json({ email: "ana@exemplo.test", sent: true })));
  await waitFor(() => expect(h.ok).toHaveBeenCalledWith("Convite reenviado para ana@exemplo.test."));
  expect(of("/api/invites/resend")).toEqual([{ path: "/api/invites/resend", method: "POST", body: { inviteId: "i-1" } }]);
  await waitFor(() => expect(of("/api/invites")).toHaveLength(2));
});

it("e-mail que não saiu e erro do servidor viram aviso de erro, sem repetir", async () => {
  resend = async () => json({ email: "ana@exemplo.test", sent: false });
  setup();
  fireEvent.click(await screen.findByRole("button", { name: /^Reenviar convite/ }));
  await waitFor(() => expect(h.err).toHaveBeenCalledWith("O convite foi renovado, mas o e-mail não saiu. Tente de novo."));
  resend = async () => json({ message: "Convite já utilizado." }, 400);
  await waitFor(() => expect((screen.getByRole("button", { name: /^Reenviar convite/ }) as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByRole("button", { name: /^Reenviar convite/ }));
  await waitFor(() => expect(h.err).toHaveBeenLastCalledWith("Convite já utilizado."));
  expect(of("/api/invites/resend")).toHaveLength(2);
  expect(h.ok).not.toHaveBeenCalled();
});

it.each([
  ["sem ser administrador", "MANAGER", true],
  ["na clássica", "ADMIN", false],
])("%s: não busca nem mostra convites", async (_n, role, d4) => {
  h.role = role;
  h.d4 = d4;
  setup();
  await screen.findAllByText("Pessoa");
  await act(async () => new Promise((r) => setTimeout(r, 30)));
  expect(calls.filter((c) => c.path.startsWith("/api/invites"))).toEqual([]);
  expect(screen.queryByText("Convite pendente")).toBeNull();
});
