/** @vitest-environment jsdom */
/** Véu do passeio guiado: no tema escuro da nova interface é o véu das janelas; no resto, o de sempre. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

const driver = vi.hoisted(() => vi.fn((_config: { overlayColor: string; overlayOpacity: number; onHighlighted: (el: Element) => void }) => ({ drive: vi.fn(), destroy: vi.fn(), getConfig: () => ({}), getActiveStep: () => undefined })));
vi.mock("driver.js", () => ({ driver }));
vi.mock("driver.js/dist/driver.css", () => ({}));
vi.mock("./tour-registry", () => ({
  getTour: () => ({ id: "t", steps: [{ title: "Passo", description: "Texto" }] }),
}));

import { startPageTour } from "./start-tour";

const root = document.documentElement;
afterEach(() => {
  root.className = "";
  root.removeAttribute("style");
  driver.mockClear();
});

function veil(classes: string, text: string) {
  root.className = classes;
  root.style.setProperty("--text-primary", text);
  startPageTour("t");
  const { overlayColor, overlayOpacity } = driver.mock.calls[0][0];
  return { overlayColor, overlayOpacity };
}

describe("véu do passeio guiado", () => {
  it("nova interface no escuro: véu das janelas, com a transparência dele", () => {
    expect(veil("ui-d4 v2-dark dark", "white")).toEqual({ overlayColor: "var(--backdrop)", overlayOpacity: 1 });
  });

  it.each([
    ["nova interface no claro", "ui-d4", "black"],
    ["clássica no claro", "", "black"],
    ["clássica no escuro", "v2-dark dark", "white"],
  ])("%s: não muda", (_nome, classes, text) => {
    expect(veil(classes, text)).toEqual({ overlayColor: text, overlayOpacity: 0.42 });
  });
});

/** Contorno de fora do desenho do véu, depois que o passeio marca um alvo. */
async function outerPath(classes: string) {
  root.className = classes;
  document.body.innerHTML = '<button>Alvo</button><svg class="driver-overlay"><path /></svg>';
  startPageTour("t");
  driver.mock.calls[0][0].onHighlighted(document.querySelector("button")!);
  await new Promise((r) => setTimeout(r, 60));
  return document.querySelector("path")!.getAttribute("d")!.split("Z")[0];
}

describe("contorno do alvo do passeio", () => {
  const css = readFileSync(join(__dirname, "product-tour.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("só a nova interface no escuro risca o recorte, com o token de foco", () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => /\bstroke\b/.test(m[2]));
    expect(rules.map((m) => m[1].trim())).toEqual([":root.ui-d4.v2-dark .driver-overlay path"]);
    expect(rules[0][2]).toMatch(/stroke:\s*var\(--focus-ring-color\);\s*stroke-width:\s*var\(--focus-ring-width\);/);
  });

  it("nova no escuro: a borda de fora passa da tela, para o traço não riscar a janela", async () => {
    const [w, h] = [window.innerWidth, window.innerHeight];
    expect(await outerPath("ui-d4 v2-dark dark")).toBe(`M${w + 8},-8L-8,-8L-8,${h + 8}L${w + 8},${h + 8}L${w + 8},-8`);
  });

  it.each([
    ["nova no claro", "ui-d4"],
    ["clássica no claro", ""],
    ["clássica no escuro", "v2-dark dark"],
  ])("%s: desenho de sempre", async (_nome, classes) => {
    const [w, h] = [window.innerWidth, window.innerHeight];
    expect(await outerPath(classes)).toBe(`M${w},0L0,0L0,${h}L${w},${h}L${w},0`);
  });
});
