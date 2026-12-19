/** @vitest-environment jsdom */
/**
 * AlertDialog — interface CLÁSSICA (useUiD4Active = false). Fixa o comportamento atual.
 * Limites do jsdom anotados no polyfill abaixo (sem top-layer/foco automático).
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./alert-dialog";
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

function Sample(p: {
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  onCancel?: () => void;
  onAction?: () => void;
  contentProps?: React.ComponentProps<typeof AlertDialogContent>;
  actionProps?: React.ComponentProps<typeof AlertDialogAction>;
  cancelProps?: React.ComponentProps<typeof AlertDialogCancel>;
}) {
  return (
    <AlertDialog open={p.open ?? true} onOpenChange={p.onOpenChange ?? vi.fn()}>
      <AlertDialogContent {...p.contentProps}>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir?</AlertDialogTitle>
          <AlertDialogDescription>Não dá para desfazer.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={p.onCancel} {...p.cancelProps}>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={p.onAction} {...p.actionProps}>Excluir</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

describe("AlertDialog (clássica) — HTML e classes", () => {
  it("estrutura padrão (size sm) com cancelar e ação", async () => {
    render(<Sample />);
    await flushRaf();
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog data-d4-part="dlg" class="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4" open="">
        <div role="document" data-d4-part="dlg-panel" class="relative z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-sm">
          <div class="grid min-h-0 flex-1 gap-4 overflow-y-auto overflow-x-hidden p-6">
            <div data-d4-part="dlg-head" class="flex flex-col gap-2 text-center sm:text-left">
              <h2 data-d4-part="dlg-title" class="font-display text-lg font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                Excluir?
              </h2>
              <p data-d4-part="dlg-desc" class="text-sm text-[var(--text-muted)]">
                Não dá para desfazer.
              </p>
            </div>
            <div data-d4-part="dlg-foot" class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] border border-primary/60 bg-transparent text-primary hover:bg-primary/10 h-9 px-5 py-2" type="button">
                Cancelar
              </button>
              <button class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] bg-primary text-primary-foreground hover:bg-primary-dark h-9 px-5 py-2" type="button">
                Excluir
              </button>
            </div>
          </div>
        </div>
      </dialog>"
    `);
  });

  it("className vai para o painel (panelClassName) e size sobrescreve o sm", async () => {
    render(<Sample contentProps={{ className: "meu-painel max-w-md", size: "lg", children: null }} />);
    await flushRaf();
    // twMerge: max-w-md do chamador vence o preset de largura
    const panel = dlgEl().firstElementChild as HTMLElement;
    expect(panel.className).toMatchInlineSnapshot(`"relative z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 meu-painel max-w-md"`);
  });

  it("Cancel: type=button, variant outline; Action: type=button, variant padrão; classes do Button", async () => {
    render(<Sample />);
    await flushRaf();
    const cancel = screen.getByText("Cancelar") as HTMLButtonElement;
    const action = screen.getByText("Excluir") as HTMLButtonElement;
    expect([cancel.type, cancel.className]).toMatchInlineSnapshot(`
      [
        "button",
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] border border-primary/60 bg-transparent text-primary hover:bg-primary/10 h-9 px-5 py-2",
      ]
    `);
    expect([action.type, action.className]).toMatchInlineSnapshot(`
      [
        "button",
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] bg-primary text-primary-foreground hover:bg-primary-dark h-9 px-5 py-2",
      ]
    `);
  });

  it("Action aceita variant destructive e className", async () => {
    render(<Sample actionProps={{ variant: "destructive", className: "rounded-full" }} />);
    await flushRaf();
    expect((screen.getByText("Excluir") as HTMLButtonElement).className).toMatchInlineSnapshot(`"inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] bg-destructive text-destructive-foreground shadow-[0_4px_14px_rgba(239,68,68,0.30)] hover:bg-destructive/90 hover:-translate-y-px h-9 px-5 py-2 rounded-full"`);
  });

  it("fechado: nada no DOM", async () => {
    render(<Sample open={false} />);
    await flushRaf();
    expect(document.querySelector("dialog")).toBeNull();
  });
});

describe("AlertDialog (clássica) — comportamento", () => {
  it("Cancel e Action só chamam o onClick do chamador — NÃO fecham sozinhos nem chamam onOpenChange", async () => {
    const onOpenChange = vi.fn();
    const onCancel = vi.fn();
    const onAction = vi.fn();
    render(<Sample onOpenChange={onOpenChange} onCancel={onCancel} onAction={onAction} />);
    await flushRaf();
    unlock();
    fireEvent.click(screen.getByText("Cancelar"));
    fireEvent.click(screen.getByText("Excluir"));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(document.querySelector("dialog")).not.toBeNull();
  });

  it("botões desabilitados não disparam onClick", async () => {
    const onAction = vi.fn();
    render(<Sample onAction={onAction} actionProps={{ disabled: true }} />);
    await flushRaf();
    fireEvent.click(screen.getByText("Excluir"));
    expect(onAction).not.toHaveBeenCalled();
    expect((screen.getByText("Excluir") as HTMLButtonElement).disabled).toBe(true);
  });

  it("Esc e clique fora: bloqueados no primeiro (sem pointerdown), liberados depois", async () => {
    const onOpenChange = vi.fn();
    render(<Sample onOpenChange={onOpenChange} />);
    await flushRaf();
    cancel();
    fireEvent.click(dlgEl());
    expect(onOpenChange).not.toHaveBeenCalled();
    unlock();
    cancel();
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    fireEvent.click(dlgEl());
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("não há X (AlertDialog não monta DialogClose)", async () => {
    render(<Sample />);
    await flushRaf();
    expect(screen.queryByLabelText("Fechar")).toBeNull();
  });

  it("sem aria-labelledby automático na clássica", async () => {
    render(<Sample />);
    await flushRaf();
    expect(dlgEl().hasAttribute("aria-labelledby")).toBe(false);
  });
});
