/** @vitest-environment jsdom */
/**
 * Tooltip (Radix + Portal) — interface CLÁSSICA (não consulta useUiD4Active hoje). Fixa o comportamento atual.
 * Limites do jsdom: sem layout (o Floating UI posiciona com rects zerados — não se afirma posição em px),
 * sem hover real (usa-se foco e pointerMove) e os timers de delay são controlados com fake timers.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));

import { Tooltip, TooltipContent, TooltipHost, TooltipProvider, TooltipTrigger } from "./tooltip";

const ID_RE = /«[^»]*»|_r_[0-9a-z]+_|:r[0-9a-z]+:|radix-(?=[«_:])[^"\s]+/g;
/** HTML serializado (uma tag por linha), ids do React/Radix normalizados e style de posicionamento fora. */
function html(node: Node, d = 0): string {
  const pad = "  ".repeat(d);
  if (node.nodeType === 3) return node.textContent!.trim() ? pad + node.textContent!.trim() : "";
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  const attrs = [...el.attributes]
    .filter((a) => a.name !== "style")
    .map((a) => ` ${a.name}="${a.value}"`).join("").replace(ID_RE, "ID");
  const kids = [...el.childNodes].map((c) => html(c, d + 1)).filter(Boolean);
  const tag = el.tagName.toLowerCase();
  return kids.length ? `${pad}<${tag}${attrs}>\n${kids.join("\n")}\n${pad}</${tag}>` : `${pad}<${tag}${attrs}/>`;
}

