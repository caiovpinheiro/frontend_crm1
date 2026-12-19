/** @vitest-environment jsdom */
/** Peças da ficha lateral (D4): cartão azul, cabeçalho de pessoa, abas, bloco e linhas. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  d4DealTone,
  D4DealHero,
  D4DealHeroBody,
  D4DealLostNote,
  D4FichaBlock,
  D4FichaHead,
  D4FichaList,
  D4FichaRow,
  D4FichaTabs,
  d4FichaWide,
} from "./d4-ficha";

afterEach(cleanup);

describe("D4DealHero", () => {
  it("Voltar, título, ações, recolher e fechar na mesma linha, nessa ordem", () => {
    const f = vi.fn();
    render(
      <D4DealHero
        tone="1"
        title="Negócio"
        caption="#1"
        onBack={() => f("voltar")}
        actions={<button type="button">Mais</button>}
        onToggleCollapsed={() => f("recolher")}
        onClose={() => f("fechar")}
      >
        <p>miolo</p>
      </D4DealHero>,
    );
    const head = document.querySelector(".d4-hero-head")!;
    const ordem = Array.from(head.querySelectorAll("button, h2")).map((e) => e.getAttribute("aria-label") ?? e.textContent);
    expect(ordem).toEqual(["Voltar", "Negócio", "Mais", "Recolher cabeçalho", "Fechar painel do negócio"]);
    expect(head.querySelector(".d4-hero-cap")).toBeNull();
    for (const n of ["Voltar", "Recolher cabeçalho", "Fechar painel do negócio"]) fireEvent.click(screen.getByRole("button", { name: n }));
    expect(f.mock.calls.flat()).toEqual(["voltar", "recolher", "fechar"]);
  });

  it("recolhido esconde o miolo e mantém o título; sem título não há cabeçalho", () => {
    const { rerender } = render(
      <D4DealHero tone="1" title="Negócio" collapsed onToggleCollapsed={() => {}}>
        <p>miolo</p>
      </D4DealHero>,
    );
    expect(screen.queryByText("miolo")).toBeNull();
    expect(screen.getByRole("button", { name: "Expandir cabeçalho" }).getAttribute("aria-expanded")).toBe("false");
    rerender(
      <D4DealHero tone="1">
        <p>miolo</p>
      </D4DealHero>,
    );
    expect(document.querySelector(".d4-hero-head")).toBeNull();
    expect(screen.getByText("miolo")).toBeTruthy();
  });

  it("miolo: valor em reais, etapas e dados; perdido não marca etapas concluídas", () => {
    const segments = ["A", "B", "C"].map((n) => ({ id: n, name: n }));
    const estados = () => Array.from(document.querySelectorAll(".d4-hero-progress li")).map((l) => l.getAttribute("data-state"));
    const { rerender } = render(
      <D4DealHeroBody stageLabel="B" value={1500} segments={segments} stageIndex={1} facts={[{ label: "Origem", value: "Site" }]} />,
    );
    expect(document.querySelector(".d4-hero-val")?.textContent).toMatch(/R\$\s?1\.500/);
    expect(estados()).toEqual(["done", "current", "todo"]);
    expect(document.querySelector("dd")?.textContent).toBe("Site");
    rerender(<D4DealHeroBody stageLabel="B" value={0} segments={segments} stageIndex={1} status="LOST" />);
    expect(estados()).toEqual(["todo", "current", "todo"]);
    expect(screen.getByText("Sem valor definido")).toBeTruthy();
  });

  it("tom da etapa e motivo da perda", () => {
    expect([d4DealTone("OPEN", 0), d4DealTone(null, 5), d4DealTone("OPEN", -1), d4DealTone("WON", 2), d4DealTone("LOST", 2)]).toEqual(["1", "2", "1", "won", "lost"]);
    const { container } = render(<D4DealLostNote reason="  " />);
    expect(container.innerHTML).toBe("");
  });
});

describe("Ficha", () => {
  it("cabeçalho de pessoa sem Fechar quando não há para onde fechar", () => {
    render(<D4FichaHead title="Ana" meta="Contato #1" />);
    expect(screen.getByRole("heading", { level: 2, name: "Ana" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("abas e visão avisam quem usa e marcam a escolhida", () => {
    const aba = vi.fn();
    const visao = vi.fn();
    render(
      <D4FichaTabs
        label="Abas"
        items={[{ value: "a", label: "Perfil" }, { value: "b", label: "Produto" }]}
        value="a"
        onChange={aba}
        view="focus"
        onViewChange={visao}
      />,
    );
    expect(screen.getByRole("button", { name: "Perfil" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Produto" }));
    fireEvent.click(screen.getByRole("button", { name: "Visão compacta" }));
    expect(aba).toHaveBeenCalledWith("b");
    expect(visao).toHaveBeenCalledWith("compact");
  });

  it("bloco recolhível, com alça de arrastar nomeada", () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <D4FichaBlock title="Contato" open onToggle={onToggle} dragHandleProps={{ tabIndex: 0, role: "button" }}>
        corpo
      </D4FichaBlock>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Contato" }));
    expect(onToggle).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Arrastar seção Contato" })).toBeTruthy();
    rerender(
      <D4FichaBlock title="Contato" open={false} onToggle={onToggle}>
        corpo
      </D4FichaBlock>,
    );
    expect(screen.queryByText("corpo")).toBeNull();
  });

  it("linhas: largura inteira e valor vazio marcados", () => {
    render(
      <D4FichaList view="compact">
        <D4FichaRow label="E-mail" wide empty>
          Não informado
        </D4FichaRow>
      </D4FichaList>,
    );
    expect(document.querySelector("dl")?.getAttribute("data-view")).toBe("compact");
    expect(document.querySelector("dl > div")?.hasAttribute("data-wide")).toBe(true);
    expect(document.querySelector("dd")?.hasAttribute("data-empty")).toBe(true);
    expect([d4FichaWide("a@b.c"), d4FichaWide("curto"), d4FichaWide(null), d4FichaWide("x".repeat(19))]).toEqual([true, false, false, true]);
  });
});
