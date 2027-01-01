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

const session = vi.hoisted(() => ({ role: undefined as string | undefined }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "me", name: "Ana", role: session.role } }, status: "authenticated" }),
}));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/components/pipeline/deal-detail/sidebar", () => ({ DealProductsSection: () => null, DealQuotasSection: () => null }));
vi.mock("@/components/pipeline/deal-detail/deal-companies-section", () => ({
  DealCompaniesSection: () => null,
  useDealCompanyList: () => ({ data: d4Acts.companies, isLoading: false }),
}));
// Ações rápidas e Próxima ação (d4-deal-actions): tarefas, softphone e empresas sem rede.
const d4Acts = vi.hoisted(() => ({
  tasks: [] as { id: string; title: string; completed: boolean; scheduledAt: string | null; createdAt: string }[],
  complete: vi.fn(),
  companies: [] as { companyId: string; isPrimary: boolean; company: { name: string } }[],
}));
vi.mock("@/features/directory-v2/hooks", () => ({
  useActivities: () => ({ data: { items: d4Acts.tasks }, isLoading: false, isError: false }),
}));
vi.mock("@/components/pipeline/deal-workspace/panels/activities", () => ({
  useCreateDealTask: () => ({ handleCreate: vi.fn(), pending: false }),
  useCompleteDealTask: () => d4Acts.complete,
}));
vi.mock("@/components/crm/activities/activity-composer", () => ({
  ActivityComposer: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="Nova tarefa" /> : null),
}));
vi.mock("@/features/softphone/hooks/use-calls-widget", () => ({ useCallsWidget: () => ({ enabled: true }) }));
vi.mock("@/features/softphone/hooks/use-deal-dial", () => ({
  useDealDial: () => ({ dial: vi.fn(), canDial: true, loading: false, error: null }),
}));

vi.mock("@/components/crm/tracked-info-section", () => ({
  TrackedInfoSection: () => <div>Informação rastreada</div>,
  trackedFilledCount: () => ({ filled: 0, total: 13, meta: 0 }),
}));
vi.mock("@/hooks/use-media-query", async (orig) => ({
  ...(await orig<typeof import("@/hooks/use-media-query")>()),
  useIsMobile: () => false,
}));

import { DealDetailPanel, type DealDetail } from "@/components/crm/deal-detail-panel";
import { DealActionsMenu } from "@/features/pipeline-v2/extras/actions-menu";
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

