/** @vitest-environment jsdom */
/** Editores de campo e "Configurar campos" na nova interface (D4): mesmas chamadas, teclado e inventário de ações. */
import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  d4: true,
  fetch: vi.fn(),
  sections: [
    { id: "s1", label: "Dados", kind: "native", fields: [], fixed: true },
    { id: "s2", label: "Notas", kind: "native", fields: [] },
  ],
}));

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/hooks/use-contact-sources", () => ({ useContactSources: () => ({ data: ["Google", "Indicação"] }) }));
vi.mock("@/hooks/use-field-layout", () => ({
  useFieldLayout: () => ({ sections: h.sections, isAdmin: true, saveAdmin: vi.fn(), saveAdminPending: false }),
}));
vi.mock("@/features/inbox-v2/hooks/inbox-list-refresh", () => ({ invalidateQueryKey: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/components/crm/copy-value-button", () => ({ CopyValueButton: () => null }));
vi.mock("@/components/crm/delayed-hover-legend", () => ({ DelayedHoverLegend: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

import { escolherData } from "@/test-utils/escolher-data";
import { InlineFieldEditor } from "../inline-field-editor";
import { InlineNativeEditor } from "../inline-native-editor";
import { FieldConfigPanel } from "../field-config-panel";

const field = (over: Record<string, unknown> = {}) => ({
  id: "f1",
  name: "plano",
  label: "Plano",
  type: "SELECT",
  options: ["Ouro", "Prata"],
  required: false,
  entity: "contact",
  showInInboxLeadPanel: true,
  inboxLeadPanelOrder: 0,
  ...over,
});

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const bodies = () =>
  h.fetch.mock.calls.map((c) => ({ url: String(c[0]), method: c[1]?.method, body: c[1]?.body ? JSON.parse(String(c[1].body)) : undefined }));

beforeEach(() => {
  h.d4 = true;
  h.fetch.mockReset();
  h.fetch.mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal("fetch", h.fetch);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  document.documentElement.classList.add("ui-d4");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

describe("InlineFieldEditor (D4)", () => {
  const props = { fieldId: "c1", fieldType: "TEXT", value: "Ana", entityType: "contact" as const, entityId: "k1" };

  it("Enter grava com a mesma chamada de sempre e o foco volta ao valor", async () => {
    wrap(<InlineFieldEditor {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar c1" }));
    const input = screen.getByLabelText("Valor do campo");
    fireEvent.change(input, { target: { value: "Bia" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(1));
    expect(bodies()[0]).toEqual({
      url: expect.stringContaining("/api/contacts/k1/custom-fields"),
      method: "PUT",
      body: { values: [{ fieldId: "c1", value: "Bia" }] },
    });
    await waitFor(() => expect(screen.queryByLabelText("Valor do campo")).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Editar c1" }));
  });

  it("Esc cancela só a edição (não sobe para a ficha), sem gravar, e o foco volta ao valor", () => {
    const outer = vi.fn();
    wrap(
      <div onKeyDown={outer}>
        <InlineFieldEditor {...props} />
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar c1" }));
    const input = screen.getByLabelText("Valor do campo");
    fireEvent.change(input, { target: { value: "Bia" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(outer).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Valor do campo")).toBeNull();
    expect(h.fetch).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Editar c1" }));
  });

  it("erro do servidor aparece embaixo do campo", async () => {
    h.fetch.mockResolvedValue({ ok: false, json: async () => ({ message: "Campo inválido" }) });
    wrap(<InlineFieldEditor {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar c1" }));
    const input = screen.getByLabelText("Valor do campo");
    fireEvent.change(input, { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Campo inválido");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("escolha grava na hora (valor e chamada iguais aos de hoje) e sim/não também", async () => {
    wrap(<InlineFieldEditor {...props} fieldType="SELECT" fieldOptions={["Ouro", "Prata"]} value={null} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar c1" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Valor do campo" }));
    fireEvent.click(await screen.findByRole("option", { name: /Prata/ }));
    await waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(1));
    expect(bodies()[0].body).toEqual({ values: [{ fieldId: "c1", value: "Prata" }] });
    cleanup();
    h.fetch.mockClear();
    wrap(<InlineFieldEditor {...props} fieldType="BOOLEAN" value={null} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar c1" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Valor do campo" }));
    fireEvent.click(await screen.findByRole("option", { name: "Não" }));
    await waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(1));
    expect(bodies()[0].body).toEqual({ values: [{ fieldId: "c1", value: "Não" }] });
  });

  it("clássica não muda: sem a chave, o editor tem os mesmos botões de sempre", () => {
    h.d4 = false;
    wrap(<InlineFieldEditor {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar c1" }));
    expect(document.querySelector(".d4-ed")).toBeNull();
    expect(screen.getByRole("button", { name: "Salvar" }).className).toContain("h-6 w-6");
  });
});

describe("InlineFieldEditor (D4) — data", () => {
  const props = { fieldId: "c1", fieldType: "DATE", value: "2026-12-30", entityType: "deal" as const, entityId: "n1" };
  const open = () => {
    wrap(
      <>
        <InlineFieldEditor {...props} />
        <button type="button">Fora</button>
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar c1" }));
    escolherData(screen.getByRole("button", { name: /^Valor do campo/ }), "2026-12-15");
  };

  it("grava ao clicar fora, como o campo de texto, e só uma vez", async () => {
    open();
    expect(h.fetch).not.toHaveBeenCalled();
    const fora = screen.getByRole("button", { name: "Fora" });
    fireEvent.pointerDown(fora);
    act(() => fora.focus());
    await waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(bodies()[0].body)).toMatch(/15/);
  });

  it("cancelar não grava", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.pointerDown(screen.getByRole("button", { name: "Fora" }));
    expect(h.fetch).not.toHaveBeenCalled();
  });
});

describe("InlineNativeEditor (D4)", () => {
  it("seta para baixo vai às sugestões sem gravar o texto pela metade", async () => {
    vi.useFakeTimers();
    try {
      wrap(<InlineNativeEditor entityType="contact" entityId="k1" fieldKey="source" value={null} suggestionsFrom="contact-sources" />);
      fireEvent.click(screen.getByRole("button", { name: "Editar source" }));
      const input = screen.getByLabelText("Valor do campo");
      fireEvent.change(input, { target: { value: "in" } });
      fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(document.activeElement?.getAttribute("role")).toBe("listbox");
      act(() => void vi.advanceTimersByTime(400));
      expect(h.fetch).not.toHaveBeenCalled();
      expect(screen.getByLabelText("Valor do campo")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  const base = { entityType: "contact" as const, entityId: "k1" };

  it("dinheiro: edita em formato brasileiro e envia o número de sempre", async () => {
    wrap(<InlineNativeEditor {...base} entityType="deal" fieldKey="value" value="18400.5" formatDisplay={(v) => `R$ ${v}`} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar value" }));
    const input = screen.getByLabelText("Valor do campo") as HTMLInputElement;
    expect(input.value).toBe("18.400,50");
    fireEvent.change(input, { target: { value: "1.250,75" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(1));
    expect(bodies()[0]).toMatchObject({ method: "PUT", body: { value: 1250.75 } });
  });

  it("dinheiro ilegível não grava e avisa embaixo do campo", async () => {
    wrap(<InlineNativeEditor {...base} entityType="deal" fieldKey="value" value="10" />);
    fireEvent.click(screen.getByRole("button", { name: "Editar value" }));
    const input = screen.getByLabelText("Valor do campo");
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(h.fetch).not.toHaveBeenCalled();
  });

  it("sugestões: lista da base, escolher preenche, digitação livre continua valendo", async () => {
    wrap(<InlineNativeEditor {...base} fieldKey="source" value="" suggestionsFrom="contact-sources" />);
    fireEvent.click(screen.getByRole("button", { name: "Editar source" }));
    const input = screen.getByLabelText("Valor do campo") as HTMLInputElement;
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Google", "Indicação"]);
    fireEvent.click(screen.getByRole("option", { name: "Indicação" }));
    expect(input.value).toBe("Indicação");
    fireEvent.change(input, { target: { value: "Feira de rua" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(h.fetch).toHaveBeenCalled());
    expect(bodies()[0]).toMatchObject({ method: "PUT", body: { source: "Feira de rua" } });
  });

  it("Esc cancela só a edição e nunca grava", async () => {
    const outer = vi.fn();
    wrap(
      <div onKeyDown={outer}>
        <InlineNativeEditor {...base} fieldKey="name" value="Ana" />
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar name" }));
    const input = screen.getByLabelText("Valor do campo");
    fireEvent.change(input, { target: { value: "Outro" } });
    fireEvent.blur(input); // a saída do campo chega junto com o cancelamento
    fireEvent.keyDown(input, { key: "Escape" });
    await new Promise((r) => setTimeout(r, 200));
    expect(outer).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Editar name" }));
    expect(h.fetch).not.toHaveBeenCalled();
  });
});

beforeEach(() => {
  // jsdom não abre <dialog>
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); };
});

describe("FieldConfigPanel (D4): nenhuma ação sumiu", () => {
  const list = [field(), field({ id: "f2", label: "Cidade", type: "TEXT", options: [], required: true, showInInboxLeadPanel: false, inboxLeadPanelOrder: null })];
  beforeEach(() => {
    h.fetch.mockImplementation(async (url: string, init?: { method?: string }) => ({
      ok: true,
      json: async () => (String(url).includes("/api/custom-fields?entity") && !init?.method ? list : {}),
    }));
  });

  it("lista, visibilidade, editar, excluir, arrastar, blocos, grupos e criar", async () => {
    wrap(<FieldConfigPanel entities={["deal", "contact"]} context="inbox_lead_v2" onClose={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Configurar campos" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fechar configurações" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Negócio" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Contato" })).toBeTruthy();
    expect((await screen.findAllByText("Plano")).length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("Arrastar para reordenar")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Editar campo" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Excluir campo" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Ocultar do painel" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Exibir no painel" })).toBeTruthy();
    expect(screen.getByText("Obrigatório")).toBeTruthy();
    // blocos e grupos
    expect(screen.getByRole("button", { name: "Ocultar bloco" })).toBeTruthy();
    expect(screen.getByText("Fixo")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Nome do novo grupo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ocultar bloco" }));
    expect(screen.getByRole("button", { name: "Salvar layout" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("button", { name: "Salvar layout" })).toBeNull();
  });

  it("excluir e ocultar usam as mesmas chamadas; excluir pede confirmação", async () => {
    wrap(<FieldConfigPanel entities={["contact"]} context="inbox_lead_v2" />);
    await screen.findAllByText("Plano");
    fireEvent.click(screen.getAllByRole("button", { name: "Excluir campo" })[0]);
    const ask = await screen.findByRole("alertdialog", { name: 'Excluir o campo "Plano"?' });
    expect(bodies().some((b) => b.method === "DELETE")).toBe(false);
    fireEvent.click(within(ask).getByRole("button", { name: "Excluir campo" }));
    await waitFor(() => expect(bodies().some((b) => b.method === "DELETE" && b.url.endsWith("/api/custom-fields/f1"))).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Ocultar do painel" }));
    await waitFor(() => expect(bodies().some((b) => b.method === "PUT" && b.body?.showInInboxLeadPanel === false && b.body?.inboxLeadPanelOrder === null)).toBe(true));
  });

  it("criar: tipo Seleção exige alternativa; Enter adiciona; cria com o corpo de sempre; Esc fecha só o formulário", async () => {
    const onClose = vi.fn();
    wrap(
      <div onKeyDown={onClose}>
        <FieldConfigPanel entities={["contact"]} context="inbox_lead_v2" />
      </div>,
    );
    await screen.findAllByText("Plano");
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    const form = screen.getByRole("group", { name: "Novo campo" });
    fireEvent.change(screen.getByLabelText("Label (exibição)"), { target: { value: "Origem" } });
    fireEvent.click(screen.getByRole("combobox", { name: /Tipo/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Seleção" }));
    fireEvent.click(screen.getByRole("button", { name: "Criar" }));
    expect(await screen.findByText("Adicione pelo menos uma alternativa", { selector: ".d4-fld-err span" })).toBeTruthy();
    const opt = screen.getByPlaceholderText("Nova alternativa");
    fireEvent.change(opt, { target: { value: "Site" } });
    fireEvent.keyDown(opt, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Criar" }));
    await waitFor(() => expect(bodies().some((b) => b.method === "POST")).toBe(true));
    expect(bodies().find((b) => b.method === "POST")!.body).toEqual({ label: "Origem", type: "SELECT", options: ["Site"], required: false, entity: "contact" });
    void form;
  });

  it("editar: abas Campos e Formatação, regras com cor e remoção; Esc fecha só o formulário", async () => {
    const outer = vi.fn();
    wrap(
      <div onKeyDown={outer}>
        <FieldConfigPanel entities={["contact"]} context="inbox_lead_v2" />
      </div>,
    );
    await screen.findAllByText("Plano");
    fireEvent.click(screen.getAllByRole("button", { name: "Editar campo" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Formatação" }));
    fireEvent.click(screen.getByRole("button", { name: /Adicionar primeira regra/ }));
    expect(screen.getByRole("combobox", { name: "Condição da regra 1" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Valor da regra 1"), { target: { value: "Ouro" } });
    fireEvent.click(screen.getByRole("button", { name: "Sucesso" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(bodies().some((b) => b.method === "PUT" && b.url.endsWith("/api/custom-fields/f1"))).toBe(true));
    const put = bodies().find((b) => b.method === "PUT")!.body;
    expect(put.highlightRules).toEqual([{ op: "equals", value: "Ouro", severity: "success" }]);
    expect(put).toMatchObject({ label: "Plano", type: "SELECT", options: ["Ouro", "Prata"], required: false });
    fireEvent.click(screen.getAllByRole("button", { name: "Editar campo" })[0]);
    fireEvent.keyDown(screen.getByRole("group", { name: "Editar campo" }), { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Editar campo" })).toBeNull();
    expect(outer).not.toHaveBeenCalled();
  });

  it("grupos: criar, renomear, colocar e tirar campo, excluir (só no layout, salvo por Salvar layout)", async () => {
    wrap(<FieldConfigPanel entities={["contact"]} context="inbox_lead_v2" />);
    await screen.findAllByText("Plano");
    const name = screen.getByRole("textbox", { name: "Nome do novo grupo" });
    fireEvent.change(name, { target: { value: "Documentos" } });
    fireEvent.keyDown(name, { key: "Enter" });
    // o mock de sections é fixo: o grupo novo vive no layout local
    expect(await screen.findByRole("button", { name: "Documentos" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Excluir grupo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("combobox", { name: /Adicionar campo ao grupo Documentos/ }));
    fireEvent.click(await screen.findByRole("option", { name: /Cidade/ }));
    expect(screen.getByRole("button", { name: "Remover Cidade deste grupo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Documentos" }));
    const rename = screen.getByRole("textbox", { name: "Nome do grupo" });
    fireEvent.change(rename, { target: { value: "Anexos" } });
    await act(async () => void fireEvent.keyDown(rename, { key: "Enter" }));
    expect(screen.getByRole("button", { name: "Anexos" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Excluir grupo" }));
    const ask = await screen.findByRole("alertdialog", { name: 'Excluir o grupo "Anexos"?' });
    fireEvent.click(within(ask).getByRole("button", { name: "Excluir grupo" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Anexos" })).toBeNull());
    expect(screen.getByRole("button", { name: "Salvar layout" })).toBeTruthy();
  });

  it("clássica não muda", async () => {
    h.d4 = false;
    wrap(<FieldConfigPanel entities={["contact"]} context="inbox_lead_v2" />);
    await screen.findAllByText("Plano");
    expect(document.querySelector(".d4-cfg")).toBeNull();
    expect(screen.getByRole("button", { name: "Adicionar" }).className).toContain("bg-[var(--brand-primary)]");
  });
});
