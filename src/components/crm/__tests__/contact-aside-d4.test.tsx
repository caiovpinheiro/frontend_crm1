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
    const hero = document.querySelector(".d4-cas-hero")!;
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
    const tabs = container.querySelector('[data-d4-part="cas-tabs"]')!;
    const perfil = tabs.querySelector('[data-d4-part="side-tab"][aria-pressed="true"]');
    expect(perfil?.textContent).toContain("Perfil");
    expect(container.querySelector('[data-d4-part="cas"] [data-d4-part="blk"]')).toBeTruthy();
  });

  it("recolhido não deixa nada na tela", () => {
    const { container } = render(wrap(<ContactAside contact={contact} collapsed />));
    expect(container.innerHTML).toBe("");
  });

  it("sem negócio: barra 'Contato' com Fechar", () => {
    const onToggle = vi.fn();
    render(wrap(<ContactAside contact={{ ...contact, deals: [] }} onToggleCollapse={onToggle} />));
    expect(screen.getByRole("heading", { level: 2, name: "Contato" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel do contato" }));
    expect(onToggle).toHaveBeenCalled();
  });
});

describe("ContactAside fora da D4", () => {
  it("mantém o hero e a abinha atuais", () => {
    document.documentElement.classList.remove("ui-d4");
    render(wrap(<ContactAside contact={contact} onToggleCollapse={() => {}} />));
    expect(document.querySelector(".d4-cas-hero")).toBeNull();
    expect(screen.getByRole("button", { name: "Recolher painel de contato" })).toBeTruthy();
  });
});
