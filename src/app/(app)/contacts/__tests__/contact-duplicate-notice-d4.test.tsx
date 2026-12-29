/** @vitest-environment jsdom */
/** Novo contato (nova interface): aviso de telefone/e-mail repetido. Avisa, não impede. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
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

const joana = { id: "c-9", number: 9, name: "Joana Lima", email: "joana@acme.com", phone: "+551187654321", company: { id: "e1", name: "Acme" }, assignedTo: { id: "u1", name: "Marina" } };
let lookupReply: (url: URL) => { status: number; body: unknown };
const calls: { method: string; url: URL; body: unknown }[] = [];
const lookups = () => calls.filter((c) => c.method === "GET" && c.url.pathname === "/api/contacts" && (c.url.searchParams.has("phone") || c.url.searchParams.has("email")));
const creations = () => calls.filter((c) => c.method === "POST" && c.url.pathname === "/api/contacts");

beforeEach(() => {
  ui.d4 = true;
  calls.length = 0;
  lookupReply = () => ({ status: 200, body: { items: [], total: 0, page: 1, perPage: 10 } });
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input), "http://localhost");
    const method = init?.method ?? "GET";
    calls.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const r = method === "POST"
      ? { status: 201, body: { id: "novo" } }
      : url.pathname === "/api/contacts" ? lookupReply(url) : { status: 200, body: [] };
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { "Content-Type": "application/json" } });
  }));
});

const onOpenChange = vi.fn();
async function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ContactFormDialog open contact={null} availableTags={[]} onOpenChange={onOpenChange} />
    </QueryClientProvider>,
  );
  await screen.findByRole("button", { name: "Criar contato" });
  return {
    name: screen.getByPlaceholderText("Ex.: Paula Vasconcelos"),
    phone: screen.getByPlaceholderText("+55 31 99999-0000"),
    email: screen.getByPlaceholderText("nome@empresa.com.br"),
  };
}
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const found = () => ({ status: 200, body: { items: [joana], total: 1, page: 1, perPage: 10 } });

describe("aviso de contato repetido", () => {
  it("consulta só ao sair do campo, com e sem o 9, e mostra o aviso", async () => {
    lookupReply = (u) => (u.searchParams.get("phone") === "1187654321" ? found() : { status: 200, body: { items: [], total: 0, page: 1, perPage: 10 } });
    const f = await open();
    type(f.phone, "11 9876");
    type(f.phone, "(11) 98765-4321");
    expect(lookups()).toHaveLength(0);
    fireEvent.blur(f.phone);
    expect(await screen.findByText("Já existe Joana Lima com este telefone")).toBeTruthy();
    expect(lookups().map((c) => c.url.searchParams.get("phone")).sort()).toEqual(["11987654321", "1187654321"].sort());
    expect(screen.getByRole("link", { name: "Abrir" }).getAttribute("href")).toBe("/contacts/9");
    expect((screen.getByRole("button", { name: "Mesclar" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.blur(f.phone);
    expect(lookups()).toHaveLength(2);
  });

  it("“Criar mesmo assim” manda o mesmo corpo que salvar manda hoje", async () => {
    lookupReply = (u) => (u.searchParams.has("email") ? found() : { status: 200, body: { items: [], total: 0, page: 1, perPage: 10 } });
    const f = await open();
    type(f.name, "Joana L.");
    type(f.email, "JOANA@acme.com");
    // Salvar direto, sem sair do campo: o aviso aparece antes de criar.
    fireEvent.submit(document.getElementById("contact-form-sheet")!);
    const anyway = await screen.findByRole("button", { name: "Criar mesmo assim" });
    expect(creations()).toHaveLength(0);
    await waitFor(() => expect((anyway as HTMLButtonElement).disabled).toBe(false));
    fireEvent.submit(document.getElementById("contact-form-sheet")!);
    await waitFor(() => expect(creations()).toHaveLength(1));
    expect(creations()[0].body).toEqual({ name: "Joana L.", email: "JOANA@acme.com", phone: null, companyId: null, assignedToId: null });
  });

  it("consulta que falha não impede criar nem diz que não há repetido", async () => {
    lookupReply = () => ({ status: 500, body: { message: "x" } });
    const f = await open();
    type(f.name, "Ana");
    type(f.phone, "(11) 3322-4455");
    fireEvent.blur(f.phone);
    expect(await screen.findByText("Não deu para conferir se este contato já existe.")).toBeTruthy();
    fireEvent.submit(document.getElementById("contact-form-sheet")!);
    await waitFor(() => expect(creations()).toHaveLength(1));
  });
});
