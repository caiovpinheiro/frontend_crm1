/** @vitest-environment jsdom */
/** Cabeçalho padrão: ordem dos lugares nas duas arrumações e a regra de falta de espaço. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type * as Layout from "./d4-page-header-layout";

const layout = vi.hoisted(() => ({ value: "uma" as "uma" | "duas" }));
vi.mock("./d4-page-header-layout", async (original) => {
  const real = await original<typeof Layout>();
  return {
    ...real,
    get D4_HEADER_LAYOUT() {
      return layout.value;
    },
    d4HeaderLines: (w: number, h: number) => real.d4HeaderLines(w, h, layout.value),
  };
});

import { D4PageHeader, type D4HeaderStandard } from "./d4-page-header";
import { D4HeaderChips, D4SectionTabs } from "./d4-header-parts";
import { d4HeaderLines, fitD4Header } from "./d4-page-header-layout";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(() => {
  cleanup();
  layout.value = "uma";
});

const all: D4HeaderStandard = {
  menu: <button type="button">menu</button>,
  primary: <button type="button">principal</button>,
  secondary: <button type="button">secundária</button>,
  refresh: { label: "atualizar", onRefresh: () => {}, refreshing: false, status: "Atualizando" },
  views: <button type="button">visões</button>,
  shortcuts: <button type="button">atalhos</button>,
  filters: <button type="button">filtros</button>,
  search: <input aria-label="busca" />,
  summary: { items: ["9 negócios", "8 abertos", "R$ 7 em aberto"] },
  selector: <button type="button">seletor</button>,
};
const names = (el: Element) =>
  [...el.querySelectorAll("h1, .d4-psum, button, input")].map((n) =>
    n.matches("h1") ? "título" : n.matches(".d4-psum") ? "resumo" : n.getAttribute("aria-label") ?? n.textContent?.replace("…⌘K", ""),
  );

describe("D4PageHeader padrão", () => {
  it.each(["uma", "duas"] as const)("arrumação %s: a peça decide a ordem, não quem chama", (value) => {
    layout.value = value;
    const { container } = render(<D4PageHeader title="Pipeline" standard={all} />);
    expect(names(container)).toEqual([
      "título", "seletor", "resumo", "busca", "filtros", "atalhos", "visões",
      "Buscar ou ir para", "atualizar", "secundária", "principal", "menu",
    ]);
    const root = container.querySelector<HTMLElement>(".d4-std")!;
    expect(root.dataset.d4Lines).toBe(value === "duas" ? "2" : "1");
    // "uma": lupa redonda; "duas": campo com o texto
    expect(Boolean(root.querySelector(".d4-ph-do > .d4-ix-cmdk"))).toBe(value === "duas");
  });

  it("lugar sem conteúdo não aparece; a busca geral sempre", () => {
    const { container } = render(<D4PageHeader title="Inbox" standard={{ summary: { items: [null, false] } }} />);
    expect(container.querySelector(".d4-psum, .d4-ph-acc, .d4-ph-find, .d4-ph-modes")).toBeNull();
    expect(names(container)).toEqual(["título", "Buscar ou ir para"]);
  });

  it("uma linha só com janela e cabeçalho largos; abaixo disso, duas; na arrumação duas, sempre duas", () => {
    expect(d4HeaderLines(1360, 1250)).toBe(1);
    expect(d4HeaderLines(1359, 1250)).toBe(2);
    expect(d4HeaderLines(1440, 1200)).toBe(2);
    layout.value = "duas";
    expect(d4HeaderLines(1920, 1800)).toBe(2);
  });
});

describe("peças do cabeçalho", () => {
  const abas = [{ id: "a", label: "Vendas" }, { id: "b", label: "Equipe", count: 3 }, { id: "c", label: "Histórico" }];

  it("abas de seção: faixa por último na área do cabeçalho; setas, Home e End trocam", () => {
    const on = vi.fn();
    const { container } = render(
      <D4PageHeader title="Relatórios" standard={{ ...all, tabs: <D4SectionTabs label="Seções" idPrefix="t-" tabs={abas} value="a" onChange={on} /> }} />,
    );
    expect(container.querySelector(".d4-ph-main")!.lastElementChild!.matches(".d4-ph-tabs")).toBe(true);
    const a = screen.getByRole("tab", { name: "Vendas" });
    expect(a.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(a, { key: "ArrowRight" });
    fireEvent.keyDown(a, { key: "End" });
    fireEvent.keyDown(a, { key: "ArrowLeft" });
    expect(on.mock.calls.map((c) => c[0])).toEqual(["b", "c", "c"]);
    expect(screen.getByRole("tab", { name: /Equipe/ }).tabIndex).toBe(-1);
  });

  it("atalhos: sem espaço viram um botão com a escolha antes de o resumo perder item; o menu escolhe igual", () => {
    const on = vi.fn();
    const chips = <D4HeaderChips label="Filtrar por status" options={[{ id: "", label: "Todas" }, { id: "x", label: "Com erro", count: 2 }]} value="x" onChange={on} />;
    const { container } = render(<D4PageHeader title="Campanhas" standard={{ ...all, shortcuts: chips }} />);
    const root = container.querySelector<HTMLElement>(".d4-std")!;
    let n = 0;
    fitD4Header(root, { lines: 1, overflows: () => n++ < 1 });
    expect(root.dataset.d4Chips).toBe("menu");
    expect(root.querySelector(".d4-psum-i[data-off]")).toBeNull();
    fitD4Header(root, { lines: 1, overflows: () => false });
    expect(root.dataset.d4Chips).toBeUndefined();
    const botao = screen.getByRole("button", { name: "Filtrar por status: Com erro" });
    expect(botao.dataset.on).toBe("true");
    fireEvent.click(botao);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Todas" }));
    expect(on).toHaveBeenCalledWith("");
  });

  it("atualizar: dica própria e desligado", () => {
    const on = vi.fn();
    render(<D4PageHeader title="E-mail" standard={{ refresh: { label: "Atualizar e-mails", onRefresh: on, refreshing: false, status: "Atualizando", disabled: true } }} />);
    const b = screen.getByRole<HTMLButtonElement>("button", { name: "Atualizar e-mails" });
    expect(b.disabled).toBe(true);
  });
});

describe("falta de espaço", () => {
  /** Finge que só cabe depois de `steps` apertos. */
  function fit(steps: number, opts: { lines?: 1 | 2; leadOnly?: boolean } = {}) {
    const { container } = render(<D4PageHeader title="Pipeline" standard={all} />);
    const root = container.querySelector<HTMLElement>(".d4-std")!;
    let n = 0;
    fitD4Header(root, { lines: opts.lines ?? 1, leadOnly: opts.leadOnly, overflows: () => n++ < steps });
    return {
      root,
      pill: root.querySelector<HTMLElement>(".d4-psum")!,
      shown: [...root.querySelectorAll(".d4-psum-i")].map((i) => !i.hasAttribute("data-off")),
      tight: root.dataset.d4Tight,
    };
  }

  it("o resumo perde itens inteiros, da direita para a esquerda; o primeiro nunca sai; só depois os botões apertam", () => {
    expect(fit(0)).toMatchObject({ shown: [true, true, true], tight: "" });
    cleanup();
    expect(fit(1)).toMatchObject({ shown: [true, true, false], tight: "" });
    cleanup();
    expect(fit(2)).toMatchObject({ shown: [true, false, false], tight: "" });
    cleanup();
    expect(fit(3)).toMatchObject({ shown: [true, false, false], tight: "1" });
    cleanup();
    expect(fit(4)).toMatchObject({ shown: [true, false, false], tight: "1 2" });
    cleanup();
    expect(fit(99)).toMatchObject({ shown: [true, false, false], tight: "1 2 3" });
  });

  it("o que saiu do resumo fica na dica", () => {
    expect(fit(1).pill.title).toBe("9 negócios, 8 abertos, R$ 7 em aberto");
    cleanup();
    expect(fit(0).pill.hasAttribute("title")).toBe(false);
  });

  it("só o primeiro item numa linha (Pipeline); em duas linhas, todos", () => {
    expect(fit(0, { leadOnly: true }).shown).toEqual([true, false, false]);
    cleanup();
    expect(fit(0, { leadOnly: true, lines: 2 }).shown).toEqual([true, true, true]);
  });
});
