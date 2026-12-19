/** @vitest-environment jsdom */
/**
 * Sheet — interface CLÁSSICA (não consulta useUiD4Active hoje). Fixa o comportamento atual.
 * Limites do jsdom anotados no polyfill abaixo (sem top-layer/foco automático/trap).
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import { useModalPortalContainer } from "./modal-portal-context";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  sheetPanelVariants,
} from "./sheet";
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

/**
 * jsdom (v30) não implementa showModal()/close() do <dialog>. Polyfill mínimo, fiel ao que o
 * navegador faz de observável aqui: showModal põe o atributo `open` (lança se já aberto);
 * close() tira `open` e dispara `close` de forma assíncrona. Sem top-layer, ::backdrop nem foco
 * automático/trap: isso não é reproduzível em jsdom.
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

const flushRaf = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const dlgEl = () => document.querySelector("dialog") as HTMLDialogElement;
/** Primeiro pointerdown com o modal aberto: libera o dismiss (regra do primeiro clique). */
const unlock = () => act(() => { fireEvent.pointerDown(window); });
/** Esc nativo do <dialog>. */
const cancel = () =>
  act(() => { dlgEl().dispatchEvent(new Event("cancel", { cancelable: true, bubbles: false })); });

function Basic(p: { open?: boolean; onOpenChange?: (o: boolean) => void; side?: "top" | "bottom" | "left" | "right"; className?: string }) {
  return (
    <Sheet open={p.open ?? true} onOpenChange={p.onOpenChange ?? vi.fn()}>
      <SheetTrigger>abrir</SheetTrigger>
      <SheetContent side={p.side} className={p.className}>
        <SheetClose />
        <SheetHeader>
          <SheetTitle>Título</SheetTitle>
          <SheetDescription>Descrição</SheetDescription>
        </SheetHeader>
        <input aria-label="campo" />
        <SheetFooter>
          <button>Salvar</button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

describe("Sheet (clássica) — HTML e classes", () => {
  it("aberto (side right padrão): portal no body e estrutura completa", async () => {
    const { container } = render(<Basic />);
    await flushRaf();
    expect(dlgEl().parentElement).toBe(document.body);
    expect(container.querySelector("dialog")).toBeNull();
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <button type="button">
          abrir
        </button>
      </div>"
    `);
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog class="fixed inset-0 z-50 m-0 max-h-none max-w-none border-0 bg-transparent backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:h-full open:w-full open:max-h-none open:max-w-none" open="">
        <div class="flex h-full w-full bg-transparent p-0 flex-row items-stretch justify-end">
          <div role="document" class="relative z-50 grid gap-4 border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out h-full max-w-sm rounded-l-[var(--radius-2xl)] overflow-hidden p-6">
            <button type="button" class="absolute end-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none" aria-label="Fechar">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-x size-4">
                <path d="M18 6l-12 12"/>
                <path d="M6 6l12 12"/>
              </svg>
            </button>
            <div class="flex flex-col gap-2 text-center sm:text-start">
              <h2 class="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">
                Título
              </h2>
              <p class="text-sm text-[var(--text-muted)]">
                Descrição
              </p>
            </div>
            <input aria-label="campo"/>
            <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button>
                Salvar
              </button>
            </div>
          </div>
        </div>
      </dialog>"
    `);
  });

  it.each(["top", "bottom", "left", "right"] as const)("side %s: classes do wrapper flex e do painel", async (side) => {
    render(<Basic side={side} className="meu-painel" />);
    await flushRaf();
    const wrap = dlgEl().firstElementChild as HTMLElement;
    const panel = wrap.firstElementChild as HTMLElement;
    expect([wrap.className, panel.className]).toMatchSnapshot();
  });

  it("sheetPanelVariants exportado", () => {
    expect(sheetPanelVariants({ side: "left" })).toMatchInlineSnapshot(`"relative z-50 grid gap-4 border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out h-full max-w-sm rounded-r-[var(--radius-2xl)]"`);
    expect(sheetPanelVariants()).toMatchInlineSnapshot(`"relative z-50 grid gap-4 border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out h-full max-w-sm rounded-l-[var(--radius-2xl)]"`);
  });

  it("QUIRK: fechado, o <dialog> continua no DOM (sem `open`) — diferente do Dialog, que some", async () => {
    render(<Basic open={false} />);
    await flushRaf();
    expect(dlgEl()).not.toBeNull();
    expect(dlgEl().hasAttribute("open")).toBe(false);
  });

  it("sem aria-labelledby automático; sem data-d4-part", async () => {
    render(<Basic />);
    await flushRaf();
    expect(dlgEl().hasAttribute("aria-labelledby")).toBe(false);
    expect(dlgEl().querySelector("[data-d4-part]")).toBeNull();
  });

  it("props extras vão para o <dialog>", async () => {
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent data-x="1" aria-label="rot">x</SheetContent>
      </Sheet>,
    );
    await flushRaf();
    expect(dlgEl().getAttribute("data-x")).toBe("1");
    expect(dlgEl().getAttribute("aria-label")).toBe("rot");
  });
});

