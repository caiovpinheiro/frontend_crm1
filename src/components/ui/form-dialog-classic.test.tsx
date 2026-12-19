/** @vitest-environment jsdom */
/**
 * FormDialog — interface CLÁSSICA (useUiD4Active = false). Fixa o comportamento atual.
 * Limites do jsdom anotados no polyfill abaixo (sem top-layer/foco automático).
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import {
  FormDialog,
  FormDialogGlyphPlus,
  FormDialogIcon,
  formControlClass,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "./form-dialog";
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

const base = (over: Partial<React.ComponentProps<typeof FormDialog>> = {}) => (
  <FormDialog open onOpenChange={vi.fn()} title="Novo contato" {...over}>
    <span>corpo</span>
  </FormDialog>
);

describe("FormDialog (clássica) — HTML e classes", () => {
  it("completo: ícone, título, descrição, acessório, X, corpo e rodapé", async () => {
    render(
      base({
        description: "Cadastre um contato",
        icon: <FormDialogIcon><b>i</b></FormDialogIcon>,
        headerAccessory: <button>tour</button>,
        footer: <button>Salvar</button>,
      }),
    );
    await flushRaf();
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog data-d4-part="dlg" class="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4" open="">
        <div role="document" data-d4-part="dlg-panel" class="z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-lg relative">
          <div class="min-h-0 flex-1 flex flex-col gap-0 overflow-hidden p-0">
            <div data-d4-part="dlg-head" class="flex flex-col gap-2 sm:text-left shrink-0 px-6 pb-1 pt-5 text-left">
              <div class="flex items-start gap-3 pe-8">
                <span class="mt-0.5 flex shrink-0 items-center justify-center">
                  <span data-d4-part="dlg-ic" class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <b>
                      i
                    </b>
                  </span>
                </span>
                <div class="min-w-0">
                  <h2 data-d4-part="dlg-title" class="font-display text-lg font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                    Novo contato
                  </h2>
                  <p data-d4-part="dlg-desc" class="mt-0.5 text-sm text-muted-foreground">
                    Cadastre um contato
                  </p>
                </div>
              </div>
            </div>
            <div class="absolute end-[2.75rem] top-3.5 z-10">
              <button>
                tour
              </button>
            </div>
            <button type="button" data-d4-part="dlg-close" class="absolute end-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none" aria-label="Fechar">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-x size-4">
                <path d="M18 6l-12 12"/>
                <path d="M6 6l12 12"/>
              </svg>
            </button>
            <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-6 py-5">
              <span>
                corpo
              </span>
            </div>
            <div data-d4-part="dlg-foot" class="flex flex-col-reverse gap-2 z-20 shrink-0 border-t border-border bg-card px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
              <button>
                Salvar
              </button>
            </div>
          </div>
        </div>
      </dialog>"
    `);
  });

  it("mínimo: sem descrição, ícone, acessório nem rodapé (nada deles no DOM)", async () => {
    render(base());
    await flushRaf();
    expect(html(dlgEl())).toMatchInlineSnapshot(`
      "<dialog data-d4-part="dlg" class="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4" open="">
        <div role="document" data-d4-part="dlg-panel" class="z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-lg relative">
          <div class="min-h-0 flex-1 flex flex-col gap-0 overflow-hidden p-0">
            <div data-d4-part="dlg-head" class="flex flex-col gap-2 sm:text-left shrink-0 px-6 pb-1 pt-5 text-left">
              <div class="flex items-start gap-3 pe-8">
                <div class="min-w-0">
                  <h2 data-d4-part="dlg-title" class="font-display text-lg font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                    Novo contato
                  </h2>
                </div>
              </div>
            </div>
            <button type="button" data-d4-part="dlg-close" class="absolute end-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none" aria-label="Fechar">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tabler-icon tabler-icon-x size-4">
                <path d="M18 6l-12 12"/>
                <path d="M6 6l12 12"/>
              </svg>
            </button>
            <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-6 py-5">
              <span>
                corpo
              </span>
            </div>
          </div>
        </div>
      </dialog>"
    `);
    expect(dlgEl().querySelector('[data-d4-part="dlg-foot"]')).toBeNull();
    expect(dlgEl().querySelector('[data-d4-part="dlg-desc"]')).toBeNull();
  });

  it("mobileFullScreen: classes max-lg no <dialog> e no painel", async () => {
    render(base({ mobileFullScreen: true, className: "meu-painel", bodyClassName: "meu-corpo" }));
    await flushRaf();
    expect(dlgEl().className).toMatchInlineSnapshot(`"fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/30 backdrop:backdrop-blur-md open:flex open:items-center open:justify-center open:p-4 max-lg:open:p-0"`);
    const panel = dlgEl().firstElementChild as HTMLElement;
    expect(panel.className).toMatchInlineSnapshot(`"z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200 max-w-lg relative max-lg:h-[100dvh] max-lg:max-h-[100dvh] max-lg:rounded-none meu-painel"`);
    expect(panel.querySelector("div.min-h-0")!.className).toMatchInlineSnapshot(`"min-h-0 flex-1 flex flex-col gap-0 overflow-hidden p-0"`);
  });

  it.each([["sm", "max-w-sm"], ["md", "max-w-lg"], ["lg", "max-w-2xl"], ["xl", "max-w-4xl"], ["2xl", "max-w-6xl"]] as const)(
    "size %s → %s (default md)",
    async (size, cls) => {
      render(base({ size }));
      await flushRaf();
      expect((dlgEl().firstElementChild as HTMLElement).className).toContain(cls);
    },
  );

  it("size omitido usa md", async () => {
    render(base());
    await flushRaf();
    expect((dlgEl().firstElementChild as HTMLElement).className).toContain("max-w-lg");
  });

  it("constantes de classe exportadas", () => {
    expect({ formLabelClass, formControlClass, formDialogCancelClass, formDialogPrimaryClass }).toMatchInlineSnapshot(`
      {
        "formControlClass": "h-11 w-full rounded-xl border border-border bg-card px-3.5",
        "formDialogCancelClass": "rounded-full border border-border bg-card px-4 text-foreground shadow-none hover:bg-secondary",
        "formDialogPrimaryClass": "rounded-full bg-primary px-4 text-primary-foreground shadow-none hover:bg-primary/90 hover:translate-y-0",
        "formLabelClass": "d4-flabel mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground",
      }
    `);
  });

  it("FormDialogIcon e FormDialogGlyphPlus", () => {
    const { container } = render(
      <>
        <FormDialogIcon>i</FormDialogIcon>
        <FormDialogGlyphPlus>g</FormDialogGlyphPlus>
      </>,
    );
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <span data-d4-part="dlg-ic" class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          i
        </span>
        <span class="relative inline-flex size-4 items-center justify-center">
          g
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus absolute -right-1.5 -top-0.5 size-2.5" aria-hidden="true">
            <path d="M5 12h14"/>
            <path d="M12 5v14"/>
          </svg>
        </span>
      </div>"
    `);
  });

  it("fechado: nada no DOM", async () => {
    render(base({ open: false }));
    await flushRaf();
    expect(document.querySelector("dialog")).toBeNull();
  });
});

describe("FormDialog (clássica) — fechar e busy", () => {
  it("X: primeiro clique (antes do desbloqueio) não fecha; depois chama onOpenChange(false)", async () => {
    const onOpenChange = vi.fn();
    render(base({ onOpenChange }));
    await flushRaf();
    fireEvent.click(screen.getByLabelText("Fechar"));
    expect(onOpenChange).not.toHaveBeenCalled();
    unlock();
    fireEvent.click(screen.getByLabelText("Fechar"));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("Esc (cancel): ignorado antes do desbloqueio; fecha depois", async () => {
    const onOpenChange = vi.fn();
    render(base({ onOpenChange }));
    await flushRaf();
    cancel();
    expect(onOpenChange).not.toHaveBeenCalled();
    unlock();
    cancel();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("fora (clique no <dialog>): respeita o gate; clique no corpo/painel não fecha", async () => {
    const onOpenChange = vi.fn();
    render(base({ onOpenChange }));
    await flushRaf();
    fireEvent.click(dlgEl());
    expect(onOpenChange).not.toHaveBeenCalled();
    unlock();
    fireEvent.click(screen.getByText("corpo"));
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(dlgEl());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("busy: X fica disabled com pointer-events-none/opacity-40; X, Esc e fora são ignorados mesmo desbloqueado", async () => {
    const onOpenChange = vi.fn();
    render(base({ onOpenChange, busy: true }));
    await flushRaf();
    const x = screen.getByLabelText("Fechar") as HTMLButtonElement;
    expect(x.disabled).toBe(true);
    expect(x.className).toContain("pointer-events-none opacity-40");
    unlock();
    fireEvent.click(x);
    cancel();
    fireEvent.click(dlgEl());
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("busy: nunca bloqueia abrir (só o `false`)", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(base({ onOpenChange, busy: true }));
    await flushRaf();
    rerender(base({ onOpenChange, busy: false }));
    unlock();
    cancel();
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect((screen.getByLabelText("Fechar") as HTMLButtonElement).disabled).toBe(false);
  });

  it("evento nativo `close` (desbloqueado) com busy=true também não chega ao chamador", async () => {
    const onOpenChange = vi.fn();
    render(base({ onOpenChange, busy: true }));
    await flushRaf();
    unlock();
    act(() => { dlgEl().dispatchEvent(new Event("close")); });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("botões do rodapé e acessório do header são do chamador (não fecham o modal)", async () => {
    const onOpenChange = vi.fn();
    const onSave = vi.fn();
    render(base({ onOpenChange, footer: <button onClick={onSave}>Salvar</button> }));
    await flushRaf();
    unlock();
    fireEvent.click(screen.getByText("Salvar"));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("title/description aceitam ReactNode; aria-labelledby NÃO é ligado na clássica", async () => {
    render(base({ title: <em>T</em>, description: <u>D</u> }));
    await flushRaf();
    expect(dlgEl().hasAttribute("aria-labelledby")).toBe(false);
    expect(dlgEl().querySelector("h2 em")!.textContent).toBe("T");
    expect(dlgEl().querySelector("p[data-d4-part='dlg-desc'] u")!.textContent).toBe("D");
  });
});
