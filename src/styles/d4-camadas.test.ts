/**
 * Menus e seletores da D4 moram no <body>. Aberto de dentro de uma folha do celular (`.d4-sheet-wrap`) ou do
 * painel da barra lateral (`.d4-navpop`), o menu precisa ficar na frente deles: "Alterar status" abria atrás.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(join(__dirname, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const pieces = read("d4-pieces.css");
const overlays = read("d4-overlays.css");
const z = (css: string, selector: string) =>
  Number(css.match(new RegExp(`${selector.replace(/[.]/g, "\\.")}\\s*\\{[^}]*z-index:\\s*(\\d+)`))?.[1]);
const tokens = read("d4-tokens.css");
const lifted = Number(tokens.match(/:root\.ui-d4:has\(\.d4-sheet-wrap\), :root\.ui-d4:has\(\.d4-navpop\)\s*\{\s*--z-popover:\s*(\d+)/)?.[1]);

describe("camadas da D4 por cima da folha e do painel", () => {
  it.each([".ui-d4 .d4-sheet-wrap", ".ui-d4 .d4-navpop"])("menu aberto de %s fica na frente", (selector) => {
    const base = z(pieces, selector);
    expect(base).toBeGreaterThan(0);
    expect(lifted).toBeGreaterThan(base);
  });

  it.each([".ui-d4 .d4-layer", ".ui-d4 .d4-menu-layer[data-sheet]"])("%s usa --z-popover", (selector) => {
    expect(overlays).toContain(`${selector} {`);
    const body = overlays.slice(overlays.indexOf(`${selector} {`)).split("}")[0];
    expect(body).toContain("z-index: var(--z-popover");
  });
});
