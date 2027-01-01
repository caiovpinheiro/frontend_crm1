/** @vitest-environment jsdom */
/**
 * Relatório de mensageria na nova interface (D4): carregando, erro, selo de
 * sincronização Meta, indicadores, cartões por tipo, gráfico diário acessível,
 * tabela alternativa, sincronizar/exportar e tabela de estimativa.
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));

import { ReportsD4, type ReportsD4Props } from "./reports-d4";
import { winRate } from "./reports-d4-tabs";

const onRetry = vi.fn();
const onSync = vi.fn();
const onExport = vi.fn();

function makeProps(overrides: Partial<ReportsD4Props> = {}): ReportsD4Props {
  return {
    from: "2026-12-01",
    to: "2026-12-03",
    onPeriodChange: vi.fn(),
    initialPeriod: { from: "2026-12-01", to: "2026-12-03" },
    loading: false,
    error: null,
    onRetry,
    summary: {
      totalMessages: 1091,
      serviceInbound: 1035,
      serviceOutbound: 20,
      templateMarketing: 8,
      templateUtility: 7,
      templateUtilityFree: 0,
      templateAuth: 6,
      templateOther: 0,
      flowMessages: 9,
    },
    daily: [
      { date: "2026-12-01", inbound: 10, outbound: 5, marketing: 3, utility: 2, utilityFree: 1, auth: 1, flow: 0 },
      { date: "2026-12-02", inbound: 20, outbound: 10, marketing: 0, utility: 0, utilityFree: 0, auth: 0, flow: 4 },
      { date: "2026-12-03", inbound: 5, outbound: 5, marketing: 5, utility: 5, utilityFree: 5, auth: 5, flow: 5 },
    ],
    meta: undefined,
    hasMetaData: false,
    usingMetaCost: false,
    displayedCost: 0.6,
    estimatedCost: 0.6,
    totalUtility: 7,
    maxDaily: 35,
    formatUSD: (v: number) => `US$${v.toFixed(2)}`,
    freeServiceQuota: 1000,
    costPerMsg: {
      templateMarketing: { label: "Marketing", usd: 0.0625 },
      templateUtility: { label: "Utility", usd: 0.0068 },
      templateAuth: { label: "Autenticação", usd: 0.0068 },
      templateOther: { label: "Outros", usd: 0.0068 },
    },
    onSync,
    syncing: false,
    onExport,
    canExport: true,
    ...overrides,
  };
}

const META = {
  lastSyncAt: "2026-12-09T08:30:00.000Z",
  totalCostUsd: 1.5,
  totalVolume: 40,
  byCategory: {
    MARKETING: { cost: 1.25, volume: 20 },
    SERVICE: { cost: 0, volume: 20 },
    AUTHENTICATION_INTERNATIONAL: { cost: 0.25, volume: 5 },
  },
};

function Page(overrides: Partial<ReportsD4Props> = {}) {
  return <ReportsD4 {...makeProps(overrides)} />;
}

beforeEach(() => {
  onRetry.mockReset();
  onSync.mockReset();
  onExport.mockReset();
  document.documentElement.classList.add("ui-d4");
});

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

describe("ReportsD4", () => {
  it("mostra o estado de carregamento acessível", () => {
    const { container } = render(<Page initialTab="financeiro" loading summary={undefined} />);
    expect(screen.getByRole("status").textContent).toBe("Carregando o relatório…");
    expect(container.querySelector("main")?.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText("Total de mensagens")).toBeNull();
  });

  it("mostra o erro e deixa tentar de novo", () => {
    render(<Page initialTab="financeiro" error="Falha de rede" summary={undefined} />);
    expect(screen.getByText("Não foi possível carregar o relatório")).toBeTruthy();
    expect(screen.getByText("Falha de rede")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("sem sincronização: selo de aviso e custo estimado", () => {
    render(<Page initialTab="financeiro" />);
    expect(screen.getByText("Meta não sincronizado")).toBeTruthy();
    expect(screen.getByTitle(/Custo Meta não sincronizado/)).toBeTruthy();
    expect(screen.queryByText(/Sincronizado em/)).toBeNull();
    expect(screen.getByText("Custo estimado")).toBeTruthy();
    expect(screen.getByText(/Estimativa local — sincronize com a Meta/)).toBeTruthy();
    expect(screen.queryByText("Custo Meta (oficial)")).toBeNull();
    expect(screen.queryByText("Custos oficiais Meta (pricing_analytics)")).toBeNull();
  });

  it("com sincronização: selo, KPI oficial e tabela de custos Meta", () => {
    render(<Page initialTab="financeiro" hasMetaData usingMetaCost meta={META} displayedCost={1.5} />);
    expect(screen.getByText(/Sincronizado em/)).toBeTruthy();
    expect(screen.getByText("Custo Meta (oficial)")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Indicadores de custo" })).getByText("US$1.50")).toBeTruthy();
    const section = screen.getByRole("heading", { name: "Custos oficiais Meta (pricing_analytics)" }).closest("section")!;
    const sec = within(section);
    expect(sec.getByText("Total cobrado pela Meta")).toBeTruthy();
    const totalRow = sec.getByText("Total cobrado pela Meta").closest("tr")!;
    expect(totalRow.textContent).toContain("40");
    expect(totalRow.textContent).toContain("US$1.50");
    // categorias por custo decrescente, "_" vira espaço, custo 0 vira "—"
    const rows = sec.getAllByRole("row").map((r) => r.textContent ?? "");
    expect(rows[1]).toContain("MARKETING");
    expect(rows[2]).toContain("AUTHENTICATION INTERNATIONAL");
    expect(rows[3]).toContain("SERVICE");
    expect(rows[3]).toContain("—");
  });

  it("indicadores formatados em pt-BR", () => {
    render(<Page initialTab="atendimento" />);
    const kpis = within(screen.getByRole("region", { name: "Indicadores de mensagens" }));
    expect(kpis.getByText("1.091")).toBeTruthy();
    expect(kpis.getByText("1.035")).toBeTruthy();
    expect(kpis.getByText("20")).toBeTruthy();
    expect(kpis.getByText("Total de mensagens")).toBeTruthy();
    expect(kpis.getByText("Entrada (serviço)")).toBeTruthy();
    expect(kpis.getByText("Saída (agente)")).toBeTruthy();
    expect(kpis.getByText("Grátis (1.000/mês por WABA)")).toBeTruthy();
  });

  it("cartões por tipo: contagens, preço, subtotal e extra de utility grátis", () => {
    const { container, rerender } = render(<Page initialTab="financeiro" />);
    const cards = () => Array.from(container.querySelectorAll("li.d4-rp-type")) as HTMLElement[];
    expect(cards().map((c) => c.querySelector(".d4-rp-type-l")?.textContent)).toEqual([
      "Marketing",
      "Utility",
      "Autenticação",
      "Flow",
    ]);
    const [mkt, util, auth, flow] = cards();
    expect(mkt.querySelector(".d4-rp-type-v")?.textContent).toBe("8");
    expect(mkt.querySelector(".d4-rp-type-f")?.textContent).toContain("US$0.06/msg");
    expect(mkt.querySelector(".d4-rp-type-f strong")?.textContent).toBe("US$0.50");
    expect(util.querySelector(".d4-rp-type-v")?.textContent).toBe("7");
    expect(auth.querySelector(".d4-rp-type-v")?.textContent).toBe("6");
    expect(flow.querySelector(".d4-rp-type-v")?.textContent).toBe("9");
    expect(flow.querySelector(".d4-rp-type-f")?.textContent).toContain("Grátis");
    expect(flow.querySelector(".d4-rp-type-f strong")?.textContent).toBe("—");
    expect(util.querySelector(".d4-rp-type-x")).toBeNull();

    // sem mensagens cobradas → subtotal "—"
    rerender(<Page summary={{ ...makeProps().summary!, templateMarketing: 0 }} />);
    expect(cards()[0].querySelector(".d4-rp-type-f strong")?.textContent).toBe("—");

    // utility grátis → extra
    rerender(
      <Page summary={{ ...makeProps().summary!, templateUtilityFree: 1200 }} totalUtility={1207} />,
    );
    expect(cards()[1].querySelector(".d4-rp-type-x")?.textContent).toBe("1.200 grátis (sessão aberta)");
    expect(cards()[1].querySelector(".d4-rp-type-v")?.textContent).toBe("1.207");
  });

  it("gráfico diário: aparece com dados, tem legenda e some sem dias; exportar respeita canExport", () => {
    const { container, rerender } = render(<Page initialTab="atendimento" />);
    const chart = screen.getByRole("img");
    expect(chart.getAttribute("aria-label")).toContain("01/12/2026");
    expect(chart.getAttribute("aria-label")).toContain("03/12/2026");
    expect(container.querySelectorAll(".d4-rp-legend li")).toHaveLength(7);
    expect(screen.getByRole("heading", { name: "Volume diário" })).toBeTruthy();

    rerender(<Page daily={[]} canExport={false} />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Volume diário" })).toBeNull();
    const exportBtn = screen.getByRole("button", { name: "Exportar CSV" });
    expect(exportBtn.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(exportBtn);
    expect(onExport).not.toHaveBeenCalled();

    rerender(<Page />);
    const ok = screen.getByRole("button", { name: "Exportar CSV" });
    expect(ok.getAttribute("aria-disabled")).toBeNull();
    fireEvent.click(ok);
    expect(onExport).toHaveBeenCalledTimes(1);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("Exportar numa aba com arquivo próprio baixa o dela no primeiro clique", () => {
    const onExportTab = vi.fn();
    render(<Page initialTab="vendas" onExportTab={onExportTab} canExportTab={() => true} />);
    fireEvent.click(screen.getByRole("button", { name: "Exportar CSV" }));
    expect(document.querySelector("dialog")).toBeNull();
    expect(onExportTab).toHaveBeenCalledTimes(1);
    expect(onExportTab).toHaveBeenCalledWith("vendas");
    expect(onExport).not.toHaveBeenCalled();
  });

  it("a dica do dia traz o total e fica fora da área com rolagem", () => {
    const { container } = render(<Page initialTab="atendimento" />);
    const days = Array.from(container.querySelectorAll(".d4-rp-day"));
    expect(days).toHaveLength(3);
    // Uma parada de teclado só (a área com rolagem), não uma por dia.
    for (const d of days) expect(d.hasAttribute("tabindex")).toBe(false);
    expect(screen.getByRole("group", { name: "Gráfico de volume diário" }).getAttribute("tabindex")).toBe("0");
    const tip = () => container.querySelector(".d4-rp-tip") as HTMLElement;
    expect(tip()).toBeNull();
    for (const [i, total] of [[0, 22], [1, 34], [2, 35]] as const) {
      fireEvent.mouseEnter(days[i]!);
      expect(within(tip()).getByText(`Total: ${total}`)).toBeTruthy();
      // Fora da área com rolagem, senão é cortada.
      expect(tip().closest(".d4-rp-scroll")).toBeNull();
    }
    fireEvent.mouseEnter(days[0]!);
    expect(within(tip()).getByText("Marketing: 3")).toBeTruthy();
    expect(within(tip()).queryByText(/Flow:/)).toBeNull();
  });

  it("Ver dados em tabela: uma linha por dia e cabeçalhos das séries", () => {
    const { container } = render(<Page initialTab="atendimento" />);
    const details = container.querySelector("details.d4-rp-data") as HTMLElement;
    expect(within(details).getByText("Ver dados em tabela")).toBeTruthy();
    const headers = within(details)
      .getAllByRole("columnheader", { hidden: true })
      .map((h) => h.textContent);
    expect(headers).toEqual(["Data", "Entrada", "Saída", "Marketing", "Utility (cobrado)", "Utility (grátis)", "Auth", "Flow"]);
    const bodyRows = details.querySelectorAll("tbody tr");
    expect(bodyRows).toHaveLength(3);
    expect(bodyRows[0].textContent).toContain("01/12/2026");
  });

  it("Sincronizar Meta chama onSync; sincronizando bloqueia o clique", () => {
    const { rerender } = render(<Page initialTab="financeiro" />);
    fireEvent.click(screen.getByRole("button", { name: /Sincronizar Meta/ }));
    expect(onSync).toHaveBeenCalledTimes(1);

    rerender(<Page syncing />);
    const btn = screen.getByRole("button", { name: /Sincronizando…/ });
    expect(btn.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(btn);
    expect(onSync).toHaveBeenCalledTimes(1);
  });

  it("tabela de estimativa: total e título com aviso quando há dados Meta", () => {
    const { rerender } = render(<Page initialTab="financeiro" estimatedCost={0.6} />);
    const heading = screen.getByRole("heading", { name: /Detalhamento de custos estimados/ });
    expect(heading.textContent).not.toContain("estimativa local");
    const section = heading.closest("section")!;
    const totalRow = within(section).getByText("Total estimado (USD)").closest("tr")!;
    expect(totalRow.textContent).toContain("US$0.60");

    rerender(<Page hasMetaData usingMetaCost meta={META} estimatedCost={0.6} />);
    expect(
      screen.getByRole("heading", { name: /Detalhamento de custos estimados/ }).textContent,
    ).toContain("(estimativa local — para comparação)");
  });
});

describe("ReportsD4 — abas do protótipo", () => {
  it("abre em Vendas e troca de aba com as setas; Financeiro sem o cartão de comissões", () => {
    render(<Page />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Vendas", "Atendimento", "Financeiro"]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tabs[0].parentElement!, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Atendimento" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Financeiro" }));
    expect(screen.getByRole("region", { name: "Indicadores de custo" })).toBeTruthy();
    for (const t of ["Comissões e margem", "Dado pendente"]) expect(screen.queryByText(t)).toBeNull();
  });

  it("sem seletor de escopo: a API só entrega a organização inteira", () => {
    render(<Page />);
    expect(screen.queryByRole("combobox", { name: /Escopo dos dados/ })).toBeNull();
  });
});

describe("ReportsD4 — estados do protótipo (Atendimento com erro, Financeiro sem acesso)", () => {
  it("Atendimento: a consulta falha e cada gráfico mostra o aviso com 'Tentar de novo' (protótipo: Não foi possível carregar este gráfico)", () => {
    const refetch = vi.fn();
    render(<Page initialTab="atendimento" service={{ inbox: { data: undefined, loading: false, error: true, refetch } }} />);
    const avisos = screen.getAllByText("Não foi possível carregar este gráfico");
    expect(avisos.length).toBeGreaterThan(0);
    expect(screen.getAllByText("Os outros indicadores estão atualizados. Tente carregar de novo.").length).toBe(avisos.length);
    const botoes = screen.getAllByRole("button", { name: "Tentar de novo" });
    expect(botoes.length).toBe(avisos.length);
    fireEvent.click(botoes[0]);
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("Financeiro: a API responde 403 e aparece o estado 'sem acesso' no lugar dos custos (protótipo: cadeado, título, texto e Pedir acesso)", () => {
    render(<Page initialTab="financeiro" denied summary={undefined} />);
    expect(screen.getByText("Você não tem acesso ao relatório financeiro")).toBeTruthy();
    expect(screen.getByText(/ficam visíveis só para gerentes e administradores/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pedir acesso" })).toBeTruthy();
    expect(screen.queryByText("Total de mensagens")).toBeNull();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });
});

describe("ReportsD4 — indicadores e gráficos como no protótipo", () => {
  const q = <T,>(data: T) => ({ data, loading: false, error: false, refetch: vi.fn() });
  const metrics = (o: object) => ({ totalDeals: 40, wonDeals: 9, lostDeals: 20, totalRevenue: 61400, avgDealSize: 6822, conversionRate: 23.8, ...o });
  const sales = (previous: object, revenueTo = "2026-11-15") => ({
    compare: q({ current: metrics({}), previous: metrics(previous) }),
    funnel: q([{ stageName: "Lead novo", stagePosition: 0, dealCount: 10, totalValue: 0, conversionFromPrevious: null }]),
    funnelName: "Vendas",
    revenue: q([
      { date: "2026-10-01T00:00:00.000Z", revenue: 52000, count: 1 },
      { date: "2026-11-01T00:00:00.000Z", revenue: 58000, count: 1 },
    ]),
    revenueTo,
    team: q([]),
  });

  it("Atendimento só com o que a API mede: sem SLA, Satisfação nem tempo dia a dia", () => {
    const { container } = render(
      <Page
        initialTab="atendimento"
        service={{
          inbox: q({
            totalConversations: 3,
            openConversations: 1,
            resolvedConversations: 2,
            avgFirstResponseMinutes: 4,
            byAgent: [{ userId: "u1", userName: "Ana Lima", conversations: 3, avgResponseMinutes: 4 }],
            byChannel: [{ channel: "whatsapp", count: 3 }],
          }) as never,
        }}
      />,
    );
    const kpis = screen.getByRole("region", { name: "Indicadores de atendimento" });
    expect([...kpis.querySelectorAll(".d4-kpi-l")].map((k) => k.textContent)).toEqual(["Conversas atendidas", "Primeira resposta (média)"]);
    expect(container.textContent).not.toMatch(/SLA|[Ss]atisfação|Tempo de primeira resposta|Dado pendente|A API|backend|protótipo/);
    // Os dois cartões que sobram dividem a linha.
    expect([...container.querySelectorAll(".d4-rp-bento > section")].map((s) => s.getAttribute("data-span"))).toEqual(["c6", "c6"]);
  });

  it("taxa de conversão varia em pontos; os outros, em %", () => {
    render(<Page sales={sales({ conversionRate: 25.4, totalRevenue: 50000 })} />);
    expect(screen.getByText("−1,6")).toBeTruthy();
    expect(screen.getByText("pontos vs. período anterior")).toBeTruthy();
    expect(screen.getByText("+22,8%")).toBeTruthy();
  });

  it("sem negócio decidido no período anterior não inventa diferença de taxa", () => {
    render(<Page sales={sales({ conversionRate: 0, wonDeals: 0, lostDeals: 0 })} />);
    expect(screen.queryByText("pontos vs. período anterior")).toBeNull();
  });

  it("ranking: conversão inteira só na tela; a conta (e o arquivo exportado) segue com as casas", () => {
    const pessoa = (o: object) => ({ userId: "u1", userName: "Ana Lima", dealsWon: 5, dealsLost: 1, revenue: 1000, activitiesCompleted: 0, ...o });
    const team = q([pessoa({}), pessoa({ userId: "u2", userName: "Beto Reis", dealsWon: 4, dealsLost: 3 })]);
    const { container } = render(<Page sales={{ ...sales({}), team } as never} />);
    const cartao = container.querySelector("#d4-rp-rank-t")!.closest("section")!;
    expect(cartao.textContent).toContain("83%");
    expect(cartao.textContent).toContain("57%");
    expect(cartao.textContent).not.toMatch(/83,33|57,14/);
    expect([...cartao.querySelectorAll('td[data-label="Conversão"]')].map((c) => c.textContent)).toEqual(["83%", "57%"]);
    expect(winRate(5, 1)).toBe(83.33);
    expect(winRate(4, 3)).toBe(57.14);
  });

  it("receita: meses em minúscula, mês em andamento marcado e legenda", () => {
    const { container } = render(<Page sales={sales({})} />);
    // O funil em camadas do Dashboard e do protótipo (d4-m2.js:593), não o ícone de filtro.
    const cartao = container.querySelector("#d4-rp-funnel-t")!.parentElement!.parentElement!;
    expect(cartao.querySelector("svg.tabler-icon-chart-funnel")).toBeTruthy();
    expect(cartao.querySelector("svg.tabler-icon-filter")).toBeNull();
    const bars = [...container.querySelectorAll(".d4-rp-mbars > li")];
    expect(bars.map((b) => b.querySelector(".d4-rp-mbar-l")!.textContent)).toEqual(["out", "nov (parcial)"]);
    expect(bars.map((b) => b.hasAttribute("data-partial"))).toEqual([false, true]);
    expect(screen.getByText("Mês fechado")).toBeTruthy();
    expect(screen.getByText("Novembro parcial, até o dia 15")).toBeTruthy();
    cleanup();
    const fechado = render(<Page sales={sales({}, "2026-11-30")} />);
    expect(fechado.container.querySelector("[data-partial]")).toBeNull();
  });
});
