// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { isMoneyValue, MoneyInput, moneyToFilter } from "./money-input";

const spy = vi.fn();

function Host({ initial = "" as string | number, filter = false }) {
  const [value, setValue] = useState<string | number>(initial);
  return (
    <>
      <MoneyInput
        aria-label="valor"
        value={value}
        onValueChange={(v) => {
          spy(v);
          setValue(filter ? (moneyToFilter(v) ?? "") : v);
        }}
      />
      <button type="button" onClick={() => setValue("99.9")}>
        trocar
      </button>
      <button type="button" onClick={() => setValue("")}>
        limpar
      </button>
    </>
  );
}

const field = () => screen.getByLabelText("valor") as HTMLInputElement;
function type(text: string) {
  fireEvent.focus(field());
  fireEvent.change(field(), { target: { value: text } });
}

describe("MoneyInput", () => {
  afterEach(() => {
    cleanup();
    spy.mockClear();
  });

  it.each([
    ["18.400", "18400", "18.400,00"],
    ["18.400,50", "18400.5", "18.400,50"],
    ["18400", "18400", "18.400,00"],
    ["18400,50", "18400.5", "18.400,50"],
    ["18400.50", "18400.5", "18.400,50"],
    ["0,5", "0.5", "0,50"],
    ["", "", ""],
  ])("%j guarda %j e mostra %j", (text, stored, shown) => {
    render(<Host initial="1" />);
    type(text);
    expect(field().value).toBe(text);
    expect(spy).toHaveBeenLastCalledWith(stored);
    fireEvent.blur(field());
    expect(field().value).toBe(shown);
  });

  it.each(["abc", "18,400.50", "-5", "1.2.3"])("%j fica marcado e não vira número", (text) => {
    render(<Host />);
    type(text);
    fireEvent.blur(field());
    expect(field().value).toBe(text);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(isMoneyValue(spy.mock.lastCall![0])).toBe(false);
  });

  it("abre com o valor gravado e acompanha mudanças de fora", () => {
    render(<Host initial="18400.5" />);
    expect(field().value).toBe("18.400,50");
    type("10");
    fireEvent.blur(field());
    fireEvent.click(screen.getByText("trocar"));
    expect(field().value).toBe("99,90");
    fireEvent.click(screen.getByText("limpar"));
    expect(field().value).toBe("");
  });

  it("só passar pelo campo não altera nada", () => {
    render(<Host initial="1234.56" />);
    fireEvent.focus(field());
    fireEvent.blur(field());
    expect(field().value).toBe("1.234,56");
    expect(spy).not.toHaveBeenCalled();
  });

  it("em filtro, não apaga o que está sendo digitado", () => {
    render(<Host filter />);
    type(",");
    expect(field().value).toBe(",");
    type(",5");
    expect(field().value).toBe(",5");
    expect(spy).toHaveBeenLastCalledWith("0.5");
  });
});
