/** @vitest-environment jsdom */
/**
 * useConfirm (confirm-dialog.tsx) — interface CLÁSSICA (useUiD4Active = false).
 * Fixa HTML/classes do diálogo e o contrato: Promise<boolean>, action/pendingLabel/erro.
 * Limites do jsdom anotados no polyfill abaixo (sem top-layer/foco automático).
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import { useConfirm, type ConfirmOptions } from "./confirm-dialog";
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

type Api = ReturnType<typeof useConfirm>;
let api: Api;
function Harness() {
  const v = useConfirm();
  React.useEffect(() => { api = v; });
  return <div id="host">{v.dialog}</div>;
}
/** Abre o confirm e devolve a promise + um espião do desfecho. */
async function ask(opts: ConfirmOptions) {
  render(<Harness />);
  const settled = vi.fn();
  let p!: Promise<boolean>;
  act(() => { p = api.confirm(opts); });
  void p.then(settled);
  await flushRaf();
  return { p, settled };
}
const tick = () => act(async () => { await Promise.resolve(); });
const btn = (t: string) => screen.getByText(t) as HTMLButtonElement;

describe("useConfirm (clássica) — HTML e classes", () => {
  it("fechado: o dialog não renderiza nada; confirm() é estável entre renders", () => {
    const { container } = render(<Harness />);
    expect(container.innerHTML).toBe('<div id="host"></div>');
    const first = api.confirm;
    act(() => { /* re-render */ });
    expect(api.confirm).toBe(first);
  });

  it("aberto: título, descrição, Cancelar e Confirmar (default)", async () => {
    await ask({ title: "Excluir contato?", description: "Isso é permanente." });
    expect(dlgEl().parentElement).toBe(document.body); // portal
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog data-d4-part="dlg" class="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4" open="">
        <div role="document" data-d4-part="dlg-panel" class="relative z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-sm">
          <div class="grid min-h-0 flex-1 gap-4 overflow-y-auto overflow-x-hidden p-6">
            <div data-d4-part="dlg-head" class="flex flex-col gap-2 text-center sm:text-left">
              <h2 data-d4-part="dlg-title" class="font-display text-lg font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                Excluir contato?
              </h2>
              <p data-d4-part="dlg-desc" class="text-sm text-[var(--text-muted)]">
                Isso é permanente.
              </p>
            </div>
            <div data-d4-part="dlg-foot" class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button class="inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] h-9 py-2 rounded-full border border-border bg-card px-4 text-foreground shadow-none hover:bg-secondary" type="button">
                Cancelar
              </button>
              <button class="inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] bg-primary text-primary-foreground hover:bg-primary-dark h-9 px-5 py-2 rounded-full" type="button">
                Confirmar
              </button>
            </div>
          </div>
        </div>
      </dialog>"
    `);
  });

  it("sem description: o <p> não existe; rótulos custom; destrutivo muda a variante do botão", async () => {
    await ask({ title: "T", confirmLabel: "Apagar", cancelLabel: "Voltar", destructive: true });
    expect(dlgEl().querySelector('[data-d4-part="dlg-desc"]')).toBeNull();
    expect(btn("Voltar").className).toMatchInlineSnapshot(`"inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] h-9 py-2 rounded-full border border-border bg-card px-4 text-foreground shadow-none hover:bg-secondary"`);
    expect(btn("Apagar").className).toMatchInlineSnapshot(`"inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] bg-destructive text-destructive-foreground shadow-[0_4px_14px_rgba(239,68,68,0.30)] hover:bg-destructive/90 hover:-translate-y-px h-9 px-5 py-2 rounded-full"`);
  });

  it("não destrutivo: variante padrão", async () => {
    await ask({ title: "T" });
    expect(btn("Confirmar").className).toMatchInlineSnapshot(`"inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98] bg-primary text-primary-foreground hover:bg-primary-dark h-9 px-5 py-2 rounded-full"`);
  });

  it("description aceita ReactNode", async () => {
    await ask({ title: "T", description: <b>negrito</b> });
    expect(dlgEl().querySelector("p b")!.textContent).toBe("negrito");
  });
});

describe("useConfirm (clássica) — resolução da Promise", () => {
  it("Confirmar sem action: resolve true e fecha", async () => {
    const { settled } = await ask({ title: "T" });
    fireEvent.click(btn("Confirmar"));
    await tick();
    expect(settled).toHaveBeenCalledWith(true);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("Cancelar: resolve false e fecha (não precisa do primeiro pointerdown)", async () => {
    const { settled } = await ask({ title: "T" });
    fireEvent.click(btn("Cancelar"));
    await tick();
    expect(settled).toHaveBeenCalledWith(false);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("Esc: ignorado antes do primeiro pointerdown; depois resolve false", async () => {
    const { settled } = await ask({ title: "T" });
    cancel();
    await tick();
    expect(settled).not.toHaveBeenCalled();
    unlock();
    cancel();
    await tick();
    expect(settled).toHaveBeenCalledWith(false);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("clique fora (backdrop): mesma regra do Esc", async () => {
    const { settled } = await ask({ title: "T" });
    fireEvent.click(dlgEl());
    await tick();
    expect(settled).not.toHaveBeenCalled();
    unlock();
    fireEvent.click(dlgEl());
    await tick();
    expect(settled).toHaveBeenCalledWith(false);
  });

  it("não há X no confirm", async () => {
    await ask({ title: "T" });
    expect(screen.queryByLabelText("Fechar")).toBeNull();
  });

  it("esquisitice: um segundo confirm() com o primeiro aberto substitui o estado e a 1ª Promise nunca resolve", async () => {
    render(<Harness />);
    const first = vi.fn();
    const second = vi.fn();
    act(() => { void api.confirm({ title: "Primeiro" }).then(first); });
    act(() => { void api.confirm({ title: "Segundo" }).then(second); });
    await flushRaf();
    expect(screen.getByText("Segundo")).toBeTruthy();
    fireEvent.click(btn("Confirmar"));
    await tick();
    expect(second).toHaveBeenCalledWith(true);
    expect(first).not.toHaveBeenCalled();
  });

  it("reabrir depois de fechar mostra os textos novos (e pending volta a false)", async () => {
    const { settled } = await ask({ title: "A", confirmLabel: "Sim" });
    fireEvent.click(btn("Sim"));
    await tick();
    expect(settled).toHaveBeenCalledWith(true);
    act(() => { void api.confirm({ title: "B" }); });
    await flushRaf();
    expect(screen.getByText("B")).toBeTruthy();
    expect(btn("Confirmar").disabled).toBe(false);
  });
});

describe("useConfirm (clássica) — action / pendingLabel / erro", () => {
  const deferred = () => {
    let resolve!: () => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  };

  it("com action: o dialog fica aberto, botões disabled e rótulo 'Aguarde…'; ao resolver → true e fecha", async () => {
    const d = deferred();
    const action = vi.fn(() => d.promise);
    const { settled } = await ask({ title: "T", action });
    fireEvent.click(btn("Confirmar"));
    await tick();
    expect(action).toHaveBeenCalledTimes(1);
    expect(document.querySelector("dialog")).not.toBeNull();
    expect(btn("Aguarde…").disabled).toBe(true);
    expect(btn("Cancelar").disabled).toBe(true);
    expect(settled).not.toHaveBeenCalled();
    await act(async () => { d.resolve(); await d.promise; });
    expect(settled).toHaveBeenCalledWith(true);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("pendingLabel customizado aparece no botão de confirmação enquanto pendente", async () => {
    const d = deferred();
    await ask({ title: "T", confirmLabel: "Excluir", pendingLabel: "Excluindo…", action: () => d.promise });
    fireEvent.click(btn("Excluir"));
    await tick();
    expect(btn("Excluindo…").disabled).toBe(true);
    expect(screen.queryByText("Excluir")).toBeNull();
    await act(async () => { d.resolve(); await d.promise; });
  });

  it("pendente: Cancelar desabilitado, Esc/fora ignorados (mesmo desbloqueado) e novo clique em Confirmar não repete a action", async () => {
    const d = deferred();
    const action = vi.fn(() => d.promise);
    const { settled } = await ask({ title: "T", action });
    unlock();
    fireEvent.click(btn("Confirmar"));
    await tick();
    fireEvent.click(btn("Cancelar"));
    cancel();
    fireEvent.click(dlgEl());
    fireEvent.click(btn("Aguarde…"));
    await tick();
    expect(action).toHaveBeenCalledTimes(1);
    expect(settled).not.toHaveBeenCalled();
    expect(document.querySelector("dialog")).not.toBeNull();
    await act(async () => { d.resolve(); await d.promise; });
    expect(settled).toHaveBeenCalledWith(true);
  });

  it("erro na action: engolido (sem unhandled), o dialog segue aberto, botões reabilitados, Promise sem desfecho; dá para tentar de novo", async () => {
    const d1 = deferred();
    const action = vi.fn().mockReturnValueOnce(d1.promise).mockResolvedValueOnce(undefined);
    const { settled } = await ask({ title: "T", action });
    fireEvent.click(btn("Confirmar"));
    await tick();
    await act(async () => { d1.reject(new Error("falhou")); await d1.promise.catch(() => {}); });
    expect(document.querySelector("dialog")).not.toBeNull();
    expect(btn("Confirmar").disabled).toBe(false);
    expect(btn("Cancelar").disabled).toBe(false);
    expect(settled).not.toHaveBeenCalled();
    fireEvent.click(btn("Confirmar"));
    await tick();
    await tick();
    expect(action).toHaveBeenCalledTimes(2);
    expect(settled).toHaveBeenCalledWith(true);
  });

  it("erro na action e depois Cancelar: resolve false", async () => {
    const { settled } = await ask({ title: "T", action: () => Promise.reject(new Error("x")) });
    fireEvent.click(btn("Confirmar"));
    await tick();
    await tick();
    fireEvent.click(btn("Cancelar"));
    await tick();
    expect(settled).toHaveBeenCalledWith(false);
  });

  it("action síncrona (void) também passa por 'Aguarde…' e resolve true", async () => {
    const action = vi.fn();
    const { settled } = await ask({ title: "T", action });
    fireEvent.click(btn("Confirmar"));
    await tick();
    await tick();
    expect(action).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenCalledWith(true);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("action que lança de forma síncrona é tratada como erro (dialog fica aberto)", async () => {
    const { settled } = await ask({
      title: "T",
      action: () => { throw new Error("sync"); },
    });
    fireEvent.click(btn("Confirmar"));
    await tick();
    await tick();
    expect(document.querySelector("dialog")).not.toBeNull();
    expect(btn("Confirmar").disabled).toBe(false);
    expect(settled).not.toHaveBeenCalled();
  });
});
