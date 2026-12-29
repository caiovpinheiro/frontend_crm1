/**
 * Flow com um negócio aberto (D4). A tela depende de dezenas de buscas, então o contrato é
 * conferido no código e no CSS, como em `sales-hub-tablet-layout.test.ts`.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const view = read("../sales-hub-view.tsx");
const host = read("../sales-hub-host.tsx");
const css = read("../../../styles/d4-pipeline.css");

describe("Flow com negócio aberto (D4)", () => {
  it("painel do negócio fechado: fora do foco e da leitura, só na nova interface", () => {
    const aside = view.slice(view.indexOf("<aside"), view.indexOf("<DealDetailPanel"));
    expect(aside).toContain("aria-hidden={!detailsOpen}");
    expect(aside).toContain("inert={d4 && !detailsOpen ? true : undefined}");
  });

  it("celular: o título do cabeçalho some e entra um título para o leitor de tela, um de cada vez", () => {
    expect(host).toContain('{d4 && activeDealId ? <h1 className="d4-sr d4-fl-h1">Pipeline</h1> : null}');
    const mobile = css.slice(css.indexOf("@media (max-width: 767px) {\n  .ui-d4 .d4-fl-host[data-fl-deal] > :first-child"));
    expect(mobile).toMatch(/^@media \(max-width: 767px\) \{\n[^}]*display: none; \}/);
    expect(css).toMatch(/@media \(min-width: 768px\) \{\n {2}\.ui-d4 \.d4-fl-h1 \{ display: none; \}/);
  });
});
