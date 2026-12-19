import { afterEach, describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  countDays,
  detectPreset,
  formatBr,
  formatLong,
  inBounds,
  maskBr,
  monthGrid,
  moveFocus,
  parseBr,
  parseIso,
  pickDay,
  presetFits,
  presetRange,
  summaryText,
  todayIso,
  triggerLabel,
  weekdayOf,
} from "./d4-period-presets";

describe("datas civis", () => {
  it("só aceita dia que existe", () => {
    expect(parseIso("2026-02-29")).toBeNull();
    expect(parseIso("2028-02-29")).toEqual({ y: 2028, m: 2, d: 29 });
    expect(parseIso("2026-13-01")).toBeNull();
    expect(parseIso("19/12/2026")).toBeNull();
    expect(parseBr("31/04/2026")).toBeNull();
    expect(parseBr("5/1/2026")).toBe("2026-01-05");
  });

  it("vira o mês e o ano", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
  });

  it("dia da semana e contagem", () => {
    expect(weekdayOf("2026-12-19")).toBe(6);
    expect(weekdayOf("2026-12-20")).toBe(0);
    expect(countDays("2026-12-12", "2026-12-19")).toBe(8);
    expect(countDays("2026-02-27", "2026-03-02")).toBe(4);
    expect(formatLong("2026-12-19")).toBe("sábado, 19 de dezembro de 2026");
  });

  it("máscara e texto dd/mm/aaaa", () => {
    expect(maskBr("19122026")).toBe("19/12/2026");
    expect(maskBr("191")).toBe("19/1");
    expect(maskBr("19/12/20269")).toBe("19/12/2026");
    expect(formatBr("2026-01-05")).toBe("05/01/2026");
  });
});

