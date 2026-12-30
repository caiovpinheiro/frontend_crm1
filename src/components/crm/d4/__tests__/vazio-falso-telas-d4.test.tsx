/** @vitest-environment jsdom */
/**
 * Nova interface: consulta que FALHOU não pode aparecer como "vazio".
 * Por tela: erro sem dado → estado de erro, sem o botão do vazio; erro com lista na tela → a lista fica;
 * vazio de verdade → o vazio de antes; 403 → "Você não tem acesso".
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

import CustomFieldsPage from "@/app/(app)/settings/custom-fields/client-page";
import { FlowsListD4 } from "@/app/(app)/settings/message-models/flows-list-d4";
import PipelinePage from "@/app/(app)/settings/pipeline/client-page";
import TagsPage from "@/app/(app)/settings/tags/client-page";
import TeamPage from "@/app/(app)/settings/team/client-page";
import KeepsPage from "@/app/(app)/bwipo-keeps/client-page";
import GruposPage from "@/app/(app)/grupos-whatsapp/client-page";
import { CatalogsManager } from "@/features/catalogs-v2/catalogs-page";
import { DepartmentsTab } from "@/features/conversations-settings/components/DepartmentsTab";
import SegmentsPage from "@/features/legacy-v1/campaigns-segments";
import { ProductMessagesPage } from "@/features/products-v2/product-messages-page";
import { CategoriesPage } from "@/features/quotas/categories-page";
import { SupportConsole } from "@/features/support/support-console";
import { ConfirmProvider } from "@/hooks/use-confirm";

type Case = {
  name: string;
  Tela: ComponentType;
  /** Consulta principal. */
  path: RegExp;
  vazio: RegExp;
  empty: unknown;
  one: unknown;
  linha: RegExp;
  key: unknown[];
  acesso: string;
  /** A consulta devolve lista vazia quando o servidor responde erro: só a queda de rede chega à tela. */
  soRede?: true;
};

