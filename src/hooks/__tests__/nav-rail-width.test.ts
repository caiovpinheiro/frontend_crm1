import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/** A Inbox calcula as colunas com a largura da barra: o CSS e o hook têm de dizer o mesmo. */
describe("largura da barra na nova interface", () => {
  const css = readFileSync(resolve(process.cwd(), "src/styles/globals-v2.css"), "utf8");
  const hook = readFileSync(resolve(process.cwd(), "src/hooks/use-viewport-width.ts"), "utf8");
  const cssWidth = (selector: string) =>
    Number(css.split(`${selector} {`)[1]?.match(/^\s*--nav-rail-w: (\d+)px/)?.[1]);

  it.each([
    ["hybrid", "html.ui-d4"],
    ["compact", 'html.ui-d4[data-nav-mode="compact"]'],
    ["expanded", 'html.ui-d4[data-nav-mode="expanded"]'],
  ])("%s", (mode, selector) => {
    const hookWidth = Number(hook.match(new RegExp(`${mode}: (\\d+)`))?.[1]);
    expect(cssWidth(selector)).toBeGreaterThan(0);
    expect(hookWidth).toBe(cssWidth(selector));
  });
});
