/** @vitest-environment jsdom */
/** SelectSwitch: `<select>` idêntico na clássica, D4Select na nova, mesmos valores. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

import { SelectSwitch } from "./d4-select-switch";

const options = [
  { value: "", label: "Selecione" },
  { value: "a", label: "Funil A" },
  { value: "b", label: "Funil B", disabled: true },
];

beforeEach(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1024 });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove(UI_D4_CLASS);
});

describe("SelectSwitch", () => {
  it("clássica: mesmo <select>, classes, opções e valor", () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <SelectSwitch
        className="classe-antiga"
        aria-label="Funil"
        d4Label="só D4"
        classicProps={{ "aria-invalid": true }}
        options={options}
        value="a"
        onValueChange={onValueChange}
      />,
    );
    expect(container.innerHTML).toBe(
      '<select aria-invalid="true" aria-label="Funil" class="classe-antiga"><option value="">Selecione</option><option value="a">Funil A</option><option value="b" disabled="">Funil B</option></select>',
    );
    const sel = container.querySelector("select")!;
    expect(sel.value).toBe("a");
    fireEvent.change(sel, { target: { value: "" } });
    expect(onValueChange).toHaveBeenCalledWith("");
  });

  it("D4: lista de escolha com os mesmos valores", async () => {
    document.documentElement.classList.add(UI_D4_CLASS);
    const onValueChange = vi.fn();
    const { container } = render(
      <SelectSwitch className="classe-antiga" d4Label="Funil" options={options} value="a" onValueChange={onValueChange} />,
    );
    expect(container.querySelector("select")).toBeNull();
    const trigger = screen.getByRole("combobox", { name: "Funil" });
    expect(trigger.textContent).toContain("Funil A");
    fireEvent.click(trigger);
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    fireEvent.click(screen.getByRole("option", { name: "Selecione" }));
    expect(onValueChange).toHaveBeenCalledWith("");
  });

  it("D4: erro e descrição continuam chegando ao leitor de tela", () => {
    document.documentElement.classList.add(UI_D4_CLASS);
    render(
      <SelectSwitch d4Label="Campo" classicProps={{ "aria-invalid": true, "aria-describedby": "erro-1" }} options={options} value="a" onValueChange={vi.fn()} />,
    );
    const trigger = screen.getByRole("combobox", { name: "Campo" });
    expect(trigger.getAttribute("aria-invalid")).toBe("true");
    expect(trigger.getAttribute("aria-describedby")).toContain("erro-1");
  });
});
