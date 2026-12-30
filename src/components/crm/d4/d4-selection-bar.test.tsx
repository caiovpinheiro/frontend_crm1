/** @vitest-environment jsdom */
/** D4SelectionBar: contagem, limpar, Esc, ações desligadas e selecionar todos. */
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IconTrash, IconTag } from "@tabler/icons-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4SelectionBar, type D4SelectionAction } from "./d4-selection-bar";

const onDelete = vi.fn();
const onTag = vi.fn();
const onClear = vi.fn();
const onAll = vi.fn();

function actions(extra: Partial<D4SelectionAction> = {}): D4SelectionAction[] {
  return [
    { key: "del", label: "Excluir", icon: IconTrash, tone: "danger", onSelect: onDelete, ...extra },
    { key: "tag", label: "Tags", icon: IconTag, onSelect: onTag },
  ];
}

beforeEach(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  [onDelete, onTag, onClear, onAll].forEach((f) => f.mockReset());
});
afterEach(() => cleanup());

describe("D4SelectionBar", () => {
  it("não aparece sem seleção", () => {
    render(<D4SelectionBar count={0} onClear={onClear} actions={actions()} />);
    expect(screen.queryByRole("toolbar")).toBeNull();
  });

  it("mostra a contagem no singular e no plural", () => {
    const { rerender } = render(<D4SelectionBar count={1} onClear={onClear} actions={actions()} />);
    expect(screen.getByRole("status").textContent).toBe("1 selecionado");
    rerender(<D4SelectionBar count={3} onClear={onClear} actions={actions()} noun={{ one: "selecionada", other: "selecionadas" }} />);
    expect(screen.getByRole("status").textContent).toBe("3 selecionadas");
  });

  it("ações chamam o que a tela passou e o perigo vai por último", () => {
    render(<D4SelectionBar count={2} onClear={onClear} actions={actions()} />);
    const names = screen.getAllByRole("button").map((b) => b.textContent);
    expect(names.indexOf("Tags")).toBeLessThan(names.indexOf("Excluir"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    fireEvent.click(screen.getByRole("button", { name: "Tags" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onTag).toHaveBeenCalledTimes(1);
  });

  it("ação desligada não dispara", () => {
    render(<D4SelectionBar count={2} onClear={onClear} actions={actions({ disabled: true })} />);
    const b = screen.getByRole("button", { name: "Excluir" }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    fireEvent.click(b);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("Limpar seleção chama onClear", () => {
    render(<D4SelectionBar count={2} onClear={onClear} actions={actions()} />);
    fireEvent.click(screen.getByRole("button", { name: "Limpar seleção" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("Esc limpa, menos com campo em foco, diálogo aberto ou escapeClears desligado", () => {
    const { rerender } = render(<D4SelectionBar count={2} onClear={onClear} actions={actions()} />);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onClear).toHaveBeenCalledTimes(1);

    const input = document.createElement("input");
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClear).toHaveBeenCalledTimes(1);
    input.remove();

    const dlg = document.createElement("div");
    dlg.setAttribute("role", "dialog");
    document.body.appendChild(dlg);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onClear).toHaveBeenCalledTimes(1);
    dlg.remove();

    rerender(<D4SelectionBar count={2} onClear={onClear} actions={actions()} escapeClears={false} />);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("Selecionar todos só aparece com a função e enquanto falta selecionar", () => {
    const { rerender } = render(<D4SelectionBar count={2} onClear={onClear} actions={actions()} />);
    expect(screen.queryByRole("button", { name: "Selecionar todos" })).toBeNull();
    rerender(<D4SelectionBar count={2} onClear={onClear} actions={actions()} onSelectAll={onAll} />);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar todos" }));
    expect(onAll).toHaveBeenCalledTimes(1);
    rerender(<D4SelectionBar count={2} onClear={onClear} actions={actions()} onSelectAll={onAll} allSelected />);
    expect(screen.queryByRole("button", { name: "Selecionar todos" })).toBeNull();
  });

  it("no celular todas as ações continuam à vista com texto (a barra rola), sem ⋯", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    const many = ["A", "B", "C", "D"].map((k) => ({ key: k, label: `Ação ${k}`, onSelect: vi.fn() }));
    render(<D4SelectionBar count={2} onClear={onClear} actions={many} onSelectAll={onAll} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Ação A", "Ação B", "Ação C", "Ação D", "Selecionar todos", ""]);
    expect(screen.queryByRole("button", { name: "Mais ações" })).toBeNull();
  });

  it("reserva vão no fluxo só com fixed + reserveSpace", () => {
    const { container, rerender } = render(<D4SelectionBar count={1} onClear={onClear} actions={actions()} />);
    expect(container.querySelector(".d4-selbar-gap")).not.toBeNull();
    rerender(<D4SelectionBar count={1} onClear={onClear} actions={actions()} reserveSpace={false} />);
    expect(container.querySelector(".d4-selbar-gap")).toBeNull();
    rerender(<D4SelectionBar count={1} onClear={onClear} actions={actions()} placement="inline" />);
    expect(container.querySelector(".d4-selbar-gap")).toBeNull();
  });

  it("abre painel e devolve o foco ao gatilho ao fechar", async () => {
    function H() {
      const [n] = useState(2);
      return (
        <D4SelectionBar
          count={n}
          onClear={onClear}
          actions={[{ key: "mv", label: "Mover", panel: (close) => <button type="button" onClick={close}>Etapa A</button> }]}
        />
      );
    }
    render(<H />);
    const trigger = screen.getByRole("button", { name: "Mover" });
    fireEvent.click(trigger);
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    fireEvent.click(screen.getByRole("button", { name: "Etapa A" }));
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    expect(document.activeElement).toBe(trigger);
  });
});
