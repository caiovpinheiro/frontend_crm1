/** @vitest-environment jsdom */
import { readFileSync } from "node:fs";

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppLoading } from "@/components/crm/app-loading";
import { d4LoadingKind } from "@/components/crm/d4/d4-loading-skeleton";
import { RouteLoading } from "@/components/crm/page-loading";

const nav = vi.hoisted(() => ({ path: "/dashboard" as string | null, query: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams(nav.query),
}));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));

const kind = () => document.querySelector("[data-d4-loading]")?.getAttribute("data-d4-loading") ?? null;

/** Regras de verdade dos dois arquivos: o jsdom calcula `display` a partir delas. */
function applyCss() {
  const style = document.createElement("style");
  style.dataset.test = "";
  // `.hidden` e `.flex` são do Tailwind (camada abaixo do CSS da D4).
  style.textContent = `.hidden{display:none}.flex{display:flex}\n${readFileSync("src/styles/d4-carregamento.css", "utf8")}`;
  document.head.append(style);
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_UI_D4_TOGGLE", "1");
  nav.path = "/dashboard";
  nav.query = "";
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  document.documentElement.className = "";
  document.querySelectorAll("style[data-test]").forEach((el) => el.remove());
});

describe("rota → esqueleto", () => {
  it.each([
    ["/dashboard", "bento"],
    ["/campaigns/abc", "bento"],
    ["/campaigns", "cards"],
    ["/campaigns/new", "cards"],
    ["/analytics", "cards"],
    ["/analytics/inbox", "cards"],
    ["/bwipo-keeps", "cards"],
    ["/pipeline", "board"],
    ["/pipeline/", "board"],
    ["/pipeline/123", "board"],
    ["/pipeline/list", "list"],
    ["/pipeline/list?q=ana", "list"],
    ["/pipeline/flow", "split"],
    ["/inbox", "split"],
    ["/settings", "form"],
    ["/settings/smtp-relay", "form"],
    ["/settings/proactive-sends", "form"],
    ["/settings/tags", "list"],
    ["/settings/team", "list"],
    ["/contacts", "list"],
    ["/qualquer-outra", "list"],
    ["/pipelines-x", "list"],
  ])("%s → %s", (path, expected) => {
    expect(d4LoadingKind(path)).toBe(expected);
  });

  it("sem rota usa a lista", () => {
    expect(d4LoadingKind(null)).toBe("list");
  });
});

describe("AppLoading na nova interface", () => {
  it("escolhe pela rota e a prop vence a rota", () => {
    const view = render(<AppLoading />);
    expect(kind()).toBe("bento");
    view.rerender(<AppLoading skeleton="form" />);
    expect(kind()).toBe("form");
  });

  it.each([
    ["/inbox", "", false],
    ["/inbox", "tab=entrada&c=", false],
    ["/inbox", "c=123", true],
    ["/inbox", "conversationId=abc", true],
    ["/pipeline/flow", "", true],
  ])("%s?%s: conversa desenhada = %s", (path, query, conversa) => {
    nav.path = path;
    nav.query = query;
    render(<AppLoading />);
    expect(kind()).toBe("split");
    expect(document.querySelectorAll(".d4-apl-side .d4-apl-card")).toHaveLength(5);
    expect(document.querySelector(".d4-apl-conv") !== null).toBe(conversa);
  });

  it("RouteLoading repassa o desenho", () => {
    nav.path = "/pipeline";
    const view = render(<RouteLoading />);
    expect(kind()).toBe("board");
    view.rerender(<RouteLoading skeleton="list" />);
    expect(kind()).toBe("list");
  });

  it("desenha o lugar do cabeçalho só onde a tela ainda não tem um", () => {
    const head = () => document.querySelector(".d4-apl-top");
    const view = render(<AppLoading />);
    expect(head()).toBeNull();
    for (const path of ["/analytics", "/analytics/inbox", "/campaigns/abc"]) {
      nav.path = path;
      view.rerender(<AppLoading timeoutMs={0} />);
      expect(head()).not.toBeNull();
    }
    nav.path = "/campaigns/new";
    view.rerender(<AppLoading />);
    expect(head()).toBeNull();
    nav.path = "/settings";
    view.rerender(<RouteLoading />);
    expect(head()).not.toBeNull();
    view.rerender(<RouteLoading nested />);
    expect(head()).toBeNull();
    expect(kind()).toBe("form");
  });

  it("um anúncio só, e um desenho só na tela em cada interface", () => {
    applyCss();
    render(<AppLoading />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status").getAttribute("aria-label")).toBe("Carregando");
    const mark = document.querySelector(".brand-loader")!;
    const skeleton = document.querySelector(".d4-apl-sk")!;
    expect(skeleton.getAttribute("aria-hidden")).toBe("true");

    // Clássica: o "B" aparece, o esqueleto não.
    expect(getComputedStyle(mark).display).not.toBe("none");
    expect(getComputedStyle(skeleton).display).toBe("none");

    document.documentElement.classList.add("ui-d4");
    expect(getComputedStyle(mark).display).toBe("none");
    expect(getComputedStyle(skeleton).display).toBe("flex");
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it("mantém a proteção de 12 s: vira erro com a ação", () => {
    vi.useFakeTimers();
    render(<AppLoading />);
    act(() => void vi.advanceTimersByTime(11_999));
    expect(kind()).toBe("bento");
    act(() => void vi.advanceTimersByTime(1));
    expect(kind()).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("Não foi possível carregar esta tela.");
    expect(document.querySelector(".d4-apl")).toBeNull();
  });

  it("erro explícito não vira esqueleto", () => {
    render(<AppLoading error="Falhou" />);
    expect(kind()).toBeNull();
    expect(document.querySelector(".brand-loader")).not.toBeNull();
  });
});

describe("sem a flag de build", () => {
  it("nada muda: só o B, sem esqueleto nem classe nova", () => {
    vi.stubEnv("NEXT_PUBLIC_UI_D4_TOGGLE", "");
    const { container } = render(<AppLoading />);
    expect(document.querySelector(".brand-loader")).not.toBeNull();
    expect(container.innerHTML).not.toContain("d4-");
  });
});

describe("CSS", () => {
  const css = readFileSync("src/styles/d4-carregamento.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("nenhuma regra alcança a clássica", () => {
    const selectors = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith("@"));
    expect(selectors.length).toBeGreaterThan(10);
    for (const s of selectors.flatMap((x) => x.split(","))) expect(s.trim()).toMatch(/^\.ui-d4 \.d4-/);
  });

  it("os blocos usam a animação comum, desligada com movimento reduzido", () => {
    expect(css).not.toContain("animation");
    const base = readFileSync("src/styles/d4-overlays.css", "utf8");
    expect(base).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.ui-d4 \.d4-skel \{ animation: none; \}/);
    for (const path of ["/dashboard", "/pipeline", "/pipeline/flow", "/pipeline/list", "/analytics", "/settings"]) {
      nav.path = path;
      const { container, unmount } = render(<AppLoading />);
      const blocks = container.querySelectorAll(".d4-apl-sk span:not(.sr-only)");
      expect(blocks.length).toBeGreaterThan(5);
      blocks.forEach((b) => expect(b.classList.contains("d4-skel")).toBe(true));
      unmount();
    }
  });
});
