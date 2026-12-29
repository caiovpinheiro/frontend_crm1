/** @vitest-environment jsdom */
/**
 * Distribuição na D4: entrada (clássica × D4), acesso, cabeçalho (interruptor
 * geral e Simular), abas, Ao vivo (indicadores, fila, carga, Pausar) e Equipe
 * (filtros, Em pausa, Editar/Redistribuir, limite inline).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DistributionResponsibleDto, PendingDistributionDto } from "@/features/distribution/types";

const m = vi.hoisted(() => ({
  d4: true,
  search: "",
  replace: vi.fn(),
  access: { canOpen: true, accessReady: true, canFetch: true, canManage: true, currentUserId: "u2", currentUserImage: null as string | null },
  widgets: { isLoading: false, data: { items: [{ slug: "smart_distribution", installed: true }] } as unknown },
  resp: { data: undefined as unknown, isLoading: false, error: null as Error | null, dataUpdatedAt: 1_700_000_000_000, refetch: vi.fn() },
  pend: { data: undefined as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  pendPage2: { data: undefined as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  pendOpts: [] as unknown[][],
  feed: { data: { items: [] } as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  settings: { data: { enabled: true, mode: "smart", respectDepartment: true, autoOnInbound: true, fallbackDepartmentId: null } as unknown, isLoading: false },
  updateSettings: vi.fn(),
  updateResp: vi.fn(),
  retry: vi.fn(),
  can: [] as string[],
  execute: vi.fn(),
  assign: vi.fn(),
  simulate: vi.fn(),
  setStatus: vi.fn(),
  realtime: vi.fn(),
  respOpts: [] as unknown[],
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

// O cabeçalho publica a própria altura; o jsdom não tem ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: m.replace, push: vi.fn() }),
  usePathname: () => "/widgets/distribution",
  useSearchParams: () => new URLSearchParams(m.search),
}));
vi.mock("sonner", () => ({ toast: m.toast }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/lib/page-mock-mode", () => ({ isPageMockMode: () => false }));
vi.mock("@/features/widgets/hooks", () => ({ useWidgets: () => m.widgets }));
vi.mock("@/features/conversations-settings/hooks/use-departments", async (orig) => ({
  ...(await orig<typeof import("@/features/conversations-settings/hooks/use-departments")>()),
  useDepartments: () => ({
    data: [
      { id: "d1", name: "Comercial", color: "blue" },
      { id: "d2", name: "Suporte", color: "teal" },
    ],
  }),
}));
vi.mock("@/features/distribution/access", async (orig) => ({
  ...(await orig<typeof import("@/features/distribution/access")>()),
  useDistributionAccess: () => m.access,
}));
vi.mock("@/features/distribution/hooks", () => ({
  DISTRIBUTION_RESPONSIBLES_KEY: ["r"],
  DISTRIBUTION_PENDING_KEY: ["p"],
  useDistributionResponsibles: (...a: unknown[]) => {
    m.respOpts.push(a);
    return m.resp;
  },
  usePendingDistributions: (...a: unknown[]) => {
    m.pendOpts.push(a);
    return a[1] ? m.pendPage2 : m.pend;
  },
  useDistributionQueueRealtime: (...a: unknown[]) => m.realtime(...a),
  useDistributionSettings: () => m.settings,
  useUpdateDistributionSettings: () => ({ mutate: m.updateSettings, isPending: false, variables: undefined }),
  useUpdateResponsible: () => ({ mutate: m.updateResp, isPending: false }),
  useExecuteDistribution: () => ({ mutateAsync: m.execute, isPending: false }),
  useRetryPending: () => ({ mutate: m.retry, isPending: false }),
  useSimulateDistribution: () => ({ mutate: m.simulate, isPending: false, data: undefined, error: null }),
  useSetAgentStatus: () => ({ mutate: m.setStatus }),
  useRedistributeResponsible: () => ({ mutate: vi.fn(), isPending: false }),
  useDistributionLogsFeed: () => m.feed,
  useDistributionLogs: () => ({ data: { pages: [{ items: [] }] }, isLoading: false, error: null, refetch: vi.fn(), hasNextPage: false, isFetchingNextPage: false, fetchNextPage: vi.fn() }),
  useDistributionDepartmentStats: () => ({ data: { departments: [] } }),
}));
vi.mock("@/hooks/use-my-permissions", async (orig) => ({
  ...(await orig<typeof import("@/hooks/use-my-permissions")>()),
  useCan: (key: string) => m.can.includes(key),
}));
vi.mock("@/features/inbox-v2/hooks/use-conversation-actions", () => ({
  useAssignConversation: () => ({ mutateAsync: m.assign, isPending: false }),
}));
vi.mock("./tab-cobertura", () => ({ TabCobertura: () => <div>painel da cobertura</div> }));
vi.mock("./historico-leads", () => ({ HistoricoLeads: () => <div>histórico por leads</div> }));
vi.mock("./tab-equipe-leads", () => ({ TabEquipeLeads: () => <div>visão por leads</div> }));
vi.mock("../client-page", () => ({ default: () => <div>tela clássica</div> }));
vi.mock("@/features/distribution/edit-responsible-dialog", () => ({
  EditResponsibleDialog: ({ responsible }: { responsible: { name: string } }) => <div role="dialog">editar {responsible.name}</div>,
}));
vi.mock("@/features/distribution/redistribute-dialog", () => ({
  RedistributeDialog: ({ source }: { source: { name: string } }) => <div role="dialog">redistribuir {source.name}</div>,
}));
vi.mock("@/features/distribution/inline-queue-limit", () => ({
  InlineQueueLimit: ({ value, canEdit }: { value: number; canEdit: boolean }) => (canEdit ? <input aria-label="Limite de fila" defaultValue={value} /> : <span>{value}</span>),
}));
vi.mock("./simulate-dialog", () => ({
  SimulateDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">simular</div> : null),
}));

import { readableOnD4 } from "@/components/crm/d4/format";

import { deptTagColor } from "./dist-parts";
import { DistributionEntry } from "./distribution-entry";

const render = (ui: ReactNode) =>
  rtlRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const person = (o: Partial<DistributionResponsibleDto> & { userId: string; name: string }): DistributionResponsibleDto => ({
  email: `${o.userId}@x.com`,
  role: "AGENT",
  participates: true,
  queueLimit: 10,
  volume: 1,
  type: "Graduação",
  paused: false,
  lastExecutionAt: null,
  status: "ONLINE",
  hasSchedule: false,
  queueCount: 2,
  eligible: true,
  blockedReasons: [],
  departments: [{ id: "d1", name: "Comercial" }],
  ...o,
});

const team = [
  person({ userId: "u1", name: "Ana Souza", queueCount: 4 }),
  person({ userId: "u2", name: "Bruno Lima", queueCount: 10, eligible: false, blockedReasons: ["QUEUE_LIMIT_REACHED"] }),
  person({ userId: "u3", name: "Carla Mendes", paused: true, eligible: false, blockedReasons: ["ON_PAUSE"], departments: [{ id: "d2", name: "Suporte" }], queueCount: 0 }),
  person({ userId: "u4", name: "Diego Rocha", participates: false, eligible: false, blockedReasons: ["INACTIVE"], status: "OFFLINE", queueLimit: 0, queueCount: 0 }),
];
const pending: PendingDistributionDto[] = [
  { id: "p1", number: 5124, dealId: null, contactId: null, label: "Sérgio Paiva", channel: "WHATSAPP", departmentId: "d2", departmentName: "Suporte", distributionType: null, triggerSource: "INBOUND", attempts: 3, lastAttemptAt: new Date().toISOString(), createdAt: new Date(Date.now() - 40 * 60_000).toISOString() },
];

beforeEach(() => {
  window.sessionStorage.clear();
  m.d4 = true;
  m.search = "";
  m.access = { canOpen: true, accessReady: true, canFetch: true, canManage: true, currentUserId: "u2", currentUserImage: null };
  m.resp = { data: { responsibles: team }, isLoading: false, error: null, dataUpdatedAt: 1_700_000_000_000, refetch: vi.fn() };
  m.pend = { data: { pending, total: 1, nextCursor: null }, isLoading: false, error: null, refetch: vi.fn() };
  m.pendPage2 = { data: undefined, isLoading: false, error: null, refetch: vi.fn() };
  m.feed = { data: { items: [] }, isLoading: false, error: null, refetch: vi.fn() };
  m.settings = { data: { enabled: true, mode: "smart", respectDepartment: true, autoOnInbound: true, fallbackDepartmentId: null }, isLoading: false };
  m.widgets = { isLoading: false, data: { items: [{ slug: "smart_distribution", installed: true }] } };
  for (const f of [m.replace, m.updateSettings, m.updateResp, m.retry, m.simulate, m.setStatus, m.realtime, m.toast.success, m.toast.error, m.toast.warning, m.toast.info]) f.mockReset();
  m.can = [];
  m.execute.mockReset().mockResolvedValue({ success: true, reason: "ASSIGNED", selectedUserId: "u3", selectedUserName: "Carla Mendes", evaluated: [] });
  m.assign.mockReset().mockResolvedValue({});
  m.respOpts.length = 0;
  m.pendOpts.length = 0;
});
afterEach(() => cleanup());

describe("Distribuição D4 — entrada e acesso", () => {
  it("sem a nova interface mostra a clássica", () => {
    m.d4 = false;
    render(<DistributionEntry />);
    expect(screen.getByText("tela clássica")).toBeTruthy();
  });

  it("sem permissão mostra o estado de acesso negado e não busca nada na tela", () => {
    m.access = { ...m.access, canOpen: false };
    render(<DistributionEntry />);
    expect(screen.getByText("Sem acesso à Distribuição")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("módulo não habilitado leva à Central de Widgets", () => {
    m.widgets = { isLoading: false, data: { items: [{ slug: "smart_distribution", installed: false }] } };
    m.resp = { ...m.resp, data: undefined };
    render(<DistributionEntry />);
    expect(screen.getByRole("link", { name: /Central de Widgets/ }).getAttribute("href")).toBe("/widgets");
  });

  it("erro de carregamento mantém o cabeçalho e oferece tentar de novo", () => {
    m.resp = { ...m.resp, data: undefined, error: new Error("falhou feio") };
    render(<DistributionEntry />);
    expect(screen.getByRole("heading", { level: 1, name: "Distribuição" })).toBeTruthy();
    expect(screen.getByText("falhou feio")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(m.resp.refetch).toHaveBeenCalled();
  });
});

describe("Distribuição D4 — cabeçalho e abas", () => {
  it("interruptor geral liga e desliga com o nome acessível", () => {
    render(<DistributionEntry />);
    const sw = screen.getByRole("switch", { name: /Distribuição ligada/ });
    expect(sw.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sw);
    expect(m.updateSettings).toHaveBeenCalledWith({ enabled: false }, expect.any(Object));
  });

  it("sem permissão de gestão o interruptor some e o texto fica", () => {
    m.access = { ...m.access, canManage: false };
    render(<DistributionEntry />);
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getByText("Distribuição ligada")).toBeTruthy();
  });

  it("desligada: callout com botão para ligar", () => {
    m.settings = { ...m.settings, data: { ...(m.settings.data as object), enabled: false } };
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("button", { name: "Ligar distribuição" }));
    expect(m.updateSettings).toHaveBeenCalledWith({ enabled: true }, expect.any(Object));
  });

  it("uma linha: título com a dica, abas, controles da Ao vivo, interruptor e Simular no mesmo cabeçalho", () => {
    const { container } = render(<DistributionEntry />);
    const main = container.querySelector<HTMLElement>(".d4-ph-main")!;
    expect(within(main).getByRole("heading", { level: 1, name: "Distribuição" }).getAttribute("title")).toMatch(/Quem recebe cada conversa/);
    expect(within(main).getAllByRole("tab")).toHaveLength(5);
    expect(within(main).getByRole("button", { name: "Pausar atualização" })).toBeTruthy();
    expect(within(main).getByRole("button", { name: "Departamento: Todos" })).toBeTruthy();
    expect(within(main).getByRole("switch", { name: /Distribuição ligada/ })).toBeTruthy();
    expect(within(main).getByRole("button", { name: /Simular próximo lead/ })).toBeTruthy();
  });

  it("Simular abre o diálogo", () => {
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("button", { name: /Simular próximo lead/ }));
    expect(screen.getByRole("dialog").textContent).toBe("simular");
  });

  it("todas as abas com painel; contador some sem total e aparece com ele", () => {
    render(<DistributionEntry />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Ao vivo1", "Departamentos", "Equipe", "Cobertura", "Histórico"]);
    cleanup();
    window.sessionStorage.clear();
    m.pend = { ...m.pend, data: undefined, isLoading: true };
    render(<DistributionEntry />);
    expect(screen.getAllByRole("tab")[0]!.textContent).toBe("Ao vivo");
  });

  it("?tab= aceita o vocabulário antigo e as setas trocam de aba", () => {
    m.search = "tab=team";
    render(<DistributionEntry />);
    expect(screen.getByRole("tab", { name: "Equipe" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "Home" });
    expect(m.replace).toHaveBeenCalledWith("/widgets/distribution", { scroll: false });
  });

  it("?mode=leads abre a Equipe com a visão por leads", () => {
    m.search = "mode=leads";
    m.settings = { ...m.settings, data: { ...(m.settings.data as object), mode: "leads" } };
    render(<DistributionEntry />);
    expect(screen.getByText("visão por leads")).toBeTruthy();
  });

  it("?mode=leads&pane=ranking (link antigo) abre o Histórico por leads", () => {
    m.search = "mode=leads&pane=ranking";
    m.settings = { ...m.settings, data: { ...(m.settings.data as object), mode: "leads" } };
    render(<DistributionEntry />);
    expect(screen.getByRole("tab", { name: "Histórico" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("histórico por leads")).toBeTruthy();
  });
});

describe("Distribuição D4 — Ao vivo", () => {
  it("indicadores com as contas da clássica", () => {
    render(<DistributionEntry />);
    const kpis = screen.getByRole("region", { name: "Indicadores de distribuição" });
    expect(within(kpis).getByText("Elegíveis agora").closest("article")!.textContent).toContain("1 de 3");
    expect(within(kpis).getByText("Indisponíveis").closest("article")!.textContent).toContain("2");
    expect(within(kpis).getByText("Na fila dos consultores").closest("article")!.textContent).toContain("14 de 30");
    expect(within(kpis).getByText("Aguardando distribuição").closest("article")!.textContent).toContain("1");
  });

  it("fila: link para o inbox e espera longa em perigo; Reprocessar chama a API", () => {
    render(<DistributionEntry />);
    const link = screen.getByRole("link", { name: /Abrir conversa de Sérgio Paiva/ });
    expect(link.getAttribute("href")).toContain("5124");
    expect(screen.getByText(/Esperando 40 min/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Reprocessar agora/ }));
    expect(m.retry).toHaveBeenCalled();
  });

  const dlg = () => document.querySelector("dialog") as HTMLElement;
  const inDlg = (name: string) => [...dlg().querySelectorAll("button")].find((b) => b.textContent === name) as HTMLButtonElement;

  it("sem permissão a fila não mostra Distribuir nem Escolher pessoa", () => {
    render(<DistributionEntry />);
    expect(screen.queryByRole("button", { name: /^Distribuir / })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Escolher pessoa/ })).toBeNull();
  });

  it("cada botão segue a permissão que o servidor cobra", () => {
    m.can = ["conversation:claim"];
    render(<DistributionEntry />);
    expect(screen.getByRole("button", { name: "Distribuir Sérgio Paiva #5124" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Escolher pessoa/ })).toBeNull();
    cleanup();
    m.can = ["conversation:transfer"];
    render(<DistributionEntry />);
    expect(screen.queryByRole("button", { name: /^Distribuir / })).toBeNull();
    expect(screen.getByRole("button", { name: "Escolher pessoa para Sérgio Paiva #5124" })).toBeTruthy();
  });

  it("Distribuir confirma a conversa e o destino; cancelar não chama; confirmar chama uma vez", async () => {
    m.can = ["distribution:execute"];
    render(<DistributionEntry />);
    const open = () => fireEvent.click(screen.getByRole("button", { name: "Distribuir Sérgio Paiva #5124" }));
    open();
    expect(dlg().textContent).toContain("Distribuir Sérgio Paiva #5124?");
    expect(dlg().textContent).toContain("em Suporte");
    fireEvent.click(inDlg("Cancelar"));
    expect(m.execute).not.toHaveBeenCalled();
    open();
    const ok = inDlg("Distribuir");
    fireEvent.click(ok);
    fireEvent.click(ok);
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith("Distribuído para Carla Mendes (Suporte)."));
    expect(m.execute).toHaveBeenCalledTimes(1);
    expect(m.execute).toHaveBeenCalledWith({ conversationId: "p1", contactId: undefined, departmentIds: ["d2"] });
  });

  it("Escolher pessoa: ninguém vem marcado, a confirmação diz conversa e pessoa, uma chamada só", async () => {
    m.can = ["conversation:reassign_others"];
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("button", { name: "Escolher pessoa para Sérgio Paiva #5124" }));
    expect(inDlg("Entregar").disabled).toBe(true);
    const radios = [...dlg().querySelectorAll<HTMLInputElement>("input[type=radio]")];
    // Quem é do departamento vem primeiro; quem não participa não aparece.
    expect(radios.map((r) => r.closest("label")!.querySelector("strong")!.textContent)).toEqual(["Carla Mendes", "Ana Souza", "Bruno Lima"]);
    fireEvent.click(radios[1]!);
    fireEvent.click(inDlg("Entregar"));
    expect(m.assign).not.toHaveBeenCalled();
    await waitFor(() => expect(dlg().textContent).toContain("Entregar Sérgio Paiva #5124 para Ana Souza?"));
    const ok = inDlg("Entregar");
    fireEvent.click(ok);
    fireEvent.click(ok);
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith("Sérgio Paiva #5124 foi para Ana Souza."));
    expect(m.assign).toHaveBeenCalledTimes(1);
    expect(m.assign).toHaveBeenCalledWith({ conversationId: "p1", assignedToId: "u1" });
  });

  it("falha ao entregar fica escrita na janela", async () => {
    m.can = ["conversation:transfer"];
    m.assign.mockRejectedValue(new Error("Sem permissão para esta atribuição."));
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("button", { name: /^Escolher pessoa/ }));
    fireEvent.click(dlg().querySelector("input[type=radio]")!);
    fireEvent.click(inDlg("Entregar"));
    await waitFor(() => expect(dlg().textContent).toContain("para Carla Mendes?"));
    fireEvent.click(inDlg("Entregar"));
    await waitFor(() => expect(dlg().textContent).toContain("Sem permissão para esta atribuição."));
    expect(m.toast.success).not.toHaveBeenCalled();
  });

  it("Pausar atualização para o polling e o tempo real; retomar volta", () => {
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("button", { name: /Pausar atualização/ }));
    expect(m.respOpts.at(-1)).toEqual([true, { poll: false }]);
    expect(m.realtime).toHaveBeenLastCalledWith(false, { pending: true });
    expect(screen.getByText(/Atualização pausada: os números param de mudar/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Retomar atualização/ }));
    expect(m.respOpts.at(-1)).toEqual([true, { poll: true }]);
  });

  it("carga por departamento mostra só 'N de M elegíveis' e o lápis abre Editar", () => {
    render(<DistributionEntry />);
    expect(screen.getByText("1 de 2 elegíveis")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Editar Ana Souza" }));
    expect(screen.getByRole("dialog").textContent).toContain("editar Ana Souza");
  });

  it("sem gestão não há botões de editar", () => {
    m.access = { ...m.access, canManage: false };
    render(<DistributionEntry />);
    expect(screen.queryByRole("button", { name: /^Editar / })).toBeNull();
  });

  it("fila vazia mostra 'Fila zerada'", () => {
    m.pend = { ...m.pend, data: { pending: [], total: 0, nextCursor: null } };
    render(<DistributionEntry />);
    expect(screen.getByText("Fila zerada")).toBeTruthy();
  });
});

describe("Distribuição D4 — Equipe", () => {
  beforeEach(() => {
    m.search = "tab=equipe";
  });

  it("lista a equipe e conta consultores", () => {
    render(<DistributionEntry />);
    const table = screen.getByRole("table", { name: "Consultores na distribuição" });
    expect(within(table).getAllByRole("row")).toHaveLength(5);
    expect(screen.getByText("4 consultores")).toBeTruthy();
  });

  it("filtra por presença e mostra estado vazio com Limpar filtros", () => {
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("button", { name: "Offline" }));
    expect(screen.getByText("Ninguém com esses filtros")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/ }));
    expect(screen.getAllByRole("row")).toHaveLength(5);
  });

  it("Em pausa grava só { paused } e avisa", () => {
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("switch", { name: "Ana Souza em pausa" }));
    expect(m.updateResp).toHaveBeenCalledWith({ userId: "u1", input: { paused: true } }, expect.any(Object));
    m.updateResp.mock.calls[0]![1].onSuccess();
    expect(m.toast.success).toHaveBeenCalledWith("Ana está em pausa e sai da vez.");
  });

  it("Redistribuir só abre com fila; Editar abre o diálogo da clássica", () => {
    render(<DistributionEntry />);
    const vazia = screen.getByRole("button", { name: "Redistribuir a fila de Carla Mendes" });
    expect(vazia.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(vazia);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Redistribuir a fila de Ana Souza" }));
    expect(screen.getByRole("dialog").textContent).toContain("redistribuir Ana Souza");
  });

  it("limite inline só é editável com permissão de gestão", () => {
    render(<DistributionEntry />);
    expect(screen.getAllByLabelText("Limite de fila").length).toBeGreaterThan(0);
    cleanup();
    m.access = { ...m.access, canManage: false };
    render(<DistributionEntry />);
    expect(screen.queryByLabelText("Limite de fila")).toBeNull();
  });
});

describe("Distribuição D4 — revisão (visão, módulo, fila, polling)", () => {
  const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const pend = (id: string, label: string, min: number, over: Partial<PendingDistributionDto> = {}): PendingDistributionDto => ({
    id,
    number: Number(id.replace(/\D/g, "")) + 5000,
    dealId: null,
    contactId: null,
    label,
    channel: "WHATSAPP",
    departmentId: "d2",
    departmentName: "Suporte",
    distributionType: null,
    triggerSource: "INBOUND",
    attempts: 1,
    lastAttemptAt: ago(1),
    createdAt: ago(min),
    ...over,
  });

  it("achado 1: 'Ver: Por Leads' só muda a visualização, não grava o motor", () => {
    m.search = "tab=equipe";
    render(<DistributionEntry />);
    expect(screen.getByRole("table", { name: "Consultores na distribuição" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Por Leads" }));
    expect(screen.getByText("visão por leads")).toBeTruthy();
    expect(m.updateSettings).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Inteligente" }));
    expect(screen.getByRole("table", { name: "Consultores na distribuição" })).toBeTruthy();
  });

  it("achado 1: com o motor em Por Leads dá para ver o rodízio Inteligente (Editar, Redistribuir, limite)", () => {
    m.search = "tab=equipe";
    m.settings = { ...m.settings, data: { ...(m.settings.data as object), mode: "leads" } };
    render(<DistributionEntry />);
    expect(screen.getByText("visão por leads")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Inteligente" }));
    expect(screen.getByRole("button", { name: "Editar Ana Souza" })).toBeTruthy();
    expect(m.updateSettings).not.toHaveBeenCalled();
  });

  it("achado 1: ?mode=leads é só a semente da visualização (motor Inteligente)", () => {
    m.search = "mode=leads";
    render(<DistributionEntry />);
    expect(screen.getByText("visão por leads")).toBeTruthy();
  });

  it("achado 1: no Histórico a visualização também é independente do motor", () => {
    m.search = "tab=historico";
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("button", { name: "Por Leads" }));
    expect(screen.getByText("histórico por leads")).toBeTruthy();
  });

  it("achado 2: a Cobertura abre sem o módulo instalado; as outras abas seguem bloqueadas", () => {
    m.widgets = { isLoading: false, data: { items: [{ slug: "smart_distribution", installed: false }] } };
    m.resp = { ...m.resp, data: undefined };
    m.search = "tab=cobertura";
    render(<DistributionEntry />);
    expect(screen.getByRole("tablist")).toBeTruthy();
    expect(screen.getByText("painel da cobertura")).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
    cleanup();
    m.search = "tab=equipe";
    render(<DistributionEntry />);
    expect(screen.getByText("Distribuição Inteligente não habilitada")).toBeTruthy();
  });

  it("achado 2: a Cobertura não espera o carregamento do módulo", () => {
    m.widgets = { isLoading: true, data: undefined };
    m.resp = { ...m.resp, data: undefined };
    m.search = "tab=cobertura";
    render(<DistributionEntry />);
    expect(screen.getByText("painel da cobertura")).toBeTruthy();
  });

  it("achado 3: fila ordenada pela espera (maior primeiro) e paginada por cursor", () => {
    m.pend = { ...m.pend, data: { pending: [pend("p1", "Curto", 5), pend("p2", "Longo", 50)], total: 3, nextCursor: "c2" } };
    m.pendPage2 = { ...m.pendPage2, data: { pending: [pend("p3", "Terceiro", 20)], total: 3, nextCursor: null } };
    render(<DistributionEntry />);
    const names = () => within(screen.getByRole("list", { name: "Fila de espera" })).getAllByRole("link").map((a) => a.textContent);
    expect(names()).toEqual(["Longo", "Curto"]);
    fireEvent.click(screen.getByRole("button", { name: /Próxima/ }));
    expect(names()).toEqual(["Terceiro"]);
    expect(m.pendOpts.some((a) => a[1] === "c2")).toBe(true);
    expect(screen.getByRole("button", { name: /Próxima/ }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Anterior/ }));
    expect(names()).toEqual(["Longo", "Curto"]);
  });

  it("achado 4: erro ao carregar a fila não vira 'Fila zerada'", () => {
    m.pend = { ...m.pend, data: undefined, error: new Error("fila caiu") };
    render(<DistributionEntry />);
    expect(screen.queryByText("Fila zerada")).toBeNull();
    expect(screen.getByText("Não foi possível carregar a fila")).toBeTruthy();
    expect(screen.getByText("fila caiu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(m.pend.refetch).toHaveBeenCalled();
  });

  it("achado 4: filtro de departamento sem resultado na página não diz 'Fila zerada'", () => {
    render(<DistributionEntry />);
    const pick = screen.getByRole("button", { name: "Departamento: Todos" });
    fireEvent.click(pick);
    const menu = screen.getByRole("menu", { name: "Departamento" });
    expect(within(menu).getAllByRole("menuitemradio").map((i) => i.textContent)).toEqual(["Todos", "Comercial", "Suporte"]);
    expect(within(menu).getByRole("menuitemradio", { name: "Todos" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(menu).getByRole("menuitemradio", { name: "Comercial" }));
    expect(screen.getByRole("button", { name: "Departamento: Comercial" })).toBeTruthy();
    expect(screen.queryByText("Fila zerada")).toBeNull();
    expect(screen.getByText("Nenhuma conversa deste departamento nesta página")).toBeTruthy();
  });

  it("achado 5: o interruptor não grava enquanto as configurações não carregaram", () => {
    m.settings = { data: undefined, isLoading: true };
    render(<DistributionEntry />);
    fireEvent.click(screen.getByRole("switch", { name: /Distribuição ligada/ }));
    expect(m.updateSettings).not.toHaveBeenCalled();
  });

  it("volta 2 (E): configurações que falharam não afirmam 'ligada': dizem que não carregou, com tentar de novo e sem interruptor", () => {
    const refetch = vi.fn();
    m.settings = { data: undefined, isLoading: false, isError: true, refetch } as unknown as typeof m.settings;
    render(<DistributionEntry />);
    expect(screen.queryByText(/Distribuição ligada/)).toBeNull();
    expect(screen.queryByText(/Distribuição desligada/)).toBeNull();
    expect(screen.getByText("Não foi possível carregar a configuração")).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("volta 2 (aria): a aba aberta só aponta para um painel que existe", () => {
    render(<DistributionEntry />);
    expect(screen.getByRole("tab", { name: /Ao vivo/ }).getAttribute("aria-controls")).toBe("d4-dist-p-aovivo");
    cleanup();
    m.resp = { ...m.resp, data: undefined, error: new Error("falhou") };
    render(<DistributionEntry />);
    expect(screen.getByRole("tab", { name: /Ao vivo/ }).hasAttribute("aria-controls")).toBe(false);
  });

  it("achado 7: só a Ao vivo e a Equipe atualizam sozinhas; a fila só na Ao vivo", () => {
    render(<DistributionEntry />);
    expect(m.respOpts.at(-1)).toEqual([true, { poll: true }]);
    expect(m.pendOpts.filter((a) => a.length === 3).at(-1)).toEqual([true, null, { poll: true }]);
    expect(m.realtime).toHaveBeenLastCalledWith(true, { pending: true });
    cleanup();
    m.search = "tab=equipe";
    render(<DistributionEntry />);
    expect(m.respOpts.at(-1)).toEqual([true, { poll: true }]);
    expect(m.pendOpts.filter((a) => a.length === 3).at(-1)).toEqual([true, null, { poll: false }]);
    expect(m.realtime).toHaveBeenLastCalledWith(true, { pending: false });
    cleanup();
    m.search = "tab=departamentos";
    render(<DistributionEntry />);
    expect(m.respOpts.at(-1)).toEqual([true, { poll: false }]);
    expect(m.realtime).toHaveBeenLastCalledWith(false, { pending: false });
  });

  it("achado 8: a pausa vale só na aba Ao vivo", () => {
    const qc = new QueryClient();
    const ui = () => (
      <QueryClientProvider client={qc}>
        <DistributionEntry />
      </QueryClientProvider>
    );
    const r = rtlRender(ui());
    fireEvent.click(screen.getByRole("button", { name: /Pausar atualização/ }));
    expect(m.respOpts.at(-1)).toEqual([true, { poll: false }]);
    m.search = "tab=equipe";
    r.rerender(ui());
    expect(m.respOpts.at(-1)).toEqual([true, { poll: true }]);
    m.search = "";
    r.rerender(ui());
    expect(m.respOpts.at(-1)).toEqual([true, { poll: false }]);
    expect(screen.getByText(/Atualização pausada: os números param de mudar/)).toBeTruthy();
  });

  it("achado 9: motivo de bloqueio novo da API não derruba a Ao vivo", () => {
    m.resp = {
      ...m.resp,
      data: { responsibles: [person({ userId: "u1", name: "Ana Souza", eligible: false, blockedReasons: ["MOTIVO_NOVO" as never] })] },
    };
    render(<DistributionEntry />);
    expect(screen.getByText(/1 motivo_novo/)).toBeTruthy();
  });

  it("achado 10: falha no feed mostra o rótulo do log (como o Histórico), não texto redigido aqui", () => {
    m.feed = {
      ...m.feed,
      data: {
        items: [
          { id: "l1", createdAt: ago(3), success: false, reason: "MOTIVO_NOVO", contactName: "Fulano", contactPhone: null, selectedUserName: null },
          { id: "l2", createdAt: ago(4), success: false, reason: "QUEUED", contactName: "Beltrana", contactPhone: null, selectedUserName: null },
        ],
      },
    };
    render(<DistributionEntry />);
    expect(screen.getByText(/— MOTIVO_NOVO/)).toBeTruthy();
    expect(screen.getByText(/— Na fila de espera/)).toBeTruthy();
  });

  it("achado 11: as tentativas aparecem uma vez só na fila", () => {
    m.pend = { ...m.pend, data: { pending: [pend("p1", "Sérgio Paiva", 40, { attempts: 7 })], total: 1, nextCursor: null } };
    render(<DistributionEntry />);
    expect(screen.getByText("Sem responsável elegível · 7 tentativas")).toBeTruthy();
    expect(screen.queryByText(/7x/)).toBeNull();
  });

  it("espera: laranja a partir da metade do limite, vermelho no limite, cinza antes", () => {
    m.pend = { ...m.pend, data: { pending: [pend("p1", "Um", 40), pend("p2", "Dois", 20), pend("p3", "Três", 5)], total: 3, nextCursor: null } };
    render(<DistributionEntry />);
    const tone = (min: number) => screen.getByText(new RegExp(`Esperando ${min} min`)).closest(".d4-badge")!.getAttribute("data-d4-tone");
    expect([tone(40), tone(20), tone(5)]).toEqual(["danger", "warning", null]);
  });

  it("carga da equipe: CRM aberto na segunda linha, sem selo ao lado do nome", () => {
    m.resp = { ...m.resp, data: { responsibles: [person({ userId: "u1", name: "Ana Souza", systemOnline: true })] } };
    render(<DistributionEntry />);
    expect(screen.getByText("Graduação · CRM aberto")).toBeTruthy();
    expect(screen.queryByText("CRM aberto")).toBeNull();
  });

  it("etiqueta do departamento: verde médio escurece até a letra branca ler bem; amarelo fica", () => {
    expect(readableOnD4("#16A34A")).toBe("dark");
    const green = deptTagColor("#16A34A")!;
    expect(green).not.toBe("#16A34A");
    expect(readableOnD4(green)).toBe("light");
    expect(deptTagColor("#FACC15")).toBe("#FACC15");
    expect(deptTagColor("#2563EB")).toBe("#2563EB");
  });

  it("achado 15: o cabeçalho da Equipe diz 'Fila · peso', como o rótulo do cartão", () => {
    m.search = "tab=equipe";
    render(<DistributionEntry />);
    expect(screen.getByRole("columnheader", { name: "Fila · peso" })).toBeTruthy();
  });
});
