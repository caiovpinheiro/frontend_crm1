/** @vitest-environment jsdom */
/**
 * Nova interface: a janela Novo/Editar produto manda o mesmo pedido de antes, a
 * ordem dos campos é a do protótipo, Cobrança fica desligada, e o menu da linha
 * diz "Arquivar" (o servidor só desativa).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/app/(app)/settings/_v2-shell", () => ({ useSettingsHeaderSlots: () => null }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: "ADMIN" }) }));

import { ProductDialog } from "../product-dialog";
import { ProductsV2Page } from "../products-page";

const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
const row = { id: "p2", name: "Plano Pro", description: null, sku: "PLN-PRO", price: "690", unit: "un", kind: "SERVICE", isActive: true };

const wrap = (el: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{el}</QueryClientProvider>);
const calls = (method: string) =>
  h.fetch.mock.calls
    .filter(([, i]) => (i as RequestInit | undefined)?.method === method)
    .map(([u, i]) => ({ url: String(u), body: (i as RequestInit).body ? JSON.parse(String((i as RequestInit).body)) : null }));

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
  h.fetch.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === "POST") return json({ product: { id: "novo" } });
    if (init?.method) return json({ product: {} });
    if (/\/api\/products(\?|$)/.test(url)) return json({ products: [row], total: 1 });
    if (url.includes("/api/catalogs")) return json({ catalogs: [] });
    return json({});
  });
  vi.stubGlobal("fetch", h.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("janela Novo produto (D4)", () => {
  it("campos na ordem do protótipo, com Cobrança desligada", async () => {
    wrap(<ProductDialog open onOpenChange={() => {}} productId={null} />);
    await screen.findByLabelText("Nome");
    const labels = [...document.querySelectorAll(".d4-o2-form .d4-fld-label")].map((e) => e.textContent?.replace(/\s*\(?opcional\)?/i, "").trim());
    expect(labels.slice(0, 5)).toEqual(["Nome", "Preço", "Cobrança Dado pendente", "Código", "Descrição"]);
    const billing = screen.getByRole("combobox", { name: "Cobrança", hidden: true }) as HTMLButtonElement;
    expect(billing.disabled || billing.getAttribute("aria-disabled") === "true").toBe(true);
    expect(billing.textContent).not.toContain("Dado pendente");
    expect(document.querySelector('.d4-fld-label [title^="Dado pendente: "]')?.textContent).toBe("Dado pendente");
    expect((screen.getByRole("button", { name: "Criar produto", hidden: true }) as HTMLButtonElement).disabled).toBe(true);
  });

  // Produção (9d527c29, product-dialog.tsx:764-772): preço fora de "Preços e cotas" só na pós.
  it("curso de graduação não tem Preço solto; a pós tem", async () => {
    wrap(<ProductDialog open onOpenChange={() => {}} productId={null} />);
    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "Direito" } });
    fireEvent.click(screen.getByRole("radio", { name: /Curso/, hidden: true }));
    const top = () => [...document.querySelectorAll(".d4-o2-form > .d4-s2-grid2 .d4-fld-label")].map((e) => e.textContent);
    fireEvent.click(screen.getByRole("radio", { name: /Pós/, hidden: true }));
    expect(top()).toContain("Preço");
    fireEvent.click(screen.getByRole("radio", { name: /^Graduação/, hidden: true }));
    expect(top()).not.toContain("Preço");
    const line = screen.getByRole("group", { name: "Preço 1", hidden: true });
    fireEvent.change(within(line).getByLabelText("Preço"), { target: { value: "500,00" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar produto", hidden: true }));
    await waitFor(() => expect(calls("POST")).toHaveLength(1));
    expect(calls("POST")[0].body).toMatchObject({ kind: "COURSE", price: 500 });
  });

  it("cria com os mesmos campos que a API espera", async () => {
    wrap(<ProductDialog open onOpenChange={() => {}} productId={null} />);
    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "Plano Pro" } });
    fireEvent.change(screen.getByLabelText(/^Código(?! do)/), { target: { value: "PLN-PRO" } });
    fireEvent.click(screen.getByRole("radio", { name: /Serviço/, hidden: true }));
    fireEvent.click(screen.getByRole("button", { name: "Criar produto", hidden: true }));
    await waitFor(() => expect(calls("POST")).toHaveLength(1));
    const { url, body } = calls("POST")[0];
    expect(url).toContain("/api/products");
    expect(body).toMatchObject({ name: "Plano Pro", sku: "PLN-PRO", kind: "SERVICE" });
    expect(body).not.toHaveProperty("billing");
  });
});

describe("arquivar produto (D4)", () => {
  // Produção (9d527c29, products-list-d4.tsx:298-305): a ação aparece em toda linha, também no inativo.
  it("produto inativo também tem Arquivar, com o mesmo DELETE", async () => {
    h.fetch.mockImplementation(async (_u: RequestInfo | URL, init?: RequestInit) =>
      json(init?.method ? { product: {} } : { products: [{ ...row, isActive: false }], total: 1 }),
    );
    wrap(<ProductsV2Page />);
    const tr = (await screen.findByText("Plano Pro", { selector: ".d4-scell-name" })).closest("tr")!;
    fireEvent.click(tr.querySelector('[aria-haspopup="menu"]')!);
    fireEvent.click(await screen.findByRole("menuitem", { name: /Arquivar/ }));
    const dlg = (await screen.findByText("Arquivar produto?")).closest("dialog,[role=dialog],[role=alertdialog]") as HTMLElement;
    fireEvent.click(within(dlg).getByRole("button", { name: "Arquivar", hidden: true }));
    await waitFor(() => expect(calls("DELETE")).toEqual([{ url: expect.stringMatching(/\/api\/products\/p2$/), body: null }]));
  });

  const find = (v: string) => fireEvent.change(screen.getByPlaceholderText("Buscar produto"), { target: { value: v } });
  const count = () => within(screen.getByRole("group", { name: "Filtrar por cobrança" })).getByRole("button", { name: /^Todos/ }).textContent;
  const bySearch = async (input: RequestInfo | URL) => json(String(input).includes("search=") ? { products: [], total: 0 } : { products: [row], total: 1 });

  it("busca sem resultado não diz que o catálogo está vazio, e Limpar busca traz a lista de volta", async () => {
    h.fetch.mockImplementation(bySearch);
    wrap(<ProductsV2Page />);
    await screen.findByText("Plano Pro", { selector: ".d4-scell-name" });
    find("zzzz");
    expect(await screen.findByText("Nenhum produto encontrado")).toBeTruthy();
    expect(screen.queryByText("Nenhum produto ainda")).toBeNull();
    expect(count()).toBe("Todos1");
    // Uma lista ao abrir e uma da busca: o total do catálogo não custa outra chamada.
    expect(h.fetch.mock.calls.filter(([u]) => /\/api\/products\?/.test(String(u))).map(([u]) => /search=/.test(String(u)))).toEqual([false, true]);
    fireEvent.click(screen.getByText("Limpar busca", { selector: ".d4-btn" }));
    expect(await screen.findByText("Plano Pro", { selector: ".d4-scell-name" })).toBeTruthy();
    expect(screen.getByText("1 produto")).toBeTruthy();
  });

  it("catálogo vazio de verdade diz 'Nenhum produto ainda'", async () => {
    h.fetch.mockImplementation(async () => json({ products: [], total: 0 }));
    wrap(<ProductsV2Page />);
    expect(screen.queryByText("Nenhum produto ainda")).toBeNull();
    expect(await screen.findByText("Nenhum produto ainda")).toBeTruthy();
  });

  // Produção (products-list-d4.tsx:228): coluna Tipo, que ordena a lista.
  it("coluna Tipo aparece e ordena", async () => {
    h.fetch.mockImplementation(async () =>
      json({ products: [{ ...row, id: "a", name: "Aula", kind: "SERVICE" }, { ...row, id: "b", name: "Bolsa", kind: "COURSE" }], total: 2 }),
    );
    wrap(<ProductsV2Page />);
    await screen.findByText("Aula", { selector: ".d4-scell-name" });
    const names = () => [...document.querySelectorAll(".d4-scell-name")].map((e) => e.textContent);
    expect(names()).toEqual(["Aula", "Bolsa"]);
    const th = screen.getByRole("columnheader", { name: /Tipo/ });
    fireEvent.click(within(th).getByRole("button"));
    expect(names()).toEqual(["Bolsa", "Aula"]);
    expect(document.querySelector('td[data-l="Tipo"]')?.textContent).toBe("Curso");
  });

  it("o menu da linha arquiva depois de confirmar", async () => {
    wrap(<ProductsV2Page />);
    const tr = (await screen.findByText("Plano Pro", { selector: ".d4-scell-name" })).closest("tr")!;
    fireEvent.click(tr.querySelector('[aria-haspopup="menu"]')!);
    expect(screen.queryByRole("menuitem", { name: /Excluir/ })).toBeNull();
    fireEvent.click(await screen.findByRole("menuitem", { name: /Arquivar/ }));
    const dlg = (await screen.findByText("Arquivar produto?")).closest("dialog,[role=dialog],[role=alertdialog]") as HTMLElement;
    expect(calls("DELETE")).toHaveLength(0);
    fireEvent.click(within(dlg).getByRole("button", { name: "Arquivar", hidden: true }));
    await waitFor(() => expect(calls("DELETE").map((c) => c.url)).toEqual([expect.stringContaining("/api/products/p2")]));
  });
});
