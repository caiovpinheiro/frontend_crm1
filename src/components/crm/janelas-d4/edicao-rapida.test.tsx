/** @vitest-environment jsdom */
/** Janelas rápidas da nova interface: salvar sem mexer não grava nada; só o que mudou é enviado. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EditCompanyDialog, type EditableCompany } from "@/components/companies/edit-company-dialog";
import { ContactEditDialog } from "@/components/crm/contact-edit-dialog";
import { UI_D4_CLASS } from "@/lib/ui-variant";

import { visibleContactTags } from "./contact-tags";

const contact = {
  id: "c1",
  name: "Ana Costa",
  email: "ana@example.com",
  phone: "+5511999990007",
  company: { id: "e1", name: "Acme Tech" },
  assignedTo: { id: "u1", name: "Gestor Demo" },
  tags: [{ tag: { id: "t1", name: "VIP", color: "#a855f7" } }],
};
const tags = [
  { id: "t1", name: "VIP", color: "#a855f7" },
  { id: "t2", name: "Suporte", color: "#06b6d4" },
];
const company: EditableCompany = {
  id: "e1",
  number: 12,
  name: "Acme Tech",
  size: "12.345.678/0001-90",
  phone: "(11) 3333-4444",
  domain: "acme.com",
  cep: "38400-000",
  city: "Uberlândia",
  state: "MG",
  address: "Av. Central, 100",
  industry: "Software",
};

/** Chamadas que gravam: método, caminho e corpo. */
let writes: { method: string; path: string; body: unknown }[] = [];

beforeEach(() => {
  writes = [];
  document.documentElement.classList.add(UI_D4_CLASS);
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL, init?: RequestInit) => {
    const path = new URL(String(input), "http://localhost").pathname;
    const method = init?.method ?? "GET";
    if (method !== "GET") writes.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const data = path === "/api/contacts/c1" ? contact : path === "/api/tags" ? tags : {};
    return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
  }));
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove(UI_D4_CLASS);
  vi.unstubAllGlobals();
});

const wait = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

async function mount(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  await wait();
  await wait();
}

async function save() {
  fireEvent.submit(document.querySelector("form")!);
  await wait();
  await wait();
}

const change = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("Editar contato (rápido), nova interface", () => {
  const open = () =>
    mount(<ContactEditDialog contactId="c1" initial={{ name: contact.name, email: contact.email, phone: contact.phone }} open onOpenChange={() => {}} />);

  it("salvar sem mexer não envia nada", async () => {
    await open();
    expect(screen.queryByText("Dado pendente")).toBeNull();
    expect(screen.queryByText(/^(Cargo|Canal preferido)/)).toBeNull();
    expect(screen.getByRole("button", { name: "VIP" }).getAttribute("aria-pressed")).toBe("true");
    await save();
    expect(writes).toEqual([]);
  });

  it("só o campo mudado vai no PUT", async () => {
    await open();
    change(/^Telefone/, "+5511988880000");
    await save();
    expect(writes).toEqual([{ method: "PUT", path: "/api/contacts/c1", body: { phone: "+5511988880000" } }]);
  });

  it("marcar uma tag só usa a rota de tags, sem PUT do contato", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Suporte" }));
    await save();
    expect(writes.map((w) => `${w.method} ${w.path}`)).toEqual(["POST /api/contacts/c1/tags"]);
  });

  it("desvincular a empresa envia só companyId", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Remover vínculo de empresa" }));
    await save();
    expect(writes).toEqual([{ method: "PUT", path: "/api/contacts/c1", body: { companyId: null } }]);
  });
});

describe("Editar empresa, nova interface", () => {
  const open = () => mount(<EditCompanyDialog company={company} onClose={() => {}} />);

  it("salvar sem mexer não envia nada", async () => {
    await open();
    expect(screen.queryByText("Dado pendente")).toBeNull();
    expect(screen.queryByText(/^(Nome fantasia|Porte|Responsável|Site)/)).toBeNull();
    await save();
    expect(writes).toEqual([]);
  });

  it("só o segmento mudado vai no PUT", async () => {
    await open();
    change(/^Segmento/, "Varejo");
    await save();
    expect(writes).toEqual([{ method: "PUT", path: "/api/companies/e1", body: { industry: "Varejo" } }]);
  });

  it("mudar a cidade não regrava os outros campos", async () => {
    await open();
    change(/^Cidade$/, "Araguari");
    await save();
    expect(writes).toEqual([{ method: "PUT", path: "/api/companies/e1", body: { city: "Araguari" } }]);
  });
});

describe("tags visíveis na janela", () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ id: `t${i}` }));
  const ids = (list: { id: string }[]) => list.map((t) => t.id);

  it("uma tag gravada fora das 40 primeiras aparece, e primeiro", () => {
    const shown = ids(visibleContactTags(many, ["t47"], ["t47"]));
    expect(shown[0]).toBe("t47");
    expect(shown).toHaveLength(40);
  });

  it("uma tag marcada agora fora do limite aparece no fim; a gravada e desmarcada continua", () => {
    expect(ids(visibleContactTags(many, [], ["t49"])).at(-1)).toBe("t49");
    expect(ids(visibleContactTags(many, ["t45"], []))[0]).toBe("t45");
  });

  it("todas as gravadas aparecem mesmo passando de 40", () => {
    const saved = ids(many.slice(0, 45));
    expect(ids(visibleContactTags(many, saved, saved))).toEqual(saved);
  });
});
