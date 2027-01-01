/** @vitest-environment jsdom */
/** Janela de excluir contato(s): o texto diz o que a exclusão apaga de verdade e o que fica. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/contacts",
  useSearchParams: () => new URLSearchParams(),
}));

import { ConfirmDeleteDialog } from "../client-page";

// jsdom não implementa showModal()/close() do <dialog>.
const proto = HTMLDialogElement.prototype;
const original = { showModal: proto.showModal, close: proto.close };
beforeAll(() => {
  proto.showModal = function () { this.setAttribute("open", ""); };
  proto.close = function () { this.removeAttribute("open"); };
});
afterAll(() => { Object.assign(proto, original); });
beforeEach(() => { ui.d4 = true; });
afterEach(cleanup);

const show = (count: number) =>
  render(<ConfirmDeleteDialog open count={count} pending={false} name="Ana Beatriz" onCancel={vi.fn()} onConfirm={vi.fn()} />);
// A janela abre no quadro seguinte: espera a lista ficar acessível.
const losses = async () =>
  within(await screen.findByRole("list", { name: "O que acontece ao confirmar" }))
    .getAllByRole("listitem")
    .map((li) => li.textContent);
const dialogText = () => document.querySelector("dialog")!.textContent!;

describe("Excluir contatos na nova interface", () => {
  it("um contato: conversas, notas e tarefas são apagadas; negócios ficam, fora da lista de perdas", async () => {
    show(1);
    expect(await losses()).toEqual([
      "As conversas deste contato são apagadas, com todas as mensagens.",
      "As notas e as tarefas do contato também são apagadas.",
    ]);
    expect(screen.getByText("Os negócios ficam no funil, sem contato.")).toBeTruthy();
    expect(dialogText()).not.toMatch(/vínculo|servidor|\bAPI\b/);
    // O CRM não arquiva, não exporta só os selecionados nem deixa escolher o destino dos negócios.
    expect(dialogText()).not.toMatch(/Dado pendente|Arquivar|CSV|O que fazer com os negócios/);
  });

  it("vários contatos: as mesmas frases no plural", async () => {
    show(3);
    expect(await losses()).toEqual([
      "As conversas destes contatos são apagadas, com todas as mensagens.",
      "As notas e as tarefas dos contatos também são apagadas.",
    ]);
    expect(screen.getByText("Os negócios ficam no funil, sem contato.")).toBeTruthy();
    expect(dialogText()).not.toMatch(/vínculo|servidor|\bAPI\b/);
    // O CRM não arquiva, não exporta só os selecionados nem deixa escolher o destino dos negócios.
    expect(dialogText()).not.toMatch(/Dado pendente|Arquivar|CSV|O que fazer com os negócios/);
  });

  // Produção (9d527c29, contacts/client-page.tsx:1802): a janela pergunta e o botão já vale, sem digitar nada.
  it("vários contatos: a janela continua, sem digitar a quantidade, e um clique confirma", async () => {
    const onConfirm = vi.fn();
    render(<ConfirmDeleteDialog open count={3} pending={false} onCancel={vi.fn()} onConfirm={onConfirm} />);
    const ok = (await screen.findByRole("button", { name: "Excluir 3 contatos" })) as HTMLButtonElement;
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(dialogText()).not.toMatch(/digite/i);
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(ok);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("clássica: o aviso continua o mesmo", () => {
    ui.d4 = false;
    show(1);
    expect(
      screen.getByText("Esta ação não pode ser desfeita. O contato será removido junto com as conversas, mensagens, notas e atividades vinculadas."),
    ).toBeTruthy();
  });
});
