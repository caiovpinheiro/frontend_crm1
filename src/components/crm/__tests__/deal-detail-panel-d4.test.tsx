/** @vitest-environment jsdom */
/**
 * Página do negócio na nova interface (protótipo `dealPage`, `.b-dws*`):
 * cabeçalho de página com Voltar, título, legenda K05 e Mais ações; o cartão
 * escuro da lateral deixa de repetir Voltar/título; abas com os rótulos da
 * D4; lateral fluida do protótipo (360 px no jsdom); no celular, barra Voltar | Chat · Negócio.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mobile = vi.hoisted(() => ({ value: false }));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "me", name: "Ana" } }, status: "authenticated" }),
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
  TrackedInfoSection: () => null,
  trackedFilledCount: () => ({ filled: 0, total: 13, meta: 0 }),
}));
vi.mock("@/hooks/use-media-query", async (orig) => ({
  ...(await orig<typeof import("@/hooks/use-media-query")>()),
  useIsMobile: () => mobile.value,
}));

import { DealDetailPanel, type DealDetail } from "@/components/crm/deal-detail-panel";
import { TooltipProvider } from "@/components/crm/tooltip-glass";

const deal: DealDetail = {
  id: "d1",
  number: 101,
  contactId: "ct1",
  name: "Implantação CRM Acme",
  initials: "IA",
  avatarColor: "#333",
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

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return (
    <QueryClientProvider client={qc}>
      <TooltipProvider>{ui}</TooltipProvider>
    </QueryClientProvider>
  );
}

function renderPanel(onClose = vi.fn(), extra: Partial<Parameters<typeof DealDetailPanel>[0]> = {}) {
  render(
    wrap(
      <DealDetailPanel
        isOpen
        onClose={onClose}
        deal={deal}
        funnelSegments={funnel}
        moreActionsSlot={<button type="button" aria-label="Mais ações">⋯</button>}
        ownerSlot={<button type="button">Gestor Demo</button>}
        chatSlot={<div>conversa</div>}
        {...extra}
      />,
    ),
  );
  return onClose;
}

beforeEach(() => {
  mobile.value = false;
  document.documentElement.classList.add("ui-d4");
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  window.localStorage.clear();
});

describe("DealDetailPanel (D4) — página do negócio", () => {
  it("cabeçalho de página: Voltar, título h1, bolha K05 e Mais ações", () => {
    const onClose = renderPanel();
    const head = document.querySelector(".d4-dws-head")!;
    expect(head).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Implantação CRM Acme" })).toBeTruthy();
    // mesma bolha do resumo do Pipeline: número, funil e etapa ao lado do nome
    expect([...head.querySelectorAll(".d4-psum > .d4-psum-i")].map((n) => n.textContent)).toEqual([
      "#101",
      "Vendas B2B",
      "Etapa 2 de 3",
    ]);
    expect(head.querySelector(".d4-dws-more [aria-label='Mais ações']")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar para o Pipeline" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("cartão escuro não repete Voltar, título nem o recolher", () => {
    renderPanel();
    const hero = document.querySelector(".d4-dws-side .d4-hero")!;
    expect(hero.hasAttribute("data-d4-in-page")).toBe(true);
    expect(hero.querySelector(".d4-hero-back, .d4-hero-title, .d4-hero-collapse")).toBeNull();
    expect(hero.querySelector(".d4-hero-val")?.textContent).toMatch(/R\$\s?48\.000/);
    expect(hero.querySelectorAll(".d4-hero-progress li")).toHaveLength(3);
    expect(screen.queryByRole("heading", { level: 2, name: "Implantação CRM Acme" })).toBeNull();
  });

  it("mesma barra de abas da Inbox, com ícone e rótulos da D4", () => {
    renderPanel();
    const tabs = [...document.querySelectorAll(".d4-dws-c .d4-dws-tabs .d4-ix-tab")];
    expect(tabs.map((t) => t.textContent)).toEqual([
      "Conversa",
      "Tarefas",
      "Notas",
      "Linha do tempo",
      "Ligações",
      "Keeps",
    ]);
    expect(tabs.every((t) => t.querySelector("svg"))).toBe(true);
  });

  it("aba Conversa mostra as não lidas do cartão só acima de zero", () => {
    renderPanel(vi.fn(), { unreadCount: 0 });
    expect(screen.queryByRole("img", { name: /não lida/ })).toBeNull();
    cleanup();
    renderPanel(vi.fn(), { unreadCount: 3 });
    const n = screen.getByRole("img", { name: "3 mensagens não lidas" });
    expect(n.closest("button")?.textContent).toMatch(/^Conversa/);
  });

  it("lateral de 360 px por padrão; o tamanho salvo pelo operador continua valendo", () => {
    renderPanel();
    const grid = document.querySelector<HTMLElement>(".d4-dws-grid")!;
    expect(grid.style.gridTemplateColumns).toBe("max(320px, min(var(--rs-side, var(--d4-dws-side-w, 360px)), calc(100% - 420px))) 16px minmax(0, 1fr)");
    expect(screen.getByRole("separator").getAttribute("aria-valuenow")).toBe("360");
    cleanup();
    window.localStorage.setItem("crm:deal-detail.sidebarWidth", "420");
    renderPanel();
    expect(document.querySelector<HTMLElement>(".d4-dws-grid")!.style.gridTemplateColumns).toBe(
      "max(320px, min(var(--rs-side, 420px), calc(100% - 420px))) 16px minmax(0, 1fr)",
    );
  });

  it("teclado no divisor parte dos 360 px da D4", () => {
    renderPanel();
    fireEvent.keyDown(screen.getByRole("separator"), { key: "ArrowRight" });
    expect(screen.getByRole("separator").getAttribute("aria-valuenow")).toBe("376");
    expect(window.localStorage.getItem("crm:deal-detail.sidebarWidth")).toBe("376");
  });

  it("carregando: esqueleto da D4 (padrão da Lista) na lateral e na conversa, sem o esqueleto clássico", () => {
    renderPanel(vi.fn(), { deal: undefined });
    const side = screen.getByRole("complementary", { name: "Carregando detalhes do negócio" });
    expect(side.querySelector(".d4-skel-form")).not.toBeNull();
    expect(side.querySelector(".bg-\\[\\#2e3b6e\\]")).toBeNull();
    expect(screen.getByText("Carregando o negócio…")).toBeTruthy();
    expect(screen.getByText("Carregando a conversa…")).toBeTruthy();
  });

  it("divisor da D4 (protótipo d4-rs.js): Home vai a 320, End a 560, Enter restaura", () => {
    renderPanel();
    const sep = screen.getByRole("separator");
    expect(sep.getAttribute("aria-valuemin")).toBe("320");
    fireEvent.keyDown(sep, { key: "Home" });
    expect(sep.getAttribute("aria-valuenow")).toBe("320");
    fireEvent.keyDown(sep, { key: "End" });
    expect(sep.getAttribute("aria-valuenow")).toBe("560");
    fireEvent.keyDown(sep, { key: "Enter" });
    expect(sep.getAttribute("aria-valuenow")).toBe("360");
    expect(window.localStorage.getItem("crm:deal-detail.sidebarWidth")).toBeNull();
  });

  it("largura segue a tela como no protótipo (1740 → 440; 800 → 340); duplo-clique volta ao fluido", () => {
    const original = window.innerWidth;
    try {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 1740 });
      renderPanel();
      expect(screen.getByRole("separator").getAttribute("aria-valuenow")).toBe("440");
      cleanup();
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 800 });
      renderPanel();
      const sep = screen.getByRole("separator");
      expect(sep.getAttribute("aria-valuenow")).toBe("340");
      fireEvent.keyDown(sep, { key: "ArrowLeft" });
      expect(sep.getAttribute("aria-valuenow")).toBe("324");
      fireEvent.doubleClick(sep);
      expect(sep.getAttribute("aria-valuenow")).toBe("340");
      expect(window.localStorage.getItem("crm:deal-detail.sidebarWidth")).toBeNull();
      expect(document.querySelector<HTMLElement>(".d4-dws-grid")!.style.gridTemplateColumns).toBe(
        "max(320px, min(var(--rs-side, var(--d4-dws-side-w, 360px)), calc(100% - 420px))) 16px minmax(0, 1fr)",
      );
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: original });
    }
  });

  it("celular: barra Voltar | Chat · Negócio; cartão escuro mantém título e Mais ações, sem Voltar", () => {
    mobile.value = true;
    const onClose = renderPanel();
    expect(document.querySelector(".d4-dws-head")).toBeNull();
    const chat = screen.getByRole("button", { name: "Chat" });
    const neg = screen.getByRole("button", { name: "Negócio" });
    expect(chat.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(neg);
    expect(neg.getAttribute("aria-pressed")).toBe("true");
    const hero = document.querySelector(".d4-dws-side .d4-hero")!;
    expect(hero.querySelector(".d4-hero-back")).toBeNull();
    expect(hero.querySelector(".d4-hero-title")?.textContent).toBe("Implantação CRM Acme");
    expect(hero.querySelector("[aria-label='Mais ações']")).toBeTruthy();
    expect(hero.querySelector("[aria-label='Recolher cabeçalho']")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("fora da D4 nada disso aparece (cabeçalho e abas atuais)", () => {
    document.documentElement.classList.remove("ui-d4");
    renderPanel();
    expect(document.querySelector(".d4-dws, .d4-dws-head, .d4-dws-side, .d4-dws-c")).toBeNull();
    expect(screen.getByText("Timeline")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeTruthy();
  });
});
