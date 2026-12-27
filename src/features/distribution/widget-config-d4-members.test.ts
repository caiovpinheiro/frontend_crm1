import { describe, expect, it } from "vitest";
import { membersText } from "./widget-config-d4";

describe("membersText", () => {
  it("Nenhum membro, 1 membro, 2 membros, milhar com ponto", () => {
    expect(membersText(0)).toBe("Nenhum membro");
    expect(membersText(1)).toBe("1 membro");
    expect(membersText(2)).toBe("2 membros");
    expect(membersText(1200)).toBe("1.200 membros");
  });
});
