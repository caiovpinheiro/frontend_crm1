import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const files = readdirSync("src/styles").filter((f) => /^d4-.*\.css$/.test(f));
const css = (f: string) => readFileSync(`src/styles/${f}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("botão principal da D4 no celular", () => {
  it("nenhuma regra geral esconde o nome: só ícone é decisão de cada tela", () => {
    // `.d4-btn-primary` sozinho, sem a tela na frente, valeria para o CRM inteiro.
    const general = /(^|[\n,}{])\s*\.ui-d4 \.d4-btn-primary(:\S+)?\s*(>\s*span\s*)?\{[^}]*(clip-path: inset|width:)/;
    expect(files.filter((f) => general.test(css(f)))).toEqual([]);
  });

  it("o Salvar de editar item de produto segue só com o ícone, como no protótipo", () => {
    expect(css("d4-ficha-produtos.css")).toMatch(
      /@media \(max-width: 760px\) \{\s*\.ui-d4 \.d4-prod-edit-a > \.d4-btn-primary \{ width: var\(--control-h-md\); padding: 0; \}\s*\.ui-d4 \.d4-prod-edit-a > \.d4-btn-primary > span \{[^}]*clip-path: inset\(50%\)/,
    );
  });
});