// Relógio parado: as datas omitem o ano só quando é o ano atual.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 19, 12));
  document.documentElement.classList.add("ui-d4");
});
afterEach(() => {
  vi.useRealTimers();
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

  it("painel/Flow: Voltar, mais ações e fixar no topo do cartão; título embaixo; sem botão de recolher à vista", () => {
    const onClose = renderPanel({ crmOnly: true }, vi.fn());
    const tools = document.querySelector(".d4-hero-tools") as HTMLElement;
    for (const name of ["Voltar", "Mais ações", "Fixar painel"]) {
      expect(within(tools).getByRole("button", { name })).toBeTruthy();
    }
    expect(document.querySelector(".d4-hero-top .d4-hero-title")?.textContent).toBe(deal.name);
    expect(screen.queryByRole("button", { name: /^(Recolher|Expandir)/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(onClose).toHaveBeenCalled();
  });

  // 9d527c29 tinha as duas escolhas na ficha, com estas mesmas chaves; aqui elas ficam no ⋯.
  const menu = <DealActionsMenu variant="d4" dealId="d1" currentStatus="OPEN" pipelineId="p1" ariaLabel="Mais ações" trigger="⋯" />;
  const item = (name: RegExp) => {
    fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
    return screen.getByRole("menuitem", { name });
  };

  it("Flow: o ⋯ recolhe e expande a ficha, diz o estado e guarda a escolha", () => {
    renderPanel({ crmOnly: true, headerActionsSlot: menu, moreActionsSlot: undefined });
    fireEvent.click(item(/Recolher ficha.*Agora: aberta/));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.querySelector(".d4-hero-val")).toBeNull();
    expect(document.querySelector(".d4-hero-title")?.textContent).toBe(deal.name);
    expect(window.localStorage.getItem("deal-aside-hero-collapsed")).toBe("1");
    cleanup();
    renderPanel({ crmOnly: true, headerActionsSlot: menu, moreActionsSlot: undefined });
    expect(document.querySelector(".d4-hero-val")).toBeNull();
    fireEvent.click(item(/Expandir ficha.*Agora: recolhida/));
    expect(document.querySelector(".d4-hero-val")).not.toBeNull();
  });

  it("página do negócio: o ⋯ troca a visão e guarda; não há o que recolher", () => {
    window.localStorage.setItem("deal-aside-hero-collapsed", "1");
    renderPanel({ moreActionsSlot: menu });
    expect(document.querySelector(".d4-hero-val")).not.toBeNull();
    expect(document.querySelector(".d4-ficha-flds")?.getAttribute("data-view")).toBeNull();
    fireEvent.click(item(/Visão compacta.*Agora: completa/));
    for (const list of document.querySelectorAll(".d4-ficha-kv, .d4-ficha-flds")) {
      expect(list.getAttribute("data-view")).toBe("compact");
    }
    expect(window.localStorage.getItem("crm:aside-view-mode")).toBe("compact");
    expect(item(/Visão completa.*Agora: compacta/)).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /ficha/ })).toBeNull();
  });

  it("fora da ficha (cartão do Kanban, Lista) o ⋯ não tem esses itens", () => {
    render(wrap(menu));
    fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
    expect(screen.queryByRole("menuitem", { name: /Visão|ficha/ })).toBeNull();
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

  it("Organizar seções: setas gravam a ordem que o arrastar grava, e Concluir fecha o modo", () => {
    window.localStorage.clear();
    renderPanel({});
    const key = "crm:deal-detail:sidebar-order:v4";
    // Fora do modo, a alça de cada bloco já está lá: organizar não é passo obrigatório.
    expect(screen.getByLabelText("Arrastar seção Contato")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Organizar seções desta lateral" }));
    const ban = screen.getByRole("group", { name: "Organizar seções" });
    expect(within(ban).queryByText("Dado pendente")).toBeNull();
    expect(ban.textContent).toContain("Veja em Configurar campos");
    expect(within(ban).queryByRole("button", { name: "Configurar campos" })).toBeNull();
    expect((screen.getByRole("switch", { name: "Mostrar Contato" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Subir Negócio" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Subir Negócio" }));
    expect(window.localStorage.getItem(key)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Descer Negócio" }));
    const saved = JSON.parse(window.localStorage.getItem(key)!) as string[];
    expect(saved.indexOf("contato")).toBeLessThan(saved.indexOf("campos"));
    expect(screen.getByRole("button", { name: "Subir Contato" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(within(ban).getByRole("button", { name: "Restaurar padrão" }));
    expect(window.localStorage.getItem(key)).toBeNull();
    expect(screen.getByRole("button", { name: "Subir Negócio" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(within(ban).getByRole("button", { name: "Concluir" }));
    expect(screen.queryByRole("group", { name: "Organizar seções" })).toBeNull();
    window.localStorage.clear();
  });

  it("Organizar seções: admin abre a engrenagem do contato pelo quadro", () => {
    session.role = "ADMIN";
    renderPanel({});
    fireEvent.click(screen.getByRole("button", { name: "Organizar seções desta lateral" }));
    expect(screen.queryByText("config do contato")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Configurar campos" }));
    expect(screen.getByText("config do contato")).toBeTruthy();
    expect(screen.queryByText("config do negócio")).toBeNull();
    session.role = undefined;
  });

  it("bloco Contato: ficha completa, número e canal com o que a tela já tem", () => {
    renderPanel({ deal: { ...deal, contactChannel: "whatsapp" }, connection: null });
    const block = screen.getByRole("region", { name: "Contato" });
    expect(within(block).getByRole("link", { name: "Abrir ficha completa" }).getAttribute("href")).toBe("/contacts/ct1");
    expect(within(block).getByText("#7")).toBeTruthy();
    expect(within(block).getByText("Canal").parentElement?.textContent).toContain("WhatsApp");
  });

  it("negócio que não existe (404): aviso do protótipo, sem Tentar de novo", () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    const onClose = vi.fn();
    renderPanel({ deal: undefined, onClose, loadError: { onRetry: vi.fn(), notFound: true } });
    expect(screen.getByRole("heading", { name: "Negócio", level: 1 })).toBeTruthy();
    expect(document.documentElement.dataset.mobileChatOpen).toBeUndefined();
    expect(screen.getByRole("heading", { name: "Negócio não encontrado", level: 2 })).toBeTruthy();
    expect(screen.queryByText("Não foi possível carregar o negócio")).toBeNull();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao Pipeline" }));
    expect(onClose).toHaveBeenCalled();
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
  it("Perfil/Produto sem a troca de visão à vista, que começa na completa", () => {
    renderPanel();
    const bar = screen.getByRole("navigation", { name: "Alternar entre Perfil e Produto" });
    expect(within(bar).getByRole("button", { name: "Perfil" }).getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector(".d4-ficha-kv")?.getAttribute("data-view")).toBe("focus");
    expect(within(bar).queryByRole("button", { name: /Visão/ })).toBeNull();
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

  it("Negócio (página): valor, probabilidade, tempo na etapa, empresa e criado em; Campos do negócio em linhas com lápis e configurar", () => {
    renderPanel({ deal: { ...deal, createdAt: "2026-12-02T10:00:00Z" } });
    const block = screen.getByRole("region", { name: /^Negócio/ });
    const labels = [...block.querySelectorAll(".d4-ficha-kv dt")].map((n) => n.textContent);
    expect(labels).toEqual(["Valor", "Probabilidade", "Empresa", "Criado em"]);
    expect(within(block).getByText("02/12")).toBeTruthy();
    // Sem a data de entrada na etapa (API), a linha não aparece.
    expect(within(block).queryByText("Dado pendente")).toBeNull();
    const campos = screen.getByRole("region", { name: "Campos do negócio" });
    expect([...campos.querySelectorAll(".d4-ficha-fld > dt")].map((n) => n.textContent)).toEqual(["Segmento", "Observação"]);
    expect(campos.querySelector(".d4-ficha-kv")).toBeNull();
    expect(within(campos).getByRole("button", { name: "Editar Segmento" })).toBeTruthy();
    expect(within(campos).getByRole("button", { name: "Adicionar valor em Observação" })).toBeTruthy();
    expect(within(campos).queryByText("+ Adicionar")).toBeNull();
    fireEvent.click(within(campos).getByRole("button", { name: "Configurar campos de negócio" }));
    expect(screen.getByText("config do negócio")).toBeTruthy();
  });

  it("Negócio (Flow): só valor e criado em; motivo da perda só com o negócio perdido", () => {
    renderPanel({ crmOnly: true, deal: { ...deal, createdAt: "2026-12-02T10:00:00Z" } });
    const block = screen.getByRole("region", { name: /^Negócio/ });
    expect([...block.querySelectorAll(".d4-ficha-kv dt")].map((n) => n.textContent)).toEqual(["Valor", "Criado em"]);
  });

  it("Negócio: tempo na etapa vem de stageEnteredAt", () => {
    renderPanel({ deal: { ...deal, stageEnteredAt: new Date().toISOString() } });
    expect(within(screen.getByRole("region", { name: /^Negócio/ })).getByText("Entrou hoje")).toBeTruthy();
  });

  it("Negócio: com o negócio perdido aparece o motivo da perda", () => {
    renderPanel({ deal: { ...deal, status: "LOST", lostReason: "Preço", createdAt: "2026-12-02T10:00:00Z" } });
    const block = screen.getByRole("region", { name: /^Negócio/ });
    expect([...block.querySelectorAll(".d4-ficha-kv dt")].map((n) => n.textContent)).toContain("Motivo da perda");
  });

  it("sem campos do negócio, o bloco Campos do negócio aparece vazio; sem contato vinculado não há Origem", () => {
    renderPanel({ customFieldsSlot: [], deal: { ...deal, contactId: null } });
    expect(screen.getByRole("region", { name: /^Negócio/ })).toBeTruthy();
    const campos = screen.getByRole("region", { name: "Campos do negócio" });
    expect(within(campos).getByText("Nenhum campo do negócio para mostrar aqui.")).toBeTruthy();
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

describe("DealDetailPanel (D4) — ações rápidas, Próxima ação e Negócio (rodada 2)", () => {
  beforeEach(() => {
    d4Acts.tasks = [];
    d4Acts.companies = [];
  });

  it("ordem do Perfil: ações rápidas → Próxima ação → Negócio → Campos do negócio → Contato → Informação rastreada", () => {
    renderPanel();
    const pane = document.querySelector('.d4-ficha-pane[data-d4-part="aside"]')!;
    expect(pane.firstElementChild?.getAttribute("aria-label")).toBe("Ações rápidas");
    const titulos = [...pane.querySelectorAll(".d4-ficha-blk-head > h2")].map((h) => h.textContent);
    expect(titulos).toEqual(["Próxima ação", "Negócio", "Campos do negócio", "Contato", "Informação rastreada"]);
  });

  it("Negócio: empresa principal e #id no canto; página do negócio: Campos com 'N de M preenchidos' e ícone do tipo", () => {
    d4Acts.companies = [
      { companyId: "c2", isPrimary: false, company: { name: "Outra" } },
      { companyId: "c1", isPrimary: true, company: { name: "Clínica Sorriso Ltda" } },
    ];
    renderPanel();
    const block = screen.getByRole("region", { name: /^Negócio/ });
    expect(within(block).getByText(/Clínica Sorriso Ltda/)).toBeTruthy();
    expect(block.querySelector(".d4-ficha-acts .d4-ficha-num")).toBeTruthy();
    const campos = screen.getByRole("region", { name: "Campos do negócio" });
    expect(campos.querySelector(".d4-ficha-sum")).toBeNull();
    expect(campos.classList.contains("d4-ficha-cf-page")).toBe(true);
    expect(campos.querySelector(".d4-ficha-cf-count")?.textContent).toBe("1 de 2 preenchidos");
    expect(campos.querySelector(".d4-ficha-fld dt .d4-ficha-fld-ic svg")).toBeTruthy();
    expect(within(campos).queryByRole("button", { name: /^Campos do negócio/ })).toBeNull();
  });

  it("Flow (crmOnly): Campos do negócio sem contador e sem ícone do tipo", () => {
    renderPanel({ crmOnly: true });
    const campos = screen.getByRole("region", { name: "Campos do negócio" });
    expect(campos.classList.contains("d4-ficha-cf-page")).toBe(false);
    expect(campos.textContent).not.toMatch(/preenchid/);
    expect(campos.querySelector(".d4-ficha-fld-ic")).toBeNull();
  });

  it("negócio ganho: Próxima ação diz que está encerrado, sem Agendar", () => {
    renderPanel({ deal: { ...deal, status: "WON" } });
    const nx = screen.getByRole("region", { name: "Próxima ação" });
    expect(within(nx).getByText(/Negócio encerrado/)).toBeTruthy();
    expect(within(nx).queryByRole("button", { name: "Agendar ação" })).toBeNull();
  });
});

