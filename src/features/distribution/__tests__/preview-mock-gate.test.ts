/** Dados fictícios: a D4 usa os do preview; a interface atual mostra o que sempre mostrou. */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: false, preview: true, pageMock: true }));
vi.mock("@/lib/page-mock-mode", () => ({ isPageMockMode: () => h.pageMock }));
vi.mock("@/lib/preview-mode", () => ({ isPreviewMode: () => h.preview }));
vi.mock("@/lib/ui-variant", async (orig) => ({ ...(await orig<typeof import("@/lib/ui-variant")>()), isUiD4Now: () => h.d4 }));

import { shouldUseCoverageMock } from "@/features/settings/coverage/mock-agents";

import { fetchPending, fetchResponsibles } from "../api";
import { fetchLeadsDepartmentRulesSummary, fetchLeadsParticipants, fetchLeadsStats } from "../leads-api";
import { MOCK_LEADS_PARTICIPANTS, MOCK_LEADS_PARTICIPANTS_D4, MOCK_LEADS_STATS, MOCK_LEADS_STATS_D4 } from "../leads-mock";
import { MOCK_DISTRIBUTION_PENDING, MOCK_DISTRIBUTION_RESPONSIBLES } from "../mock";

afterEach(() => {
  h.d4 = false;
  h.preview = true;
  h.pageMock = true;
  vi.unstubAllGlobals();
});

describe("achado 18: dados fictícios da interface atual não mudam", () => {
  it("preview + interface atual: responsáveis e fila são os mocks de sempre", async () => {
    expect(await fetchResponsibles()).toBe(MOCK_DISTRIBUTION_RESPONSIBLES);
    expect(await fetchPending()).toBe(MOCK_DISTRIBUTION_PENDING);
  });

  it("preview + D4: vai para a rede (atendida por preview-mocks)", async () => {
    h.d4 = true;
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ responsibles: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await fetchResponsibles();
    expect(fetchMock).toHaveBeenCalled();
  });

  it("Cobertura: preview na interface atual segue com o roster fictício; na D4 usa o preview", () => {
    expect(shouldUseCoverageMock({ realCount: 5, isLoading: false })).toBe(true);
    h.d4 = true;
    expect(shouldUseCoverageMock({ realCount: 5, isLoading: false })).toBe(false);
  });

  it("Por Leads: participantes, totais e resumo por departamento seguem os de sempre fora da D4", async () => {
    expect(await fetchLeadsParticipants()).toBe(MOCK_LEADS_PARTICIPANTS);
    expect(await fetchLeadsStats({} as never)).toBe(MOCK_LEADS_STATS);
    expect((await fetchLeadsDepartmentRulesSummary()).departments).toEqual([]);
    h.d4 = true;
    expect(await fetchLeadsParticipants()).toBe(MOCK_LEADS_PARTICIPANTS_D4);
    expect(await fetchLeadsStats({} as never)).toBe(MOCK_LEADS_STATS_D4);
    expect((await fetchLeadsDepartmentRulesSummary()).departments.length).toBeGreaterThan(0);
  });
});
