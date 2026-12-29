import { describe, expect, it } from "vitest";

import { phoneForms, phoneQueries, samePhone } from "./contact-duplicate";

describe("telefone para o aviso de contato repetido", () => {
  it("celular brasileiro vale com e sem o 9", () => {
    expect(phoneForms("(11) 98765-4321")).toEqual(["+5511987654321", "+551187654321"]);
    expect(phoneForms("11 8765-4321")).toEqual(["+551187654321", "+5511987654321"]);
    expect(phoneQueries("+55 11 98765-4321")).toEqual(["11987654321", "1187654321"]);
  });
  it("fixo e outro país têm uma forma só", () => {
    expect(phoneForms("(11) 3322-4455")).toEqual(["+551133224455"]);
    expect(phoneQueries("+351 912 345 678")).toEqual(["351912345678"]);
  });
  it("número que só termina igual não é o mesmo", () => {
    expect(samePhone("(11) 3322-4455", "+5511933224455")).toBe(false);
    expect(samePhone("(11) 98765-4321", "11 8765-4321")).toBe(true);
    expect(samePhone("123", "123")).toBe(false);
  });
});
