/**
 * Catraca dos tokens da nova interface (D4): sem a classe `ui-d4` no <html>
 * o arquivo não pode mudar nada. Todo seletor exige `.ui-d4`, só há
 * variáveis CSS e as fontes da produção (next/font) não são tocadas.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

const css = readFileSync(join(__dirname, "d4-tokens.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

/** Seletores dos blocos de declaração (ignora o cabeçalho de @media). */
function selectors(): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].replace(/^[\s\S]*@media[^{]*$/, "").trim();
    if (sel) out.push(...sel.split(",").map((s) => s.trim()));
  }
  return out;
}

function declarations(): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/\{([^{}]*)\}/g)) {
    for (const d of m[1].split(";")) if (d.trim()) out.push(d.trim());
  }
  return out;
}

describe("d4-tokens.css", () => {
  it("todo seletor depende da classe ui-d4 no <html>", () => {
    const sels = selectors();
    expect(sels.length).toBeGreaterThan(0);
    const fora = sels.filter((s) => !s.startsWith(`:root.${UI_D4_CLASS}`));
    expect(fora).toEqual([]);
  });

  it("só declara variáveis CSS", () => {
    const naoVariavel = declarations().filter((d) => !d.startsWith("--"));
    expect(naoVariavel).toEqual([]);
  });

  it("não troca as fontes da produção", () => {
    expect(css).not.toMatch(/--font-(sans|mono)\s*:/);
  });

  it("o escuro tem mais peso que o claro", () => {
    expect(selectors()).toEqual(
      expect.arrayContaining([`:root.${UI_D4_CLASS}.dark`, `:root.${UI_D4_CLASS}.v2-dark`]),
    );
  });

  it("a escala geral sai de um único token (--d-scale)", () => {
    const ler = (f: string) =>
      readFileSync(new URL(f, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    // 0.93 no computador e 0.85 no celular, até 767px (pedidos do dono);
    // 1 no iPad e no iPhone, como a interface antiga.
    expect(declarations().filter((d) => d.startsWith("--d-scale"))).toEqual([
      "--d-scale: 0.93",
      "--d-scale: 1",
      "--d-scale: 0.85",
      "--d-scale: 1",
    ]);
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).toMatch(
      /@media \(max-width: 767px\) \{\s*:root\.ui-d4 \{ --d-scale: 0\.85; \}\s*@supports \(-webkit-touch-callout: none\) \{\s*:root\.ui-d4 \{ --d-scale: 1; \}/,
    );
    const pieces = [...(ler("./d4-overlays.css") + ler("./d4-pieces.css")).matchAll(/[{;]\s*zoom:\s*([^;}]+)/g)];
    // Única exceção: a barra lateral do computador, 12% menor por decisão do dono (--d4-rail-scale).
    expect(pieces.map((m) => m[1].trim()).filter((v) => !/^var\(--d-scale|^1$/.test(v))).toEqual(["var(--d4-rail-scale, 1)"]);
    expect(ler("./globals-v2.css")).toMatch(
      /html\.ui-d4 \.v2-root \{\s*--v2-scale: var\(--d-scale, 1\);/,
    );
  });
});
