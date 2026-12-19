/** @vitest-environment jsdom */
/** DropdownMenu na D4: portal na frente da janela, teclado, Tab, foco de volta e folha no celular. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { ModalPortalContext } from "./modal-portal-context";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu";

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
const onA = vi.fn();

function Sample() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={onA}>Alfa</DropdownMenuItem>
        <DropdownMenuItem disabled>Beta</DropdownMenuItem>
        <DropdownMenuItem>Gama</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

beforeEach(() => {
  onA.mockReset();
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const openIt = () => {
  render(<Sample />);
  const trigger = screen.getByRole("button", { name: "Menu" });
  fireEvent.click(trigger);
  return trigger;
};

describe("DropdownMenu (D4)", () => {
  it("painel de campos (role=dialog): foco no 1º campo e Tab anda por dentro sem fechar", () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Filtro</DropdownMenuTrigger>
        <DropdownMenuContent role="dialog" aria-label="Filtro">
          <input aria-label="Buscar" />
          <button type="button">Pronto</button>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Filtro" }));
    const busca = screen.getByRole("textbox", { name: "Buscar" });
    const pronto = screen.getByRole("button", { name: "Pronto" });
    expect(document.activeElement).toBe(busca);
    // No meio do caminho, o Tab é do navegador.
    expect(fireEvent.keyDown(busca, { key: "Tab" })).toBe(true);
    expect(screen.getByRole("dialog", { name: "Filtro" })).toBeTruthy();
    pronto.focus();
    fireEvent.keyDown(pronto, { key: "Tab" });
    expect(document.activeElement).toBe(busca);
    fireEvent.keyDown(busca, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(pronto);
    fireEvent.keyDown(pronto, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Filtro" })).toBeNull();
  });

  it("foco no 1º item; setas pulam o desabilitado; Home e End", () => {
    openIt();
    const menu = screen.getByRole("menu");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Alfa" }));
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Gama" }));
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Alfa" }));
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Gama" }));
    fireEvent.keyDown(menu, { key: "Home" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Alfa" }));
  });

  it("Esc e Tab fecham com o foco no botão; clique fora fecha", async () => {
    const trigger = openIt();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Tab" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    await settle();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("escolher um item executa e devolve o foco ao botão antes do próximo render", () => {
    let at: Element | null = null;
    onA.mockImplementation(() => { at = document.activeElement; });
    const trigger = openIt();
    fireEvent.click(screen.getByRole("menuitem", { name: "Alfa" }));
    expect(onA).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(at).not.toBeNull();
  });

  it("abre dentro do container da janela e vira folha no celular", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760"), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    render(
      <ModalPortalContext.Provider value={host}>
        <Sample />
      </ModalPortalContext.Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const menu = screen.getByRole("menu");
    expect(host.contains(menu)).toBe(true);
    expect(menu.parentElement?.hasAttribute("data-sheet")).toBe(true);
    host.remove();
  });
});
