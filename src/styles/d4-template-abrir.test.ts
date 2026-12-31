/**
 * Cartão da lista de templates: "Abrir" é o botão secundário do protótipo dentro de cartão
 * (fundo de campo, sem sombra), não o branco dos controles soltos na página.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(process.cwd(), "src/styles/d4-config-j2.css"), "utf8");
const SEL = ".ui-d4 .d4-j2-tplact > .d4-btn:not(.d4-btn-primary):not([data-variant])";

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  return start < 0 ? "" : css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
}

describe("Templates do WhatsApp: botão Abrir do cartão (D4)", () => {
  it("fica em fundo de campo e sem sombra", () => {
    expect(rule(SEL)).toContain("background: var(--d-field);");
    expect(rule(SEL)).toContain("box-shadow: none;");
  });

  it("ao passar o mouse usa o tom de campo mais forte", () => {
    expect(rule(`${SEL}:hover`)).toContain("background: var(--d-field-hover);");
  });
});
