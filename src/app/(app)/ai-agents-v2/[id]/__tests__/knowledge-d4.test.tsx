/** @vitest-environment jsdom */
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { ContextFieldsD4 } from "../context-fields-d4";
import { AgentFormContext } from "../form-context";
import { FieldD4 } from "../form";
import { MaterialRowsD4, type MaterialRow } from "../materials-d4";
import { AddListD4, PartsNavD4, ToggleListD4 } from "../parts-d4";
import { RulesD4, ruleSummary } from "../rules-d4";

afterEach(cleanup);

const d4 = (ui: React.ReactNode) => render(<AgentFormContext.Provider value={true}>{ui}</AgentFormContext.Provider>);

function Stateful<T>({ start, children }: { start: T; children: (value: T, set: (v: T) => void) => React.ReactNode }) {
  const [value, set] = React.useState(start);
  return <>{children(value, set)}</>;
}

describe("lista com Adicionar", () => {
  const list = (start: string[], editable?: boolean) =>
    d4(
      <Stateful start={start}>
        {(v, set) => (
          <FieldD4 label="Palavras">
            <AddListD4 values={v} onChange={set} itemLabel="palavra" placeholder="Ex.: cancelar" editable={editable} />
          </FieldD4>
        )}
      </Stateful>,
    );

  it("adiciona no Enter, sem repetir e sem entrar em branco", () => {
    list(["boleto"]);
    const input = screen.getByLabelText("Palavras");
    for (const text of ["2ª via", "BOLETO", "   "]) {
      fireEvent.change(input, { target: { value: text } });
      fireEvent.submit(input.closest("form")!);
    }
    fireEvent.blur(input);
    expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual(["boleto", "2ª via"]);
  });

  it("guarda o que foi digitado ao sair do campo e remove pelo nome", () => {
    list(["boleto"]);
    const input = screen.getByLabelText("Palavras");
    fireEvent.change(input, { target: { value: "fatura" } });
    fireEvent.blur(input);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Remover palavra: boleto" }));
    expect(screen.getByRole("listitem").textContent).toBe("fatura");
  });

  it("corrige no lugar, e o item vazio some ao sair", () => {
    list(["um", "dois"], true);
    const second = screen.getByLabelText("palavra 2");
    fireEvent.change(second, { target: { value: "dois!" } });
    expect(screen.getByLabelText<HTMLInputElement>("palavra 2").value).toBe("dois!");
    fireEvent.change(second, { target: { value: "" } });
    fireEvent.blur(second);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});

describe("partes e listas de ligar", () => {
  it("marca a parte aberta e troca ao clicar", () => {
    const onChange = vi.fn();
    d4(<PartsNavD4 label="Partes de Conhecimento" value="a" onChange={onChange} items={[{ value: "a", label: "Materiais" }, { value: "b", label: "Calendário" }]} />);
    expect(screen.getByRole("button", { name: "Materiais" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Calendário" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("a lista longa ganha busca e libera só o que foi encontrado", () => {
    const items = Array.from({ length: 14 }, (_, i) => ({ value: `m${i}`, label: i < 2 ? `Boleto ${i}` : `Mensagem ${i}` }));
    const onChange = vi.fn();
    d4(<ToggleListD4 label="Mensagens" items={items} selected={["m5"]} onChange={onChange} searchPlaceholder="Buscar mensagem" emptyLabel="Nada" onLabel="Liberadas" />);
    fireEvent.change(screen.getByPlaceholderText("Buscar mensagem"), { target: { value: "boleto" } });
    expect(screen.getAllByRole("switch")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Liberar/ }));
    expect(onChange).toHaveBeenCalledWith(["m5", "m0", "m1"]);
  });
});

describe("materiais", () => {
  const row = (over: Partial<MaterialRow>): MaterialRow => ({ id: "1", title: "Guia", meta: "1 KB", status: "READY", chunks: 1, allowed: true, released: true, ...over });
  const actions = () => ({ onAllow: vi.fn(), onRetry: vi.fn(), onEdit: vi.fn(), onDownload: vi.fn(), onReplace: vi.fn(), onRemove: vi.fn() });

  it("mostra a situação de cada um e só deixa tentar de novo o que falhou", () => {
    const on = actions();
    d4(<MaterialRowsD4 rows={[row({}), row({ id: "2", title: "Foto", status: "FAILED", error: "Sem texto", allowed: false, released: false })]} {...on} />);
    const [ready, failed] = screen.getAllByRole("listitem");
    expect(ready.textContent).toContain("Pronto · 1 trecho");
    expect(within(failed).getByText("Sem texto")).toBeTruthy();
    expect(within(failed).getByRole("switch").hasAttribute("disabled")).toBe(true);
    expect(within(ready).queryByRole("button", { name: /de novo/ })).toBeNull();
    fireEvent.click(within(failed).getByRole("button", { name: /de novo/ }));
    expect(on.onRetry).toHaveBeenCalledWith("2");
    fireEvent.click(within(ready).getByRole("switch", { name: "Pode consultar: Guia" }));
    expect(on.onAllow).toHaveBeenCalledWith("1", false);
  });
});

describe("dados do cliente", () => {
  it("contato e negócio numa tabela só, cada um com a sua ação", () => {
    const group = (entity: string, prefix: string, label: string) => ({
      entity,
      prefix,
      title: prefix,
      rows: [{ key: label, label, example: "x", permissions: ["read"] }],
      options: [],
      add: vi.fn(),
      remove: vi.fn(),
      toggle: vi.fn(),
      setMask: vi.fn(),
    });
    const contact = group("contact", "Contato", "Nome");
    const deal = group("deal", "Negócio", "Etapa");
    d4(<ContextFieldsD4 groups={[contact, deal]} masks={[{ value: "none", label: "Inteiro" }]} />);
    expect(screen.getAllByRole("rowheader").map((x) => x.textContent)).toEqual([expect.stringContaining("Contato · Nome"), expect.stringContaining("Negócio · Etapa")]);
    const boxes = within(screen.getAllByRole("row")[2]).getAllByRole<HTMLInputElement>("checkbox");
    expect(boxes.map((b) => b.checked)).toEqual([true, false, false]);
    fireEvent.click(boxes[1]);
    expect(deal.toggle).toHaveBeenCalledWith("Etapa", "cite");
    expect(contact.toggle).not.toHaveBeenCalled();
  });
});

describe("atalhos automáticos", () => {
  const text = { destination: () => "Atendimento", theme: () => "Boleto", model: () => "Segunda via" };
  const rule = {
    id: "r1",
    name: "VIP",
    enabled: true,
    conditions: [{ type: "contact_tag", values: ["VIP"] }],
    actions: [{ type: "handoff", destination: {} }, { type: "add_tag", tag: "Retorno" }],
  };

  it("escreve a regra por extenso", () => {
    expect(ruleSummary(rule, text)).toBe("Sempre que o cliente tiver a etiqueta “VIP”, passar para a equipe (Atendimento), adicionar a etiqueta “Retorno”.");
    expect(ruleSummary({}, text)).toBe("Sempre que …, ….");
  });

  it("edita no lugar da lista e devolve o foco ao botão Editar", () => {
    d4(
      <Stateful start={[rule] as Array<Record<string, unknown>>}>
        {(rules, set) => (
          <RulesD4 rules={rules} themes={[]} models={[]} text={text} onChange={set} onAdd={() => "novo"} onRemove={() => {}} renderDestination={() => <span>destino</span>} />
        )}
      </Stateful>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar o atalho “VIP”" }));
    expect(document.activeElement?.textContent).toBe("VIP");
    expect(screen.queryByRole("switch")).toBeNull();
    fireEvent.change(screen.getByLabelText("Nome do atalho"), { target: { value: "Clientes VIP" } });
    fireEvent.click(screen.getByRole("button", { name: "Pronto" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Editar o atalho “Clientes VIP”" }));
  });
});
