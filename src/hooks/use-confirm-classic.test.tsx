/** @vitest-environment jsdom */
/**
 * ConfirmProvider/useConfirm (hooks/use-confirm.tsx) — interface CLÁSSICA (useUiD4Active = false).
 * Fixa HTML/classes e o contrato (sem action/pendingLabel: só Promise<boolean>).
 * Limites do jsdom anotados no polyfill abaixo (sem top-layer/foco automático).
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import { ConfirmProvider, useConfirm } from "./use-confirm";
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

let confirm!: ReturnType<typeof useConfirm>;
function Grab() {
  const v = useConfirm();
  React.useEffect(() => { confirm = v; });
  return null;
}
function setup() {
  render(
    <ConfirmProvider>
      <Grab />
    </ConfirmProvider>,
  );
}
async function ask(opts: Parameters<typeof confirm>[0]) {
  const settled = vi.fn();
  act(() => { void confirm(opts).then(settled); });
  await flushRaf();
  return settled;
}
const tick = () => act(async () => { await Promise.resolve(); });
const btn = (t: string) => screen.getByText(t) as HTMLButtonElement;

describe("ConfirmProvider/useConfirm (clássica)", () => {
  it("useConfirm fora do Provider lança", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Grab />)).toThrow("useConfirm must be used within ConfirmProvider");
    spy.mockRestore();
  });

  it("fechado: não renderiza <dialog>; os filhos aparecem normalmente", () => {
    const { container } = render(<ConfirmProvider><p>filho</p></ConfirmProvider>);
    expect(container.innerHTML).toBe("<p>filho</p>");
  });

  it("aberto: HTML completo (título padrão 'Confirmação' quando ausente)", async () => {
    setup();
    await ask({ description: "Tem certeza?" });
    expect(dlgEl().parentElement).toBe(document.body);
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog data-d4-part="dlg" class="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4" open="">
        <div role="document" data-d4-part="dlg-panel" class="relative z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-sm">
          <div class="grid min-h-0 flex-1 gap-4 overflow-y-auto overflow-x-hidden p-6">
            <div data-d4-part="dlg-head" class="flex flex-col gap-2 text-center sm:text-left">
              <h2 data-d4-part="dlg-title" class="font-display text-lg font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                Confirmação
              </h2>
              <p data-d4-part="dlg-desc" class="text-sm text-[var(--text-muted)]">
                Tem certeza?
              </p>
            </div>
            <div data-d4-part="dlg-foot" class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] border border-primary/60 bg-transparent text-primary hover:bg-primary/10 h-9 px-5 py-2" type="button">
                Cancelar
              </button>
              <button class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] bg-primary text-primary-foreground hover:bg-primary-dark h-9 px-5 py-2" type="button">
                Confirmar
              </button>
            </div>
          </div>
        </div>
      </dialog>"
    `);
  });

  it("título, rótulos custom e variantes (variant e alias destructive)", async () => {
    setup();
    await ask({ title: "Excluir", description: "d", confirmLabel: "Apagar", cancelLabel: "Voltar", variant: "destructive" });
    expect(screen.getByText("Excluir")).toBeTruthy();
    expect([btn("Voltar").className, btn("Apagar").className]).toMatchInlineSnapshot(`
      [
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] border border-primary/60 bg-transparent text-primary hover:bg-primary/10 h-9 px-5 py-2",
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] bg-destructive text-destructive-foreground shadow-[0_4px_14px_rgba(239,68,68,0.30)] hover:bg-destructive/90 hover:-translate-y-px h-9 px-5 py-2",
      ]
    `);
  });

  it("alias destructive = variant destructive; sem nenhum dos dois = padrão", async () => {
    setup();
    await ask({ description: "d", destructive: true });
    const destructive = btn("Confirmar").className;
    fireEvent.click(btn("Cancelar"));
    await tick();
    await ask({ description: "d" });
    const normal = btn("Confirmar").className;
    expect(destructive).not.toBe(normal);
    expect(destructive).toContain("destructive");
  });

  it("description vazia ainda renderiza o <p> (diferente do confirm-dialog)", async () => {
    setup();
    await ask({ description: "" });
    expect(dlgEl().querySelector('[data-d4-part="dlg-desc"]')).not.toBeNull();
  });

  it("Confirmar → true; Cancelar → false; ambos fecham", async () => {
    setup();
    let s = await ask({ description: "d" });
    fireEvent.click(btn("Confirmar"));
    await tick();
    expect(s).toHaveBeenCalledWith(true);
    expect(document.querySelector("dialog")).toBeNull();
    s = await ask({ description: "d" });
    fireEvent.click(btn("Cancelar"));
    await tick();
    expect(s).toHaveBeenCalledWith(false);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("Esc/fora: bloqueados até o primeiro pointerdown; depois resolvem false", async () => {
    setup();
    const s = await ask({ description: "d" });
    cancel();
    fireEvent.click(dlgEl());
    await tick();
    expect(s).not.toHaveBeenCalled();
    unlock();
    cancel();
    await tick();
    expect(s).toHaveBeenCalledWith(false);
  });

  it("esquisitice: segundo confirm() com o primeiro aberto sobrescreve resolveRef — a 1ª Promise nunca resolve", async () => {
    setup();
    const first = vi.fn();
    const second = vi.fn();
    act(() => { void confirm({ title: "A", description: "1" }).then(first); });
    act(() => { void confirm({ title: "B", description: "2" }).then(second); });
    await flushRaf();
    fireEvent.click(btn("Confirmar"));
    await tick();
    expect(second).toHaveBeenCalledWith(true);
    expect(first).not.toHaveBeenCalled();
  });

  it("não há X nem estado pendente: Confirmar não fica desabilitado", async () => {
    setup();
    await ask({ description: "d" });
    expect(screen.queryByLabelText("Fechar")).toBeNull();
    expect(btn("Confirmar").disabled).toBe(false);
  });
});
