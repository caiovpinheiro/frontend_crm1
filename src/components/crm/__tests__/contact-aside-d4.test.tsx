/** @vitest-environment jsdom */
/**
 * Painel do negócio à direita da Inbox na nova interface (protótipo
 * `ixDealAside`): cabeçalho escuro com o negócio, Perfil/Produto no
 * segmentado e blocos marcados com `data-d4-part`; recolhido some (reabre
 * pelo botão "Negócio" do cabeçalho da conversa).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "me", name: "Ana" } }, status: "authenticated" }),
}));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/components/pipeline/deal-detail/sidebar", () => ({ DealProductsSection: () => null }));
vi.mock("@/components/pipeline/deal-detail/deal-companies-section", () => ({ DealCompaniesSection: () => null }));
vi.mock("@/components/crm/tracked-info-section", () => ({ TrackedInfoSection: () => null }));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({
  useDepartments: () => ({ data: [] }),
}));

import { ContactAside } from "@/components/crm/contact-aside";
import { TooltipProvider } from "@/components/crm/tooltip-glass";

type Contact = Parameters<typeof ContactAside>[0]["contact"];

const contact = {
  contactId: "ct1",
  name: "Ana Beatriz Costa",
  phone: "+55 11 99999-0007",
  email: "ana@example.com",
  deals: [
    {
      id: "d1",
      number: 101,
      title: "Implantação CRM Acme",
      value: 48000,
      stageId: "s2",
      stageName: "Proposta",
      pipelineName: "Vendas B2B",
      origin: "WhatsApp",
      status: "OPEN",
      funnelSegments: [
        { id: "s1", name: "Contato", color: "#999", position: 0 },
        { id: "s2", name: "Proposta", color: "#999", position: 1 },
        { id: "s3", name: "Fechamento", color: "#999", position: 2 },
      ],
      assigneeSlot: <button type="button">Gestor Demo</button>,
      customFields: [{ fieldId: "f1", label: "Segmento", value: null }],
    },
  ],
} as unknown as Contact;

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return (
    <QueryClientProvider client={qc}>
      <TooltipProvider>{ui}</TooltipProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => document.documentElement.classList.add("ui-d4"));
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  window.localStorage.clear();
});

describe("ContactAside (D4)", () => {
  it("cabeçalho escuro do negócio: título, legenda, valor, progresso e responsável", () => {
    const onToggle = vi.fn();
    render(wrap(<ContactAside contact={contact} onToggleCollapse={onToggle} />));
    const hero = document.querySelector(".d4-hero")!;
    expect(hero.getAttribute("data-si")).toBe("2");
    expect(screen.getByRole("heading", { level: 2, name: "Implantação CRM Acme" })).toBeTruthy();
    expect(hero.querySelector(".d4-hero-cap")?.textContent).toBe("#101 · Vendas B2B · Etapa 2 de 3");
    expect(hero.querySelector(".d4-hero-val")?.textContent).toMatch(/R\$\s?48\.000/);
    const steps = hero.querySelectorAll(".d4-hero-progress > li");
    expect(Array.from(steps).map((li) => li.getAttribute("data-state"))).toEqual(["done", "current", "todo"]);
    expect(hero.querySelector(".d4-hero-own")?.textContent).toBe("Gestor Demo");
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel do negócio" }));
    expect(onToggle).toHaveBeenCalled();
    // sem a abinha lateral da interface atual
    expect(screen.queryByRole("button", { name: "Recolher painel de contato" })).toBeNull();
  });

  it("campos do negócio em bloco próprio; vazio vira 'Não informado'", () => {
    render(wrap(<ContactAside contact={contact} />));
    const fields = screen.getByRole("region", { name: "Campos do negócio #101" });
    expect(fields.querySelector("dt")?.textContent).toBe("Segmento");
    expect(fields.querySelector("dd")?.hasAttribute("data-empty")).toBe(true);
  });

  it("Perfil/Produto no segmentado e blocos marcados para o visual D4", () => {
    const { container } = render(wrap(<ContactAside contact={contact} />));
    const tabs = container.querySelector(".d4-ficha-bar")!;
    const perfil = tabs.querySelector('[data-d4-part="side-tab"][aria-pressed="true"]');
    expect(perfil?.textContent).toContain("Perfil");
    expect(container.querySelector('[data-d4-part="cas"] .d4-ficha-blk')).toBeTruthy();
    expect(container.querySelectorAll('[data-d4-part="side-tab"]')).toHaveLength(2);
  });

  it("título e botões do cartão azul ficam na mesma linha", () => {
    render(wrap(<ContactAside contact={contact} onToggleCollapse={() => {}} />));
    const head = document.querySelector(".d4-hero-head")!;
    expect(head.querySelector(":scope > h2")?.textContent).toBe("Implantação CRM Acme");
    expect(head.querySelector(':scope > .d4-hero-acts > button[aria-label="Fechar painel do negócio"]')).toBeTruthy();
    expect(document.querySelector(".d4-hero-bar")).toBeNull();
  });

  it("nenhum campo ou ação da ficha sumiu", () => {
    const cheio = {
      ...contact,
      contactNumber: 7,
      source: "Site",
      cpf: "123.456.789-00",
      rg: "12.345.678-9",
      cep: "01310-100",
      houseNumber: "1000",
      birthDate: "1991-03-14",
      whatsappUsername: "ana.costa",
    } as unknown as Contact;
    const { container } = render(wrap(<ContactAside contact={cheio} onToggleCollapse={() => {}} siteContextNode={<p>No site agora</p>} contactFieldConfigSlot={<p>cfg</p>} dealFieldConfigSlot={<p>cfg</p>} />));
    const rotulos = Array.from(container.querySelectorAll("dt")).map((e) => e.textContent);
    for (const r of ["Origem", "Segmento", "Nome", "Telefone", "E-mail", "@ WhatsApp"]) expect(rotulos).toContain(r);
    expect(screen.getByText("No site agora")).toBeTruthy();
    const nomes = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent ?? "");
    for (const n of ["Fechar painel do negócio", "Visão foco", "Visão compacta", "Editar dados de contato", "Configurar campos de contato", "Editar campos de negócio", "Configurar campos de negócio"]) expect(nomes).toContain(n);
    expect(nomes).toEqual(expect.arrayContaining([expect.stringMatching(/Perfil/), expect.stringMatching(/Produto/)]));
    expect(screen.getByRole("region", { name: "Contato" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Negócio" })).toBeTruthy();
  });

  it("recolher um bloco esconde só o conteúdo dele", () => {
    render(wrap(<ContactAside contact={contact} />));
    const bloco = screen.getByRole("region", { name: "Contato" });
    const botao = bloco.querySelector("h3 button")!;
    expect(botao.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(botao);
    expect(botao.getAttribute("aria-expanded")).toBe("false");
    expect(bloco.querySelector(".d4-ficha-c")).toBeNull();
  });

  it("perdido: selo no cartão e o motivo só no aviso abaixo", () => {
    const perdido = { ...contact, deals: [{ ...contact.deals![0], status: "LOST", lostReason: "Preço alto" }] } as Contact;
    render(wrap(<ContactAside contact={perdido} />));
    expect(document.querySelector(".d4-hero")!.getAttribute("data-si")).toBe("lost");
    expect(document.querySelector(".d4-hero .d4-badge")?.textContent).toBe("Perdido");
    expect(screen.getByRole("note").textContent).toContain("Preço alto");
    expect(screen.getAllByText(/Preço alto/)).toHaveLength(1);
  });

  it("vários negócios: cabeçalho do contato com Fechar, mesmo com todos recolhidos", () => {
    const onToggle = vi.fn();
    const dois = { ...contact, deals: [contact.deals![0], { ...contact.deals![0], id: "d2", number: 202, title: "Renovação" }] } as Contact;
    render(wrap(<ContactAside contact={dois} onToggleCollapse={onToggle} />));
    expect(screen.getByRole("heading", { level: 2, name: "Ana Beatriz Costa" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel do contato" }));
    expect(onToggle).toHaveBeenCalled();
  });

  it("recolhido não deixa nada na tela", () => {
    const { container } = render(wrap(<ContactAside contact={contact} collapsed />));
    expect(container.innerHTML).toBe("");
  });

  it("sem negócio: cabeçalho do contato com Fechar na mesma linha", () => {
    const onToggle = vi.fn();
    render(wrap(<ContactAside contact={{ ...contact, deals: [] }} onToggleCollapse={onToggle} />));
    expect(screen.getByRole("heading", { level: 2, name: "Ana Beatriz Costa" })).toBeTruthy();
    expect(document.querySelector(".d4-hero")).toBeNull();
    expect(document.querySelector(".d4-ficha-head .d4-ficha-acts button")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel do contato" }));
    expect(onToggle).toHaveBeenCalled();
  });
});

describe("ContactAside fora da D4", () => {
  it("mantém o hero e a abinha atuais", () => {
    document.documentElement.classList.remove("ui-d4");
    render(wrap(<ContactAside contact={contact} onToggleCollapse={() => {}} />));
    expect(document.querySelector(".d4-hero, .d4-ficha")).toBeNull();
    expect(screen.getByRole("button", { name: "Recolher painel de contato" })).toBeTruthy();
  });
});
