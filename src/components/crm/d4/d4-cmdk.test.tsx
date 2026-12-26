/** @vitest-environment jsdom */
/** Caixa "Buscar ou ir para… ⌘K" e paleta da nova interface (protótipo #dlg-palette). */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  d4: true,
  push: vi.fn(),
  perms: ["nav:dashboard", "nav:pipeline", "nav:contacts", "nav:inbox", "nav:activities"] as string[],
  fetchContacts: vi.fn(),
  fetchDealsList: vi.fn(),
}));

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, replace: vi.fn() }),
  usePathname: () => "/inbox",
}));
vi.mock("@/hooks/use-user-role", () => ({
  useUserRole: () => ({ role: "MEMBER", isSuperAdmin: false, isManagerUp: false, ready: true }),
}));
vi.mock("@/features/sidebar/hooks", () => ({ useSidebarPreferences: () => ({ data: undefined }) }));
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: h.perms } }) }));
vi.mock("@/features/widgets/hooks", () => ({ useActiveWidgetSlugs: () => ({ data: undefined }) }));
vi.mock("@/hooks/use-theme-v2", () => ({ useThemeV2: () => ({ theme: "light", toggle: vi.fn() }) }));
vi.mock("@/features/directory-v2/api", () => ({ fetchContacts: h.fetchContacts, fetchCompanies: vi.fn() }));
vi.mock("@/features/pipeline-v2/api/list", () => ({ fetchDealsList: h.fetchDealsList }));

import { D4Cmdk } from "./d4-cmdk";

function monta(node = <D4Cmdk />) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
}
const caixa = () => screen.getByRole("button", { name: /Buscar ou ir para/ });
const paleta = () => screen.queryByRole("dialog", { name: "Buscar ou ir para" });
const campo = () => screen.getByRole("combobox", { name: /Buscar contatos/ });
const frame = () => act(async () => { await new Promise((r) => requestAnimationFrame(() => r(null))); });

