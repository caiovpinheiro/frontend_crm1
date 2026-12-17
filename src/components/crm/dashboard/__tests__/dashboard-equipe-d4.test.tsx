/** @vitest-environment jsdom */
/**
 * Dashboard na nova interface, parte E — equipe e tabulações (protótipo
 * d4-dash.js `wDeptHour()`, `wTeamRankings()`, `wTransfers()`, `wTab*()`):
 * seletor .d4-seg (44 px no toque), mapa por departamento acessível, barras em
 * duas partes, gráfico de pontos, rotas e os cards de tabulação. A interface
 * atual segue igual.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { renderStatic } from "@/components/crm/__tests__/chat-test-utils";
import {
  D4TabulationByUser,
  D4TabulationKpis,
  D4TabulationLog,
  D4TabulationTop,
} from "@/components/crm/dashboard/d4-tabulations";
import { PainelEmptyCard } from "@/components/crm/dashboard/painel-block";
import {
  DeptHourHeatmapWidget,
  TeamRankingsWidget,
} from "@/components/crm/dashboard/painel-team";
import { TransfersWidget } from "@/components/crm/dashboard/painel-transfers";
import { SegmentedToggle } from "@/components/crm/dashboard/segmented-toggle";
import type {
  PainelDeptHour,
  PainelTeamRankRow,
  PainelTransfers,
} from "@/features/dashboard-v2/painel-api";
import type { TabulationAnalyticsResponse } from "@/features/dashboard-v2/use-tabulation-analytics";

afterEach(() => {
  cleanup();
  ui.d4 = true;
});

const person = (
  i: number,
  attended: number,
  finished: number,
  meanMin: number,
): PainelTeamRankRow => ({
  id: `u${i}`,
  name: `Pessoa ${i}`,
  attended,
  finished,
  serviceMeanMs: meanMin * 60_000,
  serviceMedianMs: meanMin * 45_000,
  serviceSample: 10,
});

const ranking = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    person(i + 1, 40 - i, 30 - i, 10 + i * 4),
  );

function mountRankings(n: number) {
  return render(
    <TeamRankingsWidget
      block={{ ok: true, data: { rows: ranking(n), capped: false } }}
      search=""
      filtered={false}
      clock="business"
      onRetry={() => {}}
    />,
  );
}

const deptHour: PainelDeptHour = {
  rows: [
    {
      key: "d1",
      label: "Atendimento",
      total: 6,
      hours: Array.from({ length: 24 }, (_, h) => (h === 9 ? 6 : 0)),
    },
  ],
  totals: Array.from({ length: 24 }, (_, h) => (h === 9 ? 6 : 0)),
  max: 6,
  total: 6,
  empty: false,
};

const transfers: PainelTransfers = {
  people: {
    flows: [
      {
        from: { id: "a", name: "Ana" },
        to: { id: "b", name: "Bruno" },
        count: 3,
        conversations: 3,
      },
      {
        from: { id: "b", name: "Bruno" },
        to: { id: "a", name: "Ana" },
        count: 1,
        conversations: 1,
      },
    ],
    total: 4,
    conversations: 4,
    empty: false,
  },
  departments: { flows: [], total: 0, conversations: 0, empty: true },
};

const tab = (id: string, path: string, dept: string | null, count: number) => ({
  tabulationId: id,
  name: path.split(" › ").pop()!,
  path,
  departmentId: dept,
  departmentName: dept ? `Depto ${dept}` : null,
  count,
});

const tabData: TabulationAnalyticsResponse = {
  total: 30,
  page: 1,
  perPage: 2,
  distinctTabulations: 3,
  distinctUsers: 2,
  byTabulation: [
    tab("t1", "Provas › Avaliação", "d1", 15),
    tab("t2", "Polo › Outro", "d2", 10),
    tab("t3", "Sem resposta", null, 5),
  ],
  byUser: [
    { userId: "u1", name: "Ana Souza", count: 20 },
    { userId: "u2", name: "Bruno Lima", count: 10 },
  ],
  items: [
    {
      id: "e1",
      occurredAt: "2026-12-17T15:37:00.000Z",
      conversationId: "c1",
      contactName: "Contato 1",
      actorName: "Ana Souza",
      tabulationPath: "Provas › Avaliação",
      departmentName: "Depto d1",
    },
  ],
};

describe("SegmentedToggle (D4)", () => {
  it("vira .d4-seg com aria-pressed; a interface atual segue igual", () => {
    const props = {
      label: "Ordem",
      value: "fast" as const,
      onChange: () => {},
      options: [
        { value: "fast" as const, label: "Rápidos" },
        { value: "slow" as const, label: "Lentos" },
      ],
    };
    const d4 = renderStatic(<SegmentedToggle {...props} />);
    expect(d4).toContain('class="d4-seg d4-dz-seg"');
    expect(d4.match(/class="d4-seg-item"/g)).toHaveLength(2);
    expect(d4).toContain('aria-pressed="true"');
    ui.d4 = false;
    expect(renderStatic(<SegmentedToggle {...props} />)).not.toContain("d4-");
  });
});

describe("Mapa de calor por departamento (D4)", () => {
  it("rolagem alcançável pelo teclado e cabeçalho com texto", () => {
    const html = renderStatic(
      <DeptHourHeatmapWidget
        block={{ ok: true, data: deptHour }}
        search=""
        filtered={false}
        onRetry={() => {}}
      />,
    );
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('role="region"');
    expect(html).toContain('<span class="d4-sr">Departamento</span>');
    ui.d4 = false;
    const classic = renderStatic(
      <DeptHourHeatmapWidget
        block={{ ok: true, data: deptHour }}
        search=""
        filtered={false}
        onRetry={() => {}}
      />,
    );
    expect(classic).not.toContain("d4-");
    expect(classic).toContain('aria-label="Departamento"');
  });
});

describe("Rankings (D4)", () => {
  it("atendimentos: barra em duas partes, linha de apoio e top 10 com Ver todos", () => {
    const { container } = mountRankings(12);
    const card = container.querySelectorAll("section.d4-scard")[0]!;
    expect(card.querySelectorAll(".d4-dz-hb-row")).toHaveLength(10);
    expect(card.querySelector(".d4-dz-hb-track")!.children).toHaveLength(2);
    expect(card.querySelector(".d4-dz-hb-sub")!.textContent).toContain(
      "encerradas no período",
    );
    expect(card.textContent).toContain("12 atendentes");
    const more = screen.getAllByRole("button", { name: "Ver todos (12)" })[0]!;
    expect(more.className).toBe("d4-btn");
    fireEvent.click(more);
    expect(card.querySelectorAll(".d4-dz-hb-row")).toHaveLength(12);
  });

  it("tempo médio: pontos de média e mediana, linha da equipe e eixo", () => {
    const { container } = mountRankings(3);
    const dp = container.querySelector(".d4-dz-dp")!;
    expect(dp.querySelectorAll('[role="listitem"]')).toHaveLength(3);
    expect(dp.querySelectorAll(".d4-dz-dp-mean")).toHaveLength(3);
    expect(dp.querySelectorAll(".d4-dz-dp-med")).toHaveLength(3);
    expect(dp.querySelector(".d4-dz-dp-team")).not.toBeNull();
    expect(dp.querySelector('[data-good="true"]')!.textContent).toMatch(/^▼/);
    expect(dp.querySelector('[data-good="false"]')!.textContent).toMatch(/^▲/);
    fireEvent.click(screen.getByRole("button", { name: "Lentos" }));
    expect(
      screen
        .getByRole("button", { name: "Lentos" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(dp.querySelector(".d4-dz-dp-row .d4-dz-hb-n")!.textContent).toBe(
      "Pessoa 3",
    );
  });

  it("a interface atual não ganha classes D4", () => {
    ui.d4 = false;
    const { container } = mountRankings(3);
    expect(container.innerHTML).not.toContain("d4-");
  });
});

describe("Transferências (D4)", () => {
  it("4 totais, rotas com ida e volta e tabela no lugar do gráfico", () => {
    const { container } = render(
      <TransfersWidget
        block={{ ok: true, data: transfers }}
        search=""
        filtered={false}
        onRetry={() => {}}
      />,
    );
    expect(
      container.querySelector('.d4-dz-stats[data-cols="4"]')!.children,
    ).toHaveLength(4);
    const routes = container.querySelectorAll(".d4-dz-routes > li");
    expect(routes).toHaveLength(2);
    expect(routes[0]!.getAttribute("tabindex")).toBe("0");
    expect(container.querySelector(".d4-dz-rt")!.textContent).toContain(
      "ida e volta",
    );
    fireEvent.click(screen.getByRole("button", { name: /Ver tabela/ }));
    expect(container.querySelector("table.d4-dz-tbl")).not.toBeNull();
    expect(container.querySelector(".d4-dz-routes")).toBeNull();
  });
});

describe("Tabulações (D4)", () => {
  it("indicadores: seção com 4 cartões e o top motivo em texto", () => {
    const html = renderStatic(
      <D4TabulationKpis data={tabData} loadingValue="—" />,
    );
    expect(html).toContain('data-cols="4"');
    expect(html.match(/class="d4-kpi"/g)).toHaveLength(4);
    expect(html).toContain("data-text");
    expect(html).toContain("15× · Depto d1");
  });

  it("principais: participação, chips de departamento e tabela", () => {
    const onToggle = vi.fn();
    const onClear = vi.fn();
    const { container } = render(
      <D4TabulationTop
        rows={tabData.byTabulation}
        departmentIds={["d1"]}
        onToggleDepartment={onToggle}
        onClearDepartments={onClear}
      />,
    );
    expect(
      container.querySelectorAll(".d4-dz-share > span").length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      container.querySelectorAll(".d4-dz-share > [data-off]"),
    ).toHaveLength(2);
    expect(
      screen
        .getByRole("button", { name: "Todos" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    expect(
      screen
        .getByRole("button", { name: "Depto d1" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Depto d2" }));
    expect(onToggle).toHaveBeenCalledWith("d2");
    fireEvent.click(screen.getByRole("button", { name: "Todos" }));
    expect(onClear).toHaveBeenCalled();
    expect(container.textContent).toContain("Filtrado: Depto d1");
    fireEvent.click(screen.getByRole("button", { name: /Ver tabela/ }));
    expect(container.querySelector("table.d4-dz-tbl")!.textContent).toContain(
      "Sem departamento",
    );
  });

  it("por usuário: barras com avatar; vazio fica num card só com a frase", () => {
    const { container } = render(
      <D4TabulationByUser rows={tabData.byUser} emptyText="—" />,
    );
    expect(container.querySelectorAll(".d4-dz-hb-row")).toHaveLength(2);
    expect(container.querySelector(".d4-avatar")).not.toBeNull();
    cleanup();
    const empty = renderStatic(
      <D4TabulationByUser rows={[]} emptyText="Ninguém tabulou no período" />,
    );
    expect(empty).toContain("Ninguém tabulou no período");
    expect(empty).not.toContain("d4-dz-hb");
  });

  it("log: tabela D4 e paginação com botões", () => {
    const onPage = vi.fn();
    render(
      <D4TabulationLog
        data={tabData}
        items={tabData.items}
        page={1}
        totalPages={15}
        isLoading={false}
        onPage={onPage}
      />,
    );
    expect(
      screen.getByRole("table", { name: "Log de tabulações" }).className,
    ).toContain("d4-dz-tbl");
    expect(screen.getByText("Página 1 de 15")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: /Anterior/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Próxima/ }));
    expect(onPage).toHaveBeenCalledWith(2);
  });
});

describe("Card vazio em uma linha (D4)", () => {
  it("usa a moldura .d4-scard; a interface atual segue igual", () => {
    const html = renderStatic(
      <PainelEmptyCard title="Transferências" message="Nenhuma no período" />,
    );
    expect(html).toContain("d4-scard d4-dz-card d4-dz-empty");
    ui.d4 = false;
    expect(
      renderStatic(
        <PainelEmptyCard title="Transferências" message="Nenhuma no período" />,
      ),
    ).not.toContain("d4-");
  });
});
