/** @vitest-environment jsdom */
/**
 * Agentes de IA na nova interface (D4): indicadores, filtros com contagem,
 * cartões (modelo e gasto mantidos), tabela, menu "⋯", ligar e desligar com
 * confirmação e "Novo agente". A interface clássica continua igual.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  d4: true,
  push: vi.fn(),
  confirm: vi.fn(async () => true),
  calls: [] as { path: string; method: string; body?: unknown }[],
  agents: [] as Record<string, unknown>[],
  fail: null as string | null,
  failList: false,
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: ["*"] } }), useCan: () => true }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: "ADMIN", isSuperAdmin: false }) }));
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push }) }));
vi.mock("sonner", () => ({ toast: m.toast }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/hooks/use-confirm", () => ({ useConfirm: () => m.confirm }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/components/crm/page-header", () => ({
  usePublishStickyChromeHeight: () => {},
  PAGE_HEADER_STICKY_ATTR: "data-sticky-page-header",
  PageChrome: ({ header, children }: { header: ReactNode; children: ReactNode }) => (
    <div data-testid="classica">
      {header}
      {children}
    </div>
  ),
}));
vi.mock("@/components/crm/section-header", () => ({ SectionHeader: ({ actions }: { actions: ReactNode }) => <div>{actions}</div> }));
// A paleta ⌘K (main #355) puxa o bootstrap do shell; aqui não é o que se testa.
vi.mock("@/components/crm/d4/d4-command-palette", () => ({ D4CommandPalette: () => null }));
vi.mock("@/lib/api", () => ({
  apiFetch: async (path: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    m.calls.push({ path, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (path.endsWith("/models")) return { models: [{ id: "gpt-4.1-mini", name: "GPT-4.1 mini" }] };
    if (path.endsWith("/presets"))
      return {
        presets: [
          { key: "reception", label: "Recepção" },
          { key: "onboarding", label: "Primeiros dias" },
          { key: "blank", label: "Em branco" },
        ],
      };
    if (method === "POST") return { id: "novo" };
    if (m.failList && method === "GET") throw new Error("Servidor fora do ar.");
    if (method === "GET") return { agents: m.agents };
    return { ok: true };
  },
  parseApiResponse: async (res: unknown) => {
    const last = m.calls.at(-1);
    if (m.fail && last?.method !== "GET") throw new Error(m.fail);
    return res;
  },
}));

import AIAgentsV2ListClientPage from "../client-page";

const base = { flow: "full", createdAt: "2026-05-01T12:00:00Z", updatedAt: "2026-05-05T12:00:00Z", model: "gpt-4.1-mini" };
const AGENTS = [
  { ...base, id: "a1", name: "Ana · Recepção", active: true, lastVersionNumber: 7, channelCount: 1, autonomyMode: "auto", themeCount: 3, conversationsToday: 128, handoffsToday: 41, costTodayUsd: 1.84, costPriceSource: "builtin" },
  { ...base, id: "a2", name: "Suporte", active: true, lastVersionNumber: 12, hasUnpublishedChanges: true, channelCount: 2, testPhoneCount: 2, themeCount: 1, conversationsToday: 6, handoffsToday: 2, costTodayUsd: 0.21, costPriceSource: "unknown" },
  { ...base, id: "a3", name: "Pós-venda", active: false },
];

async function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <AIAgentsV2ListClientPage />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(m.calls.some((c) => c.path.endsWith("/models"))).toBe(true));
}
const card = (name: string) => screen.getByRole("heading", { level: 2, name }).closest("li") as HTMLElement;
const puts = () => m.calls.filter((c) => c.method === "PUT");

beforeEach(() => {
  Object.assign(m, { d4: true, calls: [], agents: AGENTS, fail: null });
  m.confirm.mockResolvedValue(true);
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Agentes de IA (D4)", () => {
  it("cartão traz versão, números e uso do dia, sem modelo nem gasto", async () => {
    await setup();
    const ana = within(await waitFor(() => card("Ana · Recepção")));
    expect(ana.getByText("v7 publicada")).toBeTruthy();
    // Ligado ou desligado quem diz é a chave: o selo repetido quebrava a linha.
    expect(ana.getByText("Ligado")).toBeTruthy();
    expect(ana.getByRole("switch", { name: "Desligar Ana · Recepção" }).getAttribute("aria-checked")).toBe("true");
    expect(ana.getByText("Responde sozinho · 3 assuntos")).toBeTruthy();
    // A lista só traz a quantidade de números: o nome está na aba do agente.
    expect(ana.getByText("WhatsApp")).toBeTruthy();
    expect(ana.queryByText("Dado pendente")).toBeNull();
    expect(ana.getByRole("link", { name: "Canais e horários" }).getAttribute("href")).toMatch(/^\/ai-agents-v2\/[^/]+\?section=canais$/);
    expect(ana.queryByText("32%")).toBeNull();
    expect(ana.queryByText(/US\$/)).toBeNull();
    expect(ana.getByRole("link", { name: "Abrir Ana · Recepção" }).getAttribute("href")).toBe("/ai-agents-v2/a1");

    const sup = within(card("Suporte"));
    expect(sup.getByText("v12 · com alterações")).toBeTruthy();
    expect(sup.getByText("Fase de teste · 2")).toBeTruthy();

    const pos = within(card("Pós-venda"));
    expect(pos.getByText("Nunca publicado")).toBeTruthy();
    expect(pos.getAllByText("—")).toHaveLength(3);
    expect(pos.getByRole("link", { name: "Continuar Pós-venda" })).toBeTruthy();
  });

  it("filtros com contagem, busca sem acento e limpar", async () => {
    await setup();
    await waitFor(() => card("Suporte"));
    fireEvent.click(screen.getByRole("button", { name: "Desligados 1" }));
    expect(screen.queryByRole("heading", { level: 2, name: "Suporte" })).toBeNull();
    expect(card("Pós-venda")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Pesquisar agente" }), { target: { value: "recepcao" } });
    expect(screen.getByRole("heading", { name: "Nenhum resultado" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Todos 3" }));
    expect(card("Ana · Recepção")).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 2, name: "Suporte" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    fireEvent.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(card("Suporte")).toBeTruthy();
  });

  it("tabela continua disponível e a escolha é guardada", async () => {
    await setup();
    await waitFor(() => card("Suporte"));
    fireEvent.click(within(screen.getByRole("group", { name: "Formato da lista" })).getByRole("button", { name: "Lista" }));
    const row = within(screen.getByRole("link", { name: "Ana · Recepção" }).closest("tr") as HTMLElement);
    expect(row.getByText("128 conversas")).toBeTruthy();
    expect(row.getByText("≈ US$ 1,84")).toBeTruthy();
    expect(row.getByText("41 transferências")).toBeTruthy();
    expect(localStorage.getItem("crm:list-view")).toBe("tabela");
  });

  it("desligar pede confirmação; cancelar não muda nada", async () => {
    m.confirm.mockResolvedValueOnce(false);
    await setup();
    await waitFor(() => card("Suporte"));
    const sw = () => screen.getByRole("switch", { name: /Suporte/ });
    fireEvent.click(sw());
    await waitFor(() => expect(m.confirm).toHaveBeenCalledTimes(1));
    expect(puts()).toHaveLength(0);
    fireEvent.click(sw());
    await waitFor(() => expect(puts()).toEqual([{ path: "/api/ai-agents-v2/a2", method: "PUT", body: { active: false } }]));
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith("Suporte desligado"));
  });

  it("nunca publicado não liga e diz o que falta", async () => {
    await setup();
    await waitFor(() => card("Pós-venda"));
    fireEvent.click(screen.getByRole("switch", { name: "Ligar Pós-venda" }));
    await waitFor(() => expect(m.toast.warning).toHaveBeenCalledWith("Publique a primeira versão antes de ligar Pós-venda."));
    expect(puts()).toHaveLength(0);
  });

  it("menu ⋯: teclado, Testar, Esc devolve o foco e Excluir confirma", async () => {
    await setup();
    await waitFor(() => card("Suporte"));
    const trigger = screen.getByRole("button", { name: "Mais ações de Suporte" });
    fireEvent.click(trigger);
    const menu = screen.getByRole("menu", { name: "Ações de Suporte" });
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Testar" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Excluir agente" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Testar" }));
    expect(m.push).toHaveBeenCalledWith("/ai-agents-v2/a2?tab=test");

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Excluir agente" }));
    await waitFor(() => expect(m.calls.some((c) => c.method === "DELETE" && c.path === "/api/ai-agents-v2/a2")).toBe(true));
    expect(m.confirm).toHaveBeenCalledWith(expect.objectContaining({ title: "Excluir agente?", destructive: true, confirmLabel: "Excluir agente" }));
    expect(m.confirm).toHaveBeenCalledWith(expect.objectContaining({ consequences: ["As instruções, as versões, os materiais e o registro de respostas do agente são apagados."] }));
  });

  it("erro do servidor ao ligar ou desligar aparece para a pessoa", async () => {
    await setup();
    await waitFor(() => card("Suporte"));
    m.fail = "Sem permissão.";
    fireEvent.click(screen.getByRole("switch", { name: /Suporte/ }));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith("Sem permissão."));
  });

  it("erro ao carregar a lista: título, motivo e Tentar de novo", async () => {
    m.failList = true;
    await setup();
    await screen.findByText("Não foi possível carregar os agentes");
    expect(screen.getByText("Servidor fora do ar.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
    m.failList = false;
  });

  it("Novo agente: exige nome e modelo, cria e abre o agente", async () => {
    m.agents = [];
    await setup();
    await screen.findByRole("heading", { name: "Nenhum agente ainda" });
    fireEvent.click(screen.getAllByRole("button", { name: "Novo agente" })[0]);
    const input = await screen.findByLabelText("Nome do agente");
    const radios = await screen.findAllByRole("radio", { hidden: true });
    expect(radios.map((r) => r.textContent)).toEqual([
      expect.stringContaining("Recepção"),
      expect.stringContaining("Em branco"),
    ]);
    const create = screen.getByRole("button", { name: "Criar", hidden: true }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    fireEvent.change(input, { target: { value: " Bia " } });
    radios[0].focus();
    fireEvent.keyDown(radios[0], { key: "ArrowDown" });
    expect(radios[1].getAttribute("aria-checked")).toBe("true");
    expect(create.disabled).toBe(false);
    fireEvent.submit(input.closest("form")!);
    await waitFor(() => expect(m.push).toHaveBeenCalledWith("/ai-agents-v2/novo"));
    expect(m.calls.find((c) => c.method === "POST")?.body).toEqual({ name: "Bia", preset: "blank" });
  });

  it.each([
    [false, "no computador abre com o foco no Nome"],
    [true, "em tela de toque não põe o foco no Nome (não sobe o teclado)"],
  ])("Novo agente (toque: %s): %s", async (touch) => {
    // jsdom não tem showModal/close.
    const proto = HTMLDialogElement.prototype;
    const original = { showModal: proto.showModal, close: proto.close };
    proto.showModal = function () {
      this.setAttribute("open", "");
    };
    proto.close = function () {
      this.removeAttribute("open");
    };
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: touch && q.includes("coarse"),
      media: q,
      addEventListener() {},
      removeEventListener() {},
    }));
    try {
      await setup();
      fireEvent.click(screen.getAllByRole("button", { name: "Novo agente" })[0]);
      const input = await screen.findByLabelText("Nome do agente");
      const panel = input.closest('[data-d4-part="dlg-panel"]');
      await waitFor(() => expect(document.activeElement).toBe(touch ? panel : input));
    } finally {
      cleanup();
      vi.unstubAllGlobals();
      Object.assign(proto, original);
    }
  });

  it("celular: lista sempre em cartões, sem o menu Cartões/Tabela", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760"), media: q, addEventListener() {}, removeEventListener() {} }));
    try {
      await setup();
      expect((await screen.findAllByRole("button", { name: /^Mais ações de / })).length).toBeGreaterThan(0);
      expect(screen.queryByRole("button", { name: "Mais ações" })).toBeNull();
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  it("clássica: mesma tela de antes, sem peças da D4", async () => {
    m.d4 = false;
    await setup();
    expect(await screen.findByTestId("classica")).toBeTruthy();
    expect(await screen.findByText("v7 publicada · Responde sozinho")).toBeTruthy();
    expect(document.querySelector('[class*="d4-ag"]')).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Ligar Pós-venda" }));
    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(m.toast.warning).not.toHaveBeenCalled();
  });
});
