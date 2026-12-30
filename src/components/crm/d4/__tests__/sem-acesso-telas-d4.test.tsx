/** @vitest-environment jsdom */
/**
 * Nova interface, 403 na consulta PRINCIPAL da tela: "Você não tem acesso…", com "Pedir acesso" desligado e o Perfil.
 * 500 na principal, ou 403 num pedaço, não pode virar "sem acesso". Na clássica o estado novo não aparece.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
  useParams: () => ({}),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "u1", role: "ADMIN" } } }),
  signOut: vi.fn(),
}));
vi.mock("@/hooks/use-user-role", () => ({
  useUserRole: () => ({ role: "ADMIN", isSuperAdmin: false, ready: true }),
  useRequireManager: () => ({ ready: true, isManagerUp: true }),
  useRequireAdmin: () => ({ ready: true, isAdmin: true }),
}));
vi.mock("@/hooks/use-sse", () => ({ useSSE: () => {}, subscribeSSEEvents: () => () => {} }));

import AgentsPage from "@/app/(app)/ai-agents-v2/client-page";
import AutomationsPage from "@/app/(app)/automations/client-page";
import CampaignsPage from "@/app/(app)/campaigns/client-page";
import CompaniesPage from "@/app/(app)/companies/client-page";
import ContactsPage from "@/app/(app)/contacts/client-page";
import DemandsPage from "@/app/(app)/demands/client-page";
import JobOpeningsPage from "@/app/(app)/job-openings/client-page";
import LogsPage from "@/app/(app)/logs/_client";
import { PermissionsClientPage as PermissionsPage } from "@/app/(app)/settings/permissions/client-page";
import WidgetsPage from "@/app/(app)/widgets/client-page";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProductsV2Page as ProductsPage } from "@/features/products-v2/products-page";
import { ConfirmProvider } from "@/hooks/use-confirm";

const TELAS: [string, ComponentType, RegExp, string][] = [
  ["Permissões", PermissionsPage, /\/api\/roles$/, "a Permissões"],
  ["Contatos", ContactsPage, /\/api\/contacts\?/, "a Contatos"],
  ["Empresas", CompaniesPage, /\/api\/companies\?/, "a Empresas"],
  ["Agentes", AgentsPage, /\/api\/ai-agents-v2$/, "a Agentes de IA"],
  ["Automações", AutomationsPage, /\/api\/automations\?/, "a Automações"],
  ["Campanhas", CampaignsPage, /\/api\/campaigns\?/, "a Campanhas"],
  ["Demandas", DemandsPage, /\/api\/demands\/boards$/, "a Demandas"],
  ["Vagas", JobOpeningsPage, /\/api\/job-openings/, "a Vagas"],
  ["Logs", LogsPage, /\/api\/activity-feed/, "aos Logs"],
  ["Widgets", WidgetsPage, /\/api\/widgets$/, "a Widgets"],
  ["Produtos", ProductsPage, /\/api\/products(\?|$)/, "a Produtos"],
];

let calls: string[];

function mount(Tela: ComponentType, path: RegExp, main: number, others = 200) {
  calls = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    const hit = path.test(url);
    if (hit) calls.push(url);
    const status = hit ? main : others;
    if (url.includes("effective-permissions"))
      return new Response(JSON.stringify({ permissions: ["*"], channelGrants: [], stageGrants: [], roles: [], groups: [] }), { status: 200 });
    if (status === 200 && url.includes("/catalog")) return new Response(JSON.stringify({ resources: [], presets: [] }), { status: 200 });
    return new Response(JSON.stringify(status === 200 ? [] : { message: "P2024 crua" }), { status });
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <TooltipProvider>
        <ConfirmProvider>
          <Tela />
        </ConfirmProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  document.documentElement.classList.add("ui-d4");
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  vi.unstubAllGlobals();
});

describe.each(TELAS)("%s", (_nome, Tela, path, to) => {
  it("403 na consulta principal: sem acesso, sem mensagem crua", async () => {
    mount(Tela, path, 403);
    expect(await screen.findByRole("heading", { name: `Você não tem acesso ${to}` })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Pedir acesso" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Ir para o meu perfil" }).getAttribute("href")).toBe("/settings/profile");
    expect(document.body.textContent).not.toContain("P2024");
  });

  it("500 na consulta principal: continua sendo erro, não falta de acesso", async () => {
    mount(Tela, path, 500);
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeTruthy();
    expect(screen.queryByText(/Você não tem acesso/)).toBeNull();
  });

  it("clássica: 403 não mostra o estado novo", async () => {
    document.documentElement.classList.remove("ui-d4");
    mount(Tela, path, 403);
    await waitFor(() => expect(calls.length).toBeGreaterThan(0));
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText(/Você não tem acesso/)).toBeNull();
  });
});

it("Permissões: 403 só na lista de pessoas (um pedaço) não vira sem acesso", async () => {
  mount(PermissionsPage, /\/api\/users/, 403);
  await waitFor(() => expect(calls.length).toBeGreaterThan(0));
  await new Promise((r) => setTimeout(r, 30));
  expect(screen.queryByText(/Você não tem acesso/)).toBeNull();
});

it("Logs: a busca diz só o que ela procura na nova interface; a clássica mantém o texto", async () => {
  mount(LogsPage, /\/api\/activity-feed/, 500);
  expect(await screen.findByPlaceholderText("Buscar por pessoa ou contato")).toBeTruthy();
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  mount(LogsPage, /\/api\/activity-feed/, 500);
  expect(await screen.findByPlaceholderText("Pesquisar e filtrar eventos...")).toBeTruthy();
  expect(screen.queryByPlaceholderText("Buscar por pessoa ou contato")).toBeNull();
});

describe("Logs, primeira abertura", () => {
  /** A lista de eventos não responde; o resto da tela, sim. Devolve os pedidos feitos. */
  function abre() {
    mount(LogsPage, /\/api\/activity-feed/, 200);
    const rest = globalThis.fetch;
    const asked: string[] = [];
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      const url = String(input);
      asked.push(url.split("?")[0]);
      return url.includes("/api/activity-feed") ? new Promise(() => {}) : rest(input);
    });
    cleanup();
    asked.length = 0;
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <TooltipProvider>
          <ConfirmProvider>
            <LogsPage />
          </ConfirmProvider>
        </TooltipProvider>
      </QueryClientProvider>,
    );
    return { container, asked };
  }

  it("nova interface: título e desenho de carregamento, uma só busca de eventos", async () => {
    const { container, asked } = abre();
    expect(await screen.findByRole("heading", { name: "Logs" })).toBeTruthy();
    expect(container.querySelector(".d4-k1-lg-sk")).not.toBeNull();
    await new Promise((r) => setTimeout(r, 30));
    expect(asked.filter((u) => u.endsWith("/api/activity-feed"))).toHaveLength(1);
    expect(screen.queryByText(/Nenhum evento/)).toBeNull();
  });

  it("clássica: a tela de espera continua como era", async () => {
    document.documentElement.classList.remove("ui-d4");
    const { container } = abre();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.getByLabelText("Carregando logs").childElementCount).toBe(0);
    expect(screen.queryByRole("heading", { name: "Logs" })).toBeNull();
    expect(container.querySelector(".d4-k1-lg-sk")).toBeNull();
  });
});