describe("Sheet (clássica) — abrir e fechar (sem regra do primeiro clique)", () => {
  it("showModal é chamado na montagem com open=true (sem rAF) e o atributo open aparece", async () => {
    const spy = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    render(<Basic />);
    await flushRaf();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(dlgEl().open).toBe(true);
    spy.mockRestore();
  });

  it("Trigger: onClick do chamador roda, depois onOpenChange(true); preventDefault impede", async () => {
    const onOpenChange = vi.fn();
    const onClick = vi.fn((e: React.MouseEvent) => e.preventDefault());
    const { rerender } = render(
      <Sheet open={false} onOpenChange={onOpenChange}>
        <SheetTrigger onClick={onClick}>abrir</SheetTrigger>
      </Sheet>,
    );
    expect(screen.getByText("abrir").getAttribute("type")).toBe("button");
    fireEvent.click(screen.getByText("abrir"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(
      <Sheet open={false} onOpenChange={onOpenChange}>
        <SheetTrigger>abrir</SheetTrigger>
      </Sheet>,
    );
    fireEvent.click(screen.getByText("abrir"));
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it("Esc (cancel) fecha na hora — sem gate — e chama preventDefault", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    const ev = new Event("cancel", { cancelable: true, bubbles: false });
    act(() => { dlgEl().dispatchEvent(ev); });
    expect(ev.defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("X fecha na hora; onClick do chamador roda antes e preventDefault impede", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    fireEvent.click(screen.getByLabelText("Fechar"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    onOpenChange.mockClear();
    cleanup();
    render(
      <Sheet open onOpenChange={onOpenChange}>
        <SheetContent><SheetClose onClick={(e) => e.preventDefault()} /></SheetContent>
      </Sheet>,
    );
    await flushRaf();
    fireEvent.click(screen.getByLabelText("Fechar"));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("X: type=button, aria-label Fechar, children substitui o ícone", async () => {
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent><SheetClose>sair</SheetClose></SheetContent>
      </Sheet>,
    );
    await flushRaf();
    const b = screen.getByLabelText("Fechar");
    expect([b.getAttribute("type"), b.textContent]).toEqual(["button", "sair"]);
  });

  it("clique fora = clique no wrapper flex (alvo === currentTarget); no painel ou no conteúdo não fecha", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    const wrap = dlgEl().firstElementChild as HTMLElement;
    fireEvent.click(screen.getByText("Título"));
    fireEvent.click(wrap.firstElementChild!); // painel
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(wrap);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("clique no próprio <dialog> (fora do wrapper) NÃO fecha — só o wrapper trata o clique", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    fireEvent.click(dlgEl());
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("QUIRK: com onOpenChange estável, o `close` nativo NÃO chega ao chamador — o listener só é ligado se a identidade do callback mudar depois da montagem (o effect roda antes do portal existir)", async () => {
    const onOpenChange = vi.fn();
    render(<Basic onOpenChange={onOpenChange} />);
    await flushRaf();
    act(() => { dlgEl().dispatchEvent(new Event("close")); });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("com callback novo depois da montagem (ex.: arrow inline em re-render), o `close` nativo chama onOpenChange(false) sem gate", async () => {
    const spy = vi.fn();
    const { rerender } = render(<Basic onOpenChange={(o) => spy(o)} />);
    await flushRaf();
    rerender(<Basic onOpenChange={(o) => spy(o)} />);
    act(() => { dlgEl().dispatchEvent(new Event("close")); });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(false);
  });

  it("QUIRK: controlado open→false chama close(); com callback instável o `close` nativo ecoa onOpenChange(false); com estável não há eco", async () => {
    const stable = vi.fn();
    const r1 = render(<Basic open onOpenChange={stable} />);
    await flushRaf();
    r1.rerender(<Basic open={false} onOpenChange={stable} />);
    await flushRaf();
    expect(dlgEl().hasAttribute("open")).toBe(false);
    expect(stable).not.toHaveBeenCalled();
    cleanup();
    const spy = vi.fn();
    const r2 = render(<Basic open onOpenChange={(o) => spy(o)} />);
    await flushRaf();
    r2.rerender(<Basic open={false} onOpenChange={(o) => spy(o)} />);
    await flushRaf();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(false);
  });

  it("não controlado: defaultOpen abre, X fecha e avisa onOpenChange; o <dialog> fica no DOM sem `open`", async () => {
    const onOpenChange = vi.fn();
    render(
      <Sheet defaultOpen onOpenChange={onOpenChange}>
        <SheetContent><SheetClose /></SheetContent>
      </Sheet>,
    );
    await flushRaf();
    expect(dlgEl().open).toBe(true);
    fireEvent.click(screen.getByLabelText("Fechar"));
    await flushRaf();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(dlgEl().hasAttribute("open")).toBe(false);
  });

  it("filhos fora de <Sheet> lançam erro", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<SheetContent>x</SheetContent>)).toThrow("SheetContent must be used within <Sheet>");
    expect(() => render(<SheetTrigger />)).toThrow("SheetTrigger must be used within <Sheet>");
    expect(() => render(<SheetClose />)).toThrow("SheetClose must be used within <Sheet>");
    spy.mockRestore();
  });
});

describe("Sheet (clássica) — portal e foco", () => {
  it("publica o <dialog> no ModalPortalContext", async () => {
    let seen: HTMLElement | null = null;
    function Probe() {
      seen = useModalPortalContainer();
      return null;
    }
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent><Probe /></SheetContent>
      </Sheet>,
    );
    await flushRaf();
    expect(seen).toBe(dlgEl());
  });

  it("ref do SheetContent recebe o <dialog>", async () => {
    const ref = React.createRef<HTMLDialogElement>();
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent ref={ref}>x</SheetContent>
      </Sheet>,
    );
    await flushRaf();
    expect(ref.current).toBe(dlgEl());
  });

  it("foco: autoFocus do filho funciona; trap e restauração de foco são nativos do <dialog> — jsdom não reproduz", async () => {
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent><input aria-label="a" autoFocus /></SheetContent>
      </Sheet>,
    );
    await flushRaf();
    expect(document.activeElement).toBe(screen.getByLabelText("a"));
  });
});
