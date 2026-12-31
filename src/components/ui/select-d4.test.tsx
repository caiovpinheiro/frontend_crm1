/** @vitest-environment jsdom */
/** ui/select próprio aberto dentro de janela: Esc fecha só a lista, só na D4. */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import { Dialog, DialogContent, DialogTitle } from "./dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => cleanup());
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });

async function setup() {
  const onOpenChange = vi.fn();
  render(
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>T</DialogTitle>
        <Select value="a" onValueChange={() => {}}>
          <SelectTrigger><SelectValue placeholder="x" /></SelectTrigger>
          <SelectContent><SelectItem value="a">Alfa</SelectItem><SelectItem value="b">Beta</SelectItem></SelectContent>
        </Select>
      </DialogContent>
    </Dialog>,
  );
  await tick();
  fireEvent.pointerDown(window);
  fireEvent.click(document.querySelector('[data-slot="select-trigger"]')!);
  await tick();
  return { onOpenChange };
}
const list = () => document.querySelector('[data-slot="select-content"], [role="listbox"]');
const esc = () => {
  const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  act(() => { document.activeElement!.dispatchEvent(e); });
  return e;
};

describe("ui/select dentro da janela", () => {
  it("D4: Esc fecha só a lista, segura o Esc nativo e devolve o foco ao botão", async () => {
    h.d4 = true;
    const { onOpenChange } = await setup();
    expect(list()).toBeTruthy();
    const e = esc();
    expect(e.defaultPrevented).toBe(true);
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(document.querySelector('[data-slot="select-trigger"]'));
    expect(onOpenChange).not.toHaveBeenCalled();
    // 2º Esc, lista já fechada: é da janela
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("D4: o primeiro clique no fundo fecha só a lista; o segundo fecha a janela", async () => {
    h.d4 = true;
    const { onOpenChange } = await setup();
    const dlg = document.querySelector("dialog")!;
    const press = () => { fireEvent.pointerDown(dlg); fireEvent.mouseDown(dlg); fireEvent.click(dlg); };
    press();
    await tick();
    expect(list()).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    press();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("clássica: o Select não trata Esc (como antes)", async () => {
    h.d4 = false;
    await setup();
    const e = esc();
    expect(e.defaultPrevented).toBe(false);
    expect(list()).toBeTruthy();
  });
});