beforeEach(() => {
  h.d4 = true;
  h.push.mockReset();
  h.fetchContacts.mockReset();
  h.fetchDealsList.mockReset();
  h.perms = ["nav:dashboard", "nav:pipeline", "nav:contacts", "nav:inbox", "nav:activities"];
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => {
  cleanup();
});

describe("D4Cmdk", () => {
  it("a caixa é clicável (não fica desligada) e abre a paleta com o foco no campo", () => {
    monta();
    expect((caixa() as HTMLButtonElement).disabled).toBe(false);
    expect(caixa().hasAttribute("title")).toBe(false);
    expect(caixa().getAttribute("aria-keyshortcuts")).toBe("Meta+K Control+K");
    fireEvent.click(caixa());
    expect(paleta()).not.toBeNull();
    expect(document.activeElement).toBe(campo());
    expect(caixa().getAttribute("aria-expanded")).toBe("true");
  });

  it("abre com ⌘K e com Ctrl+K", () => {
    monta();
    fireEvent.keyDown(document, { key: "k", metaKey: true });
    expect(paleta()).not.toBeNull();
    fireEvent.keyDown(campo(), { key: "Escape" });
    expect(paleta()).toBeNull();
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(paleta()).not.toBeNull();
  });

  it("fora da nova interface o atalho não faz nada", () => {
    h.d4 = false;
    monta();
    fireEvent.keyDown(document, { key: "k", metaKey: true });
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(paleta()).toBeNull();
  });

  it("setas mudam a opção ativa (aria-activedescendant) e Enter abre a tela", () => {
    monta();
    fireEvent.click(caixa());
    const opts = screen.getAllByRole("option");
    // Sem busca: "Alternar tema" e as telas do dia a dia.
    expect(opts.map((o) => o.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining("Ir para Dashboard"), expect.stringContaining("Ir para Inbox")]),
    );
    // Ordem do protótipo: Dashboard, Pipeline, Contatos, Inbox, Tarefas.
    expect(opts.slice(1).map((o) => o.querySelector("span")?.textContent)).toEqual([
      "Ir para Dashboard",
      "Ir para Pipeline",
      "Ir para Contatos",
      "Ir para Inbox",
      "Ir para Tarefas",
    ]);
    expect(opts[0].getAttribute("aria-selected")).toBe("true");
    expect(campo().getAttribute("aria-activedescendant")).toBe(opts[0].id);
    fireEvent.keyDown(campo(), { key: "ArrowDown" });
    expect(campo().getAttribute("aria-activedescendant")).toBe(opts[1].id);
    expect(opts[1].textContent).toContain("Ir para Dashboard");
    fireEvent.keyDown(campo(), { key: "ArrowUp" });
    fireEvent.keyDown(campo(), { key: "ArrowUp" });
    expect(campo().getAttribute("aria-activedescendant")).toBe(opts[opts.length - 1].id);
    fireEvent.keyDown(campo(), { key: "ArrowDown" });
    fireEvent.keyDown(campo(), { key: "ArrowDown" });
    fireEvent.keyDown(campo(), { key: "Enter" });
    expect(h.push).toHaveBeenCalledWith("/dashboard");
    expect(paleta()).toBeNull();
  });

  it("filtra as telas pelo texto e mostra 'Nada encontrado' quando nada bate", () => {
    monta();
    fireEvent.click(caixa());
    fireEvent.change(campo(), { target: { value: "pipe" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([expect.stringContaining("Ir para Pipeline")]);
    fireEvent.change(campo(), { target: { value: "xq" } });
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: /Nada encontrado para “xq”/ })).toBeTruthy();
  });

  it("Tab não sai da janela: do último volta ao campo e Shift+Tab do campo vai ao último", () => {
    monta();
    fireEvent.click(caixa());
    const lista = document.querySelector<HTMLElement>(".d4-pal-list")!;
    fireEvent.keyDown(campo(), { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lista);
    fireEvent.keyDown(lista, { key: "Tab" });
    expect(document.activeElement).toBe(campo());
  });

  it("Esc fecha e devolve o foco à caixa", async () => {
    monta();
    caixa().focus();
    fireEvent.click(caixa());
    fireEvent.keyDown(campo(), { key: "Escape" });
    expect(paleta()).toBeNull();
    await frame();
    expect(document.activeElement).toBe(caixa());
  });

  it("tela sem permissão não aparece em 'Ir para'", () => {
    h.perms = ["nav:dashboard", "nav:inbox"];
    monta();
    fireEvent.click(caixa());
    fireEvent.change(campo(), { target: { value: "ir para" } });
    const textos = screen.getAllByRole("option").map((o) => o.textContent ?? "");
    expect(textos.some((t) => t.includes("Ir para Inbox"))).toBe(true);
    expect(textos.some((t) => t.includes("Pipeline"))).toBe(false);
    expect(textos.some((t) => t.includes("Automações"))).toBe(false);
    // Sem Pipeline nem Tarefas, os atalhos de criação também somem.
    expect(screen.queryByRole("button", { name: /Novo negócio/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Nova tarefa/ })).toBeNull();
  });

  it("busca contatos e negócios nas mesmas APIs das telas, a partir de 3 letras, e abre o resultado", async () => {
    h.fetchContacts.mockResolvedValue({
      items: [{ id: "c1", name: "Mariana Kato", phone: "+5511999990000", email: null, avatarUrl: null, company: { id: "e1", name: "Clínica Sorriso", domain: null } }],
      total: 1,
    });
    h.fetchDealsList.mockResolvedValue({
      items: [{ id: "d1", title: "Implantação CRM", value: "3500", stage: { id: "s1", name: "Negociação" } }],
    });
    monta();
    fireEvent.click(caixa());
    fireEvent.change(campo(), { target: { value: "ma" } });
    await act(async () => { await new Promise((r) => setTimeout(r, 450)); });
    expect(h.fetchContacts).not.toHaveBeenCalled();
    fireEvent.change(campo(), { target: { value: "mar" } });
    expect(screen.getByRole("status").textContent).toContain("Buscando contatos e negócios");
    await waitFor(() => expect(screen.getByRole("option", { name: /Mariana Kato/ })).toBeTruthy(), { timeout: 2000 });
    expect(h.fetchContacts).toHaveBeenCalledWith({ search: "mar", page: 1, perPage: 8 });
    expect(h.fetchDealsList).toHaveBeenCalledWith(expect.objectContaining({ search: "mar", page: 1, withTotal: false }));
    const deal = await screen.findByRole("option", { name: /Implantação CRM/ });
    expect(deal.textContent).toContain("Negociação");
    expect(within(screen.getByRole("listbox")).getByRole("group", { name: "Contatos" })).toBeTruthy();
    fireEvent.click(deal);
    expect(h.push).toHaveBeenCalledWith("/pipeline?deal=d1");
  });

  it("sem permissão de Contatos nem de Pipeline, não chama as buscas", async () => {
    h.perms = ["nav:inbox"];
    monta();
    fireEvent.click(caixa());
    fireEvent.change(campo(), { target: { value: "mariana" } });
    await act(async () => { await new Promise((r) => setTimeout(r, 450)); });
    expect(h.fetchContacts).not.toHaveBeenCalled();
    expect(h.fetchDealsList).not.toHaveBeenCalled();
  });

  it("a lupa só com ícone (Contatos e Empresas) abre a mesma paleta", () => {
    monta(<D4Cmdk variant="icon" />);
    fireEvent.click(screen.getByRole("button", { name: "Buscar ou ir para" }));
    expect(paleta()).not.toBeNull();
  });
});
