/** @vitest-environment jsdom */
/** Escolhas da D4: lista (teclado, busca, estados), gatilhos e o ramo D4 do DropdownGlass. */
import * as React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DropdownGlass } from "@/components/crm/dropdown-glass";
import { ModalPortalContext } from "@/components/ui/modal-portal-context";

import { D4Field } from "./d4-field";
import { D4OptionList, type D4Option } from "./d4-option-list";
import { D4MultiSelect, D4Select } from "./d4-select";

const options = [
  { value: "1", label: "Ana Souza", group: "Vendas" },
  { value: "2", label: "Érica Lima", group: "Suporte", description: "Plantão" },
  { value: "3", label: "Bruno", group: "Vendas", disabled: true },
  { value: "4", label: "Beatriz", group: "Vendas" },
] satisfies D4Option[];

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 25))));
const key = (k: string, el: Element = document.activeElement!) => fireEvent.keyDown(el, { key: k });
const activeText = () =>
  document.getElementById(document.activeElement!.getAttribute("aria-activedescendant")!)?.textContent;
const names = () => screen.getAllByRole("option").map((o) => o.textContent);

beforeEach(() => {
  document.documentElement.classList.add("ui-d4");
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

describe("D4OptionList", () => {
  it("junta grupos, pula desligadas e anda com setas, Home, End e letra", () => {
    const pick = vi.fn();
    render(<D4OptionList options={options} label="Pessoas" value="4" onValueChange={pick} />);
    expect(names()).toEqual(["Ana Souza", "Bruno", "Beatriz", "Érica LimaPlantão"]);
    expect(screen.getAllByRole("group").map((g) => g.getAttribute("aria-labelledby"))).toHaveLength(2);
    screen.getByRole("listbox").focus();
    expect(activeText()).toBe("Beatriz");
    key("ArrowDown");
    expect(activeText()).toContain("Érica");
    key("ArrowDown");
    expect(activeText()).toBe("Ana Souza");
    key("End");
    expect(activeText()).toContain("Érica");
    key("Home");
    key("ArrowDown");
    expect(activeText()).toBe("Beatriz");
    key("e");
    expect(activeText()).toContain("Érica");
    key("Enter");
    expect(pick.mock.calls).toEqual([["2"]]);
    fireEvent.click(screen.getByRole("option", { name: "Bruno" }));
    expect(pick).toHaveBeenCalledTimes(1);
  });

  it("busca sem acento e fora de ordem; nada encontrado limpa; teclas não vazam", () => {
    const outside = vi.fn();
    render(
      <div onKeyDown={outside}>
        <D4OptionList options={options} label="Pessoas" searchable />
      </div>,
    );
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "lima eri" } });
    expect(names()).toEqual(["Érica LimaPlantão"]);
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(input.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(names()).toHaveLength(4);
    expect(document.activeElement).toBe(input);
    key("a");
    key("Backspace");
    key("Enter");
    expect(outside).not.toHaveBeenCalled();
    key("Escape");
    expect(outside).toHaveBeenCalledTimes(1);
  });

  it("múltipla: marca, desmarca e limpa sem mexer nas desligadas", () => {
    function H() {
      const [v, setV] = React.useState<string[]>(["3"]);
      return <D4OptionList multiple options={options} label="Pessoas" value={v} onValueChange={setV} />;
    }
    render(<H />);
    const list = screen.getByRole("listbox");
    expect(list.getAttribute("aria-multiselectable")).toBe("true");
    list.focus();
    key("Home");
    key(" ");
    key("End");
    key("Enter");
    expect(screen.getByText("3 selecionados")).toBeTruthy();
    key("Enter");
    expect(screen.getByText("2 selecionados")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(screen.getByText("1 selecionado")).toBeTruthy();
  });

  it("criar só quando o texto não existe", () => {
    const create = vi.fn();
    render(<D4OptionList options={options} label="Etiquetas" searchable onCreate={create} />);
    const input = screen.getByRole("combobox");
    input.focus();
    fireEvent.change(input, { target: { value: "erica lima" } });
    expect(names()).toHaveLength(1);
    fireEvent.change(input, { target: { value: " Nova " } });
    expect(names()).toEqual(["Criar “Nova”"]);
    key("Enter");
    expect(create.mock.calls).toEqual([["Nova"]]);
  });

  it("erro tenta de novo; carregando e vazio avisam", () => {
    const retry = vi.fn();
    const { rerender } = render(<D4OptionList options={[]} label="X" error="Falhou" onRetry={retry} />);
    expect(screen.getByRole("alert").textContent).toContain("Falhou");
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(retry).toHaveBeenCalledTimes(1);
    rerender(<D4OptionList options={[]} label="X" loading />);
    expect(screen.getByRole("status").textContent).toContain("Carregando");
    rerender(<D4OptionList options={options} label="X" />);
    expect(document.activeElement).toBe(screen.getByRole("listbox"));
    rerender(<D4OptionList options={[]} label="X" emptyText="Sem etapas" />);
    expect(screen.getByText("Sem etapas")).toBeTruthy();
  });
});

describe("D4Select e D4MultiSelect", () => {
  it("herda nome, erro e obrigatório do campo; escolhe, fecha e devolve o foco", async () => {
    const change = vi.fn();
    render(
      <D4Field label="Pessoa" error="Escolha alguém" required>
        <D4Select options={options} value="1" onValueChange={change} />
      </D4Field>,
    );
    const trigger = screen.getByLabelText(/Pessoa/);
    expect(trigger.getAttribute("aria-invalid")).toBe("true");
    expect(trigger.getAttribute("aria-required")).toBe("true");
    expect(document.getElementById(trigger.getAttribute("aria-describedby")!)?.textContent).toBe("Escolha alguém");
    trigger.focus();
    key("ArrowDown");
    await settle();
    expect(document.activeElement).toBe(screen.getByRole("listbox"));
    key("Enter");
    expect(change.mock.calls).toEqual([["1"]]);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("múltipla fica aberta e o gatilho mostra os nomes", async () => {
    function H() {
      const [v, setV] = React.useState<string[]>([]);
      return <D4MultiSelect aria-label="Pessoas" options={options} value={v} onValueChange={setV} />;
    }
    render(<H />);
    const trigger = screen.getByRole("combobox", { name: "Pessoas" });
    fireEvent.click(trigger);
    await settle();
    fireEvent.click(screen.getByRole("option", { name: "Ana Souza" }));
    fireEvent.click(screen.getByRole("option", { name: "Beatriz" }));
    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(trigger.textContent).toContain("Ana Souza, Beatriz");
  });
});

describe("DropdownGlass na D4", () => {
  it("dispara de novo ao escolher o mesmo valor e acha pelo valor, como hoje", async () => {
    const change = vi.fn();
    render(<DropdownGlass options={options} value="1" onValueChange={change} searchable triggerClassName="w-40" />);
    const trigger = screen.getByRole("button", { name: "Ana Souza" });
    expect(trigger.className).toContain("w-40");
    expect(trigger.className).not.toContain("w-full");
    fireEvent.click(trigger);
    await settle();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "1" } });
    expect(names()).toEqual(["Ana Souza"]);
    key("Enter", screen.getByRole("combobox"));
    expect(change.mock.calls).toEqual([["1"]]);
  });

  it("gatilho próprio preserva ref e clique; com `value` é lista", async () => {
    const ref = React.createRef<HTMLButtonElement>();
    const click = vi.fn();
    render(
      <DropdownGlass
        options={options}
        value={undefined}
        menuLabel="Trocar"
        trigger={<button ref={ref} type="button" aria-label="Abrir" className="meu" onClick={click} />}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Abrir" });
    expect(ref.current).toBe(trigger);
    expect(trigger.className).toBe("meu");
    fireEvent.click(trigger);
    await settle();
    expect(click).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("listbox", { name: "Trocar" })).toBeTruthy();
    fireEvent.click(trigger);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("gatilho próprio sem `value` é menu de ações", async () => {
    const change = vi.fn();
    render(
      <DropdownGlass
        options={[{ value: "e", label: "Editar" }, { value: "x", label: "Excluir", danger: true }]}
        onValueChange={change}
        trigger={<button type="button">Mais</button>}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Mais" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(trigger);
    await settle();
    const item = within(screen.getByRole("menu")).getByRole("menuitem", { name: "Excluir" });
    expect(item.dataset.tone).toBe("danger");
    fireEvent.click(item);
    expect(change.mock.calls).toEqual([["x"]]);
    expect(document.activeElement).toBe(trigger);
  });

  it("dentro de janela abre no contêiner dela; desligado não abre", async () => {
    const box = document.createElement("div");
    document.body.append(box);
    const ui = (disabled: boolean) => (
      <ModalPortalContext.Provider value={box}>
        <DropdownGlass options={options} value="1" disabled={disabled} trigger={<button type="button">Abrir</button>} />
      </ModalPortalContext.Provider>
    );
    const { rerender } = render(ui(true));
    fireEvent.click(screen.getByRole("button"));
    expect(screen.queryByRole("listbox")).toBeNull();
    rerender(ui(false));
    fireEvent.click(screen.getByRole("button"));
    await settle();
    expect(box.contains(screen.getByRole("listbox"))).toBe(true);
    cleanup();
    box.remove();
  });
});
