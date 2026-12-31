/**
 * O <main> do /email não tem respiro lateral e recorta (`overflow-hidden`): margem lateral negativa
 * num filho vira sobra escondida, e focar ou rolar até um botão empurra a página de lado.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "d4-email.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const start = css.indexOf("@media (max-width: 760px) {");
const phone = css.slice(start, css.indexOf("\n}", start));
const body = (selector: string) => phone.split(`${selector} {`)[1]?.split("}")[0] ?? "";

describe("/email no celular não tem sobra lateral", () => {
  it.each([".ui-d4 .d4-em-folders", ".ui-d4 .d4-em-scroll"])("%s fica dentro da página", (selector) => {
    expect(body(selector)).toMatch(/margin: 0;/);
  });

  it("nenhuma regra do celular usa margem lateral negativa", () => {
    expect(phone).not.toMatch(/margin(?:-inline|-left|-right)?:[^;]*-\d/);
  });
});
