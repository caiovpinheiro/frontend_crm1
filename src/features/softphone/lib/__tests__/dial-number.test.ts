import { describe, expect, it } from "vitest";

import { normalizePhone } from "@/lib/phone";

import { recallCallTarget, rememberCallTarget } from "../call-target";
import { parseDialNumber } from "../dial-number";

describe("parseDialNumber", () => {
  it.each([
    ["11987654321", "+5511987654321", "+55 (11) 98765-4321"],
    ["(11) 3322-4455", "+551133224455", "+55 (11) 3322-4455"],
    // aceitos na produção: 55 sem "+" e DDD com zero
    ["5511987654321", "+5511987654321", "+55 (11) 98765-4321"],
    ["01198765432", "+5501198765432", "+55 (01) 19876-5432"],
    ["+55 11 98765-4321", "+5511987654321", "+55 (11) 98765-4321"],
    // estrangeiro com 11 dígitos não ganha +55 na tela
    ["+1 202 555 0123", "+12025550123", "+12025550123"],
    ["987654321", "+987654321", "+987654321"],
  ])("aceita %s, manda como foi escrito e mostra o que o servidor vai discar", (raw, e164, display) => {
    expect(parseDialNumber(` ${raw} `)).toEqual({ raw, e164, display });
  });

  // DDD 55 sem "+55" é recusado pelo servidor da produção: defeito antigo, só anotado.
  it.each(["", "   ", "123", "+", "Ana", "55987654321"])("recusa %j, como o servidor", (raw) => {
    expect(normalizePhone(raw)).toBeNull();
    expect(parseDialNumber(raw)).toBeNull();
  });
  it("sem telefone", () => expect(parseDialNumber(null)).toBeNull());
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
