/**
 * Dashboard na nova interface (protótipo d4-dash.js): moldura dos cards
 * (`card()`), indicadores (`kpi()`) e o botão de período com rótulo. A
 * interface atual segue com o card e o botão de sempre.
 */
import { describe, expect, it, vi } from "vitest";
import { IconClock } from "@tabler/icons-react";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { D4Kpi } from "@/components/crm/d4";
import { PeriodCalendarButton } from "@/components/crm/period-calendar-button";
import { PainelCard } from "../painel-block";
import { renderStatic } from "@/components/crm/__tests__/chat-test-utils";

describe("PainelCard", () => {
  it("D4: quadrado com ícone, título h2, subtítulo e ajuda acessível", () => {
    ui.d4 = true;
    const html = renderStatic(
      <PainelCard icon={IconClock} title="Uso do sistema hoje" subtitle="Tempo ativo" info="Explica">
        <p>corpo</p>
      </PainelCard>,
    );
    expect(html).toContain('class="d4-scard d4-dz-card"');
    expect(html).toContain('class="d4-scard-ic"');
    expect(html).toMatch(/<h2 class="d4-scard-title">Uso do sistema hoje/);
    expect(html).toContain('<p class="d4-meta">Tempo ativo</p>');
    expect(html).toContain('<span class="d4-sr">Explica</span>');
  });

  it("interface atual: sem classes D4 e título h3", () => {
    ui.d4 = false;
    const html = renderStatic(
      <PainelCard icon={IconClock} title="Uso do sistema hoje">
        <p>corpo</p>
      </PainelCard>,
    );
    expect(html).not.toContain("d4-");
    expect(html).toContain("<h3");
  });
});

describe("D4Kpi", () => {
  it("variação positiva: seta para cima, sinal e cor de bom", () => {
    const html = renderStatic(<D4Kpi icon={<IconClock />} label="Receita ganha" value="R$ 8.900" delta={22} />);
    expect(html).toContain('data-good="true"');
    expect(html).toContain("+22,0%");
    expect(html).toContain("vs período anterior");
  });

  it("variação negativa usa o sinal de menos; goodDown inverte a cor", () => {
    const bad = renderStatic(<D4Kpi icon={<IconClock />} label="Ganhos" value="2" delta={-4.25} />);
    expect(bad).toContain("−4,3%");
    expect(bad).toContain('data-good="false"');
    const good = renderStatic(<D4Kpi icon={<IconClock />} label="Espera" value="3 min" delta={-4} goodDown />);
    expect(good).toContain('data-good="true"');
  });

  it("selo sem variação ('hoje')", () => {
    const html = renderStatic(<D4Kpi icon={<IconClock />} label="Valor em aberto" value="R$ 1" badge="hoje" />);
    expect(html).toContain("hoje");
    expect(html).not.toContain("d4-kpi-delta");
  });
});

describe("PeriodCalendarButton", () => {
  it("D4 (d4Label): botão com ícone e o período por extenso", () => {
    const html = renderStatic(
      <PeriodCalendarButton d4Label="Últimos 30 dias">
        <div />
      </PeriodCalendarButton>,
    );
    expect(html).toContain('class="d4-btn d4-fbtn"');
    expect(html).toContain("<span>Últimos 30 dias</span>");
    expect(html).toContain('aria-label="Filtrar por período: Últimos 30 dias"');
  });

  it("sem d4Label: o botão redondo de sempre", () => {
    const html = renderStatic(
      <PeriodCalendarButton>
        <div />
      </PeriodCalendarButton>,
    );
    expect(html).not.toContain("d4-");
    expect(html).toContain('aria-label="Filtrar por período"');
  });
});
