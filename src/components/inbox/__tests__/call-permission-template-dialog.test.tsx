/** @vitest-environment jsdom */
/** Prévia do pedido de permissão de ligação: só variável numérica vira o nome do contato, na D4 e na clássica. */
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import { CallPermissionTemplateDialog } from "../call-permission-template-dialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

const TEMPLATE = {
  id: "t1",
  name: "ligar",
  language: "pt_BR",
  sub_category: null,
  headerText: "Aviso {{ 1 }} de {{unidade}}",
  bodyText: "Olá {{1}}, seu curso é {{nome_curso}}.",
  footerText: "",
  buttons: [],
};

it.each([true, false])("variável com nome fica como está (d4: %s)", (d4) => {
  document.documentElement.classList.toggle("ui-d4", d4);
  render(
    <CallPermissionTemplateDialog
      open
      onOpenChange={vi.fn()}
      contactName="Ana Costa"
      templates={[TEMPLATE]}
      loading={false}
      sending={false}
      onSubmit={vi.fn()}
    />,
  );
  const text = document.body.textContent!;
  expect(text).toContain("Olá Ana Costa, seu curso é {{nome_curso}}.");
  if (d4) expect(text).toContain("Aviso Ana Costa de {{unidade}}");
});
