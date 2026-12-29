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

  it("celular, negócio aberto por link fora desta página do funil: conversa no lugar da fila, com Voltar", () => {
    expect(view).toContain("const dealOnScreen = Boolean(activeDeal) || (d4 && Boolean(activeDealId));");
    expect(view).toContain('!dealOnScreen && "hidden md:flex"');
    expect(view).toMatch(/dealOnScreen\s*\? "hidden min-w-0 md:flex"/);
    expect(view).toMatch(/d4-fl-solo md:hidden">\s*<button[^>]*onClick=\{handleDeselectDeal\}/);
    expect(host).toContain("dealMissing={dealFailed && !dealDetail}");
  });
});
