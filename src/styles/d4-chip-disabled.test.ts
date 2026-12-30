import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const css = (file: string) => readFileSync(new URL(`./${file}`, import.meta.url), "utf8");

describe("filtro em pílula desligado", () => {
  it.each([
    ["d4-tchip", "d4-pieces.css"],
    ["d4-chip", "d4-contatos.css"],
  ])("%s: regra geral para disabled e aria-disabled, esmaecida e com cursor de bloqueado", (name, file) => {
    const rule = css(file)
      .split("\n")
      .find((l) => l.startsWith(`.ui-d4 .${name}:disabled, .ui-d4 .${name}[aria-disabled="true"] {`));
    expect(rule).toContain("opacity: 0.65");
    expect(rule).toContain("cursor: not-allowed");
  });

  it("os botões de resposta já usados no teste do agente continuam sem esmaecer", () => {
    expect(css("d4-pieces.css")).toContain(".ui-d4 .d4-ag-qr > .d4-tchip:disabled { opacity: 1; cursor: default; }");
  });
});
