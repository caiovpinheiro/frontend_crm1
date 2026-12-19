/** @vitest-environment jsdom */
/**
 * PeriodCalendarButton — interface CLÁSSICA (sem as props D4 `d4Label`/`anchorOnly`/`onClosed`/`openRequest`
 * e sem consultar useUiD4Active). Só posição/portal e abrir/fechar do painel. Limites do jsdom: sem layout
 * (getBoundingClientRect/offsetHeight/offsetWidth mockados), ResizeObserver stub, sem foco automático.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import { PeriodCalendarButton } from "./period-calendar-button";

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

let rect = { top: 100, bottom: 140, left: 60, right: 100, width: 40, height: 40 };
let panelSize = { h: 0, w: 0 };
beforeEach(() => {
  document.body.innerHTML = "";
  rect = { top: 100, bottom: 140, left: 60, right: 100, width: 40, height: 40 };
  panelSize = { h: 0, w: 0 };
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.tagName === "BUTTON"
      ? ({ ...rect, x: rect.left, y: rect.top, toJSON() {} } as DOMRect)
      : ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} } as DOMRect);
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.getAttribute("role") === "dialog" ? panelSize.h : 0;
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.getAttribute("role") === "dialog" ? panelSize.w : 0;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const raf = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const panel = () => document.querySelector('[role="dialog"]') as HTMLElement | null;
const trig = () => screen.getByRole("button", { name: "Filtrar por período" });

function Sample(p: Partial<React.ComponentProps<typeof PeriodCalendarButton>>) {
  return (
    <div>
      <PeriodCalendarButton {...p}>
        <button>conteúdo</button>
      </PeriodCalendarButton>
      <span data-testid="fora">fora</span>
    </div>
  );
}

describe("PeriodCalendarButton (clássica) — HTML e classes", () => {
  it("fechado: botão redondo size-10 com ícone de calendário", () => {
    const { container } = render(<Sample />);
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <div>
          <button type="button" aria-label="Filtrar por período" aria-expanded="false" aria-haspopup="dialog" aria-pressed="false" class="flex size-10 shrink-0 items-center justify-center rounded-full border shadow-none transition-colors border-border bg-card text-muted-foreground hover:text-foreground">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar size-4" aria-hidden="true">
              <path d="M8 2v4"/>
              <path d="M16 2v4"/>
              <rect width="18" height="18" x="3" y="4" rx="2"/>
              <path d="M3 10h18"/>
            </svg>
          </button>
          <span data-testid="fora">
            fora
          </span>
        </div>
      </div>"
    `);
    expect(panel()).toBeNull();
  });

  it("active/aberto: classes primárias e aria-pressed", async () => {
    const { rerender } = render(<Sample active />);
    expect([trig().getAttribute("aria-pressed"), trig().className]).toMatchInlineSnapshot(`
      [
        "true",
        "flex size-10 shrink-0 items-center justify-center rounded-full border shadow-none transition-colors border-primary bg-primary text-primary-foreground",
      ]
    `);
    rerender(<Sample />);
    expect(trig().getAttribute("aria-pressed")).toBe("false");
    expect(trig().className).toContain("border-border bg-card text-muted-foreground");
    fireEvent.click(trig());
    await raf();
    expect(trig().className).toContain("border-primary bg-primary text-primary-foreground");
    expect(trig().getAttribute("aria-pressed")).toBe("false"); // aberto não muda aria-pressed (só `active`)
    expect(trig().getAttribute("aria-expanded")).toBe("true");
  });

  it("aria-label customizado; aria-haspopup=dialog", () => {
    render(<Sample aria-label="Período" />);
    const b = screen.getByRole("button", { name: "Período" });
    expect(b.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("aberto: painel em portal no body com título 'Período' ligado por aria-labelledby, e os filhos", async () => {
    const { container } = render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(panel()!.parentElement).toBe(document.body);
    expect(html(panel()!)).toMatchInlineSnapshot(`
      "<div role="dialog" aria-labelledby="ID" style="position: fixed; top: 148px; left: 60px; visibility: visible;" class="z-(--z-popover) w-[min(100vw-1.5rem,28rem)] overflow-visible rounded-2xl border border-border bg-[var(--dropdown-solid-bg)] p-4 text-foreground shadow-lg opacity-100 backdrop-blur-none">
        <p id="ID" class="mb-3 text-sm font-semibold text-foreground">
          Período
        </p>
        <button>
          conteúdo
        </button>
      </div>"
    `);
    const id = panel()!.getAttribute("aria-labelledby")!;
    expect(document.getElementById(id)!.textContent).toBe("Período");
  });

  it("props D4 omitidas: sem âncora oculta, sem d4-btn/d4-fbtn e sem rótulo por extenso", () => {
    const { container } = render(<Sample />);
    expect(container.querySelector(".d4-period-anchor, .d4-btn, .d4-fbtn")).toBeNull();
    expect(container.querySelectorAll("button").length).toBe(1);
  });
});

describe("PeriodCalendarButton (clássica) — abrir e fechar", () => {
  it("clique no gatilho alterna", async () => {
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(panel()).not.toBeNull();
    fireEvent.click(trig());
    expect(panel()).toBeNull();
  });

  it("pointerdown fora fecha; no gatilho, no painel ou dentro de um portal do date-picker não fecha", async () => {
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    fireEvent.pointerDown(trig());
    fireEvent.pointerDown(screen.getByText("conteúdo"));
    const dp = document.createElement("div");
    dp.setAttribute("data-date-picker-portal", "");
    const inner = document.createElement("span");
    dp.appendChild(inner);
    document.body.appendChild(dp);
    fireEvent.pointerDown(inner);
    expect(panel()).not.toBeNull();
    fireEvent.pointerDown(screen.getByTestId("fora"));
    expect(panel()).toBeNull();
  });

  it("Esc (keydown no document) fecha; outras teclas não", async () => {
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    fireEvent.keyDown(document.body, { key: "Enter" });
    fireEvent.keyDown(document.body, { key: "ArrowDown" });
    expect(panel()).not.toBeNull();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(panel()).toBeNull();
  });

  it("Esc vindo de dentro do painel também fecha (sem stopPropagation, ao contrário do DropdownMenu)", async () => {
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    fireEvent.keyDown(screen.getByText("conteúdo"), { key: "Escape" });
    expect(panel()).toBeNull();
  });

  it("foco: ao abrir/fechar o componente não move o foco (nem devolve ao gatilho)", async () => {
    render(<Sample />);
    trig().focus();
    fireEvent.click(trig());
    await raf();
    expect(document.activeElement).toBe(trig());
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(document.activeElement).toBe(trig());
  });

  it("listeners do document são removidos ao fechar", async () => {
    const remove = vi.spyOn(document, "removeEventListener");
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    fireEvent.click(trig());
    const names = remove.mock.calls.map((c) => c[0]);
    expect(names).toEqual(expect.arrayContaining(["pointerdown", "keydown"]));
  });
});

describe("PeriodCalendarButton (clássica) — posição e portal", () => {
  it("align start (padrão): abaixo do gatilho (bottom + 8) e com o left do gatilho", async () => {
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.getAttribute("style")).toMatchInlineSnapshot(`"position: fixed; top: 148px; left: 60px; visibility: visible;"`);
  });

  it("antes de medir fica visibility:hidden em (0,0); depois da medição fica visible", async () => {
    render(<Sample />);
    fireEvent.click(trig());
    // useLayoutEffect já mediu na mesma passada: o painel nasce visível
    expect(panel()!.style.visibility).toBe("visible");
  });

  it("align end e center usam a largura medida do painel (448 só na 1ª passada, antes de existir)", async () => {
    rect = { ...rect, left: 600, right: 640 };
    panelSize = { h: 0, w: 448 };
    const { unmount } = render(<Sample align="end" />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.style.left).toBe("192px"); // right - largura
    unmount();
    render(<Sample align="center" />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.style.left).toBe("396px"); // centro do gatilho - largura/2
  });

  it("clampa dentro da viewport: left ≥ 8 e não vaza a borda direita", async () => {
    rect = { ...rect, left: 2, right: 42 };
    const { unmount } = render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.style.left).toBe("8px");
    unmount();
    rect = { ...rect, left: 1000, right: 1040 };
    panelSize = { h: 0, w: 400 };
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.style.left).toBe(`${1024 - 400 - 8}px`);
  });

  it("auto-flip: sem espaço abaixo e mais espaço acima, abre PARA CIMA", async () => {
    rect = { ...rect, top: 700, bottom: 740 };
    panelSize = { h: 300, w: 400 };
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.style.top).toBe(`${700 - 300 - 8}px`);
  });

  it("sem espaço em nenhum dos lados: fica abaixo, mas limitado a (innerHeight - altura - 8)", async () => {
    rect = { ...rect, top: 20, bottom: 60 };
    panelSize = { h: 740, w: 400 };
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.style.top).toBe(`${Math.min(68, Math.max(8, window.innerHeight - 740 - 8))}px`);
  });

  it("reposiciona em resize e em scroll (capture) enquanto aberto", async () => {
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.style.top).toBe("148px");
    rect = { ...rect, bottom: 200 };
    act(() => { window.dispatchEvent(new Event("resize")); });
    expect(panel()!.style.top).toBe("208px");
    rect = { ...rect, bottom: 300 };
    act(() => { document.body.dispatchEvent(new Event("scroll")); });
    expect(panel()!.style.top).toBe("308px");
  });

  it("z-index do painel é o token --z-popover, posição fixed", async () => {
    render(<Sample />);
    fireEvent.click(trig());
    await raf();
    expect(panel()!.className).toContain("z-(--z-popover)");
    expect(panel()!.style.position).toBe("fixed");
  });
});
