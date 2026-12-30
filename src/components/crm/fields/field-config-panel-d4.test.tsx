/** @vitest-environment jsdom */
/** Configurar campos dentro da ficha: o botão primário continua azul (legível) e o texto fala português. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

it("o branco dos botões do bloco não pega o primário nem o de ícone", () => {
  const css = read("src/styles/d4-ficha.css");
  const rules = css
    .split("\n")
    .filter((l) => l.startsWith(".ui-d4 .d4-ficha-blk .d4-btn") && l.includes("background: var(--card)") && !l.includes(":hover"))
    .map((l) => l.slice(0, l.indexOf("{")).trim());
  expect(rules.length).toBeGreaterThan(0);
  document.body.innerHTML =
    '<div class="ui-d4"><section class="d4-ficha-blk"><button id="p" class="d4-btn d4-btn-primary"></button><button id="c" class="d4-btn"></button><button id="i" class="d4-btn" data-variant="icon"></button></section></div>';
  const white = (id: string) => rules.some((sel) => document.getElementById(id)!.matches(sel));
  expect(white("p")).toBe(false);
  expect(white("i")).toBe(false);
  expect(white("c")).toBe(true);
});

it("diz quem vê a configuração em português", () => {
  const src = read("src/components/crm/fields/field-config-panel-d4.tsx");
  expect(src).toContain("Visível apenas para admin e gestor");
  expect(src).not.toContain("admin / manager");
});
