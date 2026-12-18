/** @vitest-environment jsdom */
/** D4Menu e D4ContextMenu: papéis ARIA, teclado, foco de volta e fechar fora. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IconPencil, IconTrash } from "@tabler/icons-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4ContextMenu, D4Menu, type D4MenuItem } from "./d4-menu";

const a = vi.fn();
const b = vi.fn();
const c = vi.fn();

function items(): D4MenuItem[] {
  return [
    { label: "Renomear", icon: IconPencil, onSelect: a },
    { label: "Continuar se responder", icon: IconPencil, onSelect: b, checked: true },
    { label: "Excluir", icon: IconTrash, onSelect: c, separated: true },
  ];
}

function MenuHarness() {
  return <D4Menu label="Mais ações" menuLabel="Ações" items={items()} />;
}

function ContextHarness({ onClose }: { onClose: (refocus: boolean) => void }) {
  return <D4ContextMenu x={120} y={80} label="Ações do ponto" items={items()} onClose={onClose} />;
}

beforeEach(() => {
  a.mockReset();
  b.mockReset();
  c.mockReset();
});
afterEach(() => {
  cleanup();
});

function open() {
  render(<MenuHarness />);
  const trigger = screen.getByRole("button", { name: "Mais ações" });
  fireEvent.click(trigger);
  return trigger;
}

describe("D4Menu", () => {
  it("item com checked vira menuitemcheckbox com aria-checked e ✓; os outros seguem menuitem", () => {
    open();
    const menu = screen.getByRole("menu", { name: "Ações" });
    const box = screen.getByRole("menuitemcheckbox", { name: "Continuar se responder" });
    expect(box.getAttribute("aria-checked")).toBe("true");
    expect(box.querySelector(".d4-menu-ck")).not.toBeNull();
    expect(screen.getAllByRole("menuitem").map((el) => el.textContent)).toEqual(["Renomear", "Excluir"]);
    expect(screen.getByRole("menuitem", { name: "Renomear" }).hasAttribute("aria-checked")).toBe(false);
    expect(menu.querySelector("[role=separator]")).not.toBeNull();
  });

  it("checked falso anuncia aria-checked=false e não mostra ✓", () => {
    render(<D4Menu label="Opções" menuLabel="Op" items={[{ label: "Ligar", icon: IconPencil, onSelect: a, checked: false }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Opções" }));
    const box = screen.getByRole("menuitemcheckbox", { name: "Ligar" });
    expect(box.getAttribute("aria-checked")).toBe("false");
    expect(box.querySelector(".d4-menu-ck")).toBeNull();
  });

  it("abre com o foco no primeiro item; setas, Home e End circulam", () => {
    open();
    const menu = screen.getByRole("menu");
    const [first, second, third] = Array.from(menu.querySelectorAll("button"));
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement).toBe(third);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(document.activeElement).toBe(third);
    fireEvent.keyDown(menu, { key: "Home" });
    expect(document.activeElement).toBe(first);
  });

  it("Esc fecha e devolve o foco ao botão", () => {
    const trigger = open();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("clicar num item seleciona e fecha", () => {
    const trigger = open();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Continuar se responder" }));
    expect(b).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("mousedown fora fecha sem tirar o foco de onde o usuário clicou", () => {
    open();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("D4ContextMenu", () => {
  it("abre no ponto dado", () => {
    render(<ContextHarness onClose={vi.fn()} />);
    const menu = screen.getByRole("menu", { name: "Ações do ponto" });
    expect(menu.style.top).toBe("80px");
    expect(menu.style.left).toBe("120px");
    expect(menu.style.position).toBe("fixed");
  });

  it("Esc chama onClose(true)", () => {
    const onClose = vi.fn();
    render(<ContextHarness onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it("mousedown fora chama onClose(false)", () => {
    const onClose = vi.fn();
    render(<ContextHarness onClose={onClose} />);
    fireEvent.mouseDown(document.body);
    expect(onClose).toHaveBeenCalledWith(false);
  });

  it("mousedown dentro do menu não fecha", () => {
    const onClose = vi.fn();
    render(<ContextHarness onClose={onClose} />);
    fireEvent.mouseDown(screen.getByRole("menuitem", { name: "Renomear" }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
