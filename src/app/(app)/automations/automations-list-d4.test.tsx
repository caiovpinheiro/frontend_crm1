/** @vitest-environment jsdom */
/**
 * Automações na nova interface (D4): indicadores, "Com erro" pela
 * auditoria da API, filtros, cartões, tabela, menus, pausar com Desfazer,
 * excluir, importar e as permissões (perfil só de leitura × permissão total).
 * A clássica continua igual e não pede a auditoria.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown> & { id: string; active: boolean };

const m = vi.hoisted(() => ({
  d4: true,
  push: vi.fn(),
  confirm: vi.fn(async () => true),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  calls: [] as { path: string; method: string }[],
  rows: [] as Row[],
  errors: {} as Record<string, string>,
  failList: false,
  failAudit: false,
  role: { ready: true, isManagerUp: true },
  perms: { data: undefined as { permissions: string[] } | undefined, isFetched: true },
}));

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
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push, replace: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: m.toast }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => m.role }));
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => m.perms }));
vi.mock("@/components/ui/confirm-dialog", () => ({ useConfirm: () => ({ confirm: m.confirm, dialog: null }) }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/components/crm/page-header", () => ({
  usePublishStickyChromeHeight: () => {},
  PAGE_HEADER_STICKY_ATTR: "data-sticky-page-header",
  PageChrome: ({ children }: { children: ReactNode }) => <div data-testid="classica">{children}</div>,
}));
vi.mock("@/lib/page-mock-mode", () => ({ isPageMockMode: () => false }));
// A paleta ⌘K (main #355) puxa o bootstrap do shell; aqui não é o que se testa.
vi.mock("@/components/crm/d4/d4-command-palette", () => ({ D4CommandPalette: () => null }));
vi.mock("@/lib/api", () => ({ apiUrl: (p: string) => p }));

import V2AutomationsClientPage from "./client-page";

const base = { description: null, triggerConfig: null, createdAt: "2026-05-01T12:00:00Z", updatedAt: "2026-05-05T12:00:00Z" };
const ROWS: Row[] = [
  { ...base, id: "a1", name: "Boas-vindas", triggerType: "message_received", active: true, stepCount: 4, stepTypes: ["delay", "add_tag"], runs: 1284, runsToday: 1284, successRate: 98, lastRunAt: new Date().toISOString() },
  { ...base, id: "a2", name: "Cobrança", triggerType: "custom_field_filled", active: true, stepCount: 2, stepTypes: ["delay"], runs: 0, runsToday: 0, successRate: 0, lastRunAt: null },
  { ...base, id: "a3", name: "Pesquisa", triggerType: "manual", active: false, stepCount: 1, stepTypes: ["finish"], runs: 3, runsToday: 3, successRate: 0, lastRunAt: null },
  { ...base, id: "a4", name: "Aniversário", triggerType: "manual", active: false, stepCount: 0, stepTypes: [] },
];

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function api(input: RequestInfo | URL, init?: RequestInit): Response {
  const url = new URL(String(input), "http://x");
  const method = init?.method ?? "GET";
  m.calls.push({ path: url.pathname + url.search, method });
  if (url.pathname.endsWith("/summary")) {
    const active = m.rows.filter((r) => r.active).length;
    return reply({ total: m.rows.length, active, paused: m.rows.length - active, runsToday: 1287, avgSuccess: 97 });
  }
  if (url.pathname.endsWith("/audit")) {
    if (m.failAudit) return reply({ message: "x" }, 500);
    const reports = m.rows
      .filter((r) => r.active)
      .map((r) => ({
        automationId: r.id,
        automationName: r.name,
        errorCount: m.errors[r.id] ? 1 : 0,
        issues: [
          { code: "linear_dead_end", severity: "warning", message: "aviso" },
          ...(m.errors[r.id] ? [{ code: "x", severity: "error", message: m.errors[r.id] }] : []),
        ],
      }));
    return reply({ reports });
  }
  if (url.pathname.endsWith("/toggle")) {
    const id = url.pathname.split("/")[3];
    m.rows = m.rows.map((r) => (r.id === id ? { ...r, active: !r.active } : r));
    return reply(m.rows.find((r) => r.id === id));
  }
  if (method === "DELETE") return reply({ ok: true });
  if (m.failList) return reply({ message: "Sem conexão com o servidor." }, 500);
  const active = url.searchParams.get("active");
  const q = (url.searchParams.get("search") ?? "").toLowerCase();
  const items = m.rows.filter((r) => (!active || String(r.active) === active) && String(r.name).toLowerCase().includes(q));
  return reply({ items, total: items.length, page: 1, perPage: 25 });
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <V2AutomationsClientPage />
    </QueryClientProvider>,
  );
}
const card = (name: string) => screen.findByRole("heading", { level: 2, name }).then((h) => within(h.closest("li") as HTMLElement));
const kpi = (label: string) =>
  within(screen.getByRole("region", { name: "Indicadores" })).getByText(label).closest("article") as HTMLElement;
const sent = (method: string) => m.calls.filter((c) => c.method === method).map((c) => c.path);

beforeEach(() => {
  Object.assign(m, { d4: true, calls: [], rows: ROWS, errors: { a2: "Enviar mídia está sem configuração obrigatória." }, failList: false, failAudit: false, role: { ready: true, isManagerUp: true }, perms: { data: undefined, isFetched: true } });
  m.confirm.mockResolvedValue(true);
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) => api(i, init));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Automações (D4)", () => {
  it("indicadores e cartões com os números de hoje", async () => {
    setup();
    const ok = await card("Boas-vindas");
    expect(ok.getByText("Ativa")).toBeTruthy();
    expect(ok.getByText("Mensagem recebida")).toBeTruthy();
    expect(ok.getByText("98%")).toBeTruthy();
    expect(ok.getByText("1.284")).toBeTruthy();
    expect(ok.queryByRole("img", { name: "Fluxo com 4 passos" })).toBeNull();
    expect(screen.queryByText(/Dado pendente/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Rascunhos|^Com erro/ })).toBeNull();
    expect(ok.getByRole("link", { name: "Editar fluxo Boas-vindas" }).getAttribute("href")).toBe("/automations/a1");
    await waitFor(() => expect(kpi("Ativas").textContent).toContain("2 de 4"));
    expect(kpi("Pausadas").textContent).toContain("2");
    expect(kpi("Execuções hoje").textContent).toContain("97% de sucesso");
    // Sem execução hoje, a taxa não vira "0%"; com execução sem sucesso, sim.
    expect((await card("Cobrança")).getAllByText("—").length).toBe(2);
    expect((await card("Pesquisa")).getByText("0%")).toBeTruthy();
  });

  it("para corrigir: selo, aviso com Corrigir e gatilho em português", async () => {
    setup();
    const bad = await card("Cobrança");
    expect(await bad.findByText("Com erro")).toBeTruthy();
    expect(bad.getByText("Campo adicional preenchido")).toBeTruthy();
    expect(bad.getByText("Enviar mídia está sem configuração obrigatória.")).toBeTruthy();
    expect(bad.getByRole("link", { name: "Corrigir Cobrança" })).toBeTruthy();
    expect(kpi("Com erro").textContent).toContain("1");
    const callout = within(screen.getByRole("region", { name: "Automações com erro" }));
    expect(callout.getByText("1 automação com erro: Cobrança")).toBeTruthy();
    fireEvent.click(callout.getByRole("button", { name: "Pausar automação" }));
    await waitFor(() => expect(sent("POST")).toEqual(["/api/automations/a2/toggle"]));
    // Pausada sai da auditoria: o aviso some.
    await waitFor(() => expect(screen.queryByRole("region", { name: "Automações com erro" })).toBeNull());
    expect(kpi("Com erro").textContent).toContain("configuração em ordem");
  });

  it("várias para corrigir viram uma lista de links", async () => {
    m.errors = { a1: "Erro um.", a2: "Erro dois." };
    setup();
    const callout = within(await screen.findByRole("region", { name: "Automações com erro" }));
    expect(callout.getByText("2 automações com erro")).toBeTruthy();
    expect(callout.getByRole("link", { name: "Boas-vindas" }).getAttribute("href")).toBe("/automations/a1");
    expect(callout.queryByRole("button")).toBeNull();
  });

  it("perfil só de leitura: vê a lista sem nenhuma ação de escrita", async () => {
    m.role = { ready: true, isManagerUp: false };
    m.perms = { data: { permissions: ["automation:view"] }, isFetched: true };
    setup();
    const ok = await card("Boas-vindas");
    expect(screen.queryByRole("link", { name: /Nova automação/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mais ações de automações" }));
    expect(screen.getByRole("menuitem", { name: "Ir para Campanhas" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Importar .json" })).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("switch")).toBeNull();
    // O aviso continua visível para quem só vê, mas sem Corrigir e Pausar.
    const callout = within(await screen.findByRole("region", { name: "Automações com erro" }));
    expect(callout.getByText("1 automação com erro: Cobrança")).toBeTruthy();
    expect(callout.queryByRole("link", { name: "Corrigir Cobrança" })).toBeNull();
    expect(callout.queryByRole("button", { name: "Pausar automação" })).toBeNull();
    // O menu "⋯" do cartão fica (Editar fluxo é navegação), sem Excluir.
    fireEvent.click(ok.getByRole("button", { name: "Mais ações de Boas-vindas" }));
    expect(screen.getByRole("menuitem", { name: "Editar fluxo" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Excluir automação" })).toBeNull();
  });

  it("permissão total pelas chaves: todas as ações aparecem", async () => {
    m.role = { ready: true, isManagerUp: false };
    m.perms = {
      data: { permissions: ["automation:view", "automation:create", "automation:edit", "automation:delete"] },
      isFetched: true,
    };
    setup();
    const ok = await card("Boas-vindas");
    expect(screen.getByRole("link", { name: /Nova automação/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mais ações de automações" })).toBeTruthy();
    expect(ok.getByRole("switch", { name: "Pausar Boas-vindas" })).toBeTruthy();
    const callout = within(await screen.findByRole("region", { name: "Automações com erro" }));
    expect(callout.getByRole("link", { name: "Corrigir Cobrança" })).toBeTruthy();
    expect(callout.getByRole("button", { name: "Pausar automação" })).toBeTruthy();
    fireEvent.click(ok.getByRole("button", { name: "Mais ações de Boas-vindas" }));
    expect(screen.getByRole("menuitem", { name: "Excluir automação" })).toBeTruthy();
  });

  it("enquanto as permissões carregam, nenhum botão de escrita aparece", async () => {
    m.role = { ready: true, isManagerUp: false };
    m.perms = { data: undefined, isFetched: false };
    setup();
    await card("Boas-vindas");
    expect(screen.queryByRole("link", { name: /Nova automação/ })).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("auditoria fora do ar não derruba a lista nem diz que está tudo certo", async () => {
    m.failAudit = true;
    setup();
    await card("Boas-vindas");
    await waitFor(() => expect(kpi("Com erro").textContent).toContain("não foi possível conferir"));
    expect(kpi("Com erro").textContent).toContain("—");
  });

  it("sem passos mostra o selo e Continuar", async () => {
    setup();
    const empty = await card("Aniversário");
    expect(empty.getByText("Sem passos")).toBeTruthy();
    expect(empty.getByRole("link", { name: "Continuar Aniversário" })).toBeTruthy();
  });

  it("filtros com contagem, busca no servidor e Mostrar todas", async () => {
    setup();
    await card("Boas-vindas");
    fireEvent.click(await screen.findByRole("button", { name: "Pausadas 2" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Boas-vindas" })).toBeNull());
    expect(sent("GET").some((p) => p.includes("active=false"))).toBe(true);
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar automação por nome ou descrição" }), { target: { value: "zzz" } });
    expect(await screen.findByRole("heading", { name: "Nenhuma automação para “zzz”" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar todas" }));
    await card("Boas-vindas");
  });

  it("sem espaço no cabeçalho: os filtros viram um botão com a mesma lista em menu", async () => {
    setup();
    await card("Boas-vindas");
    fireEvent.click(await screen.findByRole("button", { name: "Filtrar automações: Todas" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Pausadas (2)" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Boas-vindas" })).toBeNull());
    expect(sent("GET").some((p) => p.includes("active=false"))).toBe(true);
    expect(screen.getByRole("button", { name: "Filtrar automações: Pausadas" }).dataset.on).toBe("true");
  });

  it("pausar avisa e Desfazer volta", async () => {
    setup();
    await card("Boas-vindas");
    fireEvent.click(screen.getByRole("switch", { name: "Pausar Boas-vindas" }));
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith("Automação pausada", expect.anything()));
    expect(await screen.findByRole("switch", { name: "Ativar Boas-vindas" })).toBeTruthy();
    m.toast.success.mock.calls[0]![1].action.onClick();
    expect(await screen.findByRole("switch", { name: "Pausar Boas-vindas" })).toBeTruthy();
  });

  it("menu ⋯ do cartão: Excluir pede confirmação", async () => {
    m.confirm.mockResolvedValueOnce(false);
    setup();
    await card("Pesquisa");
    const excluir = () => {
      fireEvent.click(screen.getByRole("button", { name: "Mais ações de Pesquisa" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Excluir automação" }));
    };
    excluir();
    await waitFor(() => expect(m.confirm).toHaveBeenCalledTimes(1));
    expect(sent("DELETE")).toEqual([]);
    const opts = (m.confirm.mock.calls as unknown[][])[0]![0] as { confirmLabel: string; consequences: string[]; extra: { props: { children: string } } };
    expect(opts.confirmLabel).toBe("Excluir automação");
    expect(opts.consequences.join(" ")).toContain("Todos os passos são apagados");
    expect(opts.consequences.join(" ")).not.toContain("histórico");
    expect(opts.extra.props.children).toBe("O histórico de execuções continua registrado.");
    excluir();
    await waitFor(() => expect(sent("DELETE")).toEqual(["/api/automations/a3"]));
  });

  it("topo: Nova automação, Campanhas e Importar no menu", async () => {
    setup();
    await card("Boas-vindas");
    expect(screen.getByRole("link", { name: "Nova automação" }).getAttribute("href")).toBe("/automations/new");
    const click = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Mais ações de automações" }));
    expect(screen.getByRole("menuitem", { name: "Ir para Campanhas" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Importar .json" }));
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });

  it("tabela mantém as mesmas informações", async () => {
    setup();
    await card("Boas-vindas");
    fireEvent.click(within(screen.getByRole("group", { name: "Formato da lista" })).getByRole("button", { name: "Lista" }));
    const row = within(screen.getByRole("link", { name: "Cobrança" }).closest("tr") as HTMLElement);
    expect(await row.findByText("Com erro")).toBeTruthy();
    expect(row.getByRole("switch", { name: "Pausar Cobrança" })).toBeTruthy();
    expect(row.getByRole("button", { name: "Mais ações de Cobrança" })).toBeTruthy();
    expect(localStorage.getItem("crm:list-view")).toBe("tabela");
  });

  it("falha ao carregar: mensagem e Tentar de novo", async () => {
    m.failList = true;
    setup();
    expect((await screen.findByRole("alert")).textContent).toContain("Sem conexão com o servidor.");
    m.failList = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await card("Boas-vindas");
  });

  it("nenhuma ainda", async () => {
    m.rows = [];
    setup();
    expect(await screen.findByRole("heading", { name: "Nenhuma automação ainda" })).toBeTruthy();
  });
});

it("interface clássica: mesma lista de hoje, sem pedir a auditoria", async () => {
  m.d4 = false;
  setup();
  expect(await screen.findByText("Boas-vindas")).toBeTruthy();
  expect(screen.getByTestId("classica")).toBeTruthy();
  expect(document.querySelector(".d4-ag-page")).toBeNull();
  expect(m.calls.some((c) => c.path.endsWith("/audit"))).toBe(false);
});
