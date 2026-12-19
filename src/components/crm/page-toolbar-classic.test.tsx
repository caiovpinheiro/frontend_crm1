/** @vitest-environment jsdom */
/**
 * PageActionsMenu (page-toolbar.tsx) — interface CLÁSSICA (não consulta useUiD4Active hoje).
 * Só o PageActionsMenu e suas constantes. Limites do jsdom: sem layout real (getBoundingClientRect
 * é mockado), sem :hover/:focus de CSS, Enter/Espaço em <button> não geram `click` sozinhos.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));
vi.mock("next/link", () => ({ default: (p: React.ComponentProps<"a">) => <a {...p} /> }));

import { TooltipProvider } from "./tooltip-glass";
import {
  PageActionsMenu,
  pageActionsMenuItemClass,
  pageActionsMenuPanelClass,
  pageActionsMenuTriggerClass,
  type PageActionsMenuItem,
} from "./page-toolbar";

/** HTML serializado (uma tag por linha, atributos na ordem do DOM). */
function html(node: Node, d = 0): string {
  const pad = "  ".repeat(d);
  if (node.nodeType === 3) return node.textContent!.trim() ? pad + node.textContent!.trim() : "";
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  const attrs = [...el.attributes].map((a) => ` ${a.name}="${a.value}"`).join("");
  const kids = [...el.childNodes].map((c) => html(c, d + 1)).filter(Boolean);
  const tag = el.tagName.toLowerCase();
  return kids.length ? `${pad}<${tag}${attrs}>\n${kids.join("\n")}\n${pad}</${tag}>` : `${pad}<${tag}${attrs}/>`;
}

