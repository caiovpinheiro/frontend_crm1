/** Campo com letra menor que 16px faz o iPhone ampliar a tela: a regra vale para todos, só na D4 e só em celular/toque. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("./globals-v2.css", import.meta.url)), "utf8");

describe("campos de digitar no celular (D4)", () => {
  it("16px em input, textarea, select e texto editável, dentro da media de celular e toque", () => {
    const block = /@media \(max-width: 767px\), \(pointer: coarse\) \{\n((?: {2}html\.ui-d4 [^\n]*\n)+)\}/.exec(css);
    expect(block).not.toBeNull();
    const rules = block![1]!.trim().split("\n");
    expect(rules).toHaveLength(4);
    for (const r of rules) expect(r).toMatch(/^\s*html\.ui-d4 :where\(.*\) \{ font-size: 16px !important; \}$/);
    expect(rules[0]).toContain(":not(.d4-kn-title)");
    for (const el of ["textarea", "select", '[contenteditable="true"]']) expect(block![1]).toContain(`:where(${el})`);
  });
});
