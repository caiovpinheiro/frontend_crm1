/**
 * Trava de cartões e tokens da nova interface (D4). O valor escrito à mão não pode voltar a crescer:
 * use --d-type-*, --radius-card/-shell/-popover e --primary-hover.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const arquivos = readdirSync(__dirname).filter((f) => /^d4.*\.css$/.test(f));
const ler = (f: string) => readFileSync(join(__dirname, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Letra com tamanho escrito à mão. Só desça este número: quem trocar por token abaixa o teto. */
const TETO_LETRAS = 652;

/** Janelas, menus, calendário e botão genérico: mudam junto com as próprias peças. */
const PECAS_GENERICAS = new Set(["d4-overlays.css", "d4-period.css", "d4-filtros-salvos.css"]);
const SELETOR_GENERICO = /\.d4-(menu|btn-primary)\b/;

describe("cartões e tokens da nova interface", () => {
  it("a contagem de letras escritas à mão não sobe", () => {
    const n = arquivos.reduce(
      (s, f) => s + (ler(f).match(/(?<![-\w])font(?:-size)?: ?[^;{}]*?(?<![\w-])\d[\d.]*(?:px|rem)/g)?.length ?? 0),
      0,
    );
    expect(n).toBeLessThanOrEqual(TETO_LETRAS);
  });

  it("raio de cartão, painel e balão e o azul do mouse em cima saem de token", () => {
    const fora: string[] = [];
    for (const f of arquivos) {
      if (PECAS_GENERICAS.has(f) || f === "d4-tokens.css") continue;
      for (const m of ler(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (SELETOR_GENERICO.test(m[1])) continue;
        if (/radius: ?[^;]*(?<![\w.])(18|20|28)px/.test(m[2]) || /var\(--primary\) 88%, black/.test(m[2])) {
          fora.push(`${f}: ${m[1].trim()}`);
        }
      }
    }
    expect(fora).toEqual([]);
  });
});
