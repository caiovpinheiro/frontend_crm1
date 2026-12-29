/** @vitest-environment jsdom */
/** Novo contato (nova interface): cria direto, como na produção, sem procurar contato repetido antes. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/contacts",
  useSearchParams: () => new URLSearchParams(),
}));

import { ContactFormDialog } from "../client-page";

const proto = HTMLDialogElement.prototype;
const original = { showModal: proto.showModal, close: proto.close };
beforeAll(() => {
  proto.showModal = function () { this.setAttribute("open", ""); };
  proto.close = function () { this.removeAttribute("open"); };
});
afterAll(() => { Object.assign(proto, original); vi.unstubAllGlobals(); });
afterEach(cleanup);

it("um clique em Criar contato grava; telefone e e-mail não são consultados", async () => {
  const calls: { method: string; url: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ method: init?.method ?? "GET", url: String(input), body: init?.body ? JSON.parse(String(init.body)) : null });
    return new Response(JSON.stringify({ id: "novo", items: [] }), { headers: { "Content-Type": "application/json" } });
  }));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ContactFormDialog open onOpenChange={vi.fn()} contact={null} availableTags={[]} />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: "Ana Costa" } });
  const phone = screen.getByLabelText(/^Telefone/);
  fireEvent.change(phone, { target: { value: "+55 11 98765-4321" } });
  fireEvent.blur(phone);
  const email = screen.getByLabelText(/^E-mail/);
  fireEvent.change(email, { target: { value: "ana@example.com" } });
  fireEvent.blur(email);
  fireEvent.click(await screen.findByRole("button", { name: "Criar contato" }));
  await waitFor(() => expect(calls.filter((c) => c.method === "POST")).toHaveLength(1));
  expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({ name: "Ana Costa", phone: "+55 11 98765-4321", email: "ana@example.com" });
  expect(calls.filter((c) => c.method === "GET" && /[?&](phone|email)=/.test(c.url))).toEqual([]);
});
