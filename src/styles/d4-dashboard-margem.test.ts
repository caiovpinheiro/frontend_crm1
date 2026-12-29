/** Dashboard (D4): a área que rola vai até as bordas sem margem negativa; quem dá o recuo é o cabeçalho e o padding dela. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, it } from "vitest";

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8");

it("Dashboard: nenhuma margem negativa na área que rola", () => {
  const rules = read("./d4-pieces.css").match(/\.ui-d4 \.d4-dz-main > [^{]*\{[^}]*\}/g) ?? [];
  expect(rules).toHaveLength(4);
  for (const r of rules) expect(r).not.toMatch(/margin[^;]*-\d/);
  expect(read("./globals-v2.css")).toMatch(/:has\(> \.d4-dz-main\) \{ column-gap: 0; padding-inline: 0; \}/);
});
