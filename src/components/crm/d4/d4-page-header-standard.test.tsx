/** @vitest-environment jsdom */
/** Cabeçalho padrão: ordem dos lugares nas duas arrumações e a regra de falta de espaço. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
    d4HeaderLines: (w: number, h: number, o: Parameters<typeof real.d4HeaderLines>[2]) => real.d4HeaderLines(w, h, { ...o, layout: layout.value }),
  };
});

import { D4PageHeader, type D4HeaderStandard } from "./d4-page-header";
import { D4HeaderChips, D4SectionTabs } from "./d4-header-parts";
import { D4SegmentChips } from "./d4-segment-chips";
import { d4HeaderFitsTight, d4HeaderLines, d4HeaderNeed, fitD4Header } from "./d4-page-header-layout";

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

  it("não cabe folgado, mas cabe recolhido: uma linha em qualquer largura; duas só se nem assim cabe", () => {
    const need = () => 3000;
    expect(d4HeaderLines(1100, 990, { need, fitsTight: () => true })).toBe(1);
    expect(d4HeaderLines(1280, 1040, { need, fitsTight: () => true })).toBe(1);
    expect(d4HeaderLines(1100, 990, { need, fitsTight: () => false })).toBe(2);
    // a folga para entrar numa linha some depois que já está nela
    const fitsTight = vi.fn(() => true);
    d4HeaderLines(1100, 990, { need, fitsTight, was: 2 });
    d4HeaderLines(1100, 990, { need, fitsTight, was: 1 });
    expect(fitsTight.mock.calls).toEqual([[24], [0]]);
  });

  it("trava: em 1280 e 1440, com a lateral recolhida ou aberta, nunca quebra em duas, por mais cheio que esteja", () => {
    const o = { need: () => 9999, fitsTight: () => false };
    for (const was of [undefined, 1, 2] as const) {
      expect(d4HeaderLines(1280, 1170, { ...o, was })).toBe(1);
      expect(d4HeaderLines(1440, 1330, { ...o, was })).toBe(1);
      expect(d4HeaderLines(1440, 1200, { ...o, was })).toBe(1);
    }
  });

  it("a prova do recolhido aperta tudo menos a ação principal, com a folga pedida", () => {
    const { container } = render(<D4PageHeader title="Campanhas" standard={all} />);
    const root = container.querySelector<HTMLElement>(".d4-std")!;
    expect(d4HeaderFitsTight(root, 24, () => false)).toBe(true);
    expect([root.dataset.d4Lines, root.dataset.d4Tight, root.querySelectorAll(".d4-psum-i[data-off]").length]).toEqual(["1", "1 2", 2]);
    expect(root.querySelector<HTMLElement>(".d4-ph-main")!.style.paddingRight).toBe("");
    expect(d4HeaderFitsTight(root, 24, (main) => (main as HTMLElement).style.paddingRight === "24px")).toBe(false);
  });

  it("o que não cabe folgado: uma linha só com janela e cabeçalho largos; na arrumação duas, sempre duas", () => {
    const need = () => 3000;
    expect(d4HeaderLines(1280, 1150, { need })).toBe(1);
    expect(d4HeaderLines(1279, 1150, { need })).toBe(2);
    expect(d4HeaderLines(1440, 1149, { need })).toBe(2);
    layout.value = "duas";
    expect(d4HeaderLines(1920, 1800, { need })).toBe(2);
  });

  it("se tudo cabe, uma linha em qualquer largura", () => {
    expect(d4HeaderLines(1200, 1090, { need: () => 900 })).toBe(1);
    expect(d4HeaderLines(1024, 914, { need: () => 890 })).toBe(1);
    expect(d4HeaderLines(1024, 914, { need: () => 915 })).toBe(2);
  });

  it.each([
    ["pela largura do conteúdo", 900, 1024, (d: number) => [1024, 920 + d]],
    ["pela janela", 3000, 1280, (d: number) => [1276 + d, 1300]],
  ] as const)("1 px a mais e a menos não troca a arrumação (%s)", (_, need, __, at) => {
    let was: 1 | 2 | undefined;
    let trocas = 0;
    for (const d of [...Array(60).keys()].map((n) => n - 40).concat([...Array(60).keys()].map((n) => 19 - n), [4, 5, 4, 3, 4, 5, 4, 3])) {
      const [w, h] = at(d);
      const next = d4HeaderLines(w, h, { need: () => need, was });
      if (was && next !== was) trocas++;
      was = next;
    }
    // sobe: uma; desce: uma; no vai-e-vem do fim passa para uma linha e fica
    expect(trocas).toBe(3);
  });

  it("a medida guarda lugar para os números e devolve o cabeçalho como estava", () => {
    const need = (n: string) => {
      const { container, unmount } = render(<D4PageHeader title="Campanhas" standard={{ ...all, summary: { items: [<strong key="n">{n}</strong>, "em andamento"] } }} />);
      const root = container.querySelector<HTMLElement>(".d4-std")!;
      root.dataset.d4Lines = "2";
      root.dataset.d4Tight = "1 2";
      root.dataset.d4Chips = "menu";
      root.querySelectorAll(".d4-psum-i")[1]!.setAttribute("data-off", "");
      const antes = root.outerHTML;
      // jsdom não desenha: 8 px por caractere, só no número e em quem o contém
      const spy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
        return { width: this.matches("strong, .d4-ph-id") ? n.length * 8 : 0 } as DOMRect;
      });
      const v = d4HeaderNeed(root);
      spy.mockRestore();
      expect(root.outerHTML.replace(' style=""', "")).toBe(antes);
      unmount();
      return v;
    };
    expect(need("9")).toBe(need("10"));
    expect(need("9")).toBe(need("41.007"));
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

  it("atalhos: só viram um botão depois de o resumo ficar no primeiro número, e antes de os filtros virarem ícone; o menu escolhe igual", () => {
    const on = vi.fn();
    const chips = <D4HeaderChips label="Filtrar por status" options={[{ id: "", label: "Todas" }, { id: "x", label: "Com erro", count: 2 }]} value="x" onChange={on} />;
    const { container } = render(<D4PageHeader title="Campanhas" standard={{ ...all, shortcuts: chips }} />);
    const root = container.querySelector<HTMLElement>(".d4-std")!;
    /** Finge que só cabe depois de `steps` apertos. */
    const aperta = (steps: number, lines: 1 | 2 = 1) => {
      let n = 0;
      fitD4Header(root, { lines, overflows: () => n++ < steps });
      return [root.querySelectorAll(".d4-psum-i[data-off]").length, root.dataset.d4Chips ?? "", root.dataset.d4Tight];
    };
    expect(aperta(1)).toEqual([1, "", ""]);
    expect(aperta(2)).toEqual([2, "", ""]);
    expect(aperta(3)).toEqual([2, "menu", ""]);
    expect(aperta(4)).toEqual([2, "menu", "1"]);
    // em duas linhas o resumo fica em outra linha: quem não cabia eram os atalhos, e ele volta inteiro
    expect(aperta(3, 2)).toEqual([0, "menu", ""]);
    fitD4Header(root, { lines: 1, overflows: () => false });
    expect(root.dataset.d4Chips).toBeUndefined();
    const botao = screen.getByRole("button", { name: "Filtrar por status: Com erro" });
    expect(botao.dataset.on).toBe("true");
    fireEvent.click(botao);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Todas" }));
    expect(on).toHaveBeenCalledWith("");
  });

  it("segmentos (Contatos e Empresas) no cabeçalho: as mesmas pílulas e, sem espaço, a mesma lista em menu; o que falta na API fica desligado", () => {
    const on = vi.fn();
    render(
      <D4SegmentChips
        header
        label="Segmentos"
        chips={[
          { id: "todos", label: "Todos", active: true, onSelect: vi.fn() },
          { id: "vip", label: "VIP", active: false, pending: true, onSelect: vi.fn() },
          { id: "leads", label: "Leads", active: false, onSelect: on },
        ]}
      />,
    );
    expect(within(screen.getByRole("group", { name: "Segmentos" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["Todos", "VIP", "Leads"]);
    fireEvent.click(screen.getByRole("button", { name: "Segmentos: Todos" }));
    expect((screen.getByRole("menuitemradio", { name: /^VIP/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Leads" }));
    expect(on).toHaveBeenCalledTimes(1);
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

  it("botão que ficou só com ícone mostra a dica D4, sem `title` do navegador, e guarda o nome", () => {
    const filters = <button type="button" className="d4-btn d4-fbtn"><i /><span>Filtrar</span></button>;
    render(<D4PageHeader title="Pipeline" standard={{ filters }} />);
    const root = document.querySelector<HTMLElement>(".d4-std")!;
    const b = screen.getByRole("button", { name: "Filtrar" });
    const tip = () => document.querySelector("[data-d4-tip]")?.textContent;
    let n = 0;
    fitD4Header(root, { lines: 1, overflows: () => n++ < 1 });
    expect(b.title).toBe("");
    expect(b.getAttribute("aria-label")).toBe("Filtrar");
    fireEvent.pointerOver(b);
    expect(tip()).toBe("Filtrar");
    fireEvent.pointerDown(b);
    expect(tip()).toBeUndefined();
    // coube de novo: volta o texto, sai a dica
    fitD4Header(root, { lines: 1, overflows: () => false });
    expect(b.hasAttribute("aria-label")).toBe(false);
    fireEvent.pointerOver(b);
    expect(tip()).toBeUndefined();
  });

  it("só o primeiro item numa linha (Pipeline); em duas linhas, todos", () => {
    expect(fit(0, { leadOnly: true }).shown).toEqual([true, false, false]);
    cleanup();
    expect(fit(0, { leadOnly: true, lines: 2 }).shown).toEqual([true, true, true]);
  });
});
