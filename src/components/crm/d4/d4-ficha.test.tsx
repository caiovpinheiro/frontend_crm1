/** @vitest-environment jsdom */
/** Peças da ficha lateral (D4): cartão azul, cabeçalho de pessoa, abas, bloco e linhas. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  D4DealCard,
  d4DealTone,
  D4DealHero,
  D4DealHeroBody,
  D4DealLostNote,
  D4FichaBlock,
  D4FichaField,
  D4FichaFields,
  D4FichaHead,
  D4FichaList,
  D4FichaMore,
  D4FichaRow,
  D4FichaTabs,
  d4FichaWide,
} from "./d4-ficha";

afterEach(cleanup);

describe("D4DealHero", () => {
  it("botões no topo (Voltar; ações, recolher e Fechar à direita) e o título embaixo", () => {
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
    const tools = document.querySelector(".d4-hero-tools")!;
    const ordem = Array.from(tools.querySelectorAll("button")).map((e) => e.getAttribute("aria-label") ?? e.textContent);
    expect(ordem).toEqual(["Voltar", "Mais", "Recolher cabeçalho", "Fechar painel do negócio"]);
    // a linha de botões vem antes do título
    const top = document.querySelector(".d4-hero-top")!;
    expect(tools.compareDocumentPosition(top) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(top.querySelector("h2")?.textContent).toBe("Negócio");
    expect(top.querySelector(".d4-hero-cap")?.textContent).toBe("#1");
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
    expect(document.querySelector(".d4-hero-tools, .d4-hero-top")).toBeNull();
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

  it("probabilidade só quando vier; etiquetas no fim do cartão", () => {
    const { rerender } = render(<D4DealHeroBody stageLabel="B" value={18400} stageIndex={0} probability={75} tags={<span>VIP</span>} />);
    expect(document.querySelector(".d4-hero-prob")?.textContent).toBe("75% de probabilidade");
    expect(document.querySelector(".d4-hero-tagrow")?.textContent).toBe("VIP");
    rerender(<D4DealHeroBody stageLabel="B" value={18400} stageIndex={0} />);
    expect(document.querySelector(".d4-hero-prob, .d4-hero-tagrow")).toBeNull();
  });

  it("tom da etapa e motivo da perda", () => {
    expect([d4DealTone("OPEN", 0), d4DealTone(null, 5), d4DealTone("OPEN", -1), d4DealTone("WON", 2), d4DealTone("LOST", 2)]).toEqual(["1", "2", "1", "won", "lost"]);
    const { container } = render(<D4DealLostNote reason="  " />);
    expect(container.innerHTML).toBe("");
  });
});

describe("D4DealCard", () => {
  it("a mesma peça: botões, título, miolo, selo e aviso de perda", () => {
    const onClose = vi.fn();
    render(
      <D4DealCard
        status="LOST"
        stageIndex={1}
        title="Implantação"
        caption="#101 · Vendas · Etapa 2 de 3"
        actions={<button type="button">Mais ações</button>}
        onClose={onClose}
        stageLabel="Proposta"
        value={1000}
        segments={["A", "B", "C"].map((n) => ({ id: n, name: n }))}
        tags={<span>Quente</span>}
        lostReason="Preço"
      />,
    );
    expect(document.querySelector(".d4-hero")?.getAttribute("data-si")).toBe("lost");
    expect(document.querySelector(".d4-hero .d4-badge")?.textContent).toBe("Perdido");
    expect(screen.getByRole("note").textContent).toContain("Preço");
    expect(document.querySelector(".d4-hero-tagrow")?.textContent).toBe("Quente");
    expect(document.querySelector(".d4-hero-kv")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel do negócio" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("sem selos quando pedidos fora (página do negócio) e sem cabeçalho sem título/botões", () => {
    render(<D4DealCard status="WON" stageIndex={0} badges={false} stageLabel="Ganho" />);
    expect(document.querySelector(".d4-hero .d4-badge")).toBeNull();
    expect(document.querySelector(".d4-hero-tools, .d4-hero-top")).toBeNull();
  });
});

describe("Campos do negócio", () => {
  it("linha com rótulo, asterisco só nos obrigatórios e 'Mais N campos'", () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <>
        <D4FichaFields label="Campos">
          <D4FichaField label="Origem do lead" required>
            Indicação
          </D4FichaField>
          <D4FichaField label="Usuários" empty>
            Sem valor
          </D4FichaField>
        </D4FichaFields>
        <D4FichaMore hidden={3} open={false} onToggle={onToggle} controls="mais" />
      </>,
    );
    const rows = document.querySelectorAll(".d4-ficha-fld");
    expect(rows[0].querySelector(".d4-ficha-req")?.textContent).toBe("*");
    expect(rows[0].querySelector("dt")?.textContent).toBe("Origem do lead* (obrigatório)");
    expect(rows[1].querySelector(".d4-ficha-req")).toBeNull();
    expect(rows[1].hasAttribute("data-empty")).toBe(true);
    const more = screen.getByRole("button", { name: "Mais 3 campos" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    expect(onToggle).toHaveBeenCalledOnce();
    rerender(<D4FichaMore hidden={1} open onToggle={onToggle} controls="mais" />);
    expect(screen.getByRole("button", { name: "Mostrar menos" }).getAttribute("aria-controls")).toBe("mais");
    rerender(<D4FichaMore hidden={1} open={false} onToggle={onToggle} />);
    expect(screen.getByRole("button", { name: "Mais 1 campo" })).toBeTruthy();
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
