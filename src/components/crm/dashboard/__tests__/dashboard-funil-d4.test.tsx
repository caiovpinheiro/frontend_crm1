/**
 * "Funil e progresso" na nova interface (protótipo d4-dash.js `wFunnel()`):
 * funis como botões, criados embaixo, salsicha, colunas por etapa e
 * Ganhos/Perdidos no fim. A interface atual segue com o card de sempre.
 */
import { describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { PipelineProgress, type PipelineProgressStage, type PipelineProgressSummary } from "@/components/pipeline-progress";
import { FunnelPipelinePicker } from "@/features/dashboard-v2/components/funnel-pipeline-picker";
import { renderStatic } from "@/components/crm/__tests__/chat-test-utils";

const stages: PipelineProgressStage[] = [
  { id: "s1", name: "Novo", color: "#2563eb", count: 4, value: 32000, entered: 4, lost: 0 },
  { id: "s2", name: "Proposta", color: "#7c3aed", count: 2, value: 19800, entered: 1, lost: 1 },
];
const summary = { wonCount: 2, wonValue: 8900, lostCount: 64, lostValue: 486000, lostIsStock: true, lostSentInPeriod: 3 };

function renderFunnel(st: PipelineProgressStage[] = stages, sum: PipelineProgressSummary = summary) {
  return renderStatic(
    <PipelineProgress
      stages={st}
      summary={sum}
      pipelineHref="/pipeline?pipeline=1"
      period={{ from: "2026-12-17", to: "2026-12-17", label: "Hoje" }}
      sidebar={<p>lista</p>}
    />,
  );
}

describe("PipelineProgress", () => {
  it("D4: moldura do card, salsicha, colunas e Ganhos/Perdidos", () => {
    ui.d4 = true;
    const html = renderFunnel();
    expect(html).toContain('class="d4-scard d4-dz-card"');
    expect(html).toMatch(/<h2 [^>]*class="d4-scard-title">Funil e progresso/);
    // Sem o "saíram" do servidor: some da coluna e do subtítulo.
    expect(html).toContain("Estoque aberto, entradas e perdas por etapa · Hoje");
    expect(html).not.toMatch(/saíram|Dado pendente/);
    expect(html).toContain('class="d4-fn"');
    expect(html).toContain('role="img" aria-label="Estoque aberto por etapa: Novo 4, Proposta 2"');
    expect(html).toContain('role="group" aria-label="Etapas do funil"');
    expect(html.match(/class="d4-fn-col"/g)).toHaveLength(2);
    expect(html).toContain("+4 entraram");
    expect(html).toContain("+1 entrou");
    expect(html).toContain("1 perda");
    expect(html).toContain('data-tone="success"');
    expect(html).toContain("+3 enviados no período");
    expect(html).not.toContain("pipeline-progress");
  });

  it("D4 com o fluxo do backend: entraram, saíram e perdas no botão de detalhes", () => {
    ui.d4 = true;
    const html = renderFunnel([{ ...stages[0]!, exited: 3, inflow: [], outflow: [] }]);
    expect(html).toContain('class="d4-fn-flow-btn"');
    expect(html).toContain("+4 entraram");
    expect(html).toContain("−3 saíram");
    expect(html).toContain("0 perdas");
    expect(html).toContain('aria-label="Novo: 4 entraram, 3 saíram, 0 perdas. Ver origens e destinos"');
  });

  it("sem a etapa Perdido no servidor: traço na D4, 0 na atual; 0 de verdade continua 0", () => {
    const none = { ...summary, lostCount: null, lostValue: null, lostIsStock: false, lostSentInPeriod: undefined };
    const lost = (html: string) => html.slice(html.indexOf("Perdidos"));
    ui.d4 = true;
    expect(lost(renderFunnel(stages, none))).toContain('<span class="d4-fn-count">—</span><span class="d4-fn-val">—</span>');
    expect(renderFunnel(stages, none)).not.toContain("Dado pendente");
    expect(renderFunnel(stages, { ...summary, lostIsStock: true, lostSentInPeriod: undefined })).not.toContain("enviados no período");
    expect(lost(renderFunnel(stages, { ...summary, lostCount: 0, lostValue: 0 }))).toContain('<span class="d4-fn-count">0</span>');
    ui.d4 = false;
    expect(lost(renderFunnel(stages, none))).not.toContain("—");
  });

  it("interface atual: sem classes D4", () => {
    ui.d4 = false;
    const html = renderFunnel();
    expect(html).toContain("pipeline-progress");
    expect(html).not.toContain("d4-");
  });
});

describe("FunnelPipelinePicker", () => {
  const pipelines = [
    { id: "a", name: "Pipeline Padrão" },
    { id: "b", name: "Renovações" },
  ];

  it("D4: funis como botões pressionáveis e criados embaixo", () => {
    ui.d4 = true;
    const html = renderStatic(
      <FunnelPipelinePicker
        pipelines={pipelines}
        selectedId="b"
        onSelect={() => {}}
        created={{ count: 2, value: 17600, today: true }}
      />,
    );
    expect(html).toContain('class="d4-fn-side"');
    expect(html).toContain('aria-pressed="false">Pipeline Padrão');
    expect(html).toContain('aria-pressed="true">Renovações');
    expect(html).toContain("<strong>+2</strong><span>Criados hoje</span>");
    expect(html).not.toContain("<select");
  });

  it("interface atual: select no celular e lista com aria-current", () => {
    ui.d4 = false;
    const html = renderStatic(
      <FunnelPipelinePicker pipelines={pipelines} selectedId="a" onSelect={() => {}} />,
    );
    expect(html).toContain("<select");
    expect(html).toContain('aria-current="true"');
    expect(html).not.toContain("d4-");
  });
});
