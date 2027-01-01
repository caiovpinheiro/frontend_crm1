/**
 * Trava de desempenho: `:has()` no <html> ou no <body> faz o navegador refazer o visual da página inteira a cada
 * elemento que entra ou sai (Dashboard: 1280 ms em vez de 250 ms). Use um atributo posto pelo componente.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, it } from "vitest";

it("nenhuma regra usa :has() no <html> nem no <body>", () => {
  const fora: string[] = [];
  for (const f of readdirSync(__dirname).filter((n) => n.endsWith(".css"))) {
    const css = readFileSync(join(__dirname, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/(?:^|[\s,}])((?::root|html|body|\.ui-d4)[^\s,{>~+]*:has\()/g)) {
      fora.push(`${f}: ${m[1]}`);
    }
  }
  expect(fora).toEqual([]);
});
