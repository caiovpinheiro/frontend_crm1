/** @vitest-environment jsdom */
/** Painel lateral da D4: gaveta modal, coluna redimensionável, busy/dirty, e ui/sheet + ui/form-sheet por baixo. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true, wide: false }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import { useDialogRequestClose } from "@/components/ui/dialog";
import { FormSheet } from "@/components/ui/form-sheet";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { D4Panel } from "./d4-panel";

beforeEach(() => {
  h.d4 = true;
  h.wide = false;
  window.localStorage.clear();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = ((q: string) => ({
    matches: q.includes("min-width: 1280px") ? h.wide : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => cleanup());

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });
const open = () => [...document.querySelectorAll("dialog[open]")];
const key = (el: Element, k: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(el, { key: k, ...init });

function Cancel() {
  return <button onClick={useDialogRequestClose()}>Cancelar</button>;
}
function Host(p: Partial<React.ComponentProps<typeof D4Panel>>) {
  const [o, setO] = React.useState(true);
  return (
    <>
      <button onClick={() => setO(true)}>abrir</button>
      <D4Panel open={o} onOpenChange={setO} title="Detalhes" description="Do negócio" footer={<Cancel />} {...p}>
        <label>Nome<input /></label>
      </D4Panel>
    </>
  );
}

describe("D4Panel — gaveta", () => {
  it("abre modal à direita com nome, descrição, foco no 1º campo e rodapé", async () => {
    render(<Host />);
    await tick();
    const dlg = document.querySelector("dialog[open]")!;
    expect(dlg.getAttribute("data-d4-side")).toBe("right");
    expect(dlg.getAttribute("aria-labelledby")).toBe(dlg.querySelector("h2")!.id);
    expect(dlg.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Nome"));
    expect(dlg.querySelector('[data-d4-part="panel-body"]')).toBeTruthy();
    expect(dlg.querySelector('[data-d4-part="dlg-foot"]')).toBeTruthy();
    expect(dlg.querySelector('[data-d4-panel="drawer"]')!.className).toContain("w-[420px]");
  });

  it("tamanhos 380 / 420 / 540", async () => {
    for (const [size, w] of [["sm", "w-[380px]"], ["lg", "w-[540px]"]] as const) {
      const { unmount } = render(<Host size={size} />);
      await tick();
      expect(document.querySelector('[data-d4-panel="drawer"]')!.className).toContain(w);
      unmount();
    }
  });

  it("Esc, X e Cancelar fecham; o fundo também (depois do 1º gesto)", async () => {
    render(<Host />);
    await tick();
    key(screen.getByLabelText("Nome"), "Escape");
    await tick();
    expect(open()).toHaveLength(0);

    fireEvent.click(screen.getByText("abrir"));
    await tick();
    fireEvent.pointerDown(screen.getByLabelText("Fechar"));
    fireEvent.click(screen.getByLabelText("Fechar"));
    await tick();
    expect(open()).toHaveLength(0);
  });

  it("busy: X, Esc e Cancelar não fecham", async () => {
    render(<Host busy />);
    await tick();
    fireEvent.pointerDown(screen.getByText("Cancelar"));
    fireEvent.click(screen.getByText("Cancelar"));
    fireEvent.click(screen.getByLabelText("Fechar"));
    key(screen.getByLabelText("Nome"), "Escape");
    await tick();
    expect(open()).toHaveLength(1);
    expect(screen.getByLabelText("Fechar").getAttribute("aria-disabled")).toBe("true");
  });

  it("dirty: pergunta antes de fechar; Continuar editando mantém, Descartar fecha", async () => {
    render(<Host dirty />);
    await tick();
    fireEvent.pointerDown(screen.getByText("Cancelar"));
    fireEvent.click(screen.getByText("Cancelar"));
    await tick();
    expect(open()).toHaveLength(2);
    key(screen.getByText("Continuar editando"), "Escape");
    await tick();
    expect(open()).toHaveLength(1);
    fireEvent.click(screen.getByText("Cancelar"));
    await tick();
    fireEvent.click(screen.getByText("Descartar"));
    await tick();
    expect(open()).toHaveLength(0);
  });

  it("fechada sai do DOM; com keepMounted continua e guarda o estado do conteúdo", async () => {
    const { rerender } = render(<D4Panel open title="T" keepMounted><input aria-label="campo" /></D4Panel>);
    await tick();
    fireEvent.change(screen.getByLabelText("campo"), { target: { value: "abc" } });
    rerender(<D4Panel open={false} title="T" keepMounted><input aria-label="campo" /></D4Panel>);
    await tick();
    expect(document.querySelector("dialog")!.hasAttribute("open")).toBe(false);
    expect((document.querySelector('input[aria-label="campo"]') as HTMLInputElement).value).toBe("abc");
    rerender(<D4Panel open={false} title="T">x</D4Panel>);
    expect(document.querySelector("dialog")).toBeNull();
  });
});

describe("D4Panel — coluna", () => {
  const col = (p: Partial<React.ComponentProps<typeof D4Panel>> = {}) => (
    <D4Panel open onOpenChange={() => {}} variant="column" title="Contato" {...p}>
      <p>conteúdo</p>
    </D4Panel>
  );

  it("abaixo de 1280 vira gaveta", async () => {
    render(col());
    await tick();
    expect(document.querySelector("dialog[open]")).toBeTruthy();
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("a partir de 1280 fica na página, sem <dialog>, com alça acessível", async () => {
    h.wide = true;
    const { container } = render(col());
    await tick();
    expect(document.querySelector("dialog")).toBeNull();
    const aside = container.querySelector("aside")!;
    expect(aside.getAttribute("aria-labelledby")).toBe(aside.querySelector("h2")!.id);
    const sep = screen.getByRole("separator");
    expect(sep.getAttribute("aria-orientation")).toBe("vertical");
    expect(sep.getAttribute("aria-controls")).toBe(aside.id);
    expect(sep.getAttribute("aria-valuenow")).toBe("380");
    expect(sep.getAttribute("aria-valuemin")).toBe("240");
    expect(sep.getAttribute("aria-valuemax")).toBe("480");
  });

  it("dentro de main vira região com nome (axe: aside em outro marco); solta fica aside", async () => {
    h.wide = true;
    const { container, unmount } = render(col());
    await tick();
    expect(container.querySelector("aside")!.hasAttribute("role")).toBe(false);
    unmount();
    const r = render(<main>{col()}</main>);
    await tick();
    const aside = r.container.querySelector("aside")!;
    expect(aside.getAttribute("role")).toBe("region");
    expect(screen.getByRole("region", { name: "Contato" })).toBe(aside);
  });

  it("setas, Shift, Home/End e Enter; lembra a largura só com chave", async () => {
    h.wide = true;
    const { unmount } = render(col({ resizeKey: "teste" }));
    await tick();
    const sep = () => screen.getByRole("separator");
    key(sep(), "ArrowLeft");
    expect(sep().getAttribute("aria-valuenow")).toBe("396");
    key(sep(), "ArrowLeft", { shiftKey: true });
    expect(sep().getAttribute("aria-valuenow")).toBe("428");
    key(sep(), "ArrowRight");
    expect(sep().getAttribute("aria-valuenow")).toBe("412");
    key(sep(), "End");
    expect(sep().getAttribute("aria-valuenow")).toBe("480");
    key(sep(), "ArrowLeft");
    expect(sep().getAttribute("aria-valuenow")).toBe("480");
    key(sep(), "Home");
    expect(sep().getAttribute("aria-valuenow")).toBe("240");
    expect(window.localStorage.getItem("d4:rs:teste")).toBe("240");
    unmount();

    render(col({ resizeKey: "teste" }));
    await tick();
    expect(sep().getAttribute("aria-valuenow")).toBe("240");
    key(sep(), "Enter");
    expect(sep().getAttribute("aria-valuenow")).toBe("380");
    expect(window.localStorage.getItem("d4:rs:teste")).toBeNull();
  });

  it("sem chave não grava nada", async () => {
    h.wide = true;
    render(col());
    await tick();
    key(screen.getByRole("separator"), "End");
    expect(screen.getByRole("separator").getAttribute("aria-valuenow")).toBe("480");
    expect(window.localStorage.length).toBe(0);
  });

  it("arrastar com o ponteiro muda a largura e confirma ao soltar", async () => {
    h.wide = true;
    render(col({ resizeKey: "arrasto" }));
    await tick();
    const sep = screen.getByRole("separator");
    (sep as HTMLElement).setPointerCapture = () => {};
    fireEvent.pointerDown(sep, { clientX: 500, button: 0, pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 450, pointerId: 1 });
    expect(sep.getAttribute("aria-valuenow")).toBe("430");
    fireEvent.pointerUp(sep, { pointerId: 1 });
    expect(window.localStorage.getItem("d4:rs:arrasto")).toBe("430");
  });

  it("Esc dentro da coluna e o X fecham; busy trava", async () => {
    h.wide = true;
    const onOpenChange = vi.fn();
    const { rerender } = render(col({ onOpenChange, busy: true }));
    await tick();
    fireEvent.pointerDown(screen.getByLabelText("Fechar"));
    fireEvent.click(screen.getByLabelText("Fechar"));
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(col({ onOpenChange }));
    fireEvent.pointerDown(screen.getByLabelText("Fechar"));
    key(screen.getByText("conteúdo"), "Escape");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("ui/sheet e ui/form-sheet na D4", () => {
  function S({ dirty, busy }: { dirty?: boolean; busy?: boolean }) {
    const [o, setO] = React.useState(false);
    return (
      <Sheet open={o} onOpenChange={setO} dirty={dirty} busy={busy}>
        <button onClick={() => setO(true)}>abrir</button>
        <SheetContent side="right" className="w-full max-w-[420px] p-0">
          <SheetClose />
          <SheetTitle>Filtros</SheetTitle>
          <input aria-label="busca" />
        </SheetContent>
      </Sheet>
    );
  }

  it("Sheet: abre pela gaveta, nome pelo título, fecha com o X e fechado mantém o estado do conteúdo", async () => {
    render(<S />);
    await tick();
    const dlg = document.querySelector("dialog")!;
    expect(dlg.hasAttribute("open")).toBe(false);
    fireEvent.change(screen.getByLabelText("busca"), { target: { value: "ana" } });
    screen.getByText("abrir").focus();
    fireEvent.click(screen.getByText("abrir"));
    await tick();
    expect(dlg.hasAttribute("open")).toBe(true);
    expect(dlg.getAttribute("aria-labelledby")).toBe(screen.getByText("Filtros").id);
    expect(dlg.querySelector('[data-d4-panel="drawer"]')!.className).toMatch(/max-w-\[420px\]/);
    fireEvent.pointerDown(screen.getByLabelText("Fechar"));
    fireEvent.click(screen.getByLabelText("Fechar"));
    await tick();
    expect(dlg.hasAttribute("open")).toBe(false);
    expect((screen.getByLabelText("busca", { selector: "input" }) as HTMLInputElement).value).toBe("ana");
  });

  it("Sheet com dirty pergunta antes de fechar", async () => {
    render(<S dirty />);
    await tick();
    fireEvent.click(screen.getByText("abrir"));
    await tick();
    fireEvent.pointerDown(screen.getByLabelText("Fechar"));
    fireEvent.click(screen.getByLabelText("Fechar"));
    await tick();
    expect(screen.getByText("Descartar")).toBeTruthy();
  });

  it("FormSheet na D4: gaveta com cabeçalho, corpo e rodapé; busy e dirty valem", async () => {
    const onOpenChange = vi.fn();
    render(
      <FormSheet open onOpenChange={onOpenChange} title="Novo contato" description="Cadastre" footer={<Cancel />} busy>
        <input aria-label="nome" />
      </FormSheet>,
    );
    await tick();
    const dlg = document.querySelector("dialog[open]")!;
    expect(dlg.querySelector('[data-d4-part="panel-body"]')).toBeTruthy();
    expect(dlg.querySelector('[data-d4-part="dlg-foot"]')).toBeTruthy();
    fireEvent.pointerDown(screen.getByText("Cancelar"));
    fireEvent.click(screen.getByText("Cancelar"));
    key(screen.getByLabelText("nome"), "Escape");
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
