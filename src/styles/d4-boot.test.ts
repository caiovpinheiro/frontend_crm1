/**
 * Catraca da capa da primeira pintura (D4): só vale com `ui-d4`, usa a largura da
 * barra de verdade e tem prazo próprio, sem JavaScript, para nunca prender a tela.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "d4-boot.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const v2 = readFileSync(join(__dirname, "globals-v2.css"), "utf8");
const selectors = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) =>
  m[1].split(",").map((s) => s.trim()),
);

describe("d4-boot.css", () => {
  it("todo seletor depende da classe ui-d4 e só estiliza a capa", () => {
    expect(selectors.length).toBeGreaterThan(5);
    expect(selectors.filter((s) => !/^\.ui-d4( >)? \.d4-boot/.test(s))).toEqual([]);
  });

  it("a capa some sozinha: animação com prazo que termina escondida", () => {
    expect(css).toMatch(/> \.d4-boot:has\(~ body \.v2-nav-rail-fixed\) \{[^}]*pointer-events: none;[^}]*animation: d4-boot-out 1ms linear 10s forwards/);
    expect(v2).toMatch(/@keyframes d4-boot-out \{\s*from, to \{ visibility: hidden; \}/);
    // Sem a animação a capa não teria prazo: nada pode desligá-la.
    expect(css).not.toMatch(/animation:\s*none/);
    expect(css).not.toMatch(/visibility:/);
  });

  it("a barra da capa segue as variáveis da barra de verdade: largura, escala e cor", () => {
    const rail = css.match(/\.d4-boot-rail \{([^}]*)\}/)?.[1] ?? "";
    expect(rail).toContain("width: var(--nav-rail-w)");
    expect(rail).toContain("calc(24px * var(--d4-rail-scale, 1))");
    expect(rail).toContain("background: var(--d4-rail-bg, var(--panel))");
  });
});
