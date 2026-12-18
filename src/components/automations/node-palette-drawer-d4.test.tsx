/** @vitest-environment jsdom */
/** Gaveta de Blocos na nova interface (D4): abrir, foco, Esc, fechar, busca e adicionar. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NodePaletteDrawer } from "./node-palette-drawer";

const onAdd = vi.fn();

function Harness() {
  return <NodePaletteDrawer onAdd={onAdd} />;
}

beforeEach(() => {
  onAdd.mockReset();
  localStorage.clear();
  document.documentElement.classList.add("ui-d4");
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

const tab = () => screen.getByRole("button", { name: "Blocos" });

function openDrawer() {
  fireEvent.click(tab());
  return screen.getByRole("region", { name: "Blocos" });
}

describe("NodePaletteDrawer (D4)", () => {
  it("mostra a aba Blocos e a gaveta fechada", () => {
    render(<Harness />);
    expect(tab().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("region", { name: "Blocos" })).toBeNull();
  });

  it("clicar na aba abre a gaveta e o foco vai para a busca", () => {
    render(<Harness />);
    openDrawer();
    expect(document.activeElement).toBe(screen.getByRole("searchbox", { name: "Pesquisar bloco" }));
  });

  it("Esc fecha e devolve o foco à aba", () => {
    render(<Harness />);
    openDrawer();
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    expect(screen.queryByRole("region", { name: "Blocos" })).toBeNull();
    expect(document.activeElement).toBe(tab());
  });

  it("botão Fechar blocos fecha e devolve o foco à aba", () => {
    render(<Harness />);
    openDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Fechar blocos" }));
    expect(screen.queryByRole("region", { name: "Blocos" })).toBeNull();
    expect(document.activeElement).toBe(tab());
  });

  it("a busca filtra e mostra a mensagem quando nada combina", () => {
    render(<Harness />);
    const drawer = openDrawer();
    const search = screen.getByRole("searchbox", { name: "Pesquisar bloco" });
    fireEvent.change(search, { target: { value: "tag" } });
    expect(drawer.querySelector('[data-step-type="add_tag"]')).not.toBeNull();
    expect(drawer.querySelector('[data-step-type="delay"]')).toBeNull();
    fireEvent.change(search, { target: { value: "zzzxyz" } });
    expect(screen.getByText("Nenhum bloco para “zzzxyz”.")).toBeTruthy();
  });

  it("clicar num bloco chama onAdd e fecha a gaveta", () => {
    render(<Harness />);
    openDrawer();
    fireEvent.change(screen.getByRole("searchbox", { name: "Pesquisar bloco" }), { target: { value: "tag" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tag" }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0][0]).toBe("add_tag");
    expect(screen.queryByRole("region", { name: "Blocos" })).toBeNull();
  });
});
