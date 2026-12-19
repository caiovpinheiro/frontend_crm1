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

describe("janela D4 — base (revisão)", () => {
  const pointerClick = (el: Element) => {
    fireEvent.pointerDown(el);
    fireEvent.click(el);
  };

  it("dismissOnOutside={false}: o fundo não fecha; Esc e Cancelar continuam", async () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange} dismissOnOutside={false}>
        <DialogContent><DialogTitle>T</DialogTitle><Cancel /></DialogContent>
      </Dialog>,
    );
    await tick();
    const dlg = dialogs()[0];
    pointerClick(dlg);
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Cancelar"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("clique no fundo com defaultPrevented (onClick da tela) não fecha", async () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent onClick={(e) => e.preventDefault()}><DialogTitle>T</DialogTitle></DialogContent>
      </Dialog>,
    );
    await tick();
    pointerClick(dialogs()[0]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("clique no fundo sem pointerdown antes (nasce falso) não fecha", async () => {
    const onOpenChange = vi.fn();
    render(<Dialog open onOpenChange={onOpenChange}><DialogContent><DialogTitle>T</DialogTitle></DialogContent></Dialog>);
    await tick();
    fireEvent.click(dialogs()[0]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("clique no fundo com calendário/menu de outra peça aberto não fecha a janela", async () => {
    const onOpenChange = vi.fn();
    render(<Dialog open onOpenChange={onOpenChange}><DialogContent><DialogTitle>T</DialogTitle></DialogContent></Dialog>);
    await tick();
    const foreign = document.createElement("div");
    foreign.setAttribute("data-date-picker-portal", "");
    document.body.appendChild(foreign);
    pointerClick(dialogs()[0]);
    expect(onOpenChange).not.toHaveBeenCalled();
    foreign.remove();
    pointerClick(dialogs()[0]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("evento close depois de sair do DOM não pede fechar de novo", async () => {
    const onOpenChange = vi.fn();
    render(<Dialog open onOpenChange={onOpenChange}><DialogContent><DialogTitle>T</DialogTitle></DialogContent></Dialog>);
    await tick();
    const dlg = dialogs()[0];
    fireEvent.pointerDown(window);
    Object.defineProperty(dlg, "isConnected", { get: () => false });
    dlg.dispatchEvent(new Event("close"));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("descartar com busy ligado durante a pergunta não fecha; dirty falso derruba a pergunta", async () => {
    const onOpenChange = vi.fn();
    const App = ({ busy, dirty }: { busy: boolean; dirty: boolean }) => (
      <Dialog open onOpenChange={onOpenChange} busy={busy} dirty={dirty}>
        <DialogContent><DialogTitle>Contato</DialogTitle><Cancel /></DialogContent>
      </Dialog>
    );
    const { rerender } = render(<App busy={false} dirty />);
    await tick();
    fireEvent.pointerDown(screen.getByText("Cancelar"));
    fireEvent.click(screen.getByText("Cancelar"));
    await tick();
    expect(screen.getByText("Descartar")).toBeTruthy();
    rerender(<App busy dirty />);
    fireEvent.click(screen.getByText("Descartar"));
    await tick();
    expect(onOpenChange).not.toHaveBeenCalled();

    // pergunta aberta e a tela deixa de estar suja: a pergunta some
    rerender(<App busy={false} dirty />);
    fireEvent.click(screen.getByText("Cancelar"));
    await tick();
    expect(screen.queryByText("Descartar")).toBeTruthy();
    rerender(<App busy={false} dirty={false} />);
    await tick();
    expect(screen.queryByText("Descartar")).toBeNull();
  });

  it("largura com variante no className do <dialog> (sm:max-w-lg) vai para o painel", async () => {
    render(<Dialog open><DialogContent className="sm:max-w-lg other"><DialogTitle>T</DialogTitle></DialogContent></Dialog>);
    await tick();
    const panel = document.querySelector('[data-d4-part="dlg-panel"]')!;
    expect(panel.className).toContain("sm:max-w-lg");
    expect(panel.className).not.toContain("other");
  });

  it("título que chega depois (estado de um filho) ganha nome; trocar o título religa o id", async () => {
    function Late() {
      const [show, setShow] = React.useState(false);
      return <>{show ? <h2 id="meu">Chegou</h2> : <button onClick={() => setShow(true)}>mostrar</button>}</>;
    }
    render(<Dialog open><DialogContent><Late /></DialogContent></Dialog>);
    await tick();
    const dlg = dialogs()[0];
    expect(dlg.hasAttribute("aria-labelledby")).toBe(false);
    fireEvent.click(screen.getByText("mostrar"));
    await tick();
    expect(dlg.getAttribute("aria-labelledby")).toBe("meu");
  });

  it("título sem id próprio: id dado pela janela; ao sumir o título o atributo é removido", async () => {
    function Toggle() {
      const [show, setShow] = React.useState(true);
      return <>{show ? <h2>Oi</h2> : null}<button onClick={() => setShow(false)}>tirar</button></>;
    }
    render(<Dialog open><DialogContent><Toggle /></DialogContent></Dialog>);
    await tick();
    const dlg = dialogs()[0];
    expect(document.getElementById(dlg.getAttribute("aria-labelledby")!)!.textContent).toBe("Oi");
    fireEvent.click(screen.getByText("tirar"));
    await tick();
    expect(dlg.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("aria-label da tela vence o título", async () => {
    render(<Dialog open><DialogContent aria-label="Meu"><DialogTitle>T</DialogTitle></DialogContent></Dialog>);
    await tick();
    expect(dialogs()[0].hasAttribute("aria-labelledby")).toBe(false);
  });
});

describe("corpo que rola (axe: região rolável focável)", () => {
  const tickMs = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });
  let sh: PropertyDescriptor | undefined;
  let ch: PropertyDescriptor | undefined;
  beforeEach(() => {
    sh = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");
    ch = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: () => 500 });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => 100 });
  });
  afterEach(() => {
    if (sh) Object.defineProperty(HTMLElement.prototype, "scrollHeight", sh); else delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollHeight;
    if (ch) Object.defineProperty(HTMLElement.prototype, "clientHeight", ch); else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
  });

  it("FormDialog: rola e sem focável dentro → tabIndex 0 com nome; com botão dentro → nada", async () => {
    const { rerender } = render(<FormDialog open onOpenChange={() => {}} title="T"><p>texto longo</p></FormDialog>);
    await tickMs();
    const body = () => document.querySelector<HTMLElement>('[data-d4-part="dlg-body"]')!;
    expect(body().getAttribute("tabindex")).toBe("0");
    expect(body().getAttribute("role")).toBe("region");
    expect(body().getAttribute("aria-label")).toBeTruthy();
    rerender(<FormDialog open onOpenChange={() => {}} title="T"><input aria-label="x" /></FormDialog>);
    await tickMs();
    expect(body().hasAttribute("tabindex")).toBe(false);
  });

  it("Dialog com corpo próprio: mesma regra; interface clássica não ganha nada", async () => {
    render(<Dialog open><DialogContent bodyClassName="p-6"><p>texto</p></DialogContent></Dialog>);
    await tickMs();
    expect(document.querySelector('[tabindex="0"][role="region"]')).not.toBeNull();
    cleanup();
    h.d4 = false;
    render(<Dialog open><DialogContent bodyClassName="p-6"><p>texto</p></DialogContent></Dialog>);
    await tickMs();
    expect(document.querySelector('[role="region"]')).toBeNull();
  });
});

describe("janela D4 aberta por menu próprio da tela (o menu fecha na mesma hora)", () => {
  function Tela() {
    const [menu, setMenu] = React.useState(false);
    const [dlg, setDlg] = React.useState(false);
    return (
      <>
        <button type="button" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(true)}>
          mais
        </button>
        {menu ? (
          <div role="menu" aria-label="Ações">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenu(false);
                setDlg(true);
              }}
            >
              editar
            </button>
          </div>
        ) : null}
        <Dialog open={dlg} onOpenChange={setDlg}>
          <DialogContent>
            <DialogTitle>Janela</DialogTitle>
            <DialogClose>Fechar janela</DialogClose>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  it("ao fechar, o foco volta ao botão do menu (e não ao corpo)", async () => {
    render(<Tela />);
    fireEvent.click(screen.getByText("mais"));
    const item = screen.getByRole("menuitem");
    act(() => item.focus());
    fireEvent.click(item);
    await act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    expect(document.querySelector("dialog")).not.toBeNull();
    esc(document.querySelector("dialog")!);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("mais"));
  });
});

describe("janela D4 aberta por menu próprio sem aria-haspopup", () => {
  it("usa o botão aberto que divide a caixa com o menu", async () => {
    function Tela2() {
      const [menu, setMenu] = React.useState(false);
      const [dlg, setDlg] = React.useState(false);
      return (
        <>
          <div>
            <button type="button" aria-expanded={menu} onClick={() => setMenu(true)}>
              mais2
            </button>
            {menu ? (
              <div role="menu">
                <button
                  type="button"
                  onClick={() => {
                    setMenu(false);
                    setDlg(true);
                  }}
                >
                  abrir2
                </button>
              </div>
            ) : null}
          </div>
          <Dialog open={dlg} onOpenChange={setDlg}>
            <DialogContent>
              <DialogTitle>Janela 2</DialogTitle>
            </DialogContent>
          </Dialog>
        </>
      );
    }
    render(<Tela2 />);
    fireEvent.click(screen.getByText("mais2"));
    const item = screen.getByText("abrir2");
    act(() => item.focus());
    fireEvent.click(item);
    await act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    esc(document.querySelector("dialog")!);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    expect(document.activeElement).toBe(screen.getByText("mais2"));
  });
});
