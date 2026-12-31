/** @vitest-environment jsdom */
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { Input as BaseInput } from "@/components/ui/input";
import { Switch as BaseSwitch } from "@/components/ui/switch";
import { Textarea as BaseTextarea } from "@/components/ui/textarea";
import { AgentFormContext } from "../form-context";
import { CardD4, CHIPS_MAX, ChipInput, FieldD4, Input, MultiSelectPopover, RadioCardsD4, ShortListD4, Switch, Textarea } from "../form";
import { TextListEditor } from "../text-list-editor";
import { Segmented } from "../ui";

afterEach(cleanup);

const d4 = (ui: React.ReactNode) => render(<AgentFormContext.Provider value={true}>{ui}</AgentFormContext.Provider>);

describe("peças do editor na interface clássica", () => {
  it("entregam exatamente as peças de components/ui", () => {
    const { container: mine } = render(
      <>
        <Input value="a" readOnly />
        <Textarea value="b" readOnly />
        <Switch checked onCheckedChange={() => {}} />
      </>,
    );
    const { container: base } = render(
      <>
        <BaseInput value="a" readOnly />
        <BaseTextarea value="b" readOnly />
        <BaseSwitch checked onCheckedChange={() => {}} />
      </>,
    );
    expect(mine.innerHTML).toBe(base.innerHTML);
    expect(mine.innerHTML).not.toContain("d4-");
  });
});

describe("peças do editor na D4", () => {
  it("o cartão é uma região com o título", () => {
    d4(<CardD4 title="Tom de voz" description="Como ele fala.">x</CardD4>);
    expect(screen.getByRole("heading", { name: "Tom de voz", level: 3 })).toBeTruthy();
    expect(screen.getByText("Como ele fala.").className).toContain("d4-ag-desc");
  });

  it("o rótulo e a explicação ficam ligados ao controle", () => {
    d4(
      <FieldD4 label="Mensagem" hint="Vazio usa o padrão.">
        <Textarea value="" onChange={() => {}} />
      </FieldD4>,
    );
    const field = screen.getByLabelText("Mensagem");
    expect(document.getElementById(field.getAttribute("aria-describedby") ?? "")?.textContent).toBe("Vazio usa o padrão.");
  });

  it("liga o rótulo ao controle que já tem id", () => {
    d4(
      <FieldD4 label="Janela" controlId="wait-window">
        <Input id="wait-window" value="60" onChange={() => {}} />
      </FieldD4>,
    );
    expect(screen.getByLabelText("Janela").id).toBe("wait-window");
  });

  it("o seletor usa o nome do campo", () => {
    const onChange = vi.fn();
    d4(
      <FieldD4 label="Emojis">
        <Segmented value="none" onChange={onChange} options={[{ value: "none", label: "Nenhum" }, { value: "light", label: "Poucos" }]} />
      </FieldD4>,
    );
    expect(screen.getByRole("group", { name: "Emojis" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Poucos" }));
    expect(onChange).toHaveBeenCalledWith("light");
  });

  it("poucas opções viram etiquetas; muitas continuam na lista com busca", () => {
    const onChange = vi.fn();
    const options = (n: number) => Array.from({ length: n }, (_, i) => ({ value: `v${i}`, label: `Opção ${i}` }));
    d4(<MultiSelectPopover label="Motivos" options={options(2)} selected={["v0"]} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Opção 0" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Opção 1" }));
    expect(onChange).toHaveBeenLastCalledWith(["v0", "v1"]);
    fireEvent.click(screen.getByRole("button", { name: "Opção 0" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    cleanup();
    const { container } = d4(<MultiSelectPopover label="Motivos" options={options(CHIPS_MAX + 1)} selected={[]} onChange={onChange} />);
    expect(container.querySelector(".d4-tchip")).toBeNull();
    // Fora do <html class="ui-d4"> a lista é a de sempre; na nova interface, a da D4.
    expect(container.querySelector(".d4-ag-multi button")!.textContent).toContain("Motivos");
  });

  it("escolha única em cartões usa botões de rádio de verdade", () => {
    const onChange = vi.fn();
    d4(<RadioCardsD4 label="Como responde" value="auto" onChange={onChange} options={[{ value: "auto", label: "Sozinho" }, { value: "suggest", label: "Sugerir", hint: "Rascunho." }]} />);
    expect((screen.getByRole("radio", { name: "Sozinho" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /Sugerir/ }));
    expect(onChange).toHaveBeenCalledWith("suggest");
  });

  it("botões de resposta: até o limite, com 20 letras", () => {
    const onChange = vi.fn();
    d4(<ShortListD4 values={["Sim", "Não", "Talvez"]} onChange={onChange} itemLabel="Botão" addLabel="Adicionar botão" max={3} maxLength={20} />);
    expect(screen.queryByRole("button", { name: "Adicionar botão" })).toBeNull();
    expect((screen.getByLabelText("Botão 1") as HTMLInputElement).maxLength).toBe(20);
    fireEvent.click(screen.getByRole("button", { name: "Remover botão 2" }));
    expect(onChange).toHaveBeenCalledWith(["Sim", "Talvez"]);
  });

  it("palavras: Enter adiciona e o botão tira", () => {
    const onChange = vi.fn();
    d4(<ChipInput values={["humano"]} onChange={onChange} placeholder="atendente" inputLabel="Nova palavra" />);
    const input = screen.getByLabelText("Nova palavra");
    fireEvent.change(input, { target: { value: "pessoa" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(["humano", "pessoa"]);
  });

  it("a lista de regras mantém editar e reordenar", () => {
    const onChange = vi.fn();
    d4(<TextListEditor values={["A", "B"]} onChange={onChange} addLabel="Adicionar regra" itemLabel="Regra" />);
    fireEvent.change(screen.getByLabelText("Regra 1"), { target: { value: "A2" } });
    expect(onChange).toHaveBeenLastCalledWith(["A2", "B"]);
    fireEvent.click(screen.getByRole("button", { name: "Descer regra 1" }));
    expect(onChange).toHaveBeenLastCalledWith(["B", "A"]);
  });
});
