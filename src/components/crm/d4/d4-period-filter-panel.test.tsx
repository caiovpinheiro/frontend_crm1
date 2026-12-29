/** @vitest-environment jsdom */
/** Período dentro do painel de filtros: o nome aparece sempre; na barra da tela o celular mostra só o ícone. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { D4Period } from "@/components/crm/d4";
import { FilterColumnsModal } from "@/components/crm/filter-columns-modal";

afterEach(() => cleanup());

const css = (f: string) => readFileSync(join(process.cwd(), "src/styles", f), "utf8");

describe("período no painel de filtros (D4)", () => {
  it("o botão fica dentro do painel `.d4-fp`, com o nome escrito", () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    render(
      <FilterColumnsModal open onClose={() => {}} onApply={() => {}} onClear={() => {}} count={0} labelledBy="Filtros">
        <D4Period className="d4-fbtn" label="Criação" value={{ from: "", to: "" }} onChange={() => {}} />
      </FilterColumnsModal>,
    );
    expect(document.querySelector(".d4-fp .d4-per-trigger.d4-fbtn > span")!.textContent).toBe("Criação");
  });

  it("a regra do painel vale em qualquer largura e a da barra no celular continua", () => {
    const period = css("d4-period.css");
    const at = period.indexOf(".ui-d4 .d4-fp .d4-per-trigger.d4-fbtn > span { position: static;");
    expect(at).toBeGreaterThan(-1);
    // Fora de @media: nenhuma chave aberta antes dela.
    const before = period.slice(0, at);
    expect(before.split("{").length).toBe(before.split("}").length);
    expect(css("d4-pieces.css")).toContain(".ui-d4 .d4-fbtn > span:not(.d4-count) { position: absolute; width: 1px;");
  });
});
