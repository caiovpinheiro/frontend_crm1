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

  it("só a moldura de página com campo de busca no cabeçalho deixa de recortar (contorno de foco)", () => {
    expect(css).toContain(".ui-d4 div:has(> [data-page-scroll]):has(> :not([data-page-scroll]) .d4-ph-search) { overflow: visible; }");
    expect(css).not.toContain(".ui-d4 div:has(> [data-page-scroll]) { overflow"); 
  });
});
