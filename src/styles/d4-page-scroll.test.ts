import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/styles/globals-v2.css"), "utf8");

describe("área que rola a página (D4)", () => {
  it("é a referência dos elementos absolutos, sem criar camada", () => {
    const m = css.match(/\.ui-d4 \[data-page-scroll\], \.ui-d4 main\.overflow-auto \{([^}]*)\}/);
    expect(m?.[1]).toMatch(/position:\s*relative/);
    expect(m?.[1]).not.toMatch(/z-index/);
  });

  it("a moldura em volta não corta o contorno de foco do cabeçalho", () => {
    expect(css).toMatch(/\.ui-d4 div:has\(> \[data-page-scroll\]\) \{ overflow: visible; \}/);
  });
});
