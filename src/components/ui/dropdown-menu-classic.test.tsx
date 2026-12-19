/** @vitest-environment jsdom */
/**
 * DropdownMenu — interface CLÁSSICA (não consulta useUiD4Active hoje). Fixa o comportamento atual.
 * Limites do jsdom: sem layout real (getBoundingClientRect/offsetHeight são mockados para testar a
 * posição), sem :hover/:focus de CSS, e Enter/Espaço em <button> não geram `click` sozinhos.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import { ModalPortalContext } from "./modal-portal-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./dropdown-menu";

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

let rect = { top: 100, bottom: 130, left: 50, right: 150, width: 100, height: 30 };
let contentSize = { h: 0, w: 0 };
beforeEach(() => {
  document.body.innerHTML = "";
  rect = { top: 100, bottom: 130, left: 50, right: 150, width: 100, height: 30 };
  contentSize = { h: 0, w: 0 };
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.tagName === "BUTTON" && this.getAttribute("aria-haspopup") === "menu") {
      return { ...rect, x: rect.left, y: rect.top, toJSON() {} } as DOMRect;
    }
    return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} } as DOMRect;
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.getAttribute("role") === "menu" ? contentSize.h : 0;
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.getAttribute("role") === "menu" ? contentSize.w : 0;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const raf = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const trigger = () => screen.getByRole("button", { name: "Menu" });
const menu = () => document.querySelector('[role="menu"]') as HTMLElement | null;

function Sample(p: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (o: boolean) => void;
  align?: "start" | "end";
  onItem?: () => void;
  className?: string;
  contentProps?: Partial<React.ComponentProps<typeof DropdownMenuContent>>;
}) {
  return (
    <div>
      <DropdownMenu open={p.open} defaultOpen={p.defaultOpen} onOpenChange={p.onOpenChange} className={p.className}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent align={p.align} {...p.contentProps}>
          <DropdownMenuLabel>Rótulo</DropdownMenuLabel>
          <DropdownMenuItem onClick={p.onItem}>Um</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem inset disabled onClick={p.onItem}>Dois</DropdownMenuItem>
          <DropdownMenuItem>Três</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <span data-testid="fora">fora</span>
    </div>
  );
}

describe("DropdownMenu (clássica) — HTML e classes", () => {
  it("fechado: só o container relative + gatilho; conteúdo nem existe", () => {
    const { container } = render(<Sample className="meu" />);
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <div>
          <div class="relative inline-block text-left meu">
            <button type="button" id="ID" aria-haspopup="menu" aria-expanded="false" class="inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
              Menu
            </button>
          </div>
          <span data-testid="fora">
            fora
          </span>
        </div>
      </div>"
    `);
    expect(menu()).toBeNull();
  });

  it("aberto: conteúdo em portal no body, com estrutura, itens, separador e rótulo", async () => {
    const { container } = render(<Sample defaultOpen />);
    await raf();
    expect(container.querySelector('[role="menu"]')).toBeNull(); // não está dentro do container
    expect(menu()!.parentElement).toBe(document.body);
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <div>
          <div class="relative inline-block text-left">
            <button type="button" id="ID" aria-haspopup="menu" aria-expanded="true" class="inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
              Menu
            </button>
          </div>
          <span data-testid="fora">
            fora
          </span>
        </div>
      </div>"
    `);
    expect(html(menu()!)).toMatchInlineSnapshot(`
      "<div role="menu" aria-labelledby="ID" style="position: fixed; top: 134px; left: 50px; bottom: auto;" class="z-50 min-w-32 overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-xl outline-none backdrop-blur-xl">
        <div class="px-2 py-1.5 text-sm font-semibold text-foreground">
          Rótulo
        </div>
        <button type="button" role="menuitem" class="relative flex w-full cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-[var(--color-primary-soft)] focus:text-[var(--brand-primary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]">
          Um
        </button>
        <div role="separator" class="-mx-1 my-1 h-px bg-border"/>
        <button type="button" role="menuitem" class="relative flex w-full cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-[var(--color-primary-soft)] focus:text-[var(--brand-primary)] ps-8 pointer-events-none opacity-50" disabled="">
          Dois
        </button>
        <button type="button" role="menuitem" class="relative flex w-full cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-[var(--color-primary-soft)] focus:text-[var(--brand-primary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]">
          Três
        </button>
      </div>"
    `);
  });

  it("className extra no conteúdo e style do chamador sobrescreve o inline padrão", async () => {
    render(<Sample defaultOpen contentProps={{ className: "w-64", style: { bottom: 10, zIndex: 99 } }} />);
    await raf();
    expect(menu()!.getAttribute("style")).toMatchInlineSnapshot(`"position: fixed; top: 134px; left: 50px; bottom: 10px; z-index: 99;"`);
    expect(menu()!.className).toContain("w-64");
  });

  it("DropdownMenuItem e Label aceitam inset; Separator é role=separator", async () => {
    render(<Sample defaultOpen />);
    await raf();
    expect(screen.getByText("Dois").className).toContain("ps-8");
    expect(screen.getByText("Rótulo").className).toMatchInlineSnapshot(`"px-2 py-1.5 text-sm font-semibold text-foreground"`);
    expect(menu()!.querySelector('[role="separator"]')!.className).toBe("-mx-1 my-1 h-px bg-border");
  });
});

describe("DropdownMenu (clássica) — abrir e fechar", () => {
  it("clique no gatilho alterna; aria-expanded/aria-haspopup/id refletem o estado e o menu aponta para o gatilho", async () => {
    render(<Sample />);
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger());
    await raf();
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(trigger().getAttribute("aria-haspopup")).toBe("menu");
    expect(menu()!.getAttribute("aria-labelledby")).toBe(trigger().id);
    fireEvent.click(trigger());
    expect(menu()).toBeNull();
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  });

  it("onClick do gatilho roda antes e NÃO pode impedir o toggle (sem checagem de defaultPrevented)", async () => {
    const order: string[] = [];
    render(
      <DropdownMenu onOpenChange={(o) => order.push(`open:${o}`)}>
        <DropdownMenuTrigger onClick={(e) => { order.push("click"); e.preventDefault(); }}>Menu</DropdownMenuTrigger>
      </DropdownMenu>,
    );
    fireEvent.click(trigger());
    expect(order).toEqual(["click", "open:true"]);
  });

  it("pointerdown fora fecha; no gatilho ou no conteúdo não fecha", async () => {
    const onOpenChange = vi.fn();
    render(<Sample defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    fireEvent.pointerDown(trigger());
    fireEvent.pointerDown(menu()!);
    fireEvent.pointerDown(screen.getByText("Rótulo"));
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByTestId("fora"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(menu()).toBeNull();
  });

  it("Esc no document fecha (foco fora do menu)", async () => {
    const onOpenChange = vi.fn();
    render(<Sample defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(menu()).toBeNull();
  });

  it("QUIRK: Esc com o evento vindo de dentro do menu NÃO fecha (o onKeyDown do conteúdo faz stopPropagation antes do listener do document)", async () => {
    const onOpenChange = vi.fn();
    render(<Sample defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    fireEvent.keyDown(screen.getByText("Um"), { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
  });

  it("outras teclas não fecham", async () => {
    const onOpenChange = vi.fn();
    render(<Sample defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    fireEvent.keyDown(document.body, { key: "Enter" });
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("controlado: o estado só muda pelo chamador; onOpenChange avisa o pedido", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Sample open={false} onOpenChange={onOpenChange} />);
    fireEvent.click(trigger());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(menu()).toBeNull();
    rerender(<Sample open onOpenChange={onOpenChange} />);
    await raf();
    expect(menu()).not.toBeNull();
  });

  it("listeners do document são removidos ao fechar/desmontar", async () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const { unmount } = render(<Sample defaultOpen />);
    await raf();
    const names = add.mock.calls.map((c) => c[0]);
    expect(names).toEqual(expect.arrayContaining(["pointerdown", "keydown"]));
    unmount();
    const removed = remove.mock.calls.map((c) => c[0]);
    expect(removed).toEqual(expect.arrayContaining(["pointerdown", "keydown"]));
  });

  it("filhos fora de <DropdownMenu> lançam erro", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<DropdownMenuTrigger>x</DropdownMenuTrigger>)).toThrow("DropdownMenuTrigger must be used within <DropdownMenu>");
    expect(() => render(<DropdownMenuContent>x</DropdownMenuContent>)).toThrow("DropdownMenuContent must be used within <DropdownMenu>");
    expect(() => render(<DropdownMenuItem>x</DropdownMenuItem>)).toThrow("DropdownMenuItem must be used within <DropdownMenu>");
    spy.mockRestore();
  });
});

describe("DropdownMenu (clássica) — itens e teclado", () => {
  it("clique no item: onClick e fecha o menu", async () => {
    const onItem = vi.fn();
    const onOpenChange = vi.fn();
    render(<Sample defaultOpen onItem={onItem} onOpenChange={onOpenChange} />);
    await raf();
    fireEvent.click(screen.getByText("Um"));
    expect(onItem).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(menu()).toBeNull();
  });

  it("item com preventDefault no onClick mantém o menu aberto", async () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={(e) => e.preventDefault()}>Fica</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await raf();
    fireEvent.click(screen.getByText("Fica"));
    expect(menu()).not.toBeNull();
  });

  it("item desabilitado: disabled, sem hover, pointer-events-none/opacity-50; clique não chama nem fecha", async () => {
    const onItem = vi.fn();
    render(<Sample defaultOpen onItem={onItem} />);
    await raf();
    const dis = screen.getByText("Dois") as HTMLButtonElement;
    expect(dis.disabled).toBe(true);
    expect(dis.className).toContain("pointer-events-none opacity-50");
    expect(dis.className).not.toContain("hover:bg-");
    expect((screen.getByText("Um") as HTMLButtonElement).className).toContain("hover:bg-[var(--color-primary-soft)]");
    fireEvent.click(dis);
    expect(onItem).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
  });

  it("itens: role=menuitem, type=button; o menu tem role=menu", async () => {
    render(<Sample defaultOpen />);
    await raf();
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => [i.textContent, i.getAttribute("type")])).toEqual([["Um", "button"], ["Dois", "button"], ["Três", "button"]]);
  });

  it("TECLADO: não há navegação por setas/Home/End/typeahead nem foco automático ao abrir/fechar", async () => {
    render(<Sample />);
    trigger().focus();
    fireEvent.click(trigger());
    await raf();
    // não move o foco para o menu nem para o primeiro item
    expect(document.activeElement).toBe(trigger());
    const um = screen.getByText("Um");
    um.focus();
    fireEvent.keyDown(um, { key: "ArrowDown" });
    fireEvent.keyDown(um, { key: "End" });
    fireEvent.keyDown(um, { key: "t" });
    expect(document.activeElement).toBe(um); // o foco só anda por Tab nativo do navegador
    expect(menu()).not.toBeNull();
    // fechar por clique no item não devolve o foco ao gatilho
    fireEvent.click(um);
    expect(menu()).toBeNull();
    expect(document.activeElement).not.toBe(trigger());
    // Observação: Enter/Espaço ativam <button> nativamente (click); jsdom não sintetiza isso.
  });

  it("onKeyDown do chamador no conteúdo roda antes do stopPropagation do Esc", async () => {
    const onKeyDown = vi.fn();
    render(<Sample defaultOpen contentProps={{ onKeyDown }} />);
    await raf();
    fireEvent.keyDown(screen.getByText("Um"), { key: "Escape" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });
});

describe("DropdownMenu (clássica) — posição e portal de destino", () => {
  it("align start: abaixo do gatilho (bottom + 4) e alinhado à esquerda", async () => {
    render(<Sample defaultOpen />);
    await raf();
    expect(menu()!.style.cssText).toMatchInlineSnapshot(`"position: fixed; top: 134px; left: 50px; bottom: auto;"`);
  });

  it("align end: ancora pela direita (innerWidth - right) e deixa `left` indefinido", async () => {
    render(<Sample defaultOpen align="end" />);
    await raf();
    expect(menu()!.style.top).toBe("134px");
    expect(menu()!.style.right).toBe(`${window.innerWidth - rect.right}px`);
    expect(menu()!.style.left).toBe("");
  });

  it("start: left nunca menor que 8 e clampa para não vazar a borda direita quando o menu é largo", async () => {
    rect = { ...rect, left: 2, right: 52, width: 50 };
    const { unmount } = render(<Sample defaultOpen />);
    await raf();
    expect(menu()!.style.left).toBe("8px");
    unmount();
    rect = { ...rect, left: 1000, right: 1050, width: 50 };
    contentSize = { h: 0, w: 300 };
    render(<Sample defaultOpen />);
    await raf();
    expect(menu()!.style.left).toBe(`${window.innerWidth - 300 - 8}px`);
  });

  it("auto-flip: sem espaço abaixo e mais espaço acima, abre PARA CIMA (2ª passada, com a altura real)", async () => {
    rect = { ...rect, top: 700, bottom: 730 };
    contentSize = { h: 100, w: 120 };
    render(<Sample defaultOpen />);
    await raf();
    expect(menu()!.style.top).toBe(`${700 - 100 - 4}px`);
  });

  it("com espaço suficiente abaixo não inverte", async () => {
    contentSize = { h: 100, w: 120 };
    render(<Sample defaultOpen />);
    await raf();
    expect(menu()!.style.top).toBe("134px");
  });

  it("reposiciona em resize e em scroll (capture) enquanto aberto", async () => {
    render(<Sample defaultOpen />);
    await raf();
    expect(menu()!.style.top).toBe("134px");
    rect = { ...rect, bottom: 200 };
    act(() => { window.dispatchEvent(new Event("resize")); });
    expect(menu()!.style.top).toBe("204px");
    rect = { ...rect, bottom: 300 };
    // scroll de qualquer elemento (não borbulha, mas o listener da window é capture) também reposiciona
    act(() => { document.body.dispatchEvent(new Event("scroll")); });
    expect(menu()!.style.top).toBe("304px");
  });

  it("QUIRK: dentro de um Dialog/Sheet (ModalPortalContext) o conteúdo AINDA vai para o body — este componente não usa o contexto de portal", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    render(
      <ModalPortalContext.Provider value={host}>
        <Sample defaultOpen />
      </ModalPortalContext.Provider>,
    );
    await raf();
    expect(menu()!.parentElement).toBe(document.body);
    expect(host.querySelector('[role="menu"]')).toBeNull();
  });

  it("fecha → coords voltam a null e o conteúdo some; reabrir recalcula", async () => {
    render(<Sample />);
    fireEvent.click(trigger());
    await raf();
    fireEvent.click(trigger());
    expect(menu()).toBeNull();
    rect = { ...rect, bottom: 500 };
    fireEvent.click(trigger());
    await raf();
    expect(menu()!.style.top).toBe("504px");
  });
});