let rect = { top: 40, bottom: 88, left: 900, right: 948, width: 48, height: 48 };
beforeEach(() => {
  document.body.innerHTML = "";
  rect = { top: 40, bottom: 88, left: 900, right: 948, width: 48, height: 48 };
  // jsdom: clientWidth é sempre 0 (sem layout); o componente usa documentElement.clientWidth como borda visível.
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  // Radix (tooltip) precisa de ResizeObserver; jsdom não tem.
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function () {
    return { ...rect, x: rect.left, y: rect.top, toJSON() {} } as DOMRect;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const IC = <i>ic</i>;
const items = (over: Partial<PageActionsMenuItem>[] = []): PageActionsMenuItem[] =>
  [
    { icon: IC, label: "Novo", onClick: vi.fn() },
    { icon: IC, label: "Importar", onClick: vi.fn(), divider: true },
    { icon: IC, label: "Exportar", onClick: vi.fn(), disabled: true },
  ].map((it, i) => ({ ...it, ...(over[i] ?? {}) }));
const menu = () => document.querySelector('[role="menu"]') as HTMLElement | null;
const trig = () => screen.getByRole("button", { name: "Ações" });
const open = () => act(() => { fireEvent.click(trig()); });

describe("PageActionsMenu (clássica) — HTML e classes", () => {
  it("constantes de classe exportadas", () => {
    expect({
      trigger: pageActionsMenuTriggerClass,
      panel: pageActionsMenuPanelClass,
      primary: pageActionsMenuItemClass({ primary: true }),
      active: pageActionsMenuItemClass({ active: true }),
      normal: pageActionsMenuItemClass(),
    }).toMatchInlineSnapshot(`
      {
        "active": "flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-semibold bg-[var(--brand-primary)]/8 text-[var(--brand-primary)] transition-colors hover:bg-[var(--color-primary-soft)] disabled:opacity-40",
        "normal": "flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] disabled:opacity-40",
        "panel": "fixed z-(--z-popover) w-[220px] overflow-hidden rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-modal,#fff)] py-1.5 shadow-[0_8px_28px_rgba(15,23,42,0.13)] backdrop-blur-md",
        "primary": "flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-bold text-[var(--brand-primary)] transition-colors hover:bg-[var(--brand-primary)]/8 disabled:opacity-40",
        "trigger": "flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90",
      }
    `);
  });

  it("2+ itens: hamburger fechado", () => {
    const { container } = render(<PageActionsMenu items={items()} className="meu" />);
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <div class="relative shrink-0 meu">
          <button type="button" aria-label="Ações" aria-expanded="false" class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-menu" aria-hidden="true">
              <path d="M4 5h16"/>
              <path d="M4 12h16"/>
              <path d="M4 19h16"/>
            </svg>
          </button>
        </div>
      </div>"
    `);
    expect(menu()).toBeNull();
  });

  it("aberto: menu em portal no body, com divisor, primário, desabilitado", async () => {
    const { container } = render(<PageActionsMenu items={items()} menuClassName="w-72" />);
    open();
    expect(container.querySelector('[role="menu"]')).toBeNull();
    expect(menu()!.parentElement).toBe(document.body);
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <div class="relative shrink-0">
          <button type="button" aria-label="Ações" aria-expanded="true" class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 ring-2 ring-[var(--brand-primary)]/35 brightness-95">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-menu" aria-hidden="true">
              <path d="M4 5h16"/>
              <path d="M4 12h16"/>
              <path d="M4 19h16"/>
            </svg>
          </button>
        </div>
      </div>"
    `);
    expect(html(menu()!)).toMatchInlineSnapshot(`
      "<div class="fixed z-(--z-popover) overflow-hidden rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-modal,#fff)] py-1.5 shadow-[0_8px_28px_rgba(15,23,42,0.13)] backdrop-blur-md w-72" style="top: 94px; right: 76px;" role="menu">
        <div>
          <button type="button" role="menuitem" class="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-bold text-[var(--brand-primary)] transition-colors hover:bg-[var(--brand-primary)]/8 disabled:opacity-40">
            <span class="shrink-0">
              <i>
                ic
              </i>
            </span>
            Novo
          </button>
        </div>
        <div>
          <div class="mx-3 my-1.5 h-px bg-[var(--glass-border-subtle)]"/>
          <button type="button" role="menuitem" class="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] disabled:opacity-40">
            <span class="shrink-0">
              <i>
                ic
              </i>
            </span>
            Importar
          </button>
        </div>
        <div>
          <button type="button" role="menuitem" disabled="" class="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[12.5px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] disabled:opacity-40">
            <span class="shrink-0">
              <i>
                ic
              </i>
            </span>
            Exportar
          </button>
        </div>
      </div>"
    `);
  });

  it("1 item só: botão `+` direto (sem menu), aria-label = label do item", () => {
    const { container } = render(<PageActionsMenu items={[items()[0]]} />);
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <div class="relative shrink-0">
          <button type="button" aria-label="Novo" class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" aria-hidden="true">
              <path d="M5 12h14"/>
              <path d="M12 5v14"/>
            </svg>
          </button>
        </div>
      </div>"
    `);
  });

  it("1 item sem label usa o aria-label do menu; desabilitado fica cursor-not-allowed e disabled", () => {
    const { container } = render(
      <PageActionsMenu aria-label="Criar" items={[{ icon: IC, label: "", onClick: vi.fn(), disabled: true }]} />,
    );
    const b = container.querySelector("button")!;
    expect([b.getAttribute("aria-label"), b.disabled, b.className.includes("cursor-not-allowed opacity-40")]).toEqual(["Criar", true, true]);
  });

  it("lista vazia: ainda é o hamburger (só 1 item vira `+`) e abre um menu sem itens", () => {
    render(<PageActionsMenu items={[]} />);
    open();
    expect(menu()!.children.length).toBe(0);
  });

  it("aria-label do hamburger configurável", () => {
    render(<PageActionsMenu items={items()} aria-label="Mais" />);
    expect(screen.getByRole("button", { name: "Mais" })).toBeTruthy();
  });
});

describe("PageActionsMenu (clássica) — itens", () => {
  it("regra do primário: 1º item vira CTA se ninguém marcou; active no 1º tira o CTA", () => {
    const base = pageActionsMenuItemClass;
    render(<PageActionsMenu items={items()} />);
    open();
    const cls = screen.getAllByRole("menuitem").map((b) => b.className);
    expect(cls[0]).toBe(base({ primary: true }));
    expect(cls[1]).toBe(base({ primary: false }));
    cleanup();
    render(<PageActionsMenu items={items([{ active: true }])} />);
    open();
    const cls2 = screen.getAllByRole("menuitem").map((b) => b.className);
    expect(cls2[0]).toBe(base({ active: true }));
  });

  it("primary:true força azul em outro item e desliga o CTA automático do 1º; primary:false no 1º também", () => {
    const base = pageActionsMenuItemClass;
    render(<PageActionsMenu items={items([{}, { primary: true }])} />);
    open();
    let cls = screen.getAllByRole("menuitem").map((b) => b.className);
    expect(cls).toEqual([base(), base({ primary: true }), base()]);
    cleanup();
    render(<PageActionsMenu items={items([{ primary: false }])} />);
    open();
    cls = screen.getAllByRole("menuitem").map((b) => b.className);
    expect(cls[0]).toBe(base());
  });

  it("tourId vira data-tour; divider desenha a linha acima; ícone e rótulo", () => {
    render(<PageActionsMenu items={items([{ tourId: "novo" }])} />);
    open();
    expect(screen.getByText("Novo").closest("button")!.getAttribute("data-tour")).toBe("novo");
    expect(screen.getByText("Importar").closest("button")!.getAttribute("data-tour")).toBeNull();
    expect(menu()!.querySelectorAll("div.h-px").length).toBe(1);
  });

  it("clique no item: fecha o menu e chama onClick (no mesmo lote do React, o menu ainda está no DOM durante o onClick)", () => {
    const order: string[] = [];
    const list = items([{ onClick: () => order.push(menu() ? "aberto" : "fechado") }]);
    render(<PageActionsMenu items={list} />);
    open();
    fireEvent.click(screen.getByText("Novo"));
    expect(order).toEqual(["aberto"]);
    expect(menu()).toBeNull();
  });

  it("item desabilitado: disabled, não dispara e não fecha", () => {
    const list = items();
    render(<PageActionsMenu items={list} />);
    open();
    const dis = screen.getByText("Exportar").closest("button")!;
    expect(dis.disabled).toBe(true);
    fireEvent.click(dis);
    expect(list[2].onClick).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
  });

  it("1 item: clique chama onClick direto (e nenhum menu abre)", () => {
    const one = items()[0];
    render(<PageActionsMenu items={[one]} />);
    fireEvent.click(screen.getByRole("button", { name: "Novo" }));
    expect(one.onClick).toHaveBeenCalledTimes(1);
    expect(menu()).toBeNull();
  });
});

describe("PageActionsMenu (clássica) — abrir, fechar e teclado", () => {
  it("clique no hamburger alterna; aria-expanded e classe de anel acompanham", () => {
    render(<PageActionsMenu items={items()} />);
    expect(trig().getAttribute("aria-expanded")).toBe("false");
    open();
    expect(trig().getAttribute("aria-expanded")).toBe("true");
    expect(trig().className).toContain("ring-2 ring-[var(--brand-primary)]/35 brightness-95");
    open();
    expect(menu()).toBeNull();
    expect(trig().className).not.toContain("ring-2");
  });

  it("pointerdown fora fecha; no gatilho ou dentro do menu não fecha", () => {
    render(<PageActionsMenu items={items()} />);
    open();
    fireEvent.pointerDown(trig());
    fireEvent.pointerDown(menu()!);
    fireEvent.pointerDown(screen.getByText("Novo"));
    expect(menu()).not.toBeNull();
    fireEvent.pointerDown(document.body);
    expect(menu()).toBeNull();
  });

  it("QUIRK: Esc NÃO fecha o menu (não há handler de teclado); setas também não fazem nada e o foco não vai para o menu", () => {
    render(<PageActionsMenu items={items()} />);
    trig().focus();
    open();
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.keyDown(trig(), { key: "Escape" });
    fireEvent.keyDown(menu()!, { key: "ArrowDown" });
    expect(menu()).not.toBeNull();
    expect(document.activeElement).toBe(trig());
    // Enter/Espaço ativam <button> nativamente (click) — jsdom não sintetiza isso.
  });

  it("o item fica fora do container do componente (portal): o container só tem o gatilho", () => {
    const { container } = render(<PageActionsMenu items={items()} />);
    open();
    expect(container.querySelectorAll("button").length).toBe(1);
  });
});

describe("PageActionsMenu (clássica) — posição e portal", () => {
  it("alinha o fim do painel ao fim do gatilho, 6px abaixo", () => {
    render(<PageActionsMenu items={items()} />);
    open();
    expect(menu()!.getAttribute("style")).toMatchInlineSnapshot(`"top: 94px; right: 76px;"`);
    expect(menu()!.style.right).toBe(`${window.innerWidth - rect.right}px`);
  });

  it("gatilho colado na borda direita: respeita o gutter de 8px", () => {
    rect = { ...rect, left: 1000, right: 1060 };
    render(<PageActionsMenu items={items()} />);
    open();
    const vr = document.documentElement.clientWidth;
    expect(menu()!.style.right).toBe(`${Math.max(8, window.innerWidth - Math.min(1060, vr - 8))}px`);
  });

  it("gatilho muito à esquerda (painel de 220px não cabe): ancora com o gutter de 8px à esquerda", () => {
    rect = { ...rect, left: 10, right: 58 };
    render(<PageActionsMenu items={items()} />);
    open();
    expect(menu()!.style.right).toBe(`${window.innerWidth - (8 + 220)}px`);
  });

  it("top nunca passa de innerHeight - 8", () => {
    rect = { ...rect, top: 740, bottom: 788 };
    render(<PageActionsMenu items={items()} />);
    open();
    expect(menu()!.style.top).toBe(`${window.innerHeight - 8}px`);
  });

  it("reposiciona em resize e em scroll (capture) enquanto aberto", () => {
    render(<PageActionsMenu items={items()} />);
    open();
    expect(menu()!.style.top).toBe("94px");
    rect = { ...rect, bottom: 200 };
    act(() => { window.dispatchEvent(new Event("resize")); });
    expect(menu()!.style.top).toBe("206px");
    rect = { ...rect, bottom: 300 };
    act(() => { document.body.dispatchEvent(new Event("scroll")); });
    expect(menu()!.style.top).toBe("306px");
  });

  it("não há auto-flip: abre sempre para baixo (diferente do DropdownMenu)", () => {
    rect = { ...rect, top: 600, bottom: 648 };
    render(<PageActionsMenu items={items()} />);
    open();
    expect(menu()!.style.top).toBe("654px");
  });
});

describe("PageActionsMenu (clássica) — tooltip", () => {
  it("sem `tooltip`: nenhum wrapper Radix; com `tooltip`: gatilho é o filho do TooltipGlass e abre por foco", async () => {
    const { container, rerender } = render(<PageActionsMenu items={items()} />);
    expect(container.querySelector("[data-state]")).toBeNull();
    rerender(
      <TooltipProvider>
        <PageActionsMenu items={items()} tooltip="Ações da página" />
      </TooltipProvider>,
    );
    expect(trig().getAttribute("data-state")).toBe("closed");
    fireEvent.focus(trig());
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    // (o lado final pode virar `top` por colisão — o mock de rect do jsdom ocupa a tela toda; não se afirma `side`)
    expect(document.querySelector("[data-side]")!.textContent).toContain("Ações da página");
  });

  it("1 item com tooltip: o `+` também recebe o tooltip", () => {
    render(
      <TooltipProvider>
        <PageActionsMenu items={[items()[0]]} tooltip="Novo contato" />
      </TooltipProvider>,
    );
    expect(screen.getByRole("button", { name: "Novo" }).getAttribute("data-state")).toBe("closed");
  });
});
