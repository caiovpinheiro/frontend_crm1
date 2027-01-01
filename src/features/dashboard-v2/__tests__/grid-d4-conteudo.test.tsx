/** @vitest-environment jsdom */
/**
 * Dashboard D4: fora do Organizar cada card tem a altura do conteúdo (pilha com 20 px, como o
 * protótipo); altura salva bem maior que o conteúdo é respeitada; no Organizar volta a grade de
 * 24 px (arrastar/redimensionar). O layout salvo não é tocado.
 */
import { act, cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const natural = vi.hoisted(() => ({ map: new Map<string, number>() }));
const gridProps = vi.hoisted(() => ({ last: null as Record<string, unknown> | null }));

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/features/dashboard-v2/grid-fit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/dashboard-v2/grid-fit")>();
  return { ...actual, measureNaturalHeights: () => new Map(natural.map) };
});
vi.mock("react-grid-layout", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-grid-layout")>();
  return {
    ...actual,
    default: (props: { layout: unknown; children: ReactNode }) => {
      gridProps.last = props as unknown as Record<string, unknown>;
      return (
        <div data-testid="grid" data-layout={JSON.stringify(props.layout)}>
          {props.children}
        </div>
      );
    },
    useContainerWidth: () => ({ width: 1192, containerRef: { current: null }, mounted: true }),
  };
});

import {
  D4_GRID_CONFIG,
  SortableWidgetGrid,
} from "@/features/dashboard-v2/components/sortable-widget-grid";
import type { Layout } from "@/features/dashboard-v2/use-negocios-grid";

const SAVED: Layout = [
  { i: "kpis", x: 0, y: 0, w: 12, h: 7, minH: 3 },
  { i: "chart", x: 0, y: 7, w: 6, h: 14, minH: 4 },
  { i: "table", x: 6, y: 7, w: 6, h: 14, minH: 4 },
];

beforeEach(() => {
  vi.useFakeTimers();
  natural.map = new Map();
  gridProps.last = null;
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: query.includes("min-width: 1024px") || query.includes("pointer: fine"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
      }) as unknown as MediaQueryList,
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function mount(organizing: boolean) {
  const onLayoutChange = vi.fn();
  const view = render(
    <SortableWidgetGrid
      layout={SAVED}
      onLayoutChange={onLayoutChange}
      labels={{ kpis: "Indicadores", chart: "Gráfico", table: "Tabela" }}
      organizing={organizing}
      onRemove={() => {}}
      render={(id) => <article data-card={id}>{id}</article>}
    />,
  );
  return { view, onLayoutChange };
}

const cellBox = (container: HTMLElement, id: string) =>
  container.querySelector(`[data-grid-cell="${id}"]`)!.parentElement as HTMLElement;

describe("Dashboard D4: altura pelo conteúdo", () => {
  it("fora do Organizar: pilha de 20 px, sem a grade de 24 px; altura salva só pouco maior que o conteúdo não vale", async () => {
    // 7 linhas salvas = 7*24-20 = 148 px; conteúdo 132 px (mais 16 de folga de degrau, abaixo de 24)
    natural.map = new Map([["kpis", 132], ["chart", 300], ["table", 300]]);
    const { view, onLayoutChange } = mount(false);
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    const flow = view.container.querySelector<HTMLElement>("[data-d4-flow]")!;
    expect(flow).not.toBeNull();
    expect(view.queryByTestId("grid")).toBeNull();
    expect(flow.style.gap).toBe("20px");
    expect(cellBox(view.container, "kpis").style.minHeight).toBe("");
    // colunas/larguras do layout salvo
    expect(cellBox(view.container, "chart").style.gridColumn).toBe("1 / span 6");
    expect(cellBox(view.container, "table").style.gridColumn).toBe("7 / span 6");
    // sair/ficar sem mexer não grava nada
    expect(onLayoutChange).not.toHaveBeenCalled();
  });

  it("indicadores: altura salva na clássica (bem maior) não deixa vão vazio na pilha", async () => {
    natural.map = new Map([["kpis", 90], ["chart", 300], ["table", 300]]);
    const { view } = mount(false);
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(cellBox(view.container, "kpis").style.minHeight).toBe("");
  });

  it("altura salva maior que o conteúdo (gráfico redimensionado) é respeitada", async () => {
    // 14 linhas salvas = 14*24-20 = 316 px; conteúdo 120 px
    natural.map = new Map([["kpis", 132], ["chart", 120], ["table", 120]]);
    const { view } = mount(false);
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(cellBox(view.container, "chart").style.minHeight).toBe("316px");
    expect(cellBox(view.container, "table").style.minHeight).toBe("316px");
    expect(cellBox(view.container, "kpis").style.minHeight).toBe("");
  });

  it("no Organizar volta a grade de 24 px com as alturas salvas e sem pilha", () => {
    const { view } = mount(true);
    expect(view.container.querySelector("[data-d4-flow]")).toBeNull();
    const grid = view.getByTestId("grid");
    const layout = JSON.parse(grid.getAttribute("data-layout")!) as Layout;
    expect(layout.map((item) => item.h)).toEqual(SAVED.map((item) => item.h));
    const config = gridProps.last!.gridConfig as typeof D4_GRID_CONFIG;
    expect(config.rowHeight + config.margin[1]).toBe(24);
    expect((gridProps.last!.dragConfig as { enabled: boolean }).enabled).toBe(true);
  });
});
