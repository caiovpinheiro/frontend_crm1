/**
 * Catraca dos CSS do lote I (Grupos WhatsApp, Keeps, Bwipo Chat): mesmas regras de d4-pieces.css
 * (tudo sob `.ui-d4`, só classes `.d4-*`, sem redefinir tokens fora de `--d4-`, sem @keyframes).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const FILES = ["d4-grupos.css", "d4-keeps.css", "d4-chat.css"].filter((f) => existsSync(join(__dirname, f)));
const css = FILES.map((f) => readFileSync(join(__dirname, f), "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");

function selectors(): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].replace(/^[\s\S]*@media[^{]*$/, "").trim();
    if (sel) out.push(...sel.split(",").map((s) => s.trim()));
  }
  return out;
}

describe("CSS do lote I", () => {
  it("existe e está importado no globals.css", () => {
    expect(FILES.length).toBeGreaterThan(0);
    const g = readFileSync(join(__dirname, "../app/globals.css"), "utf8");
    for (const f of FILES) expect(g).toContain(`../styles/${f}`);
  });
  it("todo seletor começa por .ui-d4 e mira classes .d4-", () => {
    const fora = selectors().filter((s) => !/^\.ui-d4 (a|button)?\.d4-/.test(s));
    expect(fora).toEqual([]);
  });
  it("sem @keyframes e sem tokens fora de --d4-", () => {
    expect(css).not.toMatch(/@keyframes/);
    const decl = [...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
    expect(decl.filter((d) => !d.startsWith("--d4-"))).toEqual([]);
  });
});
