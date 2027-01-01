/** "Sua fila" (Dashboard do atendente): cartões e linhas da D4; a clássica segue igual. */
import { describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { renderStatic } from "@/components/crm/__tests__/chat-test-utils";
import type { DashboardMeData } from "@/features/dashboard-v2/api";
import { OPERATOR_WIDGET_IDS, type OperatorWidgetId } from "@/features/dashboard-v2/use-dashboard-widget-order";
import { OperatorDashboardWidget } from "../operator-dashboard";

const item = { id: "i1", number: 12, title: "Proposta Acme", subtitle: "Funil comercial", href: "/pipeline/12", meta: "há 3 dias" };
const full = {
  conversations: { total: 1, items: [item] },
  activities: { overdue: 2, today: 3, items: [item] },
  stalled: { total: 4, items: [item] },
  inboundDeals: [
    { id: "d1", number: 9, title: "Negócio A", stageId: "s1", stageName: "Novo", pipelineName: "Vendas", count: 5, waitingSince: "2020-01-01T00:00:00Z" },
  ],
} as unknown as DashboardMeData;
const empty = {
  conversations: { total: 0, items: [] },
  activities: { overdue: 0, today: 0, items: [] },
  stalled: { total: 0, items: [] },
  inboundDeals: [],
} as unknown as DashboardMeData;

const html = (id: OperatorWidgetId, data: DashboardMeData) => renderStatic(<OperatorDashboardWidget id={id} data={data} search="" />);

describe("Sua fila", () => {
  it("D4: indicadores são links com o cartão de indicador", () => {
    ui.d4 = true;
    const out = html("kpis", full);
    expect(out.match(/class="d4-est-kpi"/g)).toHaveLength(3);
    expect(out.match(/class="d4-kpi"/g)).toHaveLength(3);
    for (const href of ["/inbox?tab=esperando", "/activities", "/pipeline"]) expect(out).toContain(`href="${href}"`);
    expect(out).toContain("2 atrasadas · 3 hoje");
  });

  it.each([
    ["conversations", "Conversas", "Nada aguardando"],
    ["tasks", "Tarefas", "Sem tarefas pendentes"],
    ["stalled", "Negócios parados", "Nenhum negócio parado"],
    ["inboundStages", "Mensagens recebidas", "Nenhuma mensagem sem resposta"],
  ] as const)("D4: %s em cartão, com linha e com o vazio padrão", (id, title, none) => {
    ui.d4 = true;
    const out = html(id, full);
    expect(out).toContain('class="d4-scard d4-dz-card d4-ct-card"');
    expect(out).toContain(title);
    expect(out).toContain('class="d4-ct-row"');
    expect(html(id, empty)).toMatch(new RegExp(`<h3 class="d4-state-title">${none}`));
    expect(out + html(id, empty)).not.toContain("glass");
  });

  it.each([...OPERATOR_WIDGET_IDS])("clássica: %s sem nenhuma classe da nova interface", (id) => {
    ui.d4 = false;
    for (const data of [full, empty]) {
      const out = html(id, data);
      expect(out).not.toMatch(/class="[^"]*\bd4-/);
      expect(out).toContain("glass");
    }
  });
});
