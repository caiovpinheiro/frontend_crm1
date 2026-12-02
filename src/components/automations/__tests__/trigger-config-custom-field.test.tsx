/** @vitest-environment jsdom */
/**
 * Gatilhos "Campo adicional preenchido" e "Produto enviado": editor do
 * config e registro dos tipos em automation-workflow.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ apiUrl: (p: string) => p }));
// DropdownGlass (Radix) vira <select> nativo: foco aqui é o config, não o menu.
vi.mock("@/components/crm/dropdown-glass", () => ({
  FILTER_FIELD_INPUT_CLASS: "",
  FILTER_FIELD_ITEM_CLASS: "",
  FILTER_FIELD_MENU_CLASS: "",
  FILTER_FIELD_TRIGGER_CLASS: "",
  DropdownGlass: ({
    options,
    value,
    onValueChange,
  }: {
    options: { value: string; label: string }[];
    value?: string;
    onValueChange?: (v: string) => void;
  }) => (
    <select value={value ?? ""} onChange={(e) => onValueChange?.(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock("../editor-data", () => ({
  useTagOptions: () => ({ options: [], isLoading: false }),
  useFieldOptions: (entity: "contact" | "deal") => ({
    isLoading: false,
    options: [
      { value: "name", label: "Nome", group: "Campos nativos" },
      { value: `cpf_${entity}`, label: `CPF ${entity}`, group: "Campos personalizados" },
    ],
  }),
  useProductOptions: () => ({
    isLoading: false,
    isError: false,
    options: [{ value: "p1", label: "Curso A · SKU1" }],
  }),
}));
vi.mock("../step-channel-picker", () => ({
  ActiveChannelMultiSelect: () => null,
  useConnectedStepChannels: () => ({ options: [] }),
}));

import { TriggerConfigFields } from "../trigger-config-fields";
import {
  AUTOMATION_TRIGGER_TYPES,
  defaultTriggerConfig,
  summarizeTriggerConfig,
  triggerTypeLabel,
} from "@/lib/automation-workflow";

afterEach(cleanup);

function renderTrigger(type: string, value: Record<string, unknown>) {
  const onChange = vi.fn();
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <TriggerConfigFields triggerType={type} value={value} onChange={onChange} />
    </QueryClientProvider>,
  );
  return onChange;
}

describe("registro dos tipos", () => {
  it("lista, rótulos, defaults e resumo", () => {
    expect(AUTOMATION_TRIGGER_TYPES).toContain("custom_field_filled");
    expect(AUTOMATION_TRIGGER_TYPES).toContain("product_sent");
    expect(triggerTypeLabel("custom_field_filled")).toBe("Campo adicional preenchido");
    expect(triggerTypeLabel("product_sent")).toBe("Produto enviado");
    expect(defaultTriggerConfig("custom_field_filled")).toEqual({
      entity: "deal",
      field: "",
      mode: "on_change",
    });
    expect(defaultTriggerConfig("product_sent")).toEqual({ productId: "" });
    expect(summarizeTriggerConfig("custom_field_filled", { entity: "deal", field: "", mode: "on_change" })).toBe(
      "Negócio · Selecione o campo · Sempre que alterar",
    );
    expect(
      summarizeTriggerConfig("custom_field_filled", { entity: "contact", field: "cpf", mode: "first_time" }),
    ).toBe("Contato · cpf · Primeira vez");
    expect(summarizeTriggerConfig("product_sent", { productId: "" })).toBe("Qualquer produto");
    expect(summarizeTriggerConfig("product_sent", { productId: "p1" }, { p1: "Curso A" })).toBe(
      "Produto: Curso A",
    );
  });
});

describe("custom_field_filled", () => {
  it("mostra Entidade, Campo (só personalizados) e Quando", () => {
    renderTrigger("custom_field_filled", { entity: "deal", field: "", mode: "on_change" });
    expect(screen.getByText("Entidade")).toBeTruthy();
    expect(screen.getByText("Campo")).toBeTruthy();
    expect(screen.getByText("Quando")).toBeTruthy();
    const [entity, field, mode] = screen.getAllByRole("combobox") as HTMLSelectElement[];
    expect([...entity.options].map((o) => o.text)).toEqual(["Contato", "Negócio"]);
    expect([...field.options].map((o) => o.value)).toContain("cpf_deal");
    expect([...field.options].map((o) => o.value)).not.toContain("name");
    expect([...mode.options].map((o) => o.text)).toEqual(["Primeira vez", "Sempre que alterar"]);
  });

  it("trocar a entidade limpa o campo", () => {
    const onChange = renderTrigger("custom_field_filled", {
      entity: "deal",
      field: "cpf_deal",
      mode: "on_change",
    });
    const [entity] = screen.getAllByRole("combobox");
    fireEvent.change(entity, { target: { value: "contact" } });
    expect(onChange).toHaveBeenCalledWith({ entity: "contact", field: "", mode: "on_change" });
  });

  it("escolher o modo mantém entidade e campo", () => {
    const onChange = renderTrigger("custom_field_filled", {
      entity: "deal",
      field: "cpf_deal",
      mode: "on_change",
    });
    const [, , mode] = screen.getAllByRole("combobox");
    fireEvent.change(mode, { target: { value: "first_time" } });
    expect(onChange).toHaveBeenCalledWith({ entity: "deal", field: "cpf_deal", mode: "first_time" });
  });
});

describe("product_sent", () => {
  it("mostra Qualquer produto por padrão e grava o produto escolhido", () => {
    const onChange = renderTrigger("product_sent", { productId: "" });
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.value).toBe("");
    expect(select.options[0].text).toBe("Qualquer produto");
    fireEvent.change(select, { target: { value: "p1" } });
    expect(onChange).toHaveBeenCalledWith({ productId: "p1" });
  });
});
