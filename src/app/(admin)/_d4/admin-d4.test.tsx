/** @vitest-environment jsdom */
/** Lote K1, grupo 4: moldura admin (clássica igual), Faturamento D4, 404 e erro geral só com sessão + D4. */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
let d4 = false;
let session: { status: string } = { status: "unauthenticated" };
const getSession = vi.fn();
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => d4 }));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin/billing", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("next-auth/react", () => ({ useSession: () => session, getSession: () => getSession() }));
vi.mock("next/font/google", () => ({ Geist: () => ({ variable: "" }) }));
vi.mock("next/dist/client/components/builtin/not-found", () => ({ default: () => <h1>404 padrão do Next</h1> }));
// Moldura do CRM: trilho, barra de baixo e provedores são do layout (app) e têm testes próprios.
vi.mock("@/components/crm/nav-rail-v2", () => ({ NavRailV2: () => <nav aria-label="trilho do CRM" /> }));
vi.mock("@/components/crm/mobile-bottom-nav", () => ({ MobileBottomNav: () => <nav aria-label="barra de baixo" /> }));
vi.mock("@/components/crm/agent-status-context", () => ({ AgentStatusProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/layout/nav-message-alerts", () => ({ NavMessageAlertsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/features/settings/settings-drawer-context", () => ({ SettingsDrawerProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

import { AdminD4Switch, AdminFrame } from "./admin-d4";
import { BillingD4 } from "../admin/billing/billing-d4";
import { MonitoringClient, type PerfReport } from "../admin/monitoring/monitoring-client";
import OrganizationDetailClient from "../admin/organizations/[id]/organization-detail-client";
import NotFound from "../../not-found";
import GlobalError from "../../global-error";

beforeEach(() => {
  d4 = false;
  session = { status: "unauthenticated" };
  getSession.mockReset();
  localStorage.clear();
});
afterEach(() => cleanup());

const meters = [{ key: "messages_sent", label: "Mensagens enviadas" }];
const plans = { free: { key: "free", name: "Free", priceUsd: 0, limits: { messages_sent: 10 } } };
const org = (id: string, name: string, status: string | null, used: number) => ({
  id,
  name,
  slug: id,
  status: "ACTIVE",
  subscription: status ? { planKey: "free", status, stripeSubscriptionId: null, currentPeriodStart: null, currentPeriodEnd: null, cancelAtPeriodEnd: false, limitsOverride: null } : null,
  usage: { messages_sent: used },
  limits: { messages_sent: 10 },
  overLimit: { messages_sent: used > 10 },
});

describe("moldura admin", () => {
  it("clássica: o cabeçalho e o <main> de antes, sem nada a mais; D4: a moldura do CRM", async () => {
    const { container, rerender } = render(
      <AdminFrame classicHeader={<header>topo antigo</header>}>
        <AdminD4Switch d4={<p>versão D4</p>}>
          <p>versão clássica</p>
        </AdminD4Switch>
      </AdminFrame>,
    );
    expect(container.innerHTML).toBe(
      '<div class="flex min-h-screen flex-col"><header>topo antigo</header><main class="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8"><p>versão clássica</p></main></div>',
    );
    d4 = true;
    rerender(
      <AdminFrame classicHeader={<header>topo antigo</header>}>
        <AdminD4Switch d4={<p>versão D4</p>}>
          <p>versão clássica</p>
        </AdminD4Switch>
      </AdminFrame>,
    );
    expect(await screen.findByText("versão D4")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "trilho do CRM" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "barra de baixo" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Voltar ao CRM/ })).toBeNull();
  });
});

describe("BillingD4", () => {
  it("abas no cabeçalho, quem excede vem primeiro, filtro com zero some, percentual real e a busca mostra o vazio", () => {
    render(
      <BillingD4
        data={{
          organizations: [org("a", "Alfa", "ACTIVE", 1), org("b", "Beta", "UNPAID", 20)] as never,
          totals: { mrrUsd: 0, orgsActive: 1, orgsPastDue: 1, orgsCanceled: 0 },
          plans,
          meters,
        }}
      />,
    );
    const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(names.slice(0, 2)).toEqual(["Beta", "Alfa"]);
    expect(screen.getByRole("link", { name: "Faturamento" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("Só super-admin")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Canceladas/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Todas/ }).textContent).toMatch(/2/);
    expect(screen.getByRole("button", { name: /Inadimplentes/ }).textContent).toMatch(/1/);
    expect(screen.getByText("pagamento atrasado ou em aberto")).toBeTruthy();
    expect(screen.getByText(/de 10 · 200%/)).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText(/Nenhuma organização para/)).toBeTruthy();
  });
});

describe("404", () => {
  it("sem sessão ou sem D4 é a página padrão do Next; com os dois, a D4", () => {
    d4 = true;
    render(<NotFound />);
    expect(screen.getByText("404 padrão do Next")).toBeTruthy();
    cleanup();
    session = { status: "authenticated" };
    render(<NotFound />);
    expect(screen.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeTruthy();
  });
});

describe("erro geral", () => {
  it("só vira D4 com a preferência salva e sessão ativa", async () => {
    getSession.mockResolvedValue({ user: { id: "u" } });
    const reset = vi.fn();
    // <html> dentro de <div> só no teste (o React avisa no console, mas a árvore sai igual).
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<GlobalError error={new Error("x")} reset={reset} />);
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeTruthy();
    expect(getSession).not.toHaveBeenCalled();
    cleanup();
    localStorage.setItem("crm-ui", "d4");
    render(<GlobalError error={new Error("x")} reset={reset} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(reset).toHaveBeenCalled();
  });
});

describe("Monitoramento", () => {
  const report: PerfReport = {
    schemaVersion: 1,
    generatedAt: "2026-12-28T12:00:00.000Z",
    window: { from: "2026-12-28T11:00:00.000Z", to: "2026-12-28T12:00:00.000Z", stepSec: 60 },
    prometheusConfigured: false,
    envs: {},
    containers: [],
    host: { diskFreePctByMount: [], load1: 0, load5: 0, load15: 0, ioReadsPerSec: 0, ioWritesPerSec: 0 },
    recommendations: [],
  };

  it("o HTML do servidor não leva a hora (fuso e idioma do navegador): era o que fazia a tela cair na clássica", () => {
    expect(renderToString(<MonitoringClient initial={report} />)).not.toMatch(/\d{1,2}:\d{2}:\d{2}/);
  });
});

describe("Suspender organização", () => {
  const organization = {
    id: "o1",
    name: "Alfa",
    slug: "alfa",
    status: "ACTIVE" as const,
    industry: null,
    size: null,
    phone: null,
    onboardingCompletedAt: null,
    counts: { users: 0, contacts: 0, deals: 0, pipelines: 0, channels: 0, conversations: 0 },
    users: [],
    invites: [],
  };
  const calls = vi.fn();
  const suspended = () => calls.mock.calls.filter(([, init]) => init?.method === "PATCH" && init.body === JSON.stringify({ status: "SUSPENDED" })).length;
  beforeEach(() => {
    calls.mockReset();
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      calls(url, init);
      return new Response("{}", { status: 200 });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("clássica: suspende direto, sem confirmação", async () => {
    render(<OrganizationDetailClient organization={organization} />);
    fireEvent.click(screen.getByRole("button", { name: "Suspender" }));
    await waitFor(() => expect(suspended()).toBe(1));
    expect(screen.queryByText("Suspender Alfa?")).toBeNull();
  });

  it("nova interface: só suspende depois de confirmar", async () => {
    d4 = true;
    render(<OrganizationDetailClient organization={organization} d4={{ createdLabel: "hoje" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Suspender" }));
    // O jsdom não abre <dialog> de verdade: os botões de dentro só aparecem com `hidden`.
    const inBox = async (name: string) => within((await screen.findByText("Suspender Alfa?")).closest("dialog")!).getByRole("button", { name, hidden: true });
    const cancel = await inBox("Cancelar");
    expect(suspended()).toBe(0);
    // O que dá para desfazer fica fora do quadro das consequências.
    const list = cancel.closest("dialog")!.querySelector("[data-d4-part='confirm-list']")!;
    expect(list.textContent).toMatch(/tokens de API/);
    expect(list.textContent).not.toMatch(/reativar/i);
    expect(cancel.closest("dialog")!.textContent).toMatch(/Dá para reativar depois/);
    fireEvent.click(cancel);
    await waitFor(() => expect(screen.queryByText("Suspender Alfa?")).toBeNull());
    expect(suspended()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Suspender" }));
    fireEvent.click(await inBox("Suspender organização"));
    await waitFor(() => expect(suspended()).toBe(1));
  });
});
