/** @vitest-environment jsdom */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { act, use } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { D4BootSuspense } from "@/components/crm/d4/d4-boot-suspense";
import { UiVariantApplier } from "@/components/providers/ui-variant-applier";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { D4_BOOT_HTML, D4_BOOT_PAGES, d4BootScript, pageFinishesD4Boot } from "@/lib/d4-boot";
import { UI_D4_CLASS } from "@/lib/ui-variant";

const nav = vi.hoisted(() => ({ path: "/inbox" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
vi.mock("@/hooks/use-ui-variant", () => ({ useApplyUiVariant: () => {} }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const html = document.documentElement;
const capa = () => document.getElementById("d4-boot");
const roda = (path = "/inbox") =>
  new Function("el", "location", d4BootScript(true))(html, { pathname: path });

let host: HTMLDivElement;
let root: Root | null = null;
beforeEach(() => {
  nav.path = "/inbox";
  html.classList.add(UI_D4_CLASS);
  host = document.createElement("div");
  document.body.append(host);
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  capa()?.remove();
  html.classList.remove(UI_D4_CLASS);
});

describe("d4BootScript", () => {
  it("cria a capa fora do <body>, escondida e fora da leitura de tela", () => {
    roda();
    expect(capa()?.parentElement).toBe(html);
    expect(capa()?.style.display).toBe("none");
    expect(capa()?.getAttribute("aria-hidden")).toBe("true");
    expect(capa()?.querySelector(".d4-boot-rail")).not.toBeNull();
    expect(capa()?.querySelector("a,button,input,[tabindex]")).toBeNull();
    expect(capa()?.textContent).toBe("");
  });

  it("não cria nada na interface atual, no Admin nem sem a flag de build", () => {
    roda("/admin");
    roda("/admin/billing");
    html.classList.remove(UI_D4_CLASS);
    roda();
    expect(capa()).toBeNull();
    expect(d4BootScript(false)).toBe("");
  });

  it("o endereço não entra no HTML", () => {
    roda('/inbox/"><img src=x>');
    const fixa = document.createElement("div");
    fixa.innerHTML = D4_BOOT_HTML;
    expect(capa()?.innerHTML).toBe(fixa.innerHTML);
    expect(d4BootScript(true)).not.toMatch(/<\/script/i);
  });
});

describe("saída da capa", () => {
  let pronta = true;
  let libera = () => {};
  let espera = Promise.resolve();
  const Tela = () => <p>{useUiD4Active() ? "nova" : "atual"}</p>;
  const Pagina = () => {
    if (!pronta) use(espera);
    return <Tela />;
  };
  const Simples = () => (
    <main>
      <UiVariantApplier />
      <Tela />
    </main>
  );
  const ComSuspense = () => (
    <main>
      <UiVariantApplier />
      <D4BootSuspense>
        <Pagina />
      </D4BootSuspense>
    </main>
  );
  const onRecoverableError = vi.fn();
  const hidrata = async (ui: React.ReactElement) => {
    pronta = true;
    host.innerHTML = renderToString(ui);
    roda();
    pronta = false;
    espera = new Promise<void>((ok) => {
      libera = ok;
    });
    onRecoverableError.mockClear();
    await act(async () => {
      root = hydrateRoot(host, ui, { onRecoverableError });
    });
  };

  it("página comum: sai quando o layout assume, já na nova interface", async () => {
    await hidrata(<Simples />);
    expect(capa()).toBeNull();
    expect(host.querySelector("p")?.textContent).toBe("nova");
    expect(onRecoverableError).not.toHaveBeenCalled();
  });

  it("página com D4BootSuspense: espera a página assumir", async () => {
    nav.path = "/dashboard";
    await hidrata(<ComSuspense />);
    expect(capa()).not.toBeNull();
    await act(async () => libera());
    expect(capa()).toBeNull();
    expect(host.querySelector("p")?.textContent).toBe("nova");
    expect(onRecoverableError).not.toHaveBeenCalled();
  });

  it("navegar antes de a página assumir não prende a capa", async () => {
    nav.path = "/dashboard";
    await hidrata(<ComSuspense />);
    nav.path = "/pipeline";
    await act(async () => root?.render(<ComSuspense />));
    expect(capa()).toBeNull();
  });

  it("layout criado no navegador (veio do login): sai na hora", async () => {
    nav.path = "/dashboard";
    roda();
    pronta = false;
    espera = new Promise<void>(() => {});
    await act(async () => {
      root = createRoot(host);
      root.render(<ComSuspense />);
    });
    expect(capa()).toBeNull();
  });

  it("o aviso não põe nada no HTML", () => {
    expect(renderToString(<D4BootSuspense>oi</D4BootSuspense>)).toBe("<!--$-->oi<!--/$-->");
  });
});

describe("D4_BOOT_PAGES", () => {
  it("é a lista exata das páginas com <Suspense>, e todas usam o D4BootSuspense", () => {
    const app = join(process.cwd(), "src/app/(app)");
    const pages = (readdirSync(app, { recursive: true }) as string[])
      .filter((f) => /(^|\/)page\.tsx$/.test(f))
      .map((f) => [`/${f.replace(/\/?page\.tsx$/, "")}`, readFileSync(join(app, f), "utf8")] as const);
    expect(pages.filter(([, src]) => src.includes("<Suspense")).map(([p]) => p)).toEqual([]);
    expect(pages.filter(([, src]) => src.includes("<D4BootSuspense>")).map(([p]) => p).sort()).toEqual([...D4_BOOT_PAGES].sort());
  });

  it("reconhece o endereço, com e sem parte variável", () => {
    expect(pageFinishesD4Boot("/dashboard")).toBe(true);
    expect(pageFinishesD4Boot("/ai-agents-v2/abc")).toBe(true);
    expect(pageFinishesD4Boot("/ai-agents-v2/abc/x")).toBe(false);
    expect(pageFinishesD4Boot("/inbox")).toBe(false);
  });
});
