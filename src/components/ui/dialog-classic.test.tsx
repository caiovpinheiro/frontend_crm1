/** @vitest-environment jsdom */
/**
 * Dialog — interface CLÁSSICA (useUiD4Active = false). Fixa o comportamento atual
 * para detectar qualquer mudança quando a peça ganhar o ramo D4.
 *
 * Limites do jsdom (anotados, não forçados): sem top-layer/::backdrop real e sem
 * foco automático do showModal (nem focus trap) — por isso o foco só é verificado
 * pelo que o código controla; o clique "no backdrop" é simulado com click no próprio <dialog>.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import { useModalPortalContainer } from "./modal-portal-context";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useDialogRequestClose,
} from "./dialog";

const ID_RE = /«[^»]*»|_r_[0-9a-z]+_|:r[0-9a-z]+:/g;
/** HTML serializado (uma tag por linha, atributos na ordem do DOM), com ids do React normalizados. */
function html(node: Node, d = 0): string {
  const pad = "  ".repeat(d);
  if (node.nodeType === 3) return node.textContent!.trim() ? pad + node.textContent!.trim() : "";
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  const attrs = [...el.attributes].map((a) => ` ${a.name}="${a.value}"`).join("").replace(ID_RE, "ID");
  const kids = [...el.childNodes].map((c) => html(c, d + 1)).filter(Boolean);
  const tag = el.tagName.toLowerCase();
  return kids.length ? `${pad}<${tag}${attrs}>\n${kids.join("\n")}\n${pad}</${tag}>` : `${pad}<${tag}${attrs}/>`;
}

const flushRaf = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const dlgEl = () => document.querySelector("dialog") as HTMLDialogElement;
const unlock = () => act(() => { fireEvent.pointerDown(window); });
const cancel = () =>
  act(() => { dlgEl().dispatchEvent(new Event("cancel", { cancelable: true, bubbles: false })); });

