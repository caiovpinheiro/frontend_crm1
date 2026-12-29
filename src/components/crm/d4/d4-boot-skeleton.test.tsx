/** @vitest-environment jsdom */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { UI_D4_CLASS } from "@/lib/ui-variant";

import { D4BootSkeleton } from "./d4-boot-skeleton";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Tela() {
  return <p>{useUiD4Active() ? "nova" : "atual"}</p>;
}
const App = () => (
  <main>
    <D4BootSkeleton />
    <Tela />
  </main>
);

let host: HTMLDivElement;
let root: Root | null = null;
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_UI_D4_TOGGLE", "1");
  host = document.createElement("div");
  document.body.append(host);
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  document.documentElement.classList.remove(UI_D4_CLASS);
  vi.unstubAllEnvs();
});

describe("D4BootSkeleton", () => {
  it("vai no HTML do servidor, escondida e fora da leitura de tela", () => {
    host.innerHTML = renderToString(<App />);
    const capa = host.querySelector<HTMLElement>(".d4-boot");
    expect(capa?.style.display).toBe("none");
    expect(capa?.getAttribute("aria-hidden")).toBe("true");
    expect(host.querySelector("p")?.textContent).toBe("atual");
  });

  it("sem a flag de build não existe", () => {
    vi.stubEnv("NEXT_PUBLIC_UI_D4_TOGGLE", "");
    expect(renderToString(<App />)).toBe("<main><p>atual</p></main>");
  });

  for (const ui of ["nova", "atual"] as const) {
    it(`interface ${ui}: hidrata sem erro, a capa sai e não sobra nada no DOM`, () => {
      document.documentElement.classList.toggle(UI_D4_CLASS, ui === "nova");
      host.innerHTML = renderToString(<App />);
      const onRecoverableError = vi.fn();
      act(() => {
        root = hydrateRoot(host, <App />, { onRecoverableError });
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(host.innerHTML).toBe(`<main><p>${ui}</p></main>`);
    });
  }

  it("toda página do CRM com <Suspense> leva a capa dentro dele", () => {
    const app = join(process.cwd(), "src/app/(app)");
    const pages = (readdirSync(app, { recursive: true }) as string[])
      .filter((f) => f.endsWith("page.tsx") && !f.endsWith("client-page.tsx"))
      .map((f) => [f, readFileSync(join(app, f), "utf8")] as const)
      .filter(([, src]) => src.includes("<Suspense"));
    expect(pages.length).toBeGreaterThan(20);
    // Página e layout não podem importar o mesmo componente de cliente (erro de
    // hidratação #418): ver d4-boot-skeleton-page.tsx.
    expect(pages.filter(([, src]) => src.includes('/d4-boot-skeleton"')).map(([f]) => f)).toEqual([]);
    expect(readFileSync(join(app, "layout.tsx"), "utf8")).not.toContain("d4-boot-skeleton-page");
    expect(pages.filter(([, src]) => !/<Suspense[^>]*>\s*<D4BootSkeletonPage \/>/.test(src)).map(([f]) => f)).toEqual([]);
  });
});
