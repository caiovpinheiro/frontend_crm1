/** @vitest-environment jsdom */
/**
 * Painel do negócio na nova interface (D4) com o desenho da ficha: cartão azul numa linha só,
 * Perfil/Produto, blocos (Contato, Negócio, Extensão) e estado de erro. Confere que nenhuma
 * ação ou campo do painel atual sumiu.
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "me", name: "Ana" } }, status: "authenticated" }),
}));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/components/pipeline/deal-detail/sidebar", () => ({ DealProductsSection: () => null }));
vi.mock("@/components/pipeline/deal-detail/deal-companies-section", () => ({ DealCompaniesSection: () => null }));
vi.mock("@/components/crm/tracked-info-section", () => ({
  TrackedInfoSection: () => <div>Informação rastreada</div>,
}));
vi.mock("@/hooks/use-media-query", async (orig) => ({
  ...(await orig<typeof import("@/hooks/use-media-query")>()),
  useIsMobile: () => false,
}));

import { DealDetailPanel, type DealDetail } from "@/components/crm/deal-detail-panel";
import { TooltipProvider } from "@/components/crm/tooltip-glass";

const deal: DealDetail = {
  id: "d1",
  number: 101,
  contactId: "ct1",
  contactNumber: 7,
  name: "Implantação CRM Acme com um título bem comprido para quebrar em duas linhas",
  initials: "IA",
  avatarColor: "#333",
  phone: "5511999990000",
  email: "ana@acme.com",
  whatsappUsername: "ana.acme",
  contactSource: "Indicação",
  value: 48000,
  stage: "Proposta",
  pipelineName: "Vendas B2B",
  status: "OPEN",
};
const funnel = [
  { id: "s1", name: "Contato", color: "#999", position: 0 },
  { id: "s2", name: "Proposta", color: "#999", position: 1 },
  { id: "s3", name: "Fechamento", color: "#999", position: 2 },
];
const fields = [
  { fieldId: "f1", label: "Segmento", value: "Educação", type: "TEXT", entityType: "deal" as const, entityId: "d1" },
  { fieldId: "f2", label: "Observação", value: null, type: "TEXT", entityType: "deal" as const, entityId: "d1" },
];

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return (
    <QueryClientProvider client={qc}>
      <TooltipProvider>{ui}</TooltipProvider>
    </QueryClientProvider>
  );
}
function renderPanel(extra: Partial<Parameters<typeof DealDetailPanel>[0]> = {}, onClose = vi.fn()) {
  render(
    wrap(
      <DealDetailPanel
        isOpen
        onClose={onClose}
        deal={deal}
        funnelSegments={funnel}
        chatSlot={<div>conversa</div>}
        moreActionsSlot={<button type="button" aria-label="Mais ações">⋯</button>}
        headerActionsSlot={<button type="button" aria-label="Fixar painel">📌</button>}
        ownerSlot={<button type="button">Gestor Demo</button>}
        stageDropdownSlot={<button type="button">Proposta ▾</button>}
        tagsSlot={<span>Quente</span>}
        contactEditSlot={<button type="button" aria-label="Editar contato">✎</button>}
        contactFieldConfigSlot={<div>config do contato</div>}
        dealFieldConfigSlot={<div>config do negócio</div>}
        customFieldsSlot={fields}
        productsSlot={<section aria-label="Produtos do negócio">produtos</section>}
        connection={{ id: "c1", type: "WHATSAPP", name: "Vendas", phone: "5511988887777" } as never}
        {...extra}
      />,
    ),
  );
  return onClose;
}

beforeEach(() => document.documentElement.classList.add("ui-d4"));
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  window.localStorage.clear();
});

describe("DealDetailPanel (D4) — cartão azul no desenho da ficha", () => {
  it("na página do negócio o título fica no cabeçalho da página, sem repetir no cartão", () => {
    renderPanel();
    expect(screen.getByRole("heading", { level: 1, name: deal.name })).toBeTruthy();
    expect(document.querySelector(".d4-dws-side .d4-hero-title, .d4-dws-side .d4-hero-tools")).toBeNull();
  });

  it("painel/Flow: Voltar, mais ações e fixar no topo do cartão; título embaixo; sem recolher", () => {
    const onClose = renderPanel({ crmOnly: true }, vi.fn());
    const tools = document.querySelector(".d4-hero-tools") as HTMLElement;
    for (const name of ["Voltar", "Mais ações", "Fixar painel"]) {
      expect(within(tools).getByRole("button", { name })).toBeTruthy();
    }
    expect(document.querySelector(".d4-hero-top .d4-hero-title")?.textContent).toBe(deal.name);
    expect(screen.queryByRole("button", { name: "Recolher cabeçalho" })).toBeNull();
    fireEvent.click(within(tools).getByRole("button", { name: "Voltar" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("miolo: etapa, responsável, valor, funil e etiquetas no cartão; Origem e Canal fora dele", () => {
    renderPanel();
    const hero = document.querySelector(".d4-dws-side .d4-hero") as HTMLElement;
    expect(within(hero).getByText("Proposta ▾")).toBeTruthy();
    expect(within(hero).getByText("Gestor Demo")).toBeTruthy();
    expect(hero.querySelector(".d4-hero-val")?.textContent).toMatch(/R\$\s?48\.000/);
    expect(hero.querySelector(".d4-hero-prob")).toBeNull();
    expect(hero.querySelectorAll(".d4-hero-progress li")).toHaveLength(3);
    expect(hero.querySelector(".d4-hero-kv")).toBeNull();
    expect(hero.querySelector(".d4-hero-tagrow")?.textContent).toBe("Quente");
  });

  it("vários negócios: linhas dos outros acima do cartão, sem o texto 'N negócios'", () => {
    const onSelectDeal = vi.fn();
    renderPanel({
      crmOnly: true,
      onSelectDeal,
      siblingDeals: [
        { id: "d1", number: 101, stageName: "Proposta" },
        { id: "d2", number: 202, stageName: "Contato", pipelineName: "Vendas B2B" },
      ],
    });
    expect(screen.queryByText(/toque para expandir/)).toBeNull();
    const linhas = document.querySelectorAll(".d4-cas-deal");
    expect(linhas).toHaveLength(1);
    fireEvent.click(linhas[0]);
    expect(onSelectDeal).toHaveBeenCalledWith("d2", 202);
  });

  it("perdido: aviso com o motivo e selo", () => {
    renderPanel({ deal: { ...deal, status: "LOST", lostReason: "Preço" } });
    expect(document.querySelector(".d4-hero")?.getAttribute("data-si")).toBe("lost");
    expect(document.querySelector(".d4-callout")?.textContent).toContain("Preço");
  });

  it("erro ao carregar: estado com Tentar de novo", () => {
    const onRetry = vi.fn();
    renderPanel({ deal: undefined, loadError: { onRetry } });
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("DealDetailPanel (D4) — blocos da lateral", () => {
  it("Perfil/Produto sem a troca foco/compacta", () => {
    renderPanel();
    const bar = screen.getByRole("navigation", { name: "Alternar entre Perfil e Produto" });
    expect(within(bar).getByRole("button", { name: "Perfil" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(bar).queryByRole("button", { name: "Visão compacta" })).toBeNull();
    expect(document.querySelector(".d4-ficha-kv")?.getAttribute("data-view")).toBe("focus");
    fireEvent.click(within(bar).getByRole("button", { name: "Produto" }));
    expect(screen.getByLabelText("Produtos do negócio")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Arrastar bloco Produtos" })).toBeTruthy();
  });

  it("Contato: todas as linhas, editar contato, configurar, recolher e informação rastreada", () => {
    renderPanel();
    const block = screen.getByRole("region", { name: /^Contato/ });
    const labels = [...block.querySelectorAll(".d4-ficha-kv dt")].map((n) => n.textContent);
    expect(labels).toEqual(["Nome", "Telefone", "E-mail", "Origem", "@ WhatsApp", "Canal"]);
    expect(within(block).getByRole("button", { name: "Editar contato" })).toBeTruthy();
    expect(screen.getByText("Informação rastreada")).toBeTruthy();
    fireEvent.click(within(block).getByRole("button", { name: "Configurar campos de contato" }));
    expect(screen.getByText("config do contato")).toBeTruthy();
    fireEvent.click(within(block).getByRole("button", { name: /^Contato/ }));
    expect(screen.queryByText("Informação rastreada")).toBeNull();
    expect(within(block).queryByText("Nome")).toBeNull();
  });

  it("Negócio: valor, criado em e motivo da perda; Campos do negócio em linhas com lápis e configurar", () => {
    renderPanel({ deal: { ...deal, createdAt: "2026-12-02T10:00:00Z" } });
    const block = screen.getByRole("region", { name: /^Negócio/ });
    const labels = [...block.querySelectorAll(".d4-ficha-kv dt")].map((n) => n.textContent);
    expect(labels).toEqual(["Valor", "Criado em", "Motivo da perda"]);
    expect(within(block).getByText("02/12")).toBeTruthy();
    const campos = screen.getByRole("region", { name: "Campos do negócio" });
    expect([...campos.querySelectorAll(".d4-ficha-fld > dt")].map((n) => n.textContent)).toEqual(["Segmento", "Observação"]);
    expect(campos.querySelector(".d4-ficha-kv")).toBeNull();
    expect(within(campos).getByRole("button", { name: "Editar Segmento" })).toBeTruthy();
    expect(within(campos).getByRole("button", { name: "Adicionar valor em Observação" })).toBeTruthy();
    expect(within(campos).queryByText("+ Adicionar")).toBeNull();
    fireEvent.click(within(campos).getByRole("button", { name: "Configurar campos de negócio" }));
    expect(screen.getByText("config do negócio")).toBeTruthy();
  });

  it("sem campos do negócio só fica o bloco Negócio; sem contato vinculado não há Origem", () => {
    renderPanel({ customFieldsSlot: [], deal: { ...deal, contactId: null } });
    expect(screen.getByRole("region", { name: /^Negócio/ })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Campos do negócio" })).toBeNull();
    const labels = [...document.querySelectorAll(".d4-ficha-kv dt")].map((n) => n.textContent);
    expect(labels).not.toContain("Origem");
    expect(screen.queryByText("Informação rastreada")).toBeNull();
  });

  it("aba Produto vazia mostra o estado vazio", () => {
    renderPanel({ productsSlot: null });
    fireEvent.click(screen.getByRole("button", { name: "Produto" }));
    expect(screen.getByText("Nenhum produto adicionado a este negócio.")).toBeTruthy();
  });
});