function Basic(p: { onOpenChange?: (o: boolean) => void; open?: boolean; defaultOpen?: boolean; withClose?: boolean }) {
  return (
    <Dialog open={p.open ?? (p.defaultOpen === undefined ? true : undefined)} defaultOpen={p.defaultOpen} onOpenChange={p.onOpenChange}>
      <DialogContent>
        <DialogClose />
        <DialogHeader>
          <DialogTitle>Título</DialogTitle>
          <DialogDescription>Descrição</DialogDescription>
        </DialogHeader>
        <input aria-label="campo" />
        <DialogFooter>
          <button>Salvar</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * jsdom (v30) não implementa showModal()/close() do <dialog>. Polyfill mínimo, fiel ao que o
 * navegador faz de observável aqui: showModal põe o atributo `open` (lança se já aberto);
 * close() tira `open` e dispara `close` de forma assíncrona (tarefa na fila).
 */
beforeEach(() => {
  document.body.innerHTML = "";
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    if (this.hasAttribute("open")) throw new DOMException("already open", "InvalidStateError");
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
  };
});
afterEach(() => {
  cleanup();
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  delete proto.showModal;
  delete proto.close;
});

describe("Dialog (clássica) — HTML e classes", () => {
  it("aberto: portal no body, estrutura e classes", async () => {
    const { container } = render(<Basic onOpenChange={vi.fn()} />);
    await flushRaf();
    expect(container.innerHTML).toBe(""); // nada no local de render: vai para o portal
    expect(dlgEl().parentElement).toBe(document.body);
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog data-d4-part="dlg" class="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4" open="">
        <div role="document" data-d4-part="dlg-panel" class="relative z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-lg">
          <div class="grid min-h-0 flex-1 gap-4 overflow-y-auto overflow-x-hidden p-6">
            <button type="button" data-d4-part="dlg-close" class="absolute end-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none" aria-label="Fechar">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-x size-4">
                <path d="M18 6l-12 12"/>
                <path d="M6 6l12 12"/>
              </svg>
            </button>
            <div data-d4-part="dlg-head" class="flex flex-col gap-2 text-center sm:text-left">
              <h2 data-d4-part="dlg-title" class="font-display text-lg font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                Título
              </h2>
              <p data-d4-part="dlg-desc" class="text-sm text-[var(--text-muted)]">
                Descrição
              </p>
            </div>
            <input aria-label="campo"/>
            <div data-d4-part="dlg-foot" class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button>
                Salvar
              </button>
            </div>
          </div>
        </div>
      </dialog>"
    `);
  });

  it("tamanhos e panelClassName/bodyClassName/className", async () => {
    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent size="2xl" className="extra-dlg" panelClassName="max-w-xs extra-panel" bodyClassName="p-0 gap-0">
          x
        </DialogContent>
      </Dialog>,
    );
    await flushRaf();
    expect(dlgEl().className).toMatchInlineSnapshot(`"fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4 extra-dlg"`);
    const panel = dlgEl().firstElementChild as HTMLElement;
    // twMerge: a última classe de largura vence (max-w-xs sobre max-w-6xl)
    expect(panel.className).toMatchInlineSnapshot(`"relative z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-xs extra-panel"`);
    expect((panel.firstElementChild as HTMLElement).className).toMatchInlineSnapshot(`"grid min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-0 gap-0"`);
  });

  it.each(["sm", "md", "lg", "xl", "2xl"] as const)("preset de largura %s", async (size) => {
    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent size={size}>x</DialogContent>
      </Dialog>,
    );
    await flushRaf();
    const m = (dlgEl().firstElementChild as HTMLElement).className.match(/max-w-\w+/)![0];
    expect(m).toBe({ sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl", "2xl": "max-w-6xl" }[size]);
  });

  it("fechado: não renderiza nada (some do DOM)", async () => {
    render(<Basic open={false} onOpenChange={vi.fn()} />);
    await flushRaf();
    expect(document.body.innerHTML).toBe("<div></div>"); // só o container do render
  });

  it("sem aria-labelledby/aria-label automáticos (só existem na D4)", async () => {
    render(<Basic onOpenChange={vi.fn()} />);
    await flushRaf();
    expect(dlgEl().hasAttribute("aria-labelledby")).toBe(false);
    expect(dlgEl().hasAttribute("aria-label")).toBe(false);
    expect(screen.getByText("Título").hasAttribute("id")).toBe(false);
  });

  it("props extras vão para o <dialog> (e podem sobrescrever onClick/onCancel por último)", async () => {
    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent data-x="1" aria-label="rótulo">x</DialogContent>
      </Dialog>,
    );
    await flushRaf();
    expect(dlgEl().getAttribute("data-x")).toBe("1");
    expect(dlgEl().getAttribute("aria-label")).toBe("rótulo");
  });

  it("parts: Header/Footer/Title/Description/Close com data-d4-part e classes", async () => {
    render(<Basic onOpenChange={vi.fn()} />);
    await flushRaf();
    const parts = [...document.querySelectorAll("[data-d4-part]")].map(
      (e) => `${e.getAttribute("data-d4-part")} <${e.tagName.toLowerCase()}> ${e.className}`,
    );
    expect(parts).toMatchInlineSnapshot(`
      [
        "dlg <dialog> fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4",
        "dlg-panel <div> relative z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-lg",
        "dlg-close <button> absolute end-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none",
        "dlg-head <div> flex flex-col gap-2 text-center sm:text-left",
        "dlg-title <h2> font-display text-lg font-bold leading-tight tracking-tight text-[var(--text-primary)]",
        "dlg-desc <p> text-sm text-[var(--text-muted)]",
        "dlg-foot <div> flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
      ]
    `);
  });
});

describe("Dialog (clássica) — abrir, fechar e regra do primeiro clique", () => {
  it("showModal é chamado depois de um rAF (não no mesmo tick)", async () => {
    const spy = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    render(<Basic onOpenChange={vi.fn()} />);
    expect(spy).not.toHaveBeenCalled(); // antes do rAF
    await flushRaf();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(dlgEl().open).toBe(true);
    spy.mockRestore();
  });

  it("Esc (cancel) antes de qualquer pointerdown é ignorado e preventDefault é chamado", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    const ev = new Event("cancel", { cancelable: true, bubbles: false });
    act(() => { dlgEl().dispatchEvent(ev); });
    expect(ev.defaultPrevented).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("tecla Escape na window NÃO libera o dismiss na clássica (só pointerdown libera)", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    act(() => { fireEvent.keyDown(window, { key: "Escape" }); });
    cancel();
    expect(onOpenChange).not.toHaveBeenCalled();
    // outras teclas também não
    act(() => { fireEvent.keyDown(window, { key: "Enter" }); });
    cancel();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("depois de um pointerdown, Esc (cancel) fecha com onOpenChange(false)", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    unlock();
    cancel();
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("X antes do primeiro pointerdown não fecha; depois fecha", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    const x = screen.getByLabelText("Fechar");
    fireEvent.click(x);
    expect(onOpenChange).not.toHaveBeenCalled();
    unlock();
    fireEvent.click(x);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("X: onClick do chamador roda antes; preventDefault impede o fechamento", async () => {
    const onOpenChange = vi.fn();
    const order: string[] = [];
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogClose onClick={(e) => { order.push("click"); e.preventDefault(); }} />
        </DialogContent>
      </Dialog>,
    );
    await flushRaf();
    unlock();
    fireEvent.click(screen.getByLabelText("Fechar"));
    expect(order).toEqual(["click"]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("X: type=button por padrão, children customizado substitui o ícone, aria-label Fechar", async () => {
    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent>
          <DialogClose>sair</DialogClose>
        </DialogContent>
      </Dialog>,
    );
    await flushRaf();
    const b = screen.getByLabelText("Fechar");
    expect(b.getAttribute("type")).toBe("button");
    expect(b.textContent).toBe("sair");
  });

  it("clique no backdrop (alvo = o próprio <dialog>) respeita o gate; clique no painel/conteúdo nunca fecha", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    fireEvent.click(dlgEl()); // antes do primeiro pointerdown
    expect(onOpenChange).not.toHaveBeenCalled();
    unlock();
    fireEvent.click(screen.getByText("Título")); // conteúdo: bubbling é cortado no painel
    fireEvent.click(dlgEl().firstElementChild!); // painel
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(dlgEl());
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("o pointerdown que libera é capturado na window uma única vez (once) e vale para este abrir", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    unlock();
    unlock();
    cancel();
    cancel();
    expect(onOpenChange).toHaveBeenCalledTimes(2); // continua liberado
  });

  it("reabrir (open true→false→true) reinicia o gate", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Basic open onOpenChange={onOpenChange} />);
    await flushRaf();
    unlock();
    rerender(<Basic open={false} onOpenChange={onOpenChange} />);
    rerender(<Basic open onOpenChange={onOpenChange} />);
    await flushRaf();
    cancel(); // sem novo pointerdown: bloqueado
    expect(onOpenChange).not.toHaveBeenCalled();
    unlock();
    cancel();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("evento nativo `close` antes do desbloqueio reabre com showModal e não chama onOpenChange", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    const el = dlgEl();
    expect(el.open).toBe(true);
    const spy = vi.spyOn(el, "showModal");
    act(() => { el.removeAttribute("open"); el.dispatchEvent(new Event("close")); });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(el.open).toBe(true);
  });

  it("evento nativo `close` depois do desbloqueio chama onOpenChange(false)", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    unlock();
    act(() => { dlgEl().dispatchEvent(new Event("close")); });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("controlado: open→false remove o <dialog> sem chamar onOpenChange (close() programático é ignorado)", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Basic open onOpenChange={onOpenChange} />);
    await flushRaf();
    unlock();
    rerender(<Basic open={false} onOpenChange={onOpenChange} />);
    expect(document.querySelector("dialog")).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("desmontar aberto não dispara onOpenChange", async () => {
    const onOpenChange = vi.fn();
    const { unmount } = render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    unlock();
    unmount();
    expect(document.querySelector("dialog")).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("não controlado (defaultOpen): abre, fecha sozinho depois do desbloqueio e avisa onOpenChange", async () => {
    const onOpenChange = vi.fn();
    render(<Basic defaultOpen onOpenChange={onOpenChange} />);
    await flushRaf();
    cancel();
    expect(document.querySelector("dialog")).not.toBeNull(); // gate ainda fechado
    unlock();
    cancel();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("não controlado sem defaultOpen começa fechado", async () => {
    render(
      <Dialog>
        <DialogContent>x</DialogContent>
      </Dialog>,
    );
    await flushRaf();
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("filhos fora de <Dialog> lançam erro", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<DialogContent>x</DialogContent>)).toThrow("DialogContent must be used within <Dialog>");
    expect(() => render(<DialogClose />)).toThrow("DialogClose must be used within <Dialog>");
    spy.mockRestore();
  });
});

describe("Dialog (clássica) — portal de destino e foco", () => {
  it("publica o próprio <dialog> no ModalPortalContext (popovers internos portam para dentro dele)", async () => {
    let seen: HTMLElement | null = null;
    function Probe() {
      const v = useModalPortalContainer();
      React.useEffect(() => { seen = v; });
      return null;
    }
    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent>
          <Probe />
        </DialogContent>
      </Dialog>,
    );
    await flushRaf();
    expect(seen).toBe(dlgEl());
  });

  it("ref do DialogContent recebe o <dialog> (função e objeto)", async () => {
    const objRef = React.createRef<HTMLDialogElement>();
    const fnRef = vi.fn();
    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent ref={objRef}>a</DialogContent>
        <DialogContent ref={fnRef}>b</DialogContent>
      </Dialog>,
    );
    await flushRaf();
    expect(objRef.current).toBeInstanceOf(HTMLDialogElement);
    expect(fnRef).toHaveBeenCalledWith(expect.any(HTMLDialogElement));
  });

  it("foco: o Dialog não move foco por conta própria (autoFocus do filho funciona; trap/restauração são do navegador — jsdom não reproduz)", async () => {
    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent>
          <input aria-label="primeiro" autoFocus />
          <input aria-label="segundo" />
        </DialogContent>
      </Dialog>,
    );
    await flushRaf();
    expect(document.activeElement).toBe(screen.getByLabelText("primeiro"));
    // Observação: ao fechar, o código não devolve o foco ao gatilho (depende do showModal/close nativo).
  });

  it("clique em um controle interno não fecha (a classe de foco do X vem do CSS, não de JS)", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    unlock();
    fireEvent.click(screen.getByText("Salvar"));
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe("Dialog (clássica) — Cancelar pelo hook useDialogRequestClose", () => {
  function CancelBtn() {
    return <button onClick={useDialogRequestClose()}>Cancelar</button>;
  }
  const withCancel = (onOpenChange: (o: boolean) => void, extra: Partial<React.ComponentProps<typeof Dialog>> = {}) => (
    <Dialog open onOpenChange={onOpenChange} {...extra}>
      <DialogContent>
        <CancelBtn />
      </DialogContent>
    </Dialog>
  );

  it("aberta pelo teclado (nenhum pointerdown ainda): Cancelar fecha, como o Cancelar próprio das telas", async () => {
    const onOpenChange = vi.fn();
    render(withCancel(onOpenChange));
    await flushRaf();
    // sem unlock(): quem abre com Enter nunca fez pointerdown; tecla não destrava na clássica
    fireEvent.keyDown(screen.getByText("Cancelar"), { key: "Enter" });
    fireEvent.click(screen.getByText("Cancelar"));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("a trava do 1º gesto segue valendo para fundo e Esc nativo; props 'só D4' são ignoradas", async () => {
    const onOpenChange = vi.fn();
    render(withCancel(onOpenChange, { busy: true, dirty: true, dismissOnOutside: false }));
    await flushRaf();
    fireEvent.click(dlgEl());
    cancel();
    expect(onOpenChange).not.toHaveBeenCalled();
    // busy/dirty não valem na clássica: Cancelar fecha direto, sem pergunta
    fireEvent.click(screen.getByText("Cancelar"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(document.querySelectorAll("dialog").length).toBe(1);
    // e o fundo, depois do gesto, fecha mesmo com dismissOnOutside={false}
    onOpenChange.mockClear();
    unlock();
    fireEvent.click(dlgEl());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("não controlada: Cancelar fecha a janela", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <CancelBtn />
        </DialogContent>
      </Dialog>,
    );
    await flushRaf();
    fireEvent.click(screen.getByText("Cancelar"));
    await flushRaf();
    expect(document.querySelector("dialog")).toBeNull();
  });
});
