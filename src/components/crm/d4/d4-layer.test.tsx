/** @vitest-environment jsdom */
/** Camada flutuante da D4: conta de posição, Esc, clique fora, foco e portal dentro da janela. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { createPortal } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { OmnisearchResultsPanel } from "@/components/crm/omnisearch-results";
import { PeriodCalendarButton } from "@/components/crm/period-calendar-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ModalPortalContext } from "@/components/ui/modal-portal-context";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { D4Layer, hasOpenLayer, placeLayer } from "./d4-layer";
import { D4MenuLayer } from "./d4-menu";

const viewport = { width: 1000, height: 600 };
const at = (top: number, left: number) => ({ top, bottom: top + 40, left, right: left + 100 });

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

describe("placeLayer", () => {
  const size = { width: 240, height: 300 };
  it("abre embaixo, alinhada ao começo ou ao fim do gatilho", () => {
    expect(placeLayer({ anchor: at(50, 400), size, viewport })).toMatchObject({ side: "bottom", top: 96, left: 400 });
    expect(placeLayer({ anchor: at(50, 400), size, viewport, align: "end" }).left).toBe(260);
  });
  it("inverte só quando o outro lado tem mais espaço e limita a altura ao que cabe", () => {
    expect(placeLayer({ anchor: at(500, 10), size, viewport })).toMatchObject({ side: "top", top: 194 });
    expect(placeLayer({ anchor: at(200, 10), size: { width: 240, height: 900 }, viewport })).toMatchObject({
      side: "bottom",
      top: 246,
      maxHeight: 346,
    });
  });
  it("respeita a margem de 8 px nas bordas e abre ao lado (submenu)", () => {
    expect(placeLayer({ anchor: at(50, 950), size, viewport }).left).toBe(752);
    expect(placeLayer({ anchor: at(50, -30), size, viewport }).left).toBe(8);
    expect(placeLayer({ anchor: at(50, 800), size, viewport, side: "right" })).toMatchObject({ side: "left", left: 554 });
  });
});

function Pop({ onClose = () => {} }: { onClose?: (r: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={ref} onClick={() => setOpen(true)}>gatilho</button>
      <p>fora</p>
      <D4Layer open={open} anchor={ref} role="dialog" aria-label="painel" onClose={(r) => { onClose(r); setOpen(false); }}>
        <button>um</button>
        {createPortal(<button>filho em outro portal</button>, document.body)}
      </D4Layer>
    </>
  );
}

describe("D4Layer", () => {
  it("devolve o foco mesmo quando a dica do gatilho troca a ref no mesmo commit (responsável, Campos do card)", async () => {
    function WithTip() {
      const [open, setOpen] = React.useState(false);
      const ref = React.useRef<HTMLButtonElement>(null);
      return (
        <>
          {/* ref nova a cada desenho, como a que o `asChild` do Radix compõe */}
          <button type="button" ref={(el) => { ref.current = el; }} onClick={() => setOpen(true)}>Responsável</button>
          <D4Layer open={open} onClose={() => setOpen(false)} anchor={ref} role="dialog" aria-label="Pessoas">
            <button type="button">Gestor Demo</button>
          </D4Layer>
        </>
      );
    }
    render(<WithTip />);
    fireEvent.click(screen.getByRole("button", { name: "Responsável" }));
    await tick();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Gestor Demo" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await tick();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Responsável" }));
  });

  it("foca o 1º controle; Esc fecha, é consumido e devolve o foco", async () => {
    const onClose = vi.fn();
    render(<Pop onClose={onClose} />);
    fireEvent.click(screen.getByText("gatilho"));
    await tick();
    expect(document.activeElement).toBe(screen.getByText("um"));
    expect(hasOpenLayer()).toBe(true);
    const native = fireEvent.keyDown(screen.getByText("um"), { key: "Escape" });
    expect(native).toBe(false);
    expect(onClose).toHaveBeenCalledWith("esc");
    expect(document.activeElement).toBe(screen.getByText("gatilho"));
    expect(hasOpenLayer()).toBe(false);
  });

  it("clique fora fecha; clique num portal filho ou no gatilho não", async () => {
    const onClose = vi.fn();
    render(<Pop onClose={onClose} />);
    fireEvent.click(screen.getByText("gatilho"));
    await tick();
    fireEvent.pointerDown(screen.getByText("filho em outro portal"));
    fireEvent.pointerDown(screen.getByText("gatilho"));
    await tick();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText("fora"));
    await tick();
    expect(onClose).toHaveBeenCalledWith("outside");
  });

  it("com calendário ou menu de outra peça por cima, o Esc é dele", async () => {
    const onClose = vi.fn();
    render(<Pop onClose={onClose} />);
    fireEvent.click(screen.getByText("gatilho"));
    await tick();
    const cal = document.createElement("div");
    cal.setAttribute("data-date-picker-portal", "");
    document.body.append(cal);
    fireEvent.keyDown(screen.getByText("um"), { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    cal.remove();
  });
});

