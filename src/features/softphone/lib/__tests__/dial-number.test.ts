import { describe, expect, it } from "vitest";

import { recallCallTarget, rememberCallTarget } from "../call-target";
import { dialProblem, parseDialNumber, parseSavedNumber } from "../dial-number";

describe("parseDialNumber", () => {
  it.each([
    ["11987654321", "+5511987654321", "+55 (11) 98765-4321"],
    ["(11) 3322-4455", "+551133224455", "+55 (11) 3322-4455"],
    // DDD 55 (Santa Maria): os dois primeiros dígitos não são o código do país
    ["55987654321", "+5555987654321", "+55 (55) 98765-4321"],
    ["5533224455", "+555533224455", "+55 (55) 3322-4455"],
    ["+55 11 98765-4321", "+5511987654321", "+55 (11) 98765-4321"],
    // estrangeiro com 11 dígitos não ganha +55 na tela
    ["+1 202 555 0123", "+12025550123", "+12025550123"],
  ])("aceita %s", (raw, e164, display) => {
    expect(parseDialNumber(raw)).toEqual({ e164, display });
  });

  it.each(["", "   ", "987654321", "119876543210", "5511987654321", "01198765432", "+55987654321", "+123", "+", "Ana", "11 98765-432x", "*21#", "11+987654321"])(
    "recusa %j",
    (raw) => expect(parseDialNumber(raw)).toBeNull(),
  );
});

describe("dialProblem", () => {
  it.each([
    ["98765432", /Faltam números/, false],
    ["5511987654321", /comece com \+/, true],
    ["01198765432", /DDD não tem zero/, true],
    ["+5501198765432", /DDD não tem zero/, true],
    ["119876543210", /números demais/, true],
    ["+5511", /Depois do \+55/, false],
    ["+1202", /código do país/, false],
    ["*21#", /só pode ter números/, true],
    ["ana", /não é um número/, false],
    ["", /Digite um número/, false],
  ])("%j diz por quê", (raw, text, final) => {
    expect(dialProblem(raw)).toEqual({ text: expect.stringMatching(text), final });
  });
  it("número bom não tem problema", () => expect(dialProblem("11987654321")).toBeNull());
});

describe("parseSavedNumber", () => {
  it("aceita o 55 sem '+' que já está gravado na base", () => {
    expect(parseSavedNumber("5511987654321")?.e164).toBe("+5511987654321");
    expect(parseSavedNumber("55987654321")?.e164).toBe("+5555987654321");
  });
  it("sem número utilizável devolve nulo", () => {
    expect(parseSavedNumber(null)).toBeNull();
    expect(parseSavedNumber("Farmácia")).toBeNull();
    expect(parseSavedNumber("+5585991940125, +558591940125")).toBeNull();
  });
});

describe("call-target", () => {
  it("só devolve a pessoa para o número dela, e número sem contato limpa", () => {
    const ana = { id: "c1", name: "Ana", avatarUrl: null, company: null };
    rememberCallTarget("+5511987654321", ana);
    expect(recallCallTarget("+5511987654321")).toBe(ana);
    expect(recallCallTarget("+5511900000000")).toBeNull();
    rememberCallTarget("+5511987654321", null);
    expect(recallCallTarget("+5511987654321")).toBeNull();
  });
});
