/** @vitest-environment jsdom */
import { readFileSync } from "node:fs";
import path from "node:path";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CheckboxGlass } from "@/components/crm/checkbox-glass";
import { D4FilterRow } from "@/components/crm/d4/d4-filter-panel";

/** Seletores da regra de 20 px que miram `role="checkbox"`, como estão no CSS. */
const css = readFileSync(path.resolve(process.cwd(), "src/styles/d4-controles.css"), "utf8");
const regra = /\.ui-d4 :where\((button\[role="checkbox"\][^{]*)\) \{ width: 20px; height: 20px; \}/.exec(css)?.[1] ?? "";
const alvos = (raiz: Element) => [...raiz.querySelectorAll(regra)];

afterEach(cleanup);

describe("caixa de 20 px da nova interface", () => {
  it("pega a caixa do CheckboxGlass, com e sem área de toque", () => {
    expect(regra).not.toBe("");
    const a = render(<CheckboxGlass checked aria-label="Linha" />).container;
    expect(alvos(a)).toEqual([a.querySelector("button")]);
    const b = render(<CheckboxGlass checked touchTarget aria-label="Linha" />).container;
    expect(alvos(b)).toEqual([b.querySelector("button"), b.querySelector("button > span")]);
  });

  it("não trava a altura das linhas de filtro nem do nome dentro delas", () => {
    const nome = "Origem com nome muito comprido que ocupa mais de uma linha";
    const linha = render(<D4FilterRow kind="checkbox" checked onClick={() => {}}>{nome}</D4FilterRow>).container;
    expect(linha.querySelector('button[role="checkbox"]')).not.toBeNull();
    expect(alvos(linha)).toEqual([]);
    const inbox = render(<button type="button" role="checkbox" aria-checked className="d4-f2-li"><span>{nome}</span></button>).container;
    expect(alvos(inbox)).toEqual([]);
  });
});
