/** @vitest-environment jsdom */
/** Dialog: na D4 o Esc fecha mesmo sem clique antes e o título dá nome ao diálogo; na interface atual nada muda. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import { Dialog, DialogClose, DialogContent, DialogTitle, useDialogRequestClose } from "./dialog";
import { FormDialog } from "./form-dialog";

// jsdom não tem showModal/close: o mínimo que a peça usa.
beforeEach(() => {
  h.d4 = true;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});

afterEach(() => cleanup());

const setup = () => {
  const onOpenChange = vi.fn();
  render(
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Título</DialogTitle>
      </DialogContent>
    </Dialog>,
  );
  return { onOpenChange, dlg: document.querySelector("dialog")! };
};
const esc = (dlg: HTMLElement) => {
  act(() => {
    fireEvent.keyDown(window, { key: "Escape" });
    dlg.dispatchEvent(new Event("cancel", { cancelable: true, bubbles: false }));
  });
};

describe("Dialog", () => {
  it("D4: Esc fecha sem clique antes e o diálogo ganha nome pelo título", () => {
    h.d4 = true;
    const { onOpenChange, dlg } = setup();
    expect(dlg.getAttribute("aria-labelledby")).toBe(dlg.querySelector("h2")!.id);
    esc(dlg);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("interface atual: sem nome extra e o Esc segue esperando o primeiro clique", () => {
    h.d4 = false;
    const { onOpenChange, dlg } = setup();
    expect(dlg.hasAttribute("aria-labelledby")).toBe(false);
    esc(dlg);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });
const dialogs = () => [...document.querySelectorAll("dialog[open]")];
const key = (el: Element) => fireEvent.keyDown(el, { key: "Escape" });

function Cancel() {
  return <button onClick={useDialogRequestClose()}>Cancelar</button>;
}
function Form({ busy, dirty, children }: { busy?: boolean; dirty?: boolean; children?: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>abrir</button>
      <FormDialog open={open} onOpenChange={setOpen} title="Contato" description="Dados" busy={busy} dirty={dirty} footer={<Cancel />}>
        <label>Nome<input /></label>
        {children}
      </FormDialog>
    </>
  );
}
async function openForm() {
  screen.getByText("abrir").focus();
  fireEvent.click(screen.getByText("abrir"));
  await tick();
}

describe("janela D4", () => {
  it("foca o 1º campo, tem nome e descrição, e devolve o foco ao gatilho", async () => {
    render(<Form />);
    await openForm();
    expect(document.activeElement).toBe(screen.getByLabelText("Nome"));
    const dlg = dialogs()[0];
    expect(document.getElementById(dlg.getAttribute("aria-labelledby")!)!.textContent).toBe("Contato");
    expect(document.getElementById(dlg.getAttribute("aria-describedby")!)!.textContent).toBe("Dados");
    key(document.activeElement!);
    await tick();
    expect(dialogs()).toHaveLength(0);
    expect(document.activeElement).toBe(screen.getByText("abrir"));
  });

  it("no toque foca o painel, para não abrir o teclado", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), addEventListener() {}, removeEventListener() {} }));
    render(<Form />);
    await openForm();
    expect((document.activeElement as HTMLElement).dataset.d4Part).toBe("dlg-panel");
    vi.unstubAllGlobals();
  });

  it("busy: Esc, X, fora e Cancelar não fecham", async () => {
    render(<Form busy />);
    await openForm();
    const dlg = dialogs()[0];
    key(screen.getByLabelText("Nome"));
    fireEvent.click(screen.getByLabelText("Fechar"));
    fireEvent.click(screen.getByText("Cancelar"));
    fireEvent.pointerDown(dlg);
    fireEvent.click(dlg);
    expect(dialogs()).toEqual([dlg]);
    expect(screen.getByLabelText("Fechar").getAttribute("aria-disabled")).toBe("true");
  });

  it("dirty: pergunta antes; Esc na pergunta volta, Descartar fecha", async () => {
    render(<Form dirty />);
    await openForm();
    fireEvent.pointerDown(screen.getByText("Cancelar"));
    fireEvent.click(screen.getByText("Cancelar"));
    await tick();
    expect(dialogs()).toHaveLength(2);
    key(screen.getByText("Continuar editando"));
    await tick();
    expect(dialogs()).toHaveLength(1);
    key(screen.getByLabelText("Nome"));
    await tick();
    fireEvent.click(screen.getByText("Descartar"));
    await tick();
    expect(dialogs()).toHaveLength(0);
  });

  it("empilhadas: Esc fecha só a de cima, mesmo filha da outra na árvore", async () => {
    const onInner = vi.fn();
    render(
      <Form>
        <Dialog open onOpenChange={onInner}>
          <DialogContent><DialogTitle>Segunda</DialogTitle><button>dentro</button></DialogContent>
        </Dialog>
      </Form>,
    );
    await openForm();
    key(screen.getByText("dentro"));
    expect(onInner).toHaveBeenCalledWith(false);
    expect(screen.getByText("Contato")).toBeTruthy();
  });

  it("fora: só fecha se o clique começou no fundo; X funciona pelo teclado", async () => {
    render(<Form />);
    await openForm();
    const dlg = dialogs()[0];
    fireEvent.pointerDown(screen.getByLabelText("Nome"));
    fireEvent.click(dlg);
    expect(dialogs()).toHaveLength(1);
    fireEvent.pointerDown(dlg);
    fireEvent.click(dlg);
    expect(dialogs()).toHaveLength(0);
    await openForm();
    fireEvent.keyDown(screen.getByLabelText("Fechar"), { key: "Enter" });
    fireEvent.click(screen.getByLabelText("Fechar"));
    expect(dialogs()).toHaveLength(0);
  });

  it("sem bodyClassName usa o corpo padrão; com ele, quem chama manda no miolo", () => {
    render(<Dialog open><DialogContent>a</DialogContent></Dialog>);
    expect(document.querySelector('[data-d4-part="dlg-flow"]')).toBeTruthy();
    cleanup();
    render(<Dialog open><DialogContent bodyClassName="p-0"><DialogClose /></DialogContent></Dialog>);
    expect(document.querySelector('[data-d4-part="dlg-flow"]')).toBeNull();
    expect(document.querySelector('[data-d4-part="dlg-panel"] > .p-0')).toBeTruthy();
  });
});
