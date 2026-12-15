import { describe, expect, it } from "vitest";

import {
  closedLabelD4,
  firstNameD4,
  formatBrlD4,
  formatCalendarDateD4,
  formatDealCaptionD4,
  formatDealHeaderCaptionD4,
  formatMessageTimeD4,
  splitTagsD4,
  staleLabelD4,
} from "./format";

// Intl usa espaço não separável entre "R$" e o número.
const brl = (s: string) => s.replace(/ /g, " ");

// Terça, 15/12/2026, 15h.
const NOW = new Date(2026, 11, 15, 15, 0);

describe("formatBrlD4 (K03)", () => {
  it("sem centavos quando são zero", () => {
    expect(brl(formatBrlD4(18400))).toBe("R$ 18.400");
  });
  it("com centavos quando não são zero", () => {
    expect(brl(formatBrlD4(18400.5))).toBe("R$ 18.400,50");
  });
  it("arredonda ruído de ponto flutuante", () => {
    expect(brl(formatBrlD4(0.1 + 0.2))).toBe("R$ 0,30");
    expect(brl(formatBrlD4(100.004))).toBe("R$ 100");
  });
  it("zero e negativo", () => {
    expect(brl(formatBrlD4(0))).toBe("R$ 0");
    expect(brl(formatBrlD4(-250.75))).toBe("-R$ 250,75");
  });
});

describe("formatCalendarDateD4 (K04)", () => {
  it("sem ano no ano atual", () => {
    expect(formatCalendarDateD4(new Date(2026, 11, 2), NOW)).toBe("02/12");
  });
  it("com ano fora do ano atual", () => {
    expect(formatCalendarDateD4(new Date(2025, 11, 2), NOW)).toBe("02/12/2025");
  });
  it("aceita ISO e ignora data inválida", () => {
    expect(formatCalendarDateD4("2026-03-09T12:00:00", NOW)).toBe("09/03");
    expect(formatCalendarDateD4("não é data", NOW)).toBe("");
  });
});

describe("formatMessageTimeD4 (K04)", () => {
  it("hoje mostra a hora", () => {
    expect(formatMessageTimeD4(new Date(2026, 11, 15, 9, 5), NOW)).toBe("09:05");
  });
  it("ontem", () => {
    expect(formatMessageTimeD4(new Date(2026, 11, 14, 23, 59), NOW)).toBe("ontem");
  });
  it("dia da semana nos últimos 7 dias", () => {
    // 10/12/2026 é quinta-feira.
    expect(formatMessageTimeD4(new Date(2026, 11, 10, 8, 0), NOW)).toBe("qui");
  });
  it("data de calendário depois disso", () => {
    expect(formatMessageTimeD4(new Date(2026, 11, 2, 8, 0), NOW)).toBe("02/12");
    expect(formatMessageTimeD4(new Date(2025, 0, 20, 8, 0), NOW)).toBe("20/01/2025");
  });
});

describe("legendas do negócio (K05)", () => {
  it("card, linha e fila", () => {
    expect(formatDealCaptionD4(128, new Date(2026, 11, 2), NOW)).toBe("#128 · 02/12");
    expect(formatDealCaptionD4(57, null, NOW)).toBe("#57");
  });
  it("cabeçalho", () => {
    expect(formatDealHeaderCaptionD4(128, "Vendas", 2, 5)).toBe("#128 · Vendas · Etapa 2 de 5");
  });
});

describe("selos e responsável (K07, K08, K11, K12)", () => {
  it("primeiro nome", () => {
    expect(firstNameD4("  Ana Paula Souza ")).toBe("Ana");
  });
  it("parado", () => {
    expect(staleLabelD4(12)).toBe("Parado há 12 d");
  });
  it("ganho e perdido", () => {
    expect(closedLabelD4({ won: new Date(2026, 11, 8) }, NOW)).toBe("Ganho · 08/12");
    expect(closedLabelD4({ lostReason: "Preço" }, NOW)).toBe("Perdido · Preço");
    expect(closedLabelD4({ lostReason: null }, NOW)).toBe("Perdido");
  });
  it("até 2 tags e +N", () => {
    expect(splitTagsD4(["a", "b", "c", "d"])).toEqual({ visible: ["a", "b"], hidden: 2 });
    expect(splitTagsD4(["a"])).toEqual({ visible: ["a"], hidden: 0 });
  });
});
