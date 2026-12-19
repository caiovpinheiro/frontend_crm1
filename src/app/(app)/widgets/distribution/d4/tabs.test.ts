import { describe, expect, it } from "vitest";

import { DIST_TAB_ORDER, parseDistTab } from "./tabs";

describe("?tab= da Distribuição", () => {
  it("aceita o vocabulário novo e o antigo", () => {
    expect(parseDistTab("aovivo")).toBe("aovivo");
    expect(parseDistTab("queue")).toBe("aovivo");
    expect(parseDistTab("team")).toBe("equipe");
    expect(parseDistTab("coverage")).toBe("cobertura");
    expect(parseDistTab("logs")).toBe("historico");
    expect(parseDistTab("departamentos")).toBe("departamentos");
  });

  it("ignora o que não conhece", () => {
    expect(parseDistTab("nada")).toBeNull();
    expect(parseDistTab(null)).toBeNull();
  });

  it("a ordem das abas é a do protótipo", () => {
    expect(DIST_TAB_ORDER.map((t) => t.label)).toEqual(["Ao vivo", "Departamentos", "Equipe", "Cobertura", "Histórico"]);
  });
});