beforeEach(() => {
  document.body.innerHTML = "";
  // Radix/Floating UI precisam de ResizeObserver; jsdom não tem.
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
/** O Radix renderiza o texto duas vezes (visível + span role=tooltip para leitores de tela). */
const tip = () => document.querySelector('[data-side]') as HTMLElement | null;

function Sample(p: Partial<React.ComponentProps<typeof Tooltip>> & { content?: Partial<React.ComponentProps<typeof TooltipContent>> }) {
  const { content, ...rest } = p;
  return (
    <TooltipProvider>
      <Tooltip {...rest}>
        <TooltipTrigger>
          <button>gatilho</button>
        </TooltipTrigger>
        <TooltipContent {...content}>Dica</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

describe("Tooltip (clássica) — HTML e classes", () => {
  it("fechado: só o gatilho (asChild por padrão → o próprio <button>), sem conteúdo", () => {
    const { container } = render(<Sample />);
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <button data-state="closed">
          gatilho
        </button>
      </div>"
    `);
    expect(tip()).toBeNull();
  });

  it("aberto: conteúdo em portal no body com classes, seta e span role=tooltip", async () => {
    const { container } = render(<Sample defaultOpen />);
    await settle();
    expect(container.querySelector('[data-side]')).toBeNull(); // fora do container
    expect(html(document.body)).toMatchInlineSnapshot(`
      "<body>
        <div>
          <button aria-describedby="ID" data-state="instant-open">
            gatilho
          </button>
        </div>
        <div data-radix-popper-content-wrapper="">
          <div data-side="top" data-align="center" data-state="instant-open" class="z-(--z-popover) w-max max-w-xs select-none rounded-[var(--radius-md)] px-2.5 py-1.5 bg-[var(--tooltip-bg)] text-[var(--tooltip-text)] font-display text-xs font-semibold leading-tight tracking-tight shadow-[0_8px_24px_rgba(15,20,40,0.28)] ring-1 ring-white/10 backdrop-blur-md origin-(--radix-tooltip-content-transform-origin) animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1">
            Dica
            <span>
              <svg class="fill-(--tooltip-bg)" width="11" height="6" viewBox="0 0 30 10" preserveAspectRatio="none">
                <polygon points="0,0 30,0 15,10"/>
              </svg>
            </span>
            <span id="ID" role="tooltip">
              Dica
            </span>
          </div>
        </div>
      </body>"
    `);
  });

  it("padrões: side top, align center, sideOffset 6, seta ligada (11x6)", async () => {
    render(<Sample defaultOpen />);
    await settle();
    expect(tip()!.getAttribute("data-side")).toBe("top");
    expect(tip()!.getAttribute("data-align")).toBe("center");
    const arrow = document.querySelector("svg")!;
    expect([arrow.getAttribute("width"), arrow.getAttribute("height"), arrow.getAttribute("class")]).toEqual(["11", "6", "fill-(--tooltip-bg)"]);
  });

  it("side/align/arrow={false}/className são respeitados", async () => {
    render(<Sample defaultOpen content={{ side: "bottom", align: "start", arrow: false, className: "extra" }} />);
    await settle();
    expect(tip()!.getAttribute("data-side")).toBe("bottom");
    expect(tip()!.getAttribute("data-align")).toBe("start");
    expect(tip()!.className).toContain("extra");
    expect(document.querySelector("svg")).toBeNull();
  });

  it("className no <Tooltip> embrulha a raiz em <span class='relative inline-flex ...'>", () => {
    const { container } = render(
      <TooltipProvider>
        <Tooltip className="meu">
          <TooltipTrigger><button>g</button></TooltipTrigger>
          <TooltipContent>x</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <span class="relative inline-flex meu">
          <button data-state="closed">
            g
          </button>
        </span>
      </div>"
    `);
  });

  it("TooltipTrigger asChild={false} gera o próprio <button>", () => {
    const { container } = render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild={false}>texto</TooltipTrigger>
          <TooltipContent>x</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <button data-state="closed">
          texto
        </button>
      </div>"
    `);
  });

  it("TooltipHost: envolve o filho em <span inline-flex>, aceita triggerClassName/contentClassName", async () => {
    const { container } = render(
      <TooltipProvider>
        <TooltipHost label="Rótulo" triggerClassName="gatilho" contentClassName="conteudo" side="right" delayDuration={0}>
          <b>filho</b>
        </TooltipHost>
      </TooltipProvider>,
    );
    expect(html(container)).toMatchInlineSnapshot(`
      "<div>
        <span class="inline-flex gatilho" data-state="closed">
          <b>
            filho
          </b>
        </span>
      </div>"
    `);
    fireEvent.focus(container.querySelector("span")!);
    await settle();
    expect(tip()!.getAttribute("data-side")).toBe("right");
    expect(tip()!.className).toContain("conteudo");
    expect(tip()!.textContent).toContain("Rótulo");
  });
});

describe("Tooltip (clássica) — abrir e fechar", () => {
  it("foco no gatilho abre; blur fecha; onOpenChange avisa", async () => {
    const onOpenChange = vi.fn();
    render(<Sample onOpenChange={onOpenChange} />);
    const btn = screen.getByText("gatilho");
    fireEvent.focus(btn);
    await settle();
    expect(tip()).not.toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    fireEvent.blur(btn);
    await settle();
    expect(tip()).toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("Esc fecha o tooltip aberto", async () => {
    const onOpenChange = vi.fn();
    render(<Sample defaultOpen onOpenChange={onOpenChange} />);
    await settle();
    fireEvent.keyDown(document, { key: "Escape" });
    await settle();
    expect(tip()).toBeNull();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("hover (pointermove) só abre depois do delay padrão de 300 ms", async () => {
    vi.useFakeTimers();
    render(<Sample />);
    const btn = screen.getByText("gatilho");
    fireEvent.pointerMove(btn, { pointerType: "mouse" });
    await act(async () => { vi.advanceTimersByTime(299); });
    expect(tip()).toBeNull();
    await act(async () => { vi.advanceTimersByTime(2); });
    expect(tip()).not.toBeNull();
  });

  it("delayDuration do <Tooltip> sobrescreve o padrão (0 = imediato)", async () => {
    vi.useFakeTimers();
    render(<Sample delayDuration={0} />);
    fireEvent.pointerMove(screen.getByText("gatilho"), { pointerType: "mouse" });
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(tip()).not.toBeNull();
  });

  it("controlado (open): só o chamador abre/fecha; onOpenChange recebe o pedido", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Sample open={false} onOpenChange={onOpenChange} />);
    fireEvent.focus(screen.getByText("gatilho"));
    await settle();
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(tip()).toBeNull();
    rerender(<Sample open onOpenChange={onOpenChange} />);
    await settle();
    expect(tip()).not.toBeNull();
  });

  it("clique no gatilho fecha o tooltip aberto por foco (comportamento Radix)", async () => {
    render(<Sample />);
    const btn = screen.getByText("gatilho");
    fireEvent.focus(btn);
    await settle();
    fireEvent.pointerDown(btn);
    await settle();
    expect(tip()).toBeNull();
  });

  it("acessibilidade: o gatilho aponta (aria-describedby) para o span role=tooltip enquanto aberto", async () => {
    render(<Sample defaultOpen />);
    await settle();
    const tooltip = screen.getByRole("tooltip");
    expect(screen.getByText("gatilho").getAttribute("aria-describedby")).toBe(tooltip.id);
  });

  it("TooltipProvider só repassa os filhos (sem DOM próprio)", () => {
    const { container } = render(<TooltipProvider><i>x</i></TooltipProvider>);
    expect(container.innerHTML).toBe("<i>x</i>");
  });
});
