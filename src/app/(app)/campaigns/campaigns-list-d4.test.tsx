/** @vitest-environment jsdom */
/**
 * Campanhas na nova interface (D4): estados vazios, selos, ações por status,
 * chips, indicadores, progresso, aviso de canal e tabela.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CampaignListItem, CampaignStatus } from "@/features/campaigns/types";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/hooks/use-organization", () => ({ useOrganization: () => ({ data: { name: "Atlas Soluções" } }) }));

import { CampaignsListD4, type CampaignsListD4Props } from "./campaigns-list-d4";

let seq = 0;
function camp(status: CampaignStatus, over: Partial<CampaignListItem> = {}): CampaignListItem {
  seq += 1;
  return {
    id: `c${seq}`,
    number: seq,
    name: `Campanha ${status} ${seq}`,
    type: "TEXT",
    status,
    totalRecipients: 100,
    sentCount: 0,
    deliveredCount: 0,
    failedCount: 0,
    readCount: 0,
    repliedCount: 0,
    createdAt: "2026-05-01T12:00:00Z",
    ...over,
  };
}

function props(over: Partial<CampaignsListD4Props> = {}): CampaignsListD4Props {
  const rows = over.rows ?? [];
  return {
    rows,
    kpiItems: rows,
    loading: false,
    error: null,
    onRetry: vi.fn(),
    query: "",
    onQueryChange: vi.fn(),
    filter: "",
    onFilterChange: vi.fn(),
    filtered: false,
    sortKey: "date",
    onSortChange: vi.fn(),
    view: "cards",
    onViewChange: vi.fn(),
    total: rows.length,
    page: 1,
    lastPage: 1,
    onPageChange: vi.fn(),
    perPage: 50,
    onPerPageChange: vi.fn(),
    pendingId: null,
    onPause: vi.fn(),
    onResume: vi.fn(),
    onDelete: vi.fn(),
    updatedAt: 0,
    onRefresh: vi.fn(),
    refreshing: false,
    channelDown: null,
    ...over,
  };
}

function setup(over: Partial<CampaignsListD4Props> = {}) {
  const p = props(over);
  render(<CampaignsListD4 {...p} />);
  return p;
}

const cardOf = (c: CampaignListItem) => within(screen.getByRole("link", { name: `Abrir ${c.name}` }).closest("li") as HTMLElement);

beforeEach(() => {
  seq = 0;
  document.documentElement.classList.add("ui-d4");
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  vi.clearAllMocks();
});

describe("Campanhas (D4)", () => {
  it("celular: lista sempre em cartões, então o menu não oferece Cartões/Tabela", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760"), media: q, addEventListener() {}, removeEventListener() {} }));
    try {
      setup({ rows: [camp("DRAFT")], view: "tabela" });
      fireEvent.click(await screen.findByRole("button", { name: "Ordem e seção" }));
      const names = (await screen.findAllByRole("menuitemradio")).map((e) => e.textContent);
      expect(names).toContain("Data");
      expect(names).not.toContain("Tabela");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("atualizar fica no cabeçalho, com a hora na dica", async () => {
    const p = props({ updatedAt: new Date(2026, 4, 1, 9, 5).getTime() });
    render(<CampaignsListD4 {...p} />);
    const b = screen.getByRole("button", { name: "Atualizar campanhas" });
    expect(b.closest(".d4-ph-do")).toBeTruthy();
    fireEvent.pointerMove(b, { pointerType: "mouse" });
    fireEvent.focus(b);
    expect((await screen.findAllByText("Atualizar · atualizado às 09:05")).length).toBeGreaterThan(0);
    fireEvent.click(b);
    expect(p.onRefresh).toHaveBeenCalledTimes(1);
  });

  it("erro: título, motivo e Tentar de novo", () => {
    const p = setup({ rows: [], total: 0, error: "Falha de rede" });
    expect(screen.getByText("Não foi possível carregar as campanhas")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(p.onRetry).toHaveBeenCalledTimes(1);
  });

  it("vazio da base: convite e Nova campanha", () => {
    setup({ rows: [], total: 0, filtered: false });
    expect(screen.getByText("Nenhuma campanha por aqui")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Nova campanha/ }).length).toBeGreaterThan(0);
  });

  it("vazio de filtro: título com a busca e Limpar filtros", () => {
    const p = setup({ rows: [], kpiItems: [camp("DRAFT")], total: 0, filtered: true, query: "x" });
    expect(screen.getByText("Nenhuma campanha para “x”")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(p.onQueryChange).toHaveBeenCalledWith("");
    expect(p.onFilterChange).toHaveBeenCalledWith("");
  });

  it("selos por status", () => {
    setup({ rows: [camp("FAILED"), camp("PROCESSING"), camp("CANCELLED")] });
    const cards = within(screen.getByRole("list", { name: "Campanhas" }));
    expect(cards.getByText("Com erro")).toBeTruthy();
    expect(cards.getByText("Processando")).toBeTruthy();
    expect(cards.getByText("Cancelada")).toBeTruthy();
  });

  it("ações por status", () => {
    const sending = camp("SENDING", { sentCount: 10 });
    const paused = camp("PAUSED", { sentCount: 10 });
    const draft = camp("DRAFT");
    const done = camp("COMPLETED", { sentCount: 50 });
    const failed = camp("FAILED", { failedCount: 3 });
    const p = setup({ rows: [sending, paused, draft, done, failed] });

    const s = cardOf(sending);
    expect(s.getByRole("link", { name: "Acompanhar envio" })).toBeTruthy();
    fireEvent.click(s.getByRole("button", { name: /^Pausar / }));
    expect(p.onPause).toHaveBeenCalledWith(sending);

    const pa = cardOf(paused);
    fireEvent.click(pa.getByRole("button", { name: /^Retomar envio/ }));
    expect(p.onResume).toHaveBeenCalledWith(paused);
    expect(pa.getByRole("link", { name: "Ver detalhes" })).toBeTruthy();

    expect(cardOf(draft).getByRole("link", { name: "Abrir" })).toBeTruthy();
    expect(cardOf(done).getByRole("link", { name: "Ver resultados" })).toBeTruthy();
    expect(cardOf(failed).getByRole("link", { name: "Ver o que falhou" })).toBeTruthy();
  });

  it("rodapé: Duplicar desligado e Excluir só onde o CRM permite", () => {
    const sending = camp("SENDING");
    const draft = camp("DRAFT");
    const p = setup({ rows: [sending, draft] });

    const s = cardOf(sending);
    expect((s.getByRole("button", { name: `Duplicar ${sending.name}` }) as HTMLButtonElement).disabled).toBe(true);
    expect((s.getByRole("button", { name: `Excluir ${sending.name}` }) as HTMLButtonElement).disabled).toBe(true);
    const d = cardOf(draft);
    const del = d.getByRole("button", { name: `Excluir ${draft.name}` }) as HTMLButtonElement;
    expect(del.disabled).toBe(false);
    fireEvent.click(del);
    expect(p.onDelete).toHaveBeenCalledWith(draft);
    // O cartão não tem ⋯ no canto.
    expect(screen.queryByRole("button", { name: /^Mais ações de / })).toBeNull();
  });

  it("subtítulo traz o nome da organização; entregues, lidos e respostas têm a base do protótipo", () => {
    const rows = [camp("COMPLETED", { sentCount: 100, deliveredCount: 80, readCount: 40, repliedCount: 8 })];
    setup({ rows });
    expect(screen.getByRole("heading", { level: 1, name: "Campanhas" }).title).toBe("Disparos em massa por WhatsApp · Atlas Soluções");
    const card = cardOf(rows[0]);
    expect(card.getByText("80% dos enviados")).toBeTruthy();
    expect(card.getByText("50% dos entregues")).toBeTruthy();
    expect(card.getByText("10% dos entregues")).toBeTruthy();
  });

  it("chips com contagem; clicar Pausada filtra", () => {
    const p = setup({ rows: [camp("PAUSED"), camp("PAUSED"), camp("DRAFT")], filter: "" });
    const group = within(screen.getByRole("group", { name: "Filtrar por status" }));
    expect(group.getAllByRole("button")).toHaveLength(7);
    expect(group.getByRole("button", { name: /^Todas/ }).textContent).toContain("3");
    expect(group.getByRole("button", { name: /^Pausada/ }).textContent).toContain("2");
    expect(group.getByRole("button", { name: /^Com erro/ })).toBeTruthy();
    fireEvent.click(group.getByRole("button", { name: /^Pausada/ }));
    expect(p.onFilterChange).toHaveBeenCalledWith("PAUSED");
  });

  it("indicadores somam as campanhas; sem dados mostram —", () => {
    const items = [
      camp("COMPLETED", { sentCount: 100, deliveredCount: 90, readCount: 50, repliedCount: 10 }),
      camp("COMPLETED", { sentCount: 100, deliveredCount: 80, readCount: 30, repliedCount: 5 }),
    ];
    const { unmount } = render(<CampaignsListD4 {...props({ rows: items })} />);
    const kpis = within(screen.getByRole("region", { name: "Resumo das campanhas" }));
    expect(kpis.getByText("200")).toBeTruthy(); // enviadas
    expect(kpis.getByText("85%")).toBeTruthy(); // entrega 170/200
    expect(kpis.getByText("47%")).toBeTruthy(); // leitura 80/170 entregues
    expect(kpis.getByText("15")).toBeTruthy(); // respostas
    unmount();

    setup({ rows: items, kpiItems: undefined });
    const dash = within(screen.getByRole("region", { name: "Resumo das campanhas" }));
    expect(dash.getAllByText("—")).toHaveLength(4);
  });

  it("progresso: enviando e pausado", () => {
    const sending = camp("SENDING", { totalRecipients: 100, sentCount: 30, failedCount: 10 });
    const paused = camp("PAUSED", { totalRecipients: 100, sentCount: 20 });
    setup({ rows: [sending, paused] });
    expect(cardOf(sending).getByText("40 de 100 processados · faltam 60")).toBeTruthy();
    expect(cardOf(paused).getByText("20 de 100 processados · envio pausado")).toBeTruthy();
  });

  it("aviso de canal desconectado", () => {
    const { unmount } = render(<CampaignsListD4 {...props({ rows: [camp("DRAFT")], channelDown: { name: "WhatsApp Vendas" } })} />);
    expect(screen.getByText("WhatsApp Vendas desconectado")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Reconectar" }).getAttribute("href")).toBe("/settings/channels");
    unmount();
    setup({ rows: [camp("DRAFT")], channelDown: null });
    expect(screen.queryByText(/desconectado/)).toBeNull();
  });

  it("data do cartão: Começou… para campanha em envio", () => {
    const c = camp("SENDING", { startedAt: "2026-05-02T12:00:00Z", sentCount: 1 });
    setup({ rows: [c] });
    expect(cardOf(c).getByText(/Começou/)).toBeTruthy();
  });

  it("tabela: cabeçalhos e linhas", () => {
    const c = camp("COMPLETED", { sentCount: 50 });
    setup({ rows: [c], view: "tabela" });
    const table = screen.getByRole("table");
    for (const h of ["Campanha", "Enviados", "Entregues", "Lidos", "Respostas", "Falhas", "Quando"]) {
      expect(within(table).getByRole("columnheader", { name: h })).toBeTruthy();
    }
    expect(within(table).getByRole("link", { name: c.name }).getAttribute("href")).toBe(`/campaigns/${c.number}`);
  });

  it("celular: Atualizar chama a busca e tem 44 px no toque", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760px"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    try {
      const onRefresh = vi.fn();
      setup({ rows: [camp("DRAFT")], onRefresh });
      const b = screen.getByRole("button", { name: "Atualizar campanhas" });
      fireEvent.click(b);
      expect(onRefresh).toHaveBeenCalledTimes(1);
      expect(b.matches(".d4-cpn-end > .d4-btn")).toBe(true);
      const css = readFileSync(path.resolve(process.cwd(), "src/styles/d4-agentes.css"), "utf8");
      expect(css).toContain("@media (max-width: 760px), (pointer: coarse) { .ui-d4 .d4-cpn-end > .d4-btn { min-height: 44px; } }");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
