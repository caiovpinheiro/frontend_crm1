/**
 * Dentro do `.v2-root` a D4 tem `zoom: var(--d-scale)` (0.85 no celular). Área segura e
 * alturas da janela (`env()`, `dvh`) são px da janela: sem ÷ --d-scale o `zoom` as encolhe
 * de novo e sobra faixa vazia, o conteúdo é cortado ou a barra entra na área do sistema.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(join(__dirname, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Corpo de todas as regras com exatamente este seletor. */
function bodies(css: string, selector: string): string[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => m[2]);
}

/** Unidades da janela sem a divisão pela escala logo em seguida. */
const RAW = /(env\(safe-area-inset-(?:top|bottom), 0px\)|\d+(?:dvh|vh|vw))(?!\s*\/\s*var\(--(?:d|v2)-scale, 1\))/g;

const RULES: Array<[file: string, selector: string]> = [
  ["d4-pieces.css", ".ui-d4 .d4-tabbar"],
  ["d4-pieces.css", ".ui-d4 .d4-sheet"],
  ["d4-pieces.css", ".ui-d4 .d4-smap"],
  ["d4-pieces.css", ".ui-d4 .d4-col-list"],
  ["d4-pieces.css", ".ui-d4 .d4-ix-mconv"],
  ["d4-pieces.css", ".ui-d4 .d4-cal-tg-body"],
  ["d4-pieces.css", ".ui-d4 .d4-ag-log"],
  ["d4-page.css", ".ui-d4 .d4-selbar"],
  ["d4-page.css", '.ui-d4 .d4-selbar[data-placement="fixed"]'],
  ["d4-pipeline.css", ".ui-d4 .d4-deal-404"],
  ["d4-chat.css", ".ui-d4 .d4-chat-aside"],
  ["d4-template-painel.css", ".ui-d4 .d4-tplp"],
  ["d4-config-s1.css", ".ui-d4 .d4-s1-thread"],
  ["d4-ligacoes.css", ".ui-d4 .d4-cl-dock:not([data-inline])"],
];

describe("medidas da janela dentro da área em escala da D4", () => {
  it.each(RULES)("%s: %s divide por --d-scale", (file, selector) => {
    const found = bodies(read(file), selector);
    expect(found.length).toBeGreaterThan(0);
    expect(found.flatMap((b) => b.match(RAW) ?? [])).toEqual([]);
    expect(found.join()).toContain("-scale, 1)");
  });

  it("globals-v2.css: folgas da tela no celular D4 dividem a área segura", () => {
    const d4 = [...read("globals-v2.css").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter((m) => m[1].includes("ui-d4") && m[1].includes(".v2-screen"))
      .map((m) => m[2]);
    expect(d4.join()).toContain("env(safe-area-inset-bottom, 0px) / var(--d-scale, 1)");
    expect(d4.flatMap((b) => b.match(RAW) ?? [])).toEqual([]);
  });
});
