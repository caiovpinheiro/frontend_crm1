/** @vitest-environment jsdom */
/** Modelo 2: `closeButton` só mostra o X; o ícone fica sempre à esquerda do título e nunca no botão. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { ConfirmDialogD4 } from "./confirm-d4";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(cleanup);

it.each([
  [{}, false],
  [{ closeButton: true }, true],
])("%o", async (opts, x) => {
  render(<ConfirmDialogD4 open model2 destructive title="Excluir?" confirmLabel="Excluir" onCancel={vi.fn()} onConfirm={vi.fn()} {...opts} />);
  const dlg = await screen.findByRole("alertdialog");
  expect(!!screen.queryByRole("button", { name: "Fechar" })).toBe(x);
  const stack = dlg.querySelector('[data-d4-part="confirm-stack"]')!;
  expect([...stack.children].map((c) => c.getAttribute("data-d4-part"))).toEqual(["confirm-ic", "confirm-text"]);
  expect(screen.getByRole("button", { name: "Excluir" }).querySelector("svg")).toBeNull();
});

it("ícone: lixeira quando exclui, triângulo nas outras ações destrutivas; não destrutiva não tem", async () => {
  const props = { open: true, title: "Confirma?", onCancel: vi.fn(), onConfirm: vi.fn() };
  const { rerender } = render(<ConfirmDialogD4 {...props} destructive confirmLabel="Excluir" />);
  await screen.findByRole("alertdialog");
  const ic = () => document.querySelector('[data-d4-part="confirm-ic"]');
  expect(ic()!.querySelector(".tabler-icon-trash")).not.toBeNull();
  rerender(<ConfirmDialogD4 {...props} destructive confirmLabel="Revogar" />);
  expect(ic()!.querySelector(".tabler-icon-alert-triangle")).not.toBeNull();
  rerender(<ConfirmDialogD4 {...props} confirmLabel="Arquivar" />);
  expect(ic()).toBeNull();
});

it("consequenceIcons: quadro cinza com o ícone de cada item, sem triângulo", async () => {
  render(<ConfirmDialogD4 open destructive title="Excluir a tag VIP?" confirmLabel="Excluir tag" consequences={["6 contatos perdem a tag"]} consequenceIcons={[<i key="c" data-testid="ic" />]} onCancel={vi.fn()} onConfirm={vi.fn()} />);
  await screen.findByRole("alertdialog");
  const list = document.querySelector('[data-d4-part="confirm-list"]')!;
  expect(list.getAttribute("data-d4-tone")).toBe("neutral");
  expect(list.querySelector('[data-testid="ic"]')).not.toBeNull();
  expect(list.querySelector(".tabler-icon-alert-triangle")).toBeNull();
});

it("softCancel: Cancelar cinza só na janela não destrutiva; sem a opção segue sem fundo", async () => {
  const props = { open: true, title: "Desligar?", confirmLabel: "Desligar", onCancel: vi.fn(), onConfirm: vi.fn() };
  const { rerender } = render(<ConfirmDialogD4 {...props} />);
  const role = () => screen.getByRole("button", { name: "Cancelar" }).getAttribute("data-d4-role");
  await screen.findByRole("dialog");
  expect(role()).toBe("cancel");
  rerender(<ConfirmDialogD4 {...props} softCancel />);
  expect(role()).toBe("cancel-soft");
  rerender(<ConfirmDialogD4 {...props} destructive softCancel />);
  expect(role()).toBeNull();
});
