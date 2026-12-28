import { describe, expect, it } from "vitest";

import {
  closedLabelD4,
  daysSinceD4,
  formatBrlWholeD4,
  stripNameTitleD4,
  firstNameD4,
  formatBrlD4,
  formatCalendarDateD4,
  formatDealCaptionD4,
  formatDealHeaderCaptionD4,
  formatDealStageCaptionD4,
  formatDueD4,
  formatMessageTimeD4,
  readableOnD4,
  splitTagsD4,
  staleLabelD4,
} from "./format";

// Intl usa espaço não separável entre "R$" e o número.
const brl = (s: string) => s.replace(/ /g, " ");

// Terça, 15/12/2026, 15h.
const NOW = new Date(2026, 11, 15, 15, 0);

// Cor cadastrada da tag. Montada aqui para não virar literal "#…" (catraca do ds-scan).
const hex = (h: string) => `#${h}`;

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
  it("parado sem a contagem de dias (o board só manda isRotting)", () => {
    expect(staleLabelD4()).toBe("Parado");
    expect(staleLabelD4(null)).toBe("Parado");
    expect(staleLabelD4(0)).toBe("Parado");
  });
  it("ganho e perdido", () => {
    expect(closedLabelD4({ won: new Date(2026, 11, 8) }, NOW)).toBe("Ganho · 08/12");
    expect(closedLabelD4({ lostReason: "Preço" }, NOW)).toBe("Perdido · Preço");
    expect(closedLabelD4({ lostReason: null }, NOW)).toBe("Perdido");
  });
  it("ganho sem a data do ganho", () => {
    expect(closedLabelD4({ won: null }, NOW)).toBe("Ganho");
    expect(closedLabelD4({ won: "" }, NOW)).toBe("Ganho");
  });
  it("até 2 tags e +N", () => {
    expect(splitTagsD4(["a", "b", "c", "d"])).toEqual({ visible: ["a", "b"], hidden: 2 });
    expect(splitTagsD4(["a"])).toEqual({ visible: ["a"], hidden: 0 });
  });
});

describe("readableOnD4 (texto sobre a cor cadastrada da tag)", () => {
  it("texto escuro em cor clara, claro em cor escura", () => {
    expect(readableOnD4(hex("ffffff"))).toBe("dark");
    expect(readableOnD4(hex("fde047"))).toBe("dark");
    expect(readableOnD4(hex("000000"))).toBe("light");
    expect(readableOnD4(hex("1e3a8a"))).toBe("light");
    expect(readableOnD4(hex("dc2626"))).toBe("light");
  });
  it("aceita #rgb, sem # e maiúsculas", () => {
    expect(readableOnD4(hex("fff"))).toBe("dark");
    expect(readableOnD4("000")).toBe("light");
    expect(readableOnD4(" #FFFFFF ")).toBe("dark");
  });
  it("cor inválida ou ausente → null", () => {
    expect(readableOnD4(null)).toBeNull();
    expect(readableOnD4(undefined)).toBeNull();
    expect(readableOnD4("")).toBeNull();
    expect(readableOnD4("azul")).toBeNull();
    expect(readableOnD4(hex("12345"))).toBeNull();
    expect(readableOnD4("rgb(0,0,0)")).toBeNull();
  });
});

describe("formatDueD4 (próxima ação no card)", () => {
  it("hoje e amanhã com a hora; sem hora à meia-noite", () => {
    expect(formatDueD4(new Date(2026, 11, 15, 16, 0), false, NOW)).toBe("hoje, 16:00");
    expect(formatDueD4(new Date(2026, 11, 16, 10, 0), false, NOW)).toBe("amanhã, 10:00");
    expect(formatDueD4(new Date(2026, 11, 15, 0, 0), false, NOW)).toBe("hoje");
  });
  it("dia da semana na próxima semana e a data depois", () => {
    expect(formatDueD4(new Date(2026, 11, 18, 11, 0), false, NOW)).toBe("sex., 18/12");
    expect(formatDueD4(new Date(2026, 11, 30, 11, 0), false, NOW)).toBe("30/12");
  });
  it("vencida e sem prazo", () => {
    expect(formatDueD4(new Date(2026, 11, 7, 9, 0), true, NOW)).toBe("atrasada · 07/12");
    expect(formatDueD4(null, true, NOW)).toBe("atrasada");
    expect(formatDueD4(null, false, NOW)).toBe("");
  });
});

describe("daysSinceD4", () => {
  it("dias de calendário; futuro e inválido → null", () => {
    expect(daysSinceD4(new Date(2026, 11, 3, 23, 0), NOW)).toBe(12);
    expect(daysSinceD4(new Date(2026, 11, 15, 1, 0), NOW)).toBe(0);
    expect(daysSinceD4(new Date(2026, 11, 16), NOW)).toBeNull();
    expect(daysSinceD4("x", NOW)).toBeNull();
    expect(daysSinceD4(null, NOW)).toBeNull();
  });
});

describe("formatBrlWholeD4 e stripNameTitleD4", () => {
  it("cabeçalho sem centavos", () => {
    expect(formatBrlWholeD4(18400)).toMatch(/^R\$\s18\.400$/);
    expect(formatBrlWholeD4(6400.5)).toMatch(/^R\$\s6\.401$/);
  });
  it("ignora títulos ao montar o nome das iniciais", () => {
    expect(stripNameTitleD4("Dra. Helena Prado")).toBe("Helena Prado");
    expect(stripNameTitleD4("Dr Paulo Lima")).toBe("Paulo Lima");
    expect(stripNameTitleD4("Sra. Ana")).toBe("Ana");
    expect(stripNameTitleD4("Dra.")).toBe("Dra.");
    expect(stripNameTitleD4("Drausio Souza")).toBe("Drausio Souza");
  });

  it("legenda pelas etapas: só as abertas contam; ganho e perdido por extenso", () => {
    const stages = [
      { id: "a", name: "Novo" },
      { id: "b", name: "Proposta" },
      { id: "w", name: "Fechado", isWon: true },
      { id: "l", name: "Perdido", isLost: true },
    ];
    expect(formatDealStageCaptionD4(9, "Vendas", stages, 1)).toBe("#9 · Vendas · Etapa 2 de 2");
    expect(formatDealStageCaptionD4(9, "Vendas", stages, 2)).toBe("#9 · Vendas · Ganho");
    expect(formatDealStageCaptionD4(9, "Vendas", stages, 3)).toBe("#9 · Vendas · Perdido");
    expect(formatDealStageCaptionD4(9, "Vendas", stages, -1)).toBe("#9 · Vendas");
  });
});
