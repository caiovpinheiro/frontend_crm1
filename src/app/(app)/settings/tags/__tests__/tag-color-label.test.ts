import { describe, expect, it } from "vitest";
import { tagColorLabel } from "../tags-d4";

describe("tagColorLabel (coluna Cor de Tags na nova interface)", () => {
  it("cor da paleta leva o nome dela", () => {
    expect(tagColorLabel("#2563EB")).toBe("Azul");
    expect(tagColorLabel("#16a34a")).toBe("Verde");
  });
  it("cor fora da paleta leva o nome da mais próxima", () => {
    expect(tagColorLabel("#ef4444")).toBe("Vermelho");
    expect(tagColorLabel("#10b981")).toBe("Verde");
    expect(tagColorLabel("#3b82f6")).toBe("Azul");
    expect(tagColorLabel("#a855f7")).toBe("Roxo");
    expect(tagColorLabel("#f59e0b")).toBe("Âmbar");
    expect(tagColorLabel("#06b6d4")).toBe("Azul-claro");
  });
  it("longe de todas, ou inválida, fica Personalizada", () => {
    expect(tagColorLabel("#ffffff")).toBe("Personalizada");
    expect(tagColorLabel("#000000")).toBe("Personalizada");
    expect(tagColorLabel("#8b4513")).toBe("Personalizada");
    expect(tagColorLabel("azul")).toBe("Personalizada");
  });
});
