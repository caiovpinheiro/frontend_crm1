/** @vitest-environment jsdom */
/** Mesclar contatos (nova interface): mesma chamada de sempre, um contato por vez. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/contacts",
  useSearchParams: () => new URLSearchParams(),
}));

import { DuplicatesSheet } from "../client-page";

const proto = HTMLDialogElement.prototype;
const original = { showModal: proto.showModal, close: proto.close };
beforeAll(() => {
  proto.showModal = function () { this.setAttribute("open", ""); };
  proto.close = function () { this.removeAttribute("open"); };
});
afterAll(() => { Object.assign(proto, original); vi.unstubAllGlobals(); });
afterEach(cleanup);

const snap = (id: string, name: string, extra = {}) => ({
  id, name, email: null, phone: "+5511987654321", avatarUrl: null, createdAt: "2026-03-12T12:00:00Z", updatedAt: "2026-03-12T12:00:00Z", company: null, assignedTo: null, ...extra,
});
const two = { key: "+5511987654321", field: "phone", contacts: [snap("a", "Ana"), snap("b", "Ana Beatriz", { email: "ana@x.com" })] };
const three = { key: "bia@x.com", field: "email", contacts: [snap("c", "Bia"), snap("d", "Bia S."), snap("e", "Beatriz")] };
let groups: unknown[] = [];
let merges: unknown[] = [];
beforeEach(() => {
  merges = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === "POST" && url.includes("/api/contacts/merge")) merges.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify(url.includes("/duplicates") ? { groups } : { ok: true }), { headers: { "Content-Type": "application/json" } });
  }));
});
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DuplicatesSheet open onOpenChange={vi.fn()} />
    </QueryClientProvider>,
  );

describe("mesclar contatos", () => {
  it("um clique em Manter este mescla, e não há escolha por campo", async () => {
    groups = [two];
    show();
    const b = await screen.findByRole("button", { name: "Manter este: contato B, Ana Beatriz" });
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByText(/Dado pendente|Escolher campo a campo/)).toBeNull();
    fireEvent.click(b);
    await waitFor(() => expect(merges).toEqual([{ keepId: "b", removeId: "a" }]));
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeTruthy();
  });

  it("vários grupos: três contatos viram duas chamadas e o outro grupo continua", async () => {
    groups = [two, three];
    show();
    const region = await screen.findByRole("region", { name: "Contatos com o mesmo e-mail: bia@x.com" });
    fireEvent.click(within(region).getByRole("button", { name: "Manter este: contato C, Beatriz" }));
    await waitFor(() => expect(merges).toEqual([{ keepId: "e", removeId: "c" }, { keepId: "e", removeId: "d" }]));
    expect(screen.getByRole("region", { name: "Contatos com o mesmo telefone: +5511987654321" })).toBeTruthy();
  });
});