const tag = { id: "t1", name: "Cliente VIP", color: "#2563eb", dealCount: 1, contactCount: 2 };
const now = "2026-01-01T10:00:00Z";
const CASES: Case[] = [
  { name: "Tags", Tela: TagsPage, path: /\/api\/tags\?counts/, vazio: /Nenhuma tag ainda/, empty: [], one: [tag], linha: /Cliente VIP/, key: ["tags-settings"], acesso: "a Tags" },
  {
    name: "Departamentos", Tela: DepartmentsTab, path: /\/api\/settings\/departments/, vazio: /Nenhum departamento ainda/, empty: [],
    one: [{ id: "d1", name: "Comercial", color: "#2563eb", icon: "users", memberCount: 1, createdAt: now, members: [], _count: { members: 1, conversations: 0 } }],
    linha: /Comercial/, key: ["settings", "departments"], acesso: "a Departamentos",
  },
  {
    name: "Catálogos", Tela: CatalogsManager, path: /\/api\/catalogs/, vazio: /Nenhum catálogo ainda/, empty: { catalogs: [] },
    one: { catalogs: [{ id: "c1", name: "Cursos livres", description: null, isDefault: false, isTemplate: false, capabilities: [], _count: { products: 0 } }] },
    linha: /Cursos livres/, key: ["catalogs"], acesso: "a Catálogos",
  },
  {
    name: "Categorias de cota", Tela: () => <CategoriesPage search="" onSearch={() => {}} />, path: /\/api\/discount-categories/, vazio: /Nenhuma categoria (cadastrada|ainda)/, empty: { categories: [] },
    one: { categories: [{ id: "k1", name: "Bolsa parcial", discountType: "PERCENT", discountValue: 10, active: true, quotas: [] }] },
    linha: /Bolsa parcial/, key: ["discount-categories"], acesso: "a Cotas",
  },
  {
    name: "Mensagens de produto", Tela: ProductMessagesPage, path: /\/api\/product-messages$/, vazio: /Nenhuma mensagem cadastrada/, empty: { templates: [] },
    one: { templates: [{ id: "m1", name: "Oferta padrão", kind: "PHYSICAL", courseLevel: null, content: "oi", active: true }] },
    linha: /Oferta padrão/, key: ["product-messages"], acesso: "a Mensagens de produto",
  },
  {
    name: "Equipe", Tela: TeamPage, path: /\/api\/users(\?|$)/, vazio: /Nenhum usuário ainda/, empty: [],
    one: [{ id: "u9", name: "Bia Lima", email: "bia@exemplo.test", role: "MEMBER" }],
    linha: /Bia Lima/, key: ["users"], acesso: "a Usuários e equipes",
  },
  {
    name: "Suporte", Tela: SupportConsole, path: /\/api\/support\/tickets/, vazio: /Você ainda não abriu chamados/, empty: [],
    one: [{ id: "s1", number: 7, category: "OUTRO", description: "Preciso de ajuda", status: "OPEN", requesterUnread: 0, agentUnread: 0, createdAt: now }],
    linha: /Preciso de ajuda/, key: ["support-tickets"], acesso: "ao Suporte",
  },
  {
    name: "Grupos WhatsApp", Tela: GruposPage, path: /\/api\/whatsapp-groups$/, vazio: /Nenhum WhatsApp QR Code conectado/, empty: { connected: false, channel: null, groups: [] },
    one: { connected: true, channel: { phoneNumber: "+5511" }, groups: [{ id: "g1", name: "Turma A", subject: "Turma A", unreadCount: 0, participantsCount: 2 }] },
    linha: /Turma A/, key: ["whatsapp-groups"], acesso: "a Grupos WhatsApp",
  },
  {
    name: "Keeps", Tela: KeepsPage, path: /\/api\/keeps\?/, vazio: /Nenhuma nota ainda/, empty: { items: [], usedColors: [], hasUncolored: false },
    one: { items: [{ id: "n1", title: "Lista de compras", content: { type: "doc", content: [] }, plainText: "leite", color: null, categoryId: null, pinned: false, favorite: false, archived: false, trashed: false, trashedAt: null, source: "crm", importBatchId: null, attachments: [], position: 1, updatedAt: now, createdAt: now }], usedColors: [], hasUncolored: true },
    linha: /Lista de compras/, key: ["keeps"], acesso: "a Bwipo Keeps",
  },
  {
    name: "Funis e etapas", Tela: PipelinePage, path: /\/api\/pipelines\/p1\/board/, vazio: /Nenhuma etapa neste funil/, empty: [],
    one: [{ id: "e1", name: "Entrada", color: "#2563eb", position: 0, winProbability: 10, deals: [] }],
    linha: /Entrada/, key: ["pipeline-board"], acesso: "a Funis e etapas",
  },
  {
    name: "Campos", Tela: CustomFieldsPage, path: /\/api\/custom-fields\?entity=deal/, vazio: /Nenhum campo em Negócio/, empty: [],
    one: [{ id: "f1", name: "segmento", label: "Segmento", type: "TEXT", entity: "deal", options: [], required: false, showInInboxLeadPanel: false, showInDealPanel: true }],
    linha: /Segmento/, key: ["custom-fields", "deal"], acesso: "", soRede: true,
  },
  {
    name: "Flows", Tela: FlowsListD4, path: /\/api\/whatsapp-flow-definitions/, vazio: /Nenhum flow ainda/, empty: [],
    one: [{ id: "w1", shortId: null, name: "Cadastro", status: "DRAFT", metaFlowId: null, hiddenAt: null, updatedAt: now }],
    linha: /Cadastro/, key: ["whatsapp-flow-definitions"], acesso: "", soRede: true,
  },
  {
    name: "Segmentos", Tela: () => <SegmentsPage variant="d4" />, path: /\/api\/segments/, vazio: /Nenhum segmento salvo/, empty: { segments: [] },
    one: { segments: [{ id: "x1", name: "Clientes ativos", filters: {} }] },
    linha: /Clientes ativos/, key: ["segments"], acesso: "", soRede: true,
  },
];

const ERRO = /Não foi possível (atualizar|carregar os segmentos)/;
let answer: () => Response;
let calls: string[];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function other(url: string): unknown {
  if (/permissions/.test(url)) return { permissions: ["*"] };
  if (/\/api\/pipelines$/.test(url)) return [{ id: "p1", name: "Vendas", isDefault: true }];
  if (/\/api\/support\/meta/.test(url)) return { supportConfigured: true, isAgent: false };
  if (/\/api\/automations/.test(url)) return { items: [], total: 0, page: 1, perPage: 100 };
  return [];
}

