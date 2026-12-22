/**
 * Catraca do CSS da base das Configurações (D4): mesmas regras do d4-pieces.css — todo
 * seletor depende de `ui-d4`, só classes `.d4-`, nada de @keyframes e só
 * variáveis `--d4-*` são definidas.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

const raw = readFileSync(join(__dirname, "d4-settings.css"), "utf8");
const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");

function selectors(): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].replace(/^[\s\S]*@media[^{]*$/, "").trim();
    if (sel) out.push(...sel.split(",").map((s) => s.trim()));
  }
  return out;
}

describe("d4-settings.css", () => {
  it("todo seletor depende da classe ui-d4", () => {
    const sels = selectors();
    expect(sels.length).toBeGreaterThan(20);
    expect(sels.filter((s) => !s.startsWith(`.${UI_D4_CLASS} `))).toEqual([]);
  });

  it("só estiliza classes próprias da D4", () => {
    const alvo = selectors().map((s) => s.slice(UI_D4_CLASS.length + 2));
    expect(alvo.filter((s) => !/^(a|button)?\.d4-|^\[data-d4-/.test(s))).toEqual([]);
  });

  it("não cria @keyframes nem define variáveis fora de --d4-*, --glass-* e --orbita-*", () => {
    expect(css).not.toMatch(/@keyframes/);
    const defs = [...css.matchAll(/(^|[;{\s])(--[a-z0-9-]+)\s*:/g)].map((m) => m[2]);
    // Exceção desta base: as variáveis de vidro (--glass-*), só no corpo das Configurações.
    // e as do Bwipo Chat (--orbita-*), na tela do chat.
    expect(
      defs.filter((d) => !d.startsWith("--d4-") && !d.startsWith("--glass-") && !d.startsWith("--orbita-")),
    ).toEqual([]);
  });

  it("não usa :is() com vírgula", () => {
    expect(css).not.toMatch(/:is\([^)]*,/);
  });
});
