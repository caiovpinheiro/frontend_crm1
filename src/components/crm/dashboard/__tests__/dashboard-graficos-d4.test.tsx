/**
 * Dashboard na nova interface, parte C (protótipo d4-dash.js): alternância
 * gráfico/tabela, tabela, barras horizontais, Uso do sistema e a grade com
 * 20 px entre cards sem mudar a unidade das linhas salvas.
 */
import { describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import {
  D4DashTable,
  D4HBars,
  D4TableToggle,
} from "@/components/crm/dashboard/d4-dash-pieces";
import { SystemUsageCard } from "@/components/crm/dashboard/system-usage-card";
import {
  D4_GRID_CONFIG,
  D4_GRID_EXTRA_PX,
} from "@/features/dashboard-v2/components/sortable-widget-grid";
import {
  DASHBOARD_GRID_MARGIN,
  DASHBOARD_GRID_ROW_HEIGHT,
} from "@/features/dashboard-v2/use-negocios-grid";
import { renderStatic } from "@/components/crm/__tests__/chat-test-utils";

describe("grade D4", () => {
  it("20 px entre cards com a mesma unidade de linha (h salvo vale nas duas interfaces)", () => {
    expect(D4_GRID_CONFIG.margin).toEqual([20, 20]);
    expect(D4_GRID_CONFIG.rowHeight + D4_GRID_CONFIG.margin[1]).toBe(
      DASHBOARD_GRID_ROW_HEIGHT + DASHBOARD_GRID_MARGIN[1],
    );
    expect(D4_GRID_EXTRA_PX).toBe(20 - DASHBOARD_GRID_MARGIN[1]);
  });
});

describe("peças", () => {
  it("Tabela: botão pressionável com rótulo do card", () => {
    const off = renderStatic(<D4TableToggle on={false} onToggle={() => {}} title="Origem" />);
    expect(off).toContain('aria-pressed="false"');
    expect(off).toContain('aria-label="Ver tabela de Origem"');
    expect(off).toContain("<span>Tabela</span>");
    const on = renderStatic(<D4TableToggle on onToggle={() => {}} title="Origem" />);
    expect(on).toContain('aria-label="Ver gráfico de Origem"');
    expect(on).toContain("<span>Gráfico</span>");
  });

  it("tabela: 1ª célula é cabeçalho da linha, números à direita e linha vazia", () => {
    const html = renderStatic(
      <D4DashTable
        label="Origem"
        columns={[{ label: "Origem" }, { label: "Ganhos", num: true }]}
        rows={[{ key: "wa", cells: ["WhatsApp", "7"] }]}
      />,
    );
    expect(html).toContain('<table class="d4-stbl d4-dz-tbl" aria-label="Origem">');
    expect(html).toContain('<th scope="row">WhatsApp</th>');
    expect(html).toContain('<td data-label="Ganhos" data-d4-align="right">7</td>');
    const empty = renderStatic(<D4DashTable label="x" columns={[{ label: "A" }]} rows={[]} />);
    expect(empty).toContain("Não há dados no período");
  });

  it("barras: largura limitada a 0–100 % e média marcada", () => {
    const html = renderStatic(
      <D4HBars
        label="Uso"
        average={{ pct: 80, label: "média 2h" }}
        rows={[{ id: "a", label: "Ana", pct: 140, text: "3h", soft: true }]}
      />,
    );
    expect(html).toContain('role="list" aria-label="Uso"');
    expect(html).toContain("width:100.00%");
    expect(html).toContain("data-soft");
    expect(html).toContain("data-end");
    expect(html).toContain("média 2h");
  });
});

describe("SystemUsageCard", () => {
  const rows = [
    { userId: "u1", userName: "Ana Souza", totalSeconds: 7200 },
    { userId: "u2", userName: "Bruno Lima", totalSeconds: 1800 },
  ] as Parameters<typeof SystemUsageCard>[0]["rows"];

  it("D4: ordenar e Tabela no cabeçalho, totais em quadros e barras", () => {
    ui.d4 = true;
    const html = renderStatic(<SystemUsageCard rows={rows} />);
    expect(html).toContain('class="d4-seg d4-dz-seg" role="group" aria-label="Ordenar usuários"');
    expect(html).toContain('aria-label="Ver tabela de Uso do sistema hoje"');
    expect(html).toContain('class="d4-dz-stats"');
    expect(html).toContain('aria-label="Tempo de uso do sistema por usuário"');
    expect(html).toContain("Menos de 1h de uso");
    expect(html).toContain("2 usuários com sessão hoje");
  });

  it("interface atual: sem classes D4", () => {
    ui.d4 = false;
    const html = renderStatic(<SystemUsageCard rows={rows} />);
    expect(html).not.toContain("d4-");
  });
});