function mount(c: Case) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (c.path.test(url)) {
      calls.push(url);
      return answer();
    }
    return json(other(url));
  });
  render(
    <QueryClientProvider client={qc}>
      <ConfirmProvider>
        <c.Tela />
      </ConfirmProvider>
    </QueryClientProvider>,
  );
  return qc;
}
/** A linha da lista, como texto ou dentro de um campo (o nome da etapa é editável). */
const linhas = (re: RegExp) => [...screen.queryAllByText(re), ...screen.queryAllByDisplayValue(re)];
const achaLinha = (re: RegExp) => waitFor(() => expect(linhas(re).length).toBeGreaterThan(0));
const rede = (): Response => {
  throw new TypeError("Failed to fetch");
};

beforeEach(() => {
  calls = [];
  document.documentElement.classList.add("ui-d4");
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  vi.unstubAllGlobals();
});

describe.each(CASES)("$name", (c) => {
  it("erro sem dado: estado de erro, sem o vazio; Tentar de novo refaz a mesma busca", async () => {
    answer = c.soRede ? rede : () => json({ message: "PrismaClientKnownRequestError P2024" }, 500);
    mount(c);
    expect((await screen.findAllByText(ERRO, undefined, { timeout: 4000 })).length).toBeGreaterThan(0);
    expect(screen.queryByText(c.vazio)).toBeNull();
    expect(document.body.textContent).not.toMatch(/Prisma|P2024|\b500\b|Failed to fetch/);
    const before = calls.length;
    answer = () => json(c.one);
    fireEvent.click(screen.getAllByRole("button", { name: "Tentar de novo" })[0]);
    await achaLinha(c.linha);
    // Grupos sincroniza sozinho ao entrar conectado (como antes), e isso relê a lista.
    if (c.name !== "Grupos WhatsApp") expect(calls.length).toBe(before + 1);
    expect(new Set(calls).size).toBe(1);
  });

  it("erro com lista na tela: a lista fica", async () => {
    answer = () => json(c.one);
    const qc = mount(c);
    await achaLinha(c.linha);
    const before = calls.length;
    answer = c.soRede ? rede : () => json({}, 500);
    await act(async () => {
      await qc.refetchQueries({ queryKey: c.key });
    });
    expect(calls.length).toBeGreaterThan(before);
    expect(linhas(c.linha).length).toBeGreaterThan(0);
    expect(screen.queryByText(c.vazio)).toBeNull();
  });

  it("vazio de verdade: o vazio de antes", async () => {
    answer = () => json(c.empty);
    mount(c);
    expect((await screen.findAllByText(c.vazio)).length).toBeGreaterThan(0);
    expect(screen.queryByText(ERRO)).toBeNull();
  });

  if (c.soRede) {
    it.todo("500 e 403: falta a consulta parar de devolver lista vazia quando o servidor responde erro");
    return;
  }
  it("403: sem acesso, com Pedir acesso desligado e o Perfil", async () => {
    answer = () => json({ message: "Forbidden" }, 403);
    mount(c);
    expect(await screen.findByText(`Você não tem acesso ${c.acesso}`)).toBeTruthy();
    const ask = screen.getByRole("button", { name: "Pedir acesso" }) as HTMLButtonElement;
    expect(ask.disabled).toBe(true);
    expect(screen.getByText("Dado pendente").getAttribute("title")).toContain("pedidos de acesso");
    expect(screen.getByRole("link", { name: "Ir para o meu perfil" }).getAttribute("href")).toBe("/settings/profile");
    expect(screen.queryByText(ERRO)).toBeNull();
    expect(screen.queryByText(c.vazio)).toBeNull();
  });
});

it("Funis e etapas: automações que falharam não viram “Sem gatilhos”", async () => {
  const c = CASES.find((x) => x.name === "Funis e etapas")!;
  answer = () => json(c.one);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input);
    if (/\/api\/automations/.test(url)) return json({}, 500);
    return json(c.path.test(url) ? c.one : other(url));
  });
  render(<QueryClientProvider client={qc}><ConfirmProvider><c.Tela /></ConfirmProvider></QueryClientProvider>);
  await achaLinha(c.linha);
  fireEvent.click(screen.getByRole("tab", { name: /Canais e automações/ }));
  await waitFor(() => expect(screen.getAllByText("Não foi possível atualizar").length).toBeGreaterThan(0));
  expect(screen.queryByText("Sem gatilhos")).toBeNull();
});
