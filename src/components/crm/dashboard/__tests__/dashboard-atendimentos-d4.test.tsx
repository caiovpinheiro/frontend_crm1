/**
 * Dashboard na nova interface, parte D — aba Atendimentos (protótipo
 * d4-dash.js `wAgora()`…`wAtdExceptions()`): seções sem moldura com
 * indicadores, maior espera com selo de SLA, barras, tabela ordenável e
 * exceções em quadros. A interface atual segue igual.
 */
import { describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { D4DashSection, D4DashTable } from "@/components/crm/dashboard/d4-dash-pieces";
import {
  PainelAgoraWidget,
  PainelServiceWidget,
} from "@/components/crm/dashboard/painel-service";
import { SortableWidgetStack } from "@/features/dashboard-v2/components/sortable-widget-stack";
import type { PainelAgora, PainelServiceResult } from "@/features/dashboard-v2/painel-api";
import { renderStatic } from "@/components/crm/__tests__/chat-test-utils";

const agora = (overSla: boolean): PainelAgora => ({
  asOf: "2026-12-17T14:30:00.000Z",
  awaitingReply: 11,
  inService: 18,
  longestWait: {
    ms: 8_040_000,
    contactName: "Mariana Pires",
    agentName: "Ana Souza",
    conversationId: "c1",
    overSla,
    slaMinutes: 30,
  },
  agents: { online: 4, total: 6 },
});

const service = (partial: Partial<PainelServiceResult>) => partial as PainelServiceResult;

describe("Agora (D4)", () => {
  it("seção sem moldura com 3 indicadores e a maior espera acima do SLA", () => {
    ui.d4 = true;
    const html = renderStatic(
      <PainelAgoraWidget data={agora(true)} error={null} clock="business" onRetry={() => {}} />,
    );
    expect(html).toContain('class="d4-dz-kpis"');
    expect(html).toContain('data-cols="3"');
    expect(html.match(/class="d4-kpi"/g)).toHaveLength(3);
    expect(html).toContain("Aguardando resposta");
    expect(html).toContain("4/6");
    expect(html).toContain('data-over="true"');
    expect(html).toContain("Acima do SLA");
    expect(html).toContain("Mariana Pires · Ana Souza");
  });

  it("sem selo quando a espera está dentro do SLA", () => {
    ui.d4 = true;
    const html = renderStatic(
      <PainelAgoraWidget data={agora(false)} error={null} clock="business" onRetry={() => {}} />,
    );
    expect(html).not.toContain("Acima do SLA");
    expect(html).not.toContain("data-over");
  });

  it("interface atual: sem peças d4", () => {
    ui.d4 = false;
    const html = renderStatic(
      <PainelAgoraWidget data={agora(true)} error={null} clock="business" onRetry={() => {}} />,
    );
    expect(html).not.toContain("d4-");
    expect(html).toContain("Maior espera atual");
    ui.d4 = true;
  });
});

describe("Atendimentos (D4)", () => {
  const exceptions = service({
    exceptions: {
      ok: true,
      data: [
        { key: "no_reply", count: 8, href: "/inbox?painel=no_reply" },
        { key: "send_failure", count: 0, href: "/inbox?painel=send_failure" },
      ],
    } as PainelServiceResult["exceptions"],
  });

  it("exceções: quadros com link, número e tom de atenção só quando há casos", () => {
    ui.d4 = true;
    const html = renderStatic(
      <PainelServiceWidget id="exceptions" data={exceptions} search="" clock="business" onRetry={() => {}} />,
    );
    expect(html).toContain('class="d4-dz-exc"');
    expect(html).toMatch(/href="\/inbox\?painel=no_reply"[^>]*data-painel-exception="no_reply"/);
    expect(html).toContain('data-tone="warning"');
    expect(html.match(/data-tone="warning"/g)).toHaveLength(1);
    expect(html).toContain("Sem resposta há mais de 1h comercial");
  });

  it("exceções na interface atual: sem peças d4", () => {
    ui.d4 = false;
    const html = renderStatic(
      <PainelServiceWidget id="exceptions" data={exceptions} search="" clock="business" onRetry={() => {}} />,
    );
    expect(html).not.toContain("d4-");
    expect(html).toContain('data-painel-exception="no_reply"');
    ui.d4 = true;
  });

  it("por canal / por motivo: barras com volume · mediana, lado a lado", () => {
    ui.d4 = true;
    const html = renderStatic(
      <PainelServiceWidget
        id="channels"
        data={service({
          channels: {
            ok: true,
            data: {
              channels: [
                { key: "wa", label: "WhatsApp", count: 128, firstResponseMedianMs: 420_000 },
                { key: "ig", label: "Instagram", count: 32, firstResponseMedianMs: null },
              ],
              motivos: [],
            },
          } as PainelServiceResult["channels"],
        })}
        search=""
        clock="business"
        onRetry={() => {}}
      />,
    );
    expect(html).toContain('class="d4-dz-pair"');
    expect(html).toContain('aria-label="Por canal"');
    expect(html).toContain("width:100.00%");
    expect(html).toContain("width:25.00%");
    expect(html).toContain("Não há tabulações no período");
  });
});

describe("peças da parte D", () => {
  it("tabela ordenável: botão no cabeçalho e aria-sort só na coluna ativa", () => {
    const html = renderStatic(
      <D4DashTable
        label="Departamentos"
        columns={[
          { label: "Nome" },
          { label: "Finalizados", num: true, sort: { dir: "desc", onSort: () => {} } },
          { label: "Em aberto", num: true, sort: { dir: null, onSort: () => {} } },
        ]}
        rows={[{ key: "a", cells: ["Atendimento", "9", "2"] }]}
      />,
    );
    expect(html).toContain('aria-sort="descending"');
    expect(html.match(/aria-sort=/g)).toHaveLength(1);
    expect(html.match(/class="d4-dz-th"/g)).toHaveLength(2);
  });

  it("seção: título com id para aria-labelledby e subtítulo", () => {
    const html = renderStatic(
      <D4DashSection id="volume" title="Volume" subtitle="Conversas do período">
        <p>x</p>
      </D4DashSection>,
    );
    expect(html).toContain('aria-labelledby="d4-dz-sec-volume"');
    expect(html).toContain('id="d4-dz-sec-volume"');
    expect(html).toContain("Conversas do período");
  });

  it("pilha de cards: 20 px só na nova interface", () => {
    ui.d4 = true;
    const on = renderStatic(
      <SortableWidgetStack ids={["a"]} labels={{ a: "A" }} onReorder={() => {}} render={() => <p>A</p>} />,
    );
    expect(on).toContain("d4-dz-stack");
    ui.d4 = false;
    const off = renderStatic(
      <SortableWidgetStack ids={["a"]} labels={{ a: "A" }} onReorder={() => {}} render={() => <p>A</p>} />,
    );
    expect(off).not.toContain("d4-");
    ui.d4 = true;
  });
});
