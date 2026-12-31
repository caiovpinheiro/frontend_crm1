/** @vitest-environment jsdom */
/** "Sua fila", campanha não encontrada, chamadas carregando e funil sem etapas: D4 com as peças novas, clássica igual. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, me: {} as Record<string, unknown>, refetch: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: "x" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: null }) }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ isManagerUp: false, ready: true, role: "MEMBER" }) }));
vi.mock("@tanstack/react-query", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useQuery: () => ({ data: undefined, isLoading: true }),
}));
vi.mock("@/components/crm/d4/d4-cmdk", () => ({ D4Cmdk: () => null }));
vi.mock("@/components/crm/section-header", () => ({ SectionHeader: () => <div data-testid="classic-head" />, HeaderTabs: () => null }));
vi.mock("@/features/dashboard-v2/components/add-dashboard-card-dialog", () => ({ AddDashboardCardDialog: () => null }));
vi.mock("@/features/dashboard-v2/hooks", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useDashboardMe: () => ({ refetch: m.refetch, ...m.me }),
  usePipelineOptions: () => ({ data: [] }),
}));
vi.mock("@/features/dashboard-v2/use-dashboard-widget-order", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useDashboardWidgetOrder: () => ({ order: ["kpis"], hidden: ["inboundStages"], reorder: vi.fn(), hide: vi.fn(), restore: vi.fn() }),
}));
vi.mock("@/features/campaigns/hooks", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useCampaign: () => ({ data: undefined, isLoading: false }),
  useAudienceOptions: () => ({ data: undefined }),
  useCampaignStats: () => ({ data: undefined }),
  useCampaignActions: () => ({ mutate: vi.fn(), isPending: false }),
  useTemplates: () => ({ data: [] }),
}));

import CampaignDetailClientPage from "@/app/(app)/campaigns/[id]/client-page";
import DashboardV2ClientPage from "@/app/(app)/dashboard/_v2-client";
import { PipelineProgress } from "@/components/pipeline-progress";
import { CallHistoryList } from "@/features/softphone/components/call-history-list";

const DATA = {
  conversations: { total: 1, items: [] },
  activities: { overdue: 0, today: 0, items: [] },
  stalled: { total: 0, items: [] },
  inboundDeals: [],
};
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  m.d4 = true;
  m.refetch.mockClear();
  m.me = { data: DATA, isLoading: false, isFetched: true, isError: false, error: null };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const semD4 = (c: HTMLElement) => expect(c.innerHTML).not.toMatch(/class="[^"]*\bd4-/);

describe("Sua fila", () => {
  it("D4: cabeçalho padrão com busca, Organizar e Adicionar card", () => {
    render(<DashboardV2ClientPage navRail={<i />} />);
    expect(screen.queryByTestId("classic-head")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Sua fila");
    expect(screen.getByRole("searchbox", { name: "Pesquisar na fila" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Adicionar card" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Organizar" }).getAttribute("aria-pressed")).toBe("false");
  });
  it("D4: erro com Tentar de novo", () => {
    m.me = { data: undefined, isLoading: false, isFetched: true, isError: true, error: new Error("x") };
    render(<DashboardV2ClientPage navRail={<i />} />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(m.refetch).toHaveBeenCalledTimes(1);
  });
  it("clássica: cabeçalho e erro de antes", () => {
    m.d4 = false;
    const view = render(<DashboardV2ClientPage navRail={<i />} />);
    expect(screen.getByTestId("classic-head")).toBeTruthy();
    semD4(view.container);
    view.unmount();
    m.me = { data: undefined, isLoading: false, isFetched: true, isError: true, error: new Error("Caiu") };
    const { container } = render(<DashboardV2ClientPage navRail={<i />} />);
    expect(screen.getByText("Caiu").className).toContain("text-destructive");
    semD4(container);
  });
});

describe("campanha não encontrada", () => {
  it("D4: cabeçalho com volta e estado padrão", () => {
    const { container } = render(<CampaignDetailClientPage />);
    expect(container.querySelector(".d4-scard .d4-state-title")?.textContent).toBe("Campanha não encontrada");
    expect(screen.getByRole("link", { name: "Ir para campanhas" }).getAttribute("href")).toBe("/campaigns");
  });
  it("clássica", () => {
    m.d4 = false;
    const { container } = render(<CampaignDetailClientPage />);
    semD4(container);
    expect(screen.getByText("Campanha não encontrada")).toBeTruthy();
  });
});

describe("chamadas carregando", () => {
  it.each([true, false])("na conversa = %s: esqueleto padrão na D4, blocos de antes na clássica", (embedded) => {
    const { container, unmount } = render(<CallHistoryList embedded={embedded} contactId="c" />);
    expect(screen.getByRole("status").textContent).toContain("Carregando chamadas…");
    expect(container.querySelector(".animate-pulse")).toBeNull();
    unmount();
    m.d4 = false;
    const classic = render(<CallHistoryList embedded={embedded} contactId="c" />).container;
    semD4(classic);
    expect(classic.querySelectorAll(".animate-pulse")).toHaveLength(5);
  });
});

describe("funil sem etapas", () => {
  const funnel = () => <PipelineProgress stages={[]} summary={{ href: "/pipeline" } as never} pipelineHref="/pipeline" />;
  it("D4 usa o estado padrão; a clássica, o de antes", () => {
    const { unmount } = render(funnel());
    expect(screen.getByText("Sem etapas neste funil").className).toBe("d4-state-title");
    unmount();
    m.d4 = false;
    const { container } = render(funnel());
    expect(screen.getByText("Sem etapas neste funil")).toBeTruthy();
    semD4(container);
  });
});
