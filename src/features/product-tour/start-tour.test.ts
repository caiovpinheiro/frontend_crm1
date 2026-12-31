/** @vitest-environment jsdom */
/** Véu do passeio guiado: no tema escuro da nova interface é o véu das janelas; no resto, o de sempre. */
import { afterEach, describe, expect, it, vi } from "vitest";

const driver = vi.hoisted(() => vi.fn((_config: { overlayColor: string; overlayOpacity: number }) => ({ drive: vi.fn(), destroy: vi.fn(), getConfig: () => ({}), getActiveStep: () => undefined })));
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
