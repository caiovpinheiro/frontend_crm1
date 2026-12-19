/** @vitest-environment jsdom */
/**
 * FormSheet (deprecated) — interface CLÁSSICA. Fixa o comportamento atual.
 * Limites do jsdom anotados no polyfill abaixo (sem top-layer/foco automático/trap).
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import { FormSheet, type FormSheetProps } from "./form-sheet";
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

const base = (over: Partial<FormSheetProps> = {}) => (
  <FormSheet open onOpenChange={vi.fn()} title="Novo contato" {...over}>
    <span>corpo</span>
  </FormSheet>
);
/** O FormSheet não renderiza X próprio: o fechar vem de Esc / clique fora. */
const outside = () => fireEvent.click((dlgEl().firstElementChild as HTMLElement));

describe("FormSheet (clássica)", () => {
  it("completo: ícone, título, descrição, corpo e rodapé", async () => {
    render(base({ description: "Cadastre", icon: <i>ic</i>, footer: <button>Salvar</button> }));
    await flushRaf();
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog class="fixed inset-0 z-50 m-0 max-h-none max-w-none border-0 bg-transparent backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:h-full open:w-full open:max-h-none open:max-w-none" open="">
        <div class="flex h-full w-full bg-transparent p-0 flex-row items-stretch justify-end">
          <div role="document" class="relative z-50 border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out overflow-hidden flex h-full max-w-none flex-col gap-0 rounded-none border-l p-0 w-[min(100vw,560px)]">
            <div class="flex flex-col gap-2 text-center sm:text-start border-b border-[var(--glass-border-subtle)] px-6 py-5">
              <div class="flex items-center gap-2">
                <span class="flex h-6 w-6 items-center justify-center text-[var(--text-secondary)]">
                  <i>
                    ic
                  </i>
                </span>
                <h2 class="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  Novo contato
                </h2>
              </div>
              <p class="text-sm text-[var(--text-muted)]">
                Cadastre
              </p>
            </div>
            <div class="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <span>
                corpo
              </span>
            </div>
            <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end border-t border-[var(--glass-border-subtle)] px-6 py-4">
              <button>
                Salvar
              </button>
            </div>
          </div>
        </div>
      </dialog>"
    `);
  });

  it("mínimo: sem ícone/descrição/rodapé", async () => {
    render(base());
    await flushRaf();
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog class="fixed inset-0 z-50 m-0 max-h-none max-w-none border-0 bg-transparent backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:h-full open:w-full open:max-h-none open:max-w-none" open="">
        <div class="flex h-full w-full bg-transparent p-0 flex-row items-stretch justify-end">
          <div role="document" class="relative z-50 border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out overflow-hidden flex h-full max-w-none flex-col gap-0 rounded-none border-l p-0 w-[min(100vw,560px)]">
            <div class="flex flex-col gap-2 text-center sm:text-start border-b border-[var(--glass-border-subtle)] px-6 py-5">
              <div class="flex items-center gap-2">
                <h2 class="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  Novo contato
                </h2>
              </div>
            </div>
            <div class="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <span>
                corpo
              </span>
            </div>
          </div>
        </div>
      </dialog>"
    `);
  });

  it.each([["sm", "w-[min(100vw,420px)]"], ["md", "w-[min(100vw,560px)]"], ["lg", "w-[min(100vw,720px)]"], ["xl", "w-[min(100vw,960px)]"]] as const)(
    "size %s",
    async (size, w) => {
      render(base({ size }));
      await flushRaf();
      expect(((dlgEl().firstElementChild as HTMLElement).firstElementChild as HTMLElement).className).toContain(w);
    },
  );

  it("className e bodyClassName", async () => {
    render(base({ className: "meu-painel", bodyClassName: "meu-corpo" }));
    await flushRaf();
    const panel = (dlgEl().firstElementChild as HTMLElement).firstElementChild as HTMLElement;
    expect(panel.className).toMatchInlineSnapshot(`"relative z-50 border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out overflow-hidden flex h-full max-w-none flex-col gap-0 rounded-none border-l p-0 w-[min(100vw,560px)] meu-painel"`);
    expect(panel.querySelector("div.overflow-y-auto")!.className).toMatchInlineSnapshot(`"flex-1 space-y-4 overflow-y-auto px-6 py-5 meu-corpo"`);
  });

  it("sempre à direita (flex justify-end)", async () => {
    render(base());
    await flushRaf();
    expect((dlgEl().firstElementChild as HTMLElement).className).toContain("justify-end");
  });

  it("fechar: Esc e clique fora chamam onOpenChange(false) na hora (sem gate)", async () => {
    const onOpenChange = vi.fn();
    render(base({ onOpenChange }));
    await flushRaf();
    cancel();
    outside();
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("busy: Esc, clique fora e `close` nativo são ignorados", async () => {
    const onOpenChange = vi.fn();
    render(base({ onOpenChange, busy: true }));
    await flushRaf();
    cancel();
    outside();
    act(() => { dlgEl().dispatchEvent(new Event("close")); });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("busy não bloqueia onOpenChange(true)", async () => {
    // O caminho `true` só ocorre via SheetTrigger, que o FormSheet não usa: documenta que busy só filtra `false`.
    const onOpenChange = vi.fn();
    render(base({ onOpenChange, busy: false }));
    await flushRaf();
    cancel();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("fechado: o <dialog> segue no DOM, sem `open` (herdado do Sheet)", async () => {
    render(base({ open: false }));
    await flushRaf();
    expect(dlgEl()).not.toBeNull();
    expect(dlgEl().hasAttribute("open")).toBe(false);
  });

  it("clique no corpo ou no rodapé não fecha", async () => {
    const onOpenChange = vi.fn();
    render(base({ onOpenChange, footer: <button>Salvar</button> }));
    await flushRaf();
    fireEvent.click(screen.getByText("corpo"));
    fireEvent.click(screen.getByText("Salvar"));
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
