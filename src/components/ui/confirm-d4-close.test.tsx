/** @vitest-environment jsdom */
/** Modelo 2: `closeButton` só mostra o X; `iconBeside` põe o ícone ao lado do título e tira o do botão. */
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
  [{}, false, false, true],
  [{ closeButton: true }, true, false, true],
  [{ iconBeside: true }, false, true, false],
  [{ closeButton: true, iconBeside: true }, true, true, false],
])("%o", async (opts, x, row, goIcon) => {
  render(<ConfirmDialogD4 open model2 destructive title="Excluir?" confirmLabel="Excluir" onCancel={vi.fn()} onConfirm={vi.fn()} {...opts} />);
  const dlg = await screen.findByRole("alertdialog");
  expect(!!screen.queryByRole("button", { name: "Fechar" })).toBe(x);
  expect(dlg.querySelector('[data-d4-part="confirm-stack"]')!.hasAttribute("data-d4-row")).toBe(row);
  expect(!!dlg.querySelector('[data-d4-part="confirm-go-ic"]')).toBe(goIcon);
});