describe("atalhos", () => {
  it("seguem as chaves do dashboard", () => {
    expect(presetRange("today", "2026-12-19")).toEqual({ from: "2026-12-19", to: "2026-12-19" });
    expect(presetRange("yesterday", "2026-03-01")).toEqual({ from: "2026-02-28", to: "2026-02-28" });
    expect(presetRange("last_7", "2026-12-19")).toEqual({ from: "2026-12-13", to: "2026-12-19" });
    expect(presetRange("last_30", "2026-01-10")).toEqual({ from: "2025-12-12", to: "2026-01-10" });
    expect(presetRange("this_month", "2026-12-19")).toEqual({ from: "2026-12-01", to: "2026-12-19" });
  });

  it("mês passado em janeiro volta ao ano anterior e em março pega fevereiro inteiro", () => {
    expect(presetRange("last_month", "2026-01-15")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
    expect(presetRange("last_month", "2026-03-31")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(presetRange("last_month", "2028-03-01")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("reconhece o atalho e respeita os limites", () => {
    const today = "2026-12-19";
    expect(detectPreset(presetRange("last_7", today), today)).toBe("last_7");
    expect(detectPreset({ from: "2026-12-12", to: "2026-12-19" }, today)).toBeNull();
    expect(detectPreset({ from: "2026-12-19", to: "" }, today)).toBeNull();
    expect(presetFits("last_30", today, "2026-12-01")).toBe(false);
    expect(presetFits("this_month", today, "2026-12-01", "2026-12-31")).toBe(true);
    expect(inBounds("2026-12-19", undefined, "2026-12-18")).toBe(false);
  });
});

describe("textos", () => {
  const today = "2026-12-19";
  it("gatilho", () => {
    expect(triggerLabel({ from: "", to: "" }, today)).toBe("Período");
    expect(triggerLabel(presetRange("last_7", today), today)).toBe("Últimos 7 dias");
    expect(triggerLabel({ from: "2026-12-12", to: "2026-12-19" }, today)).toBe("12 a 19 dez");
    expect(triggerLabel({ from: "2026-11-28", to: "2026-12-03" }, today)).toBe("28 nov a 3 dez");
    expect(triggerLabel({ from: "2025-12-28", to: "2026-01-03" }, today)).toBe("28 dez 2025 a 3 jan 2026");
    expect(triggerLabel({ from: "2026-12-05", to: "2026-12-05" }, today)).toBe("5 dez");
    expect(triggerLabel({ from: "2025-03-05", to: "2025-03-09" }, today)).toBe("5 a 9 mar 2025");
    expect(triggerLabel({ from: "2026-12-12", to: "" }, today)).toBe("A partir de 12 dez");
  });
  it("resumo", () => {
    expect(summaryText({ from: "2026-12-12", to: "2026-12-19" }, today)).toBe("12 a 19 de dez · 8 dias");
    expect(summaryText({ from: "2026-12-12", to: "2026-12-12" }, today)).toBe("12 dez · 1 dia");
    expect(summaryText({ from: "", to: "" }, today)).toBe("Nenhum período escolhido");
    expect(summaryText({ from: "", to: "" }, today, "2026-12-12")).toBe("12 dez · escolha o último dia");
  });
});

describe("clique no calendário", () => {
  it("o 1º marca o início e o 2º fecha; antes do início inverte", () => {
    expect(pickDay(null, "2026-12-12")).toEqual({ anchor: "2026-12-12", value: null });
    expect(pickDay("2026-12-12", "2026-12-19")).toEqual({ anchor: null, value: { from: "2026-12-12", to: "2026-12-19" } });
    expect(pickDay("2026-12-12", "2026-12-05")).toEqual({ anchor: null, value: { from: "2026-12-05", to: "2026-12-12" } });
    expect(pickDay("2026-12-12", "2026-12-12").value).toEqual({ from: "2026-12-12", to: "2026-12-12" });
  });
});

describe("grade e teclado", () => {
  it("semana começa no domingo; fora do mês vem vazio", () => {
    const weeks = monthGrid(2026, 12);
    expect(weeks[0]).toEqual([null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(weeks.at(-1)).toEqual(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null]);
    expect(monthGrid(2026, 2)).toHaveLength(4);
    expect(monthGrid(2026, 2).flat().filter(Boolean)).toHaveLength(28);
  });
  it("setas, PageUp/Down, Home/End e limites", () => {
    expect(moveFocus("2026-12-31", "ArrowRight")).toBe("2027-01-01");
    expect(moveFocus("2026-12-10", "ArrowUp")).toBe("2026-12-03");
    expect(moveFocus("2026-12-10", "ArrowDown")).toBe("2026-12-17");
    expect(moveFocus("2026-12-10", "Home")).toBe("2026-12-06");
    expect(moveFocus("2026-12-10", "End")).toBe("2026-12-12");
    expect(moveFocus("2026-01-31", "PageDown")).toBe("2026-02-28");
    expect(moveFocus("2026-12-10", "PageUp")).toBe("2026-11-10");
    expect(moveFocus("2026-12-10", "ArrowLeft", "2026-12-10")).toBe("2026-12-10");
    expect(moveFocus("2026-12-10", "ArrowRight", undefined, "2026-12-10")).toBe("2026-12-10");
    expect(moveFocus("2026-12-10", "a")).toBeNull();
  });
});

describe("fuso", () => {
  const original = process.env.TZ;
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });
  it.each(["America/Sao_Paulo", "UTC", "Pacific/Auckland"])("todayIso e atalhos não trocam o dia em %s", (tz) => {
    process.env.TZ = tz;
    // 23:30 local e 00:30 local: o dia é o que o relógio mostra, nunca o do UTC.
    expect(todayIso(new Date(2026, 11, 19, 23, 30))).toBe("2026-12-19");
    expect(todayIso(new Date(2026, 11, 20, 0, 30))).toBe("2026-12-20");
    expect(todayIso(new Date(2026, 0, 1, 0, 5))).toBe("2026-01-01");
    // a conta de dias atravessa a virada de horário de verão sem perder dia
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
    expect(presetRange("last_30", "2026-11-05")).toEqual({ from: "2026-10-07", to: "2026-11-05" });
    expect(weekdayOf("2026-12-19")).toBe(6);
  });
});
