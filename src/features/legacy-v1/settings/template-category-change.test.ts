import { describe, expect, it } from "vitest";

import { categoryChangedByMeta, categoryChangeWarning } from "./template-category-change";

describe("troca de categoria pela Meta", () => {
  it("UTILITY que virou MARKETING: avisa e explica a regra", () => {
    const msg = categoryChangeWarning("UTILITY", "MARKETING");
    expect(msg).toContain("Você pediu UTILITY");
    expect(msg).toContain("como MARKETING");
    expect(msg).toContain("sem oferta");
  });

  it("outra troca: avisa sem a regra do UTILITY", () => {
    expect(categoryChangeWarning("MARKETING", "UTILITY")).not.toContain("sem oferta");
  });

  it("mesma categoria ou resposta sem categoria: não avisa", () => {
    expect(categoryChangeWarning("UTILITY", "utility")).toBeNull();
    expect(categoryChangeWarning("UTILITY", undefined)).toBeNull();
    expect(categoryChangedByMeta(undefined, "MARKETING")).toBe(false);
  });
});
