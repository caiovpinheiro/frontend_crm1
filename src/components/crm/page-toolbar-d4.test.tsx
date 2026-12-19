/** @vitest-environment jsdom */
/** PageActionsMenu na D4: 1 item = botão direto; 2+ = menu D4; clique fecha e executa, nessa ordem. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("next/link", () => ({ default: (p: React.ComponentProps<"a">) => <a {...p} /> }));

import { PageActionsMenu, type PageActionsMenuItem } from "./page-toolbar";

const IC = <i>ic</i>;
const mk = (n: number, over: Partial<PageActionsMenuItem> = {}): PageActionsMenuItem[] =>
  Array.from({ length: n }, (_, i) => ({ icon: IC, label: `Item ${i + 1}`, onClick: vi.fn(), ...(i === 1 ? over : {}) }));

beforeEach(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PageActionsMenu (D4)", () => {
  it("1 item continua botão direto, sem menu", () => {
    const items = mk(1);
    render(<PageActionsMenu items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "Item 1" }));
    expect(items[0].onClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("1 item com `primary: false` fica no menu, sem virar botão principal", () => {
    render(<PageActionsMenu items={[{ icon: IC, label: "Configurações da lista", onClick: vi.fn(), primary: false }]} />);
    expect(screen.queryByRole("button", { name: "Configurações da lista" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ações" }));
    expect(screen.getByRole("menuitem", { name: "Configurações da lista" })).toBeTruthy();
  });

  it("2+ itens: botão com aria-haspopup abre o menu D4 com nome, foco no 1º item e ícones", () => {
    render(<PageActionsMenu items={mk(3)} aria-label="Ações da lista" />);
    const trigger = screen.getByRole("button", { name: "Ações da lista" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const menu = screen.getByRole("menu", { name: "Ações da lista" });
    expect(menu.className).toContain("d4-menu");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Item 1" }));
    expect(menu.querySelectorAll(".d4-menu-ic").length).toBe(3);
  });

  it("destaque do principal: `primary` marca o item; sem marca, o 1º (se não for liga/desliga)", () => {
    const { unmount } = render(<PageActionsMenu items={mk(3, { primary: true })} aria-label="A" />);
    fireEvent.click(screen.getByRole("button", { name: "A" }));
    const em = () => [...document.querySelectorAll('[role^="menuitem"]')].map((n) => n.getAttribute("data-emphasis") === "true");
    expect(em()).toEqual([false, true, false]);
    unmount();
    render(<PageActionsMenu items={mk(3)} aria-label="B" />);
    fireEvent.click(screen.getByRole("button", { name: "B" }));
    expect(em()).toEqual([true, false, false]);
    cleanup();
    render(<PageActionsMenu items={mk(3).map((it, i) => (i === 0 ? { ...it, active: true } : it))} aria-label="C" />);
    fireEvent.click(screen.getByRole("button", { name: "C" }));
    expect(em()).toEqual([false, false, false]);
  });

  it("clique no item fecha e depois executa; o foco já está no botão quando executa", () => {
    const items = mk(2);
    let activeAtRun: Element | null = null;
    let menuAtRun = true;
    items[1].onClick = () => {
      activeAtRun = document.activeElement;
      menuAtRun = Boolean(screen.queryByRole("menu"));
    };
    render(<PageActionsMenu items={items} aria-label="Ações" />);
    const trigger = screen.getByRole("button", { name: "Ações" });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Item 2" }));
    expect(activeAtRun).toBe(trigger);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(menuAtRun).toBe(true); // o fechamento é um estado: o DOM sai depois do clique, como na clássica
  });

  it("divider vira separador; active vira caixa marcada; danger vai por último; disabled não executa", () => {
    const items = mk(3, { divider: true, active: true });
    items[0] = { ...items[0], danger: true };
    items[2] = { ...items[2], disabled: true };
    render(<PageActionsMenu items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "Ações" }));
    const all = Array.from(screen.getByRole("menu").querySelectorAll("[role^=menuitem]")).map((e) => e.textContent);
    expect(all).toEqual(["ic" + "Item 2", "ic" + "Item 3", "ic" + "Item 1"]);
    expect(screen.getByRole("menuitemcheckbox", { name: "Item 2" }).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("menuitem", { name: "Item 3" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByRole("separator").length).toBeGreaterThan(0);
  });

  it("Esc devolve o foco ao botão", () => {
    render(<PageActionsMenu items={mk(2)} />);
    const trigger = screen.getByRole("button", { name: "Ações" });
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
