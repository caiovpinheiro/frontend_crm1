/** @vitest-environment jsdom */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { act, use } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { resetD4Boot } from "@/lib/d4-boot";
import { UI_D4_CLASS } from "@/lib/ui-variant";

import { D4BootSkeleton } from "./d4-boot-skeleton";
import { D4BootSuspense } from "./d4-boot-suspense";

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
  resetD4Boot();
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

  it("página com D4BootSuspense: a capa fica até a página assumir, e só na interface nova", async () => {
    for (const ui of ["nova", "atual"] as const) {
      resetD4Boot();
      document.documentElement.classList.toggle(UI_D4_CLASS, ui === "nova");
      let pronta = true;
      let libera = () => {};
      const espera = new Promise<void>((ok) => {
        libera = ok;
      });
      const Pagina = () => {
        if (!pronta) use(espera);
        return <Tela />;
      };
      const Tudo = () => (
        <main>
          <D4BootSkeleton />
          <D4BootSuspense>
            <Pagina />
          </D4BootSuspense>
        </main>
      );
      host.innerHTML = renderToString(<Tudo />);
      expect(host.querySelectorAll(".d4-boot")).toHaveLength(1);
      pronta = false;
      const onRecoverableError = vi.fn();
      await act(async () => {
        root = hydrateRoot(host, <Tudo />, { onRecoverableError });
      });
      expect(host.querySelectorAll(".d4-boot")).toHaveLength(ui === "nova" ? 1 : 0);
      await act(async () => libera());
      expect(host.querySelector(".d4-boot")).toBeNull();
      expect(host.querySelector("p")?.textContent).toBe(ui);
      expect(onRecoverableError).not.toHaveBeenCalled();
      act(() => root?.unmount());
      root = null;
    }
  });

  it("página que sai da tela antes de assumir (erro ou navegação) não prende a capa", async () => {
    resetD4Boot();
    document.documentElement.classList.add(UI_D4_CLASS);
    let pronta = true;
    const nunca = new Promise<void>(() => {});
    const Pagina = () => {
      if (!pronta) use(nunca);
      return <p>página</p>;
    };
    const Tudo = ({ saiu = false }: { saiu?: boolean }) => (
      <main>
        <D4BootSkeleton />
        {saiu ? (
          <p>outra</p>
        ) : (
          <D4BootSuspense>
            <Pagina />
          </D4BootSuspense>
        )}
      </main>
    );
    host.innerHTML = renderToString(<Tudo />);
    pronta = false;
    await act(async () => {
      root = hydrateRoot(host, <Tudo />);
    });
    expect(host.querySelector(".d4-boot")).not.toBeNull();
    await act(async () => root?.render(<Tudo saiu />));
    expect(host.querySelector(".d4-boot")).toBeNull();
    // Voltar para uma página dessas, navegando, não traz a capa de novo.
    await act(async () => root?.render(<Tudo />));
    expect(host.querySelector(".d4-boot")).toBeNull();
  });

  it("D4BootSuspense sem a flag é o <Suspense> puro", () => {
    vi.stubEnv("NEXT_PUBLIC_UI_D4_TOGGLE", "");
    expect(renderToString(<D4BootSuspense>oi</D4BootSuspense>)).toBe("<!--$-->oi<!--/$-->");
  });

  it("página do CRM usa D4BootSuspense no lugar de <Suspense>, e a capa só entra pelo layout", () => {
    const app = join(process.cwd(), "src/app/(app)");
    const pages = (readdirSync(app, { recursive: true }) as string[])
      .filter((f) => /(^|\/)page\.tsx$/.test(f))
      .map((f) => [f, readFileSync(join(app, f), "utf8")] as const);
    expect(pages.filter(([, src]) => src.includes("<D4BootSuspense>")).length).toBeGreaterThan(20);
    expect(pages.filter(([, src]) => src.includes("<Suspense")).map(([f]) => f)).toEqual([]);
    expect(pages.filter(([, src]) => src.includes("d4-boot-skeleton")).map(([f]) => f)).toEqual([]);
  });
});