describe("dentro de uma janela, tudo abre na frente dela", () => {
  function InModal({ children }: { children: React.ReactNode }) {
    const [node, setNode] = React.useState<HTMLElement | null>(null);
    return (
      <div data-testid="modal" ref={setNode}>
        {node ? <ModalPortalContext.Provider value={node}>{children}</ModalPortalContext.Provider> : null}
      </div>
    );
  }
  const modal = () => screen.getByTestId("modal");

  it("período", async () => {
    render(<InModal><PeriodCalendarButton>conteúdo</PeriodCalendarButton></InModal>);
    fireEvent.click(screen.getByLabelText("Filtrar por período"));
    await tick();
    expect(modal().contains(screen.getByRole("dialog", { name: "Período" }))).toBe(true);
  });

  it("menu: abre na janela, Esc e clique fora fecham", async () => {
    render(
      <InModal>
        <DropdownMenu>
          <DropdownMenuTrigger>abrir</DropdownMenuTrigger>
          <DropdownMenuContent><DropdownMenuItem>Editar</DropdownMenuItem></DropdownMenuContent>
        </DropdownMenu>
      </InModal>,
    );
    fireEvent.click(screen.getByText("abrir"));
    expect(modal().contains(screen.getByRole("menu"))).toBe(true);
    expect(fireEvent.keyDown(screen.getByText("Editar"), { key: "Escape" })).toBe(false);
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByText("abrir"));
    fireEvent.pointerDown(document.body);
    await tick();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("dica e resultados da busca", () => {
    render(
      <InModal>
        <TooltipProvider><Tooltip open>
          <TooltipTrigger><button>alvo</button></TooltipTrigger>
          <TooltipContent>dica</TooltipContent>
        </Tooltip></TooltipProvider>
        <OmnisearchResultsPanel coords={{ top: 10, left: 10, width: 300 }} loading query="" empty={false} total={0}>
          nada
        </OmnisearchResultsPanel>
      </InModal>,
    );
    expect(modal().contains(screen.getByRole("tooltip"))).toBe(true);
    expect(modal().contains(screen.getByRole("listbox"))).toBe(true);
  });
});

describe("tocar no fundo da folha", () => {
  function Folha({ menu, atras }: { menu?: boolean; atras: () => void }) {
    const [open, setOpen] = React.useState(true);
    const ref = React.useRef<HTMLButtonElement>(null);
    return (
      <>
        <button type="button" ref={ref} onClick={() => setOpen(true)}>Abrir</button>
        <button type="button" onClick={atras}>Atrás</button>
        {menu ? (
          open ? <D4MenuLayer anchor={ref} onClose={() => setOpen(false)}><button type="button" role="menuitem">Item</button></D4MenuLayer> : null
        ) : (
          <D4Layer open={open} onClose={() => setOpen(false)} anchor={ref}><button type="button">Item</button></D4Layer>
        )}
      </>
    );
  }
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: /max-width: 760px/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  });

  it.each([["camada", false], ["menu", true]])("%s: fecha e o clique do mesmo toque não chega ao que está atrás; o toque seguinte chega", async (_, menu) => {
    const atras = vi.fn();
    render(<Folha menu={menu as boolean} atras={atras} />);
    const fundo = document.querySelector("[data-sheet]")!;
    expect(fundo).toBeTruthy();
    fireEvent.pointerDown(fundo);
    await tick();
    expect(document.querySelector("[data-sheet]")).toBeNull();
    const b = screen.getByText("Atrás");
    fireEvent.pointerUp(b);
    fireEvent.mouseDown(b);
    fireEvent.mouseUp(b);
    fireEvent.click(b);
    expect(atras).not.toHaveBeenCalled();
    fireEvent.pointerDown(b);
    fireEvent.pointerUp(b);
    fireEvent.click(b);
    expect(atras).toHaveBeenCalledTimes(1);
  });
});

describe("painel aberto por item de menu (âncora invisível)", () => {
  it("Esc devolve o foco ao botão que abriu o menu", async () => {
    function Tela() {
      const [open, setOpen] = React.useState(true);
      const ref = React.useRef<HTMLButtonElement>(null);
      return (
        <span>
          <button type="button">Adicionar tag</button>
          <button type="button" ref={ref} disabled data-d4-anchor="" aria-hidden tabIndex={-1} />
          <D4Layer open={open} onClose={() => setOpen(false)} anchor={ref}><button type="button">Quente</button></D4Layer>
        </span>
      );
    }
    render(<Tela />);
    await tick();
    act(() => screen.getByText("Quente").focus());
    fireEvent.keyDown(screen.getByText("Quente"), { key: "Escape" });
    await tick();
    expect(screen.queryByText("Quente")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Adicionar tag"));
  });
});