describe.each([
  ["Contatos", ContactsPage, /\/api\/contacts\?/, "Nenhum contato para “zzqq”", "Nenhum contato ainda", "tabler-icon-users"],
  ["Empresas", CompaniesPage, /\/api\/companies\?/, "Nenhuma empresa para “zzqq”", "Nenhuma empresa ainda", "tabler-icon-building"],
] as const)("%s: ícone da lista vazia", (_nome, Tela, path, semResultado, vazio, icone) => {
  it("busca sem resultado mostra a lupa; vazio sem busca mantém o ícone da tela", async () => {
    mount(Tela, path, 200);
    const estado = async (t: string) => (await screen.findByRole("heading", { name: t }, { timeout: 3000 })).closest(".d4-state")!;
    expect((await estado(vazio)).querySelector(`.${icone}`)).not.toBeNull();
    fireEvent.change(screen.getAllByPlaceholderText(/Buscar|Pesquisar/)[0], { target: { value: "zzqq" } });
    const e = await estado(semResultado);
    expect(e.querySelector(".tabler-icon-search")).not.toBeNull();
    expect(e.querySelector(`.${icone}`)).toBeNull();
  });
});

it("Contatos: segmento sem ninguém, sem texto na busca, também mostra a lupa", async () => {
  mount(ContactsPage, /\/api\/contacts\?/, 200);
  await screen.findByRole("heading", { name: "Nenhum contato ainda" });
  fireEvent.click(screen.getAllByRole("button", { name: /^Leads/ })[0]);
  const e = (await screen.findByRole("heading", { name: "Nenhum contato neste segmento" })).closest(".d4-state")!;
  expect(e.querySelector(".tabler-icon-search")).not.toBeNull();
  expect(e.querySelector(".tabler-icon-users")).toBeNull();
});
