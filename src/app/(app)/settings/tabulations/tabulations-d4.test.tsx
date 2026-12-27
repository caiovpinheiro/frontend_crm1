/** @vitest-environment jsdom */
/** Tabulações na nova interface: regras, árvore, ações por nível, estados e a janela de criação. */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import {
  NewTabulationD4,
  removalConsequences,
  TabulationsD4,
  type TabulationNodeD4,
  type TabulationsD4Props,
} from "./tabulations-d4";

const folha: TabulationNodeD4 = { id: "b", number: 2, name: "Plano anual", active: true, children: [] };
const raiz: TabulationNodeD4 = { id: "a", number: 1, name: "Venda", active: true, children: [folha] };

function props(over: Partial<TabulationsD4Props> = {}): TabulationsD4Props {
  return {
    departments: [{ id: "d1", name: "Comercial" }, { id: "d2", name: "Suporte" }],
    departmentsLoading: false, departmentsError: null, onRetryDepartments: vi.fn(),
    departmentId: "d1", onDepartment: vi.fn(), tree: [raiz], loading: false, error: null, onRetry: vi.fn(), refreshing: false,
    counts: { total: 2, active: 2, leaves: 1 }, search: "", onSearch: vi.fn(),
    requireOnClose: true, requirePending: false, onRequire: vi.fn(), leaves: [{ id: "b", path: "Venda › Plano anual" }],
    autoCloseId: "b", autoClosePending: false, onAutoClose: vi.fn(), importing: false, onImport: vi.fn(),
    onExport: vi.fn(), onNew: vi.fn(), onCreate: vi.fn(), onRename: vi.fn(), onToggleActive: vi.fn(), onDelete: vi.fn(),
    ...over,
  };
}

afterEach(cleanup);

describe("TabulationsD4", () => {
  it("mostra o departamento em uso, as contagens e troca de departamento", () => {
    const p = props();
    render(<TabulationsD4 {...p} />);
    expect(screen.getByText("2 níveis · 1 nível final · 2 ativos · 0 inativos")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Comercial" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Suporte" }));
    expect(p.onDepartment).toHaveBeenCalledWith("d2");
  });

  it("liga e desliga a exigência e cada nível", () => {
    const p = props();
    render(<TabulationsD4 {...p} />);
    fireEvent.click(screen.getByRole("switch", { name: "Exigir tabulação ao encerrar" }));
    expect(p.onRequire).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole("switch", { name: "Plano anual ativa" }));
    expect(p.onToggleActive).toHaveBeenCalledWith("b", false);
  });

  it("adiciona nível raiz e subnível; Esc desiste", () => {
    const p = props();
    render(<TabulationsD4 {...p} />);
    fireEvent.change(screen.getByLabelText("Novo nível raiz"), { target: { value: " Dúvida " } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    expect(p.onCreate).toHaveBeenLastCalledWith(null, "Dúvida");

    fireEvent.click(screen.getByRole("button", { name: "Adicionar subnível em Venda" }));
    let campo = screen.getByLabelText("Nome do subnível de Venda");
    fireEvent.keyDown(campo, { key: "Escape" });
    expect(screen.queryByLabelText("Nome do subnível de Venda")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Adicionar subnível em Venda" }));
    campo = screen.getByLabelText("Nome do subnível de Venda");
    fireEvent.change(campo, { target: { value: "Plano mensal" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(p.onCreate).toHaveBeenLastCalledWith("a", "Plano mensal");
  });

  it("renomeia pelo menu e devolve o foco", async () => {
    const p = props();
    render(<TabulationsD4 {...p} />);
    const mais = screen.getByRole("button", { name: "Mais ações de Plano anual" });
    fireEvent.click(mais);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Renomear" }));
    const campo = await screen.findByLabelText("Novo nome de Plano anual");
    fireEvent.change(campo, { target: { value: "Anual" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(p.onRename).toHaveBeenCalledWith("b", "Anual");
    expect(document.activeElement).toBe(mais);
  });

  it("remover avisa o que vai junto e só apaga ao confirmar", async () => {
    const p = props();
    render(<TabulationsD4 {...p} />);
    fireEvent.click(screen.getByRole("button", { name: "Mais ações de Venda" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Remover" }));
    const janela = await screen.findByRole("alertdialog", { hidden: true });
    expect(within(janela).getByText("1 subnível também é removido.")).toBeTruthy();
    expect(p.onDelete).not.toHaveBeenCalled();
    fireEvent.click(within(janela).getByRole("button", { name: "Remover", hidden: true }));
    await waitFor(() => expect(p.onDelete).toHaveBeenCalledWith("a"));
  });

  it("consequências: só fala de subníveis e do encerramento automático quando é o caso", () => {
    expect(removalConsequences(folha, "")).toHaveLength(1);
    expect(removalConsequences(raiz, "b")).toHaveLength(3);
  });

  it("estados: sem departamento, erro, sem resultado e vazio", () => {
    const { rerender } = render(<TabulationsD4 {...props({ departments: [], departmentId: null })} />);
    expect(screen.getByRole("link", { name: "Cadastrar departamento" }).getAttribute("href")).toBe("/settings/departments");
    const comErro = props({ error: new Error("x") });
    rerender(<TabulationsD4 {...comErro} />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(comErro.onRetry).toHaveBeenCalled();
    const semResultado = props({ tree: [], search: "zzz" });
    rerender(<TabulationsD4 {...semResultado} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Limpar busca" })[1]);
    expect(semResultado.onSearch).toHaveBeenCalledWith("");
    rerender(<TabulationsD4 {...props({ tree: [], counts: { total: 0, active: 0, leaves: 0 }, leaves: [] })} />);
    expect(screen.getByText("Nenhuma tabulação ainda")).toBeTruthy();
  });
});

describe("NewTabulationD4", () => {
  it("monta subníveis em mais de um nível", () => {
    const onNodes = vi.fn();
    const node = { id: "n1", name: "Preço", children: [] };
    render(
      <NewTabulationD4
        open onOpenChange={vi.fn()} enabled departmentName="Comercial" rootName="Perda" onRootName={vi.fn()}
        nodes={[node]} onNodes={onNodes} makeNode={() => ({ id: "n2", name: "", children: [] })}
        saving={false} canSave onSave={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Adicionar subnível em Preço", hidden: true }));
    expect(onNodes).toHaveBeenLastCalledWith([{ ...node, children: [{ id: "n2", name: "", children: [] }] }]);
    fireEvent.click(screen.getByRole("button", { name: "Remover Preço", hidden: true }));
    expect(onNodes).toHaveBeenLastCalledWith([]);
  });
});
