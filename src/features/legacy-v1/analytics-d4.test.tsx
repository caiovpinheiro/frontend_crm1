/** @vitest-environment jsdom */
/** Analytics e API Docs na nova interface (D4): moldura, abas, Exportar pendente e endpoint que abre. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/components/crm/d4/d4-cmdk", () => ({ D4Cmdk: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/analytics" }));

import { AnalyticsD4, AnalyticsKpisD4 } from "./analytics-d4";
import { DevelopersD4 } from "./developers-d4";

afterEach(() => cleanup());

describe("AnalyticsD4", () => {
  it("abas com seta, Exportar desligado com Dado pendente e os 8 indicadores", () => {
    const onTab = vi.fn();
    render(
      <AnalyticsD4
        title="Visão geral de performance"
        subtitle="Métricas"
        tabs={[
          { id: "a", label: "Visão geral" },
          { id: "b", label: "Receita" },
        ]}
        tab="a"
        onTab={onTab}
        period={{ from: "2026-12-01", to: "2026-12-26" }}
        periodPreset={null}
        presets={["last_7", "last_30"]}
        resetPeriod="last_30"
        onPeriod={vi.fn()}
        exportPending
      >
        <AnalyticsKpisD4
          loading={false}
          data={{ totalDeals: 3, openDeals: 1, wonDeals: 2, lostDeals: 0, totalRevenue: 10, pipelineValue: 5, weightedPipelineValue: 1, avgDealSize: 1, conversionRate: 50, avgCycleTime: 2, newContacts: 4, activeConversations: 6 }}
        />
      </AnalyticsD4>,
    );
    fireEvent.keyDown(screen.getByRole("tab", { name: "Visão geral" }), { key: "ArrowRight" });
    expect(onTab).toHaveBeenCalledWith("b");
    const exp = screen.getByRole("button", { name: /Exportar relatório/ });
    expect(exp.getAttribute("aria-disabled")).toBe("true");
    const why = document.getElementById(exp.getAttribute("aria-describedby") ?? "");
    expect(why?.textContent).toBe("Dado pendente: a exportação desta tela ainda não existe.");
    expect(exp.getAttribute("title")).toMatch(/^Dado pendente/);
    // O selo escrito fica no ⋯.
    fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
    const item = screen.getByRole("menuitem", { name: /Exportar relatório/ });
    expect((item as HTMLButtonElement).disabled).toBe(true);
    expect(item.textContent).toContain("Dado pendente");
    expect(screen.getByText("Total de negócios")).toBeTruthy();
    expect(screen.getByText("Conversas ativas")).toBeTruthy();
  });
});

describe("AnalyticsD4 no celular", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("o selo do Exportar fica sob a data e diz a que se refere", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    render(
      <AnalyticsD4 title="Visão geral" subtitle="Métricas" tabs={[]} tab="a" onTab={vi.fn()} period={{ from: "2026-12-01", to: "2026-12-26" }} periodPreset={null} presets={["last_7"]} resetPeriod="last_30" onPeriod={vi.fn()} exportPending>
        <p>corpo</p>
      </AnalyticsD4>,
    );
    expect(screen.getByText("Exportar relatório: dado pendente").closest("[title]")?.getAttribute("title")).toBe("Dado pendente: a exportação desta tela ainda não existe.");
  });
});

describe("DevelopersD4", () => {
  it("títulos só com a primeira maiúscula e o passo 1 aponta para API e webhooks", () => {
    const sections = [
      { id: "autenticacao", title: "Autenticação", content: "1. Acesse Configurações > Chaves de API" },
      { id: "rate-limit", title: "Limites de Requisições" },
      { id: "pipelines", title: "Pipelines e Etapas" },
      { id: "erros", title: "Códigos de Erro" },
    ];
    render(<DevelopersD4 sections={sections} ContentBlock={({ text }) => <p>{text}</p>} CodeBlock={({ code }) => <pre>{code}</pre>} />);
    for (const name of ["Limites de requisições", "Pipelines e etapas", "Códigos de erro"]) {
      expect(screen.getByRole("heading", { name })).toBeTruthy();
    }
    expect(screen.getByText("1. Acesse Configurações › API e webhooks")).toBeTruthy();
    expect(sections[1].title).toBe("Limites de Requisições");
  });

  it("menu de seções e endpoint que abre com parâmetros", () => {
    render(
      <DevelopersD4
        sections={[{ id: "contatos", title: "Contatos", endpoints: [{ method: "GET", path: "/api/contacts", summary: "Listar", queryParams: [{ name: "q", type: "string", description: "Busca" }] }] }]}
        ContentBlock={({ text }) => <p>{text}</p>}
        CodeBlock={({ code }) => <pre>{code}</pre>}
      />,
    );
    expect(screen.getByRole("link", { name: /Gerar chave de API/ }).getAttribute("href")).toBe("/settings/api-tokens");
    const head = screen.getByRole("button", { name: /\/api\/contacts/ });
    expect(head.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Busca")).toBeTruthy();
  });
});
