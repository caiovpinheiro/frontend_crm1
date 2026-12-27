/** @vitest-environment jsdom */
/** "Regras e ausência" na nova interface: mesmas chamadas da clássica, erros no campo. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
const api = vi.hoisted(() => ({
  listEmailRules: vi.fn(),
  createEmailRule: vi.fn(),
  updateEmailRule: vi.fn(),
  deleteEmailRule: vi.fn(),
  updateEmailAccountOoo: vi.fn(),
}));
vi.mock("../api/rules", () => api);
vi.mock("../api/accounts", () => api);

import type { EmailAccount, EmailCustomFolder, EmailRule } from "../api/types";
import { EmailRulesModal } from "./email-rules-modal";

const accounts = [
  { id: "e1", email: "vendas@atlas.com.br", oooEnabled: false, oooMessage: "", oooStartsAt: null, oooEndsAt: null },
] as EmailAccount[];
const folders = [{ id: "f1", accountId: "e1", name: "Fornecedores" }] as EmailCustomFolder[];
const rule = {
  id: "r1", accountId: "e1", name: "Boletos", isActive: true, conditionField: "SUBJECT", conditionValue: "boleto",
  action: "MOVE", targetFolderId: "f1", actionTarget: null, actionBody: null,
} as EmailRule;

const abrir = async (customFolders = folders) => {
  render(<EmailRulesModal open onOpenChange={vi.fn()} accounts={accounts} customFolders={customFolders} />);
  // O showModal() vem no quadro seguinte ao da montagem.
  await screen.findByRole("button", { name: "Fora do escritório" });
  await waitFor(() => expect(screen.queryByRole("status", { name: "Carregando regras" })).toBeNull());
};

beforeEach(() => {
  // jsdom não abre <dialog>: sem isto, nada dentro dele tem papel acessível.
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  vi.clearAllMocks();
  api.listEmailRules.mockResolvedValue([rule]);
});
afterEach(cleanup);

describe("EmailRulesD4", () => {
  it("lista a regra em palavras, liga/desliga e remove", async () => {
    api.updateEmailRule.mockResolvedValue({ ...rule, isActive: false });
    api.deleteEmailRule.mockResolvedValue(undefined);
    await abrir();
    expect(screen.getByText("Assunto contém “boleto” → Fornecedores")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Ativar regra Boletos" }));
    await waitFor(() => expect(api.updateEmailRule).toHaveBeenCalledWith("r1", { isActive: false }));
    fireEvent.click(screen.getByRole("button", { name: "Remover regra Boletos" }));
    await waitFor(() => expect(screen.queryByText("Boletos")).toBeNull());
    expect(api.deleteEmailRule).toHaveBeenCalledWith("r1");
  });

  it("campo vazio vira erro no campo; preenchido, grava o mesmo pedido da clássica", async () => {
    api.createEmailRule.mockResolvedValue({ ...rule, id: "r2", name: "Encaminhar" });
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: "Encaminhar" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar regra" }));
    expect(screen.getByText("Preencha o valor da condição.")).toBeTruthy();
    expect(screen.getByText("Informe o e-mail para encaminhar.")).toBeTruthy();
    expect(api.createEmailRule).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Contém/), { target: { value: "nota@forn.com" } });
    fireEvent.change(screen.getByLabelText(/^Encaminhar para/), { target: { value: "fin@atlas.com.br" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar regra" }));
    await waitFor(() =>
      expect(api.createEmailRule).toHaveBeenCalledWith({
        accountId: "e1", name: "Encaminhar", conditionField: "FROM", conditionValue: "nota@forn.com",
        action: "FORWARD", targetFolderId: null, actionTarget: "fin@atlas.com.br", actionBody: null,
      }),
    );
    await waitFor(() => expect((screen.getByLabelText(/^Contém/) as HTMLInputElement).value).toBe(""));
    expect(screen.queryByText("Preencha o valor da condição.")).toBeNull();
  });

  it("sem pasta, mover não é enviado e a tela diz o que falta", async () => {
    await abrir([]);
    fireEvent.change(screen.getByLabelText(/^Contém/), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar regra" }));
    expect(screen.getByText("Selecione a pasta de destino.")).toBeTruthy();
    expect(screen.getByText("Crie uma pasta na tela E-mail antes de usar esta ação.")).toBeTruthy();
    expect(api.createEmailRule).not.toHaveBeenCalled();
  });

  it("falha ao carregar não vira 'nenhuma regra' e dá para tentar de novo", async () => {
    api.listEmailRules.mockRejectedValueOnce(new Error("Sem conexão"));
    await abrir();
    expect(screen.queryByText(/Nenhuma regra ainda/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("Boletos")).toBeTruthy();
  });

  it("ausência: salva o que está nos campos", async () => {
    api.updateEmailAccountOoo.mockImplementation(async (_id: string, v: unknown) => v);
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: "Fora do escritório" }));
    fireEvent.click(screen.getByRole("switch", { name: /Ativar resposta de ausência/ }));
    fireEvent.change(screen.getByLabelText("Mensagem"), { target: { value: "Volto dia 5." } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar ausência" }));
    await waitFor(() =>
      expect(api.updateEmailAccountOoo).toHaveBeenCalledWith("e1", {
        oooEnabled: true, oooMessage: "Volto dia 5.", oooStartsAt: null, oooEndsAt: null,
      }),
    );
  });
});
