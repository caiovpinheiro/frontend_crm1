/** @vitest-environment jsdom */
/** Número na ficha com a mesma função do card do Kanban, e o que o botão Copiar entrega. */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { D4FieldValue, d4FieldCopyText, d4FieldPlainText } from "./d4-field-value";

afterEach(cleanup);
const shown = (type: string, value: string | null) => render(<D4FieldValue type={type} value={value} />).container.textContent;

describe("D4FieldValue: número", () => {
  it.each([
    ["NUMBER", "2400", "2.400"],
    ["NUMBER", "0", "0"],
    ["NUMBER", "-1500", "-1.500"],
    ["DECIMAL", "1234.5", "1.234,5"],
    ["DECIMAL", "3.14159", "3,14159"],
    // Código, documento e telefone ficam como vieram.
    ["NUMBER", "004512", "004512"],
    ["NUMBER", "12345678901", "12345678901"],
    ["NUMBER", "12345678000190", "12345678000190"],
    ["TEXT", "2400", "2400"],
    ["PHONE", "5511999990001", "5511999990001"],
    // Não é número: mostra o texto.
    ["NUMBER", "1.200,50", "1.200,50"],
    ["NUMBER", "cerca de 30", "cerca de 30"],
  ])("%s %s → %s (ficha, card e copiar)", (type, raw, out) => {
    expect(shown(type, raw)).toBe(out);
    expect(d4FieldPlainText(type, raw)).toBe(out);
    expect(d4FieldCopyText(type, raw)).toBe(out);
  });

  it("vazio não mostra nada", () => {
    expect(shown("NUMBER", "")).toBe("");
    expect(shown("NUMBER", null)).toBe("");
    expect(d4FieldCopyText("NUMBER", "  ")).toBeNull();
  });
});
