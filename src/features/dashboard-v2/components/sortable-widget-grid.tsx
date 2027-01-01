"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import GridLayout, { useContainerWidth, verticalCompactor } from "react-grid-layout";
import { ChevronDown, ChevronUp, FoldVertical, GripVertical, MoreVertical, Trash2 } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useIsDesktop, useMediaQuery } from "@/hooks/use-media-query";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import {
  FLUID_GRID_BREAKPOINT,
  FLUID_GRID_CLASS,
  fluidOrder,
  fluidSpanClass,
} from "@/features/dashboard-v2/fluid-grid";
import { fillRowGaps } from "@/features/dashboard-v2/grid-fill";
import {
  contentRowsForPx,
  displayLayoutForContent,
  fitLayoutToContent,
  measureNaturalHeights,
} from "@/features/dashboard-v2/grid-fit";
import {
  armSuppressClickAfterDrag,
  dashboardGridDragCancel,
} from "@/features/dashboard-v2/click-vs-drag";
import {
  DASHBOARD_GRID_COLS,
  DASHBOARD_GRID_MARGIN,
  DASHBOARD_GRID_ROW_HEIGHT,
  compactNegociosLayout,
  gridCellHeightPx,
  sameLayout,
  type Layout,
} from "@/features/dashboard-v2/use-negocios-grid";
import type { LayoutChangeSource } from "@/features/dashboard-v2/layout-remote-gate";
import { D4Menu, type D4MenuItem } from "@/components/crm/d4";
import { cn } from "@/lib/utils";

import "react-grid-layout/css/styles.css";
import "./sortable-widget-grid.css";

export const DASHBOARD_GRID_GRIP_CLASS = "dashboard-grid-grip";
export const DASHBOARD_GRID_DRAG_SURFACE = "dashboard-grid-drag-surface";

const GRID_CONFIG = {
  cols: DASHBOARD_GRID_COLS,
  rowHeight: DASHBOARD_GRID_ROW_HEIGHT,
  margin: DASHBOARD_GRID_MARGIN,
  containerPadding: [0, 0] as [number, number],
};

/**
 * Nova interface (protótipo: 20 px entre cards). A unidade da linha continua
 * a mesma (altura + margem = 24 px), então os `h` salvos valem nas duas
 * interfaces; a célula fica `D4_GRID_EXTRA_PX` mais baixa e a medida do
 * conteúdo soma essa diferença ao virar linhas.
 */
const D4_GRID_GAP = 20;
/** Altura salva só vale (D4, pilha) se passar do conteúdo por mais que um degrau de linha da grade. */
const FLOW_KEEP_SLACK_PX = 24;
/**
 * Cards de números: o conteúdo não estica, então a altura salva (medida na interface clássica, que é mais
 * alta) só deixaria um vão vazio na pilha da nova interface.
 */
const FLOW_CONTENT_ONLY: ReadonlySet<string> = new Set(["kpis", "funnel", "tabKpis"]);
export const D4_GRID_EXTRA_PX = D4_GRID_GAP - DASHBOARD_GRID_MARGIN[1];
export const D4_GRID_CONFIG = {
  ...GRID_CONFIG,
  rowHeight: DASHBOARD_GRID_ROW_HEIGHT - D4_GRID_EXTRA_PX,
  margin: [D4_GRID_GAP, D4_GRID_GAP] as const,
};

/**
 * Compactação vertical ligada: ao mover/redimensionar, os cards sobem para o
 * espaço vazio (sem buracos na coluna). Exportado para o teste da config.
 */
export const DASHBOARD_GRID_COMPACTOR = verticalCompactor;

/**
 * Sem limiar no arraste do modo Organizar. Com limiar (8 px) o
 * react-grid-layout descarta o movimento feito antes de passar dele e o card
 * fica atrás do ponteiro durante todo o arraste. Clique ≠ arraste continua
 * garantido pelo `cancel` (botões, links, gráficos) e, no card, pela supressão
 * do clique que sobra depois do arraste.
 */
export const DASHBOARD_GRID_DRAG_THRESHOLD = 0;

export const AUTO_SIZE_DEBOUNCE_MS = 220;

function sameRows(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [id, rows] of a) if (b.get(id) !== rows) return false;
  return true;
}

const RAIL_ACTION_CLASS = cn(
  "flex size-7 shrink-0 items-center justify-center rounded-lg",
  "border border-border bg-[var(--dropdown-solid-bg)] text-muted-foreground",
  "hover:bg-secondary hover:text-foreground",
  "focus-visible:bg-secondary focus-visible:text-foreground",
);

export function WidgetOrganizeRail({
  grip,
  menu,
}: {
  grip?: ReactNode;
  menu?: ReactNode;
}) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      {grip}
      {menu}
    </div>
  );
}

/** Botão da barra de edição do card: 32 px com mouse, 40 px no toque. */
const TOOLBAR_ACTION_CLASS = cn(
  "flex size-8 shrink-0 items-center justify-center rounded-md pointer-coarse:size-10",
  "text-muted-foreground hover:bg-secondary hover:text-foreground",
  "focus-visible:bg-secondary focus-visible:text-foreground focus-visible:outline-none",
  "focus-visible:ring-2 focus-visible:ring-primary/40",
);

/**
 * Barra de edição DENTRO do card (canto superior direito), por cima do
 * conteúdo: arrastar (⋮⋮) e menu (⋮). Antes era uma coluna ao lado do card,
 * dentro da célula, que encostava no card vizinho e parecia pertencer a ele.
 */
export function WidgetEditToolbar({
  grip,
  menu,
}: {
  grip?: ReactNode;
  menu?: ReactNode;
}) {
  if (!grip && !menu) return null;
  return (
    <div
      data-grid-toolbar=""
      className="absolute right-1.5 top-1.5 z-20 flex items-center gap-0.5 rounded-lg border border-border bg-[var(--dropdown-solid-bg)] p-0.5 shadow-sm"
    >
      {grip}
      {menu}
    </div>
  );
}

export function WidgetOverflowMenu({
  label,
  onRemove,
  triggerClassName = RAIL_ACTION_CLASS,
}: {
  label: string;
  onRemove: () => void;
  triggerClassName?: string;
}) {
  return (
    <DropdownMenu className="relative z-10">
      <DropdownMenuTrigger
        className={triggerClassName}
        aria-label={`Mais opções de ${label}`}
        data-dashboard-no-drag
      >
        <MoreVertical className="size-3.5" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="min-w-40 rounded-2xl border border-border bg-[var(--dropdown-solid-bg)] text-foreground shadow-lg backdrop-blur-none"
      >
        <DropdownMenuItem
          onClick={onRemove}
          className="text-destructive focus:text-destructive hover:text-destructive"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          Remover
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SortableWidgetGrid({
  layout,
  onLayoutChange,
  labels,
  render,
  disabled = false,
  persistEnabled = true,
  organizing = false,
  onRemove,
  onDoneOrganizing,
  d4Actions,
}: {
  layout: Layout;
  /**
   * `source` distingue drag/resize da pessoa (`user`, persiste no servidor)
   * do ajuste automático de altura (`auto`, só local).
   */
  onLayoutChange: (layout: Layout, source: LayoutChangeSource) => void;
  labels: Record<string, string>;
  render: (id: string) => ReactNode;
  disabled?: boolean;
  persistEnabled?: boolean;
  organizing?: boolean;
  onRemove?: (id: string) => void;
  /** Só D4: "Concluir organização" da faixa azul (protótipo `dz-org-help`). */
  onDoneOrganizing?: () => void;
  /** D4: ações extras (importar/exportar layout), no ⋯ da faixa do modo Organizar. */
  d4Actions?: D4MenuItem[];
}) {
  const { confirm, dialog: confirmDialog } = useConfirm();
  // Abaixo do desktop não há grid em pixels: grade CSS fluida (ver fluid-grid.ts).
  const isDesktop = useIsDesktop();
  const d4 = useUiD4Active();
  const gridConfig = d4 ? D4_GRID_CONFIG : GRID_CONFIG;
  const extraPx = d4 ? D4_GRID_EXTRA_PX : 0;
  // Com mouse o card inteiro arrasta; no toque só a alça (senão tocar no card
  // não rola a página).
  const finePointer = useMediaQuery("(pointer: fine)", true);
  const { width, containerRef, mounted } = useContainerWidth();
  const visibleLayout = useMemo(
    () => compactNegociosLayout(layout.filter((item) => item.i !== "stages")),
    [layout],
  );
  const ids = useMemo(() => visibleLayout.map((item) => item.i), [visibleLayout]);
  /** Linhas que o conteúdo de cada card pede (medido no modo leitura). */
  const [contentRows, setContentRows] = useState<ReadonlyMap<string, number>>(
    () => new Map(),
  );
  // Só na exibição (o salvo não muda; ao organizar, voltam as larguras e
  // alturas reais): cards crescem para as colunas vazias da linha e a altura
  // segue o conteúdo, sem passar do `h` salvo (ver displayLayoutForContent).
  /** D4 (>= desktop) fora do Organizar: pilha pela altura do conteúdo (ver o ramo `flow` abaixo). */
  const flow = d4 && isDesktop && !disabled && !organizing;
  /** Só exibição: alturas (em linhas) que o Organizar precisa para o conteúdo não ficar cortado sob a barra do card. */
  const [orgGrow, setOrgGrow] = useState<ReadonlyMap<string, number>>(() => new Map());
  const shownLayout = useMemo(() => {
    if (organizing) {
      return visibleLayout.map((item) => {
        const grow = orgGrow.get(item.i);
        return grow && grow > item.h ? { ...item, h: grow } : item;
      });
    }
    return displayLayoutForContent(
      fillRowGaps(visibleLayout, DASHBOARD_GRID_COLS),
      flow ? new Map<string, number>() : contentRows,
      DASHBOARD_GRID_COLS,
    );
  }, [organizing, visibleLayout, contentRows, orgGrow, flow]);
  /** Altura natural (px) de cada card, medida no modo leitura. */
  const [naturalPx, setNaturalPx] = useState<ReadonlyMap<string, number>>(() => new Map());
  const layoutRef = useRef(layout);
  const flowRef = useRef(flow);
  useEffect(() => {
    flowRef.current = flow;
  }, [flow]);
  const gridRootRef = useRef<HTMLDivElement | null>(null);
  const interactingRef = useRef(false);
  const applyingRef = useRef(false);
  const persistEnabledRef = useRef(persistEnabled);
  const onLayoutChangeRef = useRef(onLayoutChange);
  const heightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  layoutRef.current = layout;
  persistEnabledRef.current = persistEnabled;
  onLayoutChangeRef.current = onLayoutChange;

  const commit = useCallback((next: Layout, source: LayoutChangeSource) => {
    if (!persistEnabledRef.current) return;
    const compacted = compactNegociosLayout(next);
    if (sameLayout(compacted, layoutRef.current)) return;
    applyingRef.current = true;
    onLayoutChangeRef.current(compacted, source);
    queueMicrotask(() => {
      applyingRef.current = false;
    });
  }, []);

  /**
   * Modo leitura: mede a altura natural de cada card (solta da célula por um
   * instante — grid-fit.ts) e guarda as linhas que o conteúdo pede. Só a
   * exibição usa isso; nada é gravado ao encolher. Conteúdo MAIOR que a célula
   * salva continua crescendo o `h` como antes (`auto`: só localStorage, nunca
   * PUT/PATCH), senão o card cortaria o conteúdo.
   */
  const measureContent = useCallback(() => {
    heightTimer.current = null;
    if (interactingRef.current || applyingRef.current) return;
    const natural = measureNaturalHeights(gridRootRef.current);
    const rows = new Map<string, number>();
    let grown = layoutRef.current;
    let grew = false;
    natural.forEach((measured, id) => {
      if (!(measured > 0)) return;
      const px = measured + extraPx;
      const item = layoutRef.current.find((entry) => entry.i === id);
      if (!item) return;
      const needed = contentRowsForPx(px);
      rows.set(id, needed);
      if (px > gridCellHeightPx(item.h) + 8) {
        const next = Math.max(item.h, contentRowsForPx(px, item.minH ?? 2));
        if (next !== item.h) {
          grown = grown.map((entry) => (entry.i === id ? { ...entry, h: next } : entry));
          grew = true;
        }
      }
    });
    setContentRows((prev) => (sameRows(prev, rows) ? prev : rows));
    setNaturalPx((prev) => (sameRows(prev, natural) ? prev : natural));
    // D4 em pilha: a altura vem do conteúdo; nada é gravado (nem local).
    if (grew && !flowRef.current) commit(grown, "auto");
  }, [commit, extraPx]);

  const hasWidth = width > 0;
  useEffect(() => {
    if (disabled || organizing || !isDesktop || !mounted || !hasWidth) return undefined;
    const root = gridRootRef.current;
    if (!root) return undefined;
    const schedule = () => {
      if (heightTimer.current) clearTimeout(heightTimer.current);
      heightTimer.current = setTimeout(measureContent, AUTO_SIZE_DEBOUNCE_MS);
    };
    // Tamanho da célula (largura muda a quebra de linha) e conteúdo (dados que
    // chegam dentro de um card esticado não mudam o tamanho dele).
    const resize = new ResizeObserver(schedule);
    root.querySelectorAll<HTMLElement>("[data-grid-measure]").forEach((el) => resize.observe(el));
    const mutation = new MutationObserver(schedule);
    mutation.observe(root, { childList: true, subtree: true, characterData: true });
    schedule();
    return () => {
      resize.disconnect();
      mutation.disconnect();
      if (heightTimer.current) clearTimeout(heightTimer.current);
      heightTimer.current = null;
    };
  }, [disabled, organizing, isDesktop, mounted, hasWidth, ids, measureContent]);

  // D4: ao entrar em Organizar a barra do card ocupa o topo da célula; a exibição cresce o `h` (nada é
  // gravado) para o conteúdo não ficar cortado. Não encolhe nada; ao sair, a grade volta ao conteúdo.
  useEffect(() => {
    if (!organizing || !d4 || disabled || !isDesktop || !mounted || !hasWidth) return undefined;
    const t = setTimeout(() => {
      const natural = measureNaturalHeights(gridRootRef.current);
      const grow = new Map<string, number>();
      natural.forEach((measured, id) => {
        if (!(measured > 0)) return;
        const item = layoutRef.current.find((entry) => entry.i === id);
        if (!item) return;
        const px = measured + extraPx;
        if (px > gridCellHeightPx(item.h) + 8) grow.set(id, contentRowsForPx(px, item.minH ?? 2));
      });
      setOrgGrow(grow);
    }, 400);
    return () => {
      clearTimeout(t);
      setOrgGrow((prev) => (prev.size === 0 ? prev : new Map()));
    };
  }, [organizing, d4, disabled, isDesktop, mounted, hasWidth, extraPx]);

  async function requestRemove(id: string) {
    if (!onRemove) return;
    const label = labels[id] ?? "este gráfico";
    const ok = await confirm({
      title: "Remover gráfico?",
      description: `Remover “${label}” do dashboard. Os demais cards permanecem.`,
      confirmLabel: "Remover",
      destructive: true,
    });
    if (ok) onRemove(id);
  }

  /**
   * "Ajustar alturas ao conteúdo": mede a altura natural de cada card e grava
   * o layout com o `h` correspondente — uma única mudança `user` (1 PATCH).
   */
  function fitHeightsToContent() {
    const measured = measureNaturalHeights(gridRootRef.current);
    if (measured.size === 0) return;
    const heights = new Map([...measured].map(([id, px]) => [id, px > 0 ? px + extraPx : px]));
    commit(fitLayoutToContent(layoutRef.current, heights), "user");
  }

  /**
   * Setas da barra do card (D4): troca o card com o vizinho na ordem de leitura (linha, coluna) e
   * reempacota as linhas de 12 colunas. Grava como mudança da pessoa (`user`), igual ao arrastar.
   */
  function moveCard(id: string, dir: -1 | 1) {
    const order = [...layoutRef.current]
      .filter((item) => item.i !== "stages")
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const at = order.findIndex((item) => item.i === id);
    const to = at + dir;
    if (at < 0 || to < 0 || to >= order.length) return;
    [order[at], order[to]] = [order[to], order[at]];
    let x = 0;
    let y = 0;
    let rowH = 0;
    const placed = new Map<string, { x: number; y: number }>();
    for (const item of order) {
      if (x + item.w > DASHBOARD_GRID_COLS) {
        y += rowH;
        x = 0;
        rowH = 0;
      }
      placed.set(item.i, { x, y });
      x += item.w;
      rowH = Math.max(rowH, item.h);
    }
    commit(
      layoutRef.current.map((item) => (placed.has(item.i) ? { ...item, ...placed.get(item.i)! } : item)),
      "user",
    );
  }

  /** Barra por card da D4: alça, nome, ▲ ▼ e ⋮ (protótipo `.dz-org`). */
  function d4Bar(id: string) {
    const label = labels[id] ?? id;
    const first = ids[0] === id;
    const last = ids[ids.length - 1] === id;
    return (
      <div data-grid-toolbar="" className="d4-dz-orgbar" data-dashboard-no-drag>
        <button
          type="button"
          className={cn(DASHBOARD_GRID_GRIP_CLASS, DASHBOARD_GRID_DRAG_SURFACE, "d4-dz-orgbtn cursor-grab active:cursor-grabbing")}
          aria-label={`Mover ${label}`}
        >
          <GripVertical aria-hidden="true" />
        </button>
        <span className="d4-dz-orglabel">{label}</span>
        <button type="button" className="d4-dz-orgbtn" aria-label={`Mover ${label} para cima`} disabled={first} onClick={() => moveCard(id, -1)}>
          <ChevronUp aria-hidden="true" />
        </button>
        <button type="button" className="d4-dz-orgbtn" aria-label={`Mover ${label} para baixo`} disabled={last} onClick={() => moveCard(id, 1)}>
          <ChevronDown aria-hidden="true" />
        </button>
        {menuFor(id, "d4-dz-orgbtn")}
      </div>
    );
  }

  function menuFor(id: string, triggerClassName?: string) {
    if (!onRemove) return undefined;
    return (
      <WidgetOverflowMenu
        label={labels[id] ?? id}
        onRemove={() => void requestRemove(id)}
        triggerClassName={triggerClassName}
      />
    );
  }

  /**
   * Célula da grade em pixels = o card. O card estica até a célula (largura e
   * altura) também no modo Organizar; a barra de edição fica por cima, dentro
   * do card. No modo leitura a célula exibida já tem a altura do conteúdo
   * (ou a da linha, para alinhar com o vizinho); no Organizar, a salva.
   */
  function gridCell(id: string) {
    const label = labels[id] ?? id;
    return (
      <div
        data-grid-cell={id}
        className={cn(
          "relative flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-xl",
          organizing && finePointer && DASHBOARD_GRID_DRAG_SURFACE,
          organizing && finePointer && "cursor-grab active:cursor-grabbing",
        )}
      >
        <div
          data-grid-measure={id}
          data-grid-fill=""
          className="flex min-h-0 min-w-0 flex-1 flex-col [&>*]:flex-1"
        >
          {render(id)}
        </div>
        {organizing ? (
          <>
            <span
              aria-hidden="true"
              data-grid-edit-outline=""
              className="pointer-events-none absolute inset-0 z-10 rounded-xl ring-1 ring-inset ring-primary/40"
            />
            {d4 ? d4Bar(id) : <WidgetEditToolbar
              grip={
                <button
                  type="button"
                  className={cn(
                    DASHBOARD_GRID_GRIP_CLASS,
                    DASHBOARD_GRID_DRAG_SURFACE,
                    TOOLBAR_ACTION_CLASS,
                    "cursor-grab active:cursor-grabbing",
                  )}
                  aria-label={`Mover ${label}`}
                >
                  <GripVertical className="size-4" aria-hidden="true" />
                </button>
              }
              menu={menuFor(id, TOOLBAR_ACTION_CLASS)}
            />}
          </>
        ) : null}
      </div>
    );
  }

  if (disabled || !isDesktop) {
    return (
      <>
        {organizing && d4 ? (
          <div className="d4-dz-orghelp" role="note">
            <GripVertical aria-hidden="true" />
            <p>Use as setas do card para reordenar.</p>
            {d4Actions?.length ? (
              <D4Menu label="Mais ações do painel" menuLabel="Ações do painel" items={d4Actions} align="end" />
            ) : null}
            {onDoneOrganizing ? (
              <button type="button" className="d4-btn d4-btn-primary" onClick={onDoneOrganizing}>
                Concluir organização
              </button>
            ) : null}
          </div>
        ) : null}
        <div
          className={cn("negocios-grid-fluid min-w-0", FLUID_GRID_CLASS, d4 && "d4-dz-fluid")}
          data-fluid-grid={`<${FLUID_GRID_BREAKPOINT}`}
        >
          {fluidOrder(visibleLayout).map((id) => {
            const item = visibleLayout.find((entry) => entry.i === id);
            return (
              <div
                key={id}
                data-widget-id={id}
                className={cn("relative min-w-0", fluidSpanClass(item?.w ?? 12), organizing && d4 && "d4-dz-orgitem")}
              >
                {render(id)}
                {organizing ? (
                  d4 ? d4Bar(id) : <WidgetEditToolbar menu={menuFor(id, TOOLBAR_ACTION_CLASS)} />
                ) : null}
              </div>
            );
          })}
        </div>
        {confirmDialog}
      </>
    );
  }

  if (flow) {
    // D4 fora do Organizar (protótipo): cada card tem a altura do conteúdo, empilhados com 20 px; ordem,
    // colunas e larguras são as do layout salvo. Altura salva bem maior que o conteúdo (gráfico
    // redimensionado) é respeitada. A grade de 24 px só existe no Organizar.
    const bounds = Array.from(new Set(shownLayout.flatMap((item) => [item.y, item.y + item.h]))).sort((x, y) => x - y);
    const line = (y: number) => bounds.indexOf(y) + 1;
    const savedById = new Map(visibleLayout.map((item) => [item.i, item]));
    return (
      <div
        ref={(node) => {
          gridRootRef.current = node;
          (containerRef as { current: HTMLDivElement | null }).current = node;
        }}
        className="d4-dz-flow min-w-0"
        data-d4-flow=""
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${DASHBOARD_GRID_COLS}, minmax(0, 1fr))`,
          gap: D4_GRID_GAP,
        }}
      >
        {shownLayout.map((item) => {
          const saved = savedById.get(item.i);
          const savedPx = saved ? saved.h * (D4_GRID_CONFIG.rowHeight + D4_GRID_GAP) - D4_GRID_GAP : 0;
          const natural = naturalPx.get(item.i) ?? 0;
          const keep = !FLOW_CONTENT_ONLY.has(item.i) && !item.i.startsWith("stage:") && natural > 0 && savedPx > natural + FLOW_KEEP_SLACK_PX;
          return (
            <div
              key={item.i}
              className="min-h-0 min-w-0"
              style={{
                gridColumn: `${item.x + 1} / span ${item.w}`,
                gridRow: `${line(item.y)} / ${line(item.y + item.h)}`,
                minHeight: keep ? savedPx : undefined,
              }}
            >
              {gridCell(item.i)}
            </div>
          );
        })}
        {confirmDialog}
      </div>
    );
  }

  const colWidth =
    width > 0
      ? (width - gridConfig.margin[0] * (DASHBOARD_GRID_COLS - 1)) / DASHBOARD_GRID_COLS
      : 0;
  // Guias das 12 colunas (só ao organizar): faixas discretas no fundo.
  const guideStyle: CSSProperties | undefined =
    organizing && colWidth > 0
      ? {
          backgroundImage: `repeating-linear-gradient(to right, var(--negocios-grid-guide) 0 ${colWidth}px, transparent ${colWidth}px ${colWidth + gridConfig.margin[0]}px)`,
        }
      : undefined;

  return (
    <div
      ref={containerRef}
      className={cn("negocios-grid relative min-w-0", organizing && "is-organizing", organizing && d4 && "d4-dz-orgmode")}
    >
      {organizing && d4 ? (
        <div className="d4-dz-orghelp" role="note">
          <GripVertical aria-hidden="true" />
          <p title="Puxe o canto inferior direito do card para mudar o tamanho.">
            Arraste os cards ou use as setas para reordenar.
          </p>
          <D4Menu
            label="Mais ações do painel"
            menuLabel="Ações do painel"
            align="end"
            items={[
              {
                label: "Ajustar alturas ao conteúdo",
                iconNode: <FoldVertical aria-hidden="true" />,
                onSelect: fitHeightsToContent,
              },
              ...(d4Actions ?? []),
            ]}
          />
          {onDoneOrganizing ? (
            <button type="button" className="d4-btn d4-btn-primary" onClick={onDoneOrganizing}>
              Concluir organização
            </button>
          ) : null}
        </div>
      ) : organizing ? (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>
            Arraste o card (ou a alça ⋮⋮) para mover; puxe o canto inferior direito para
            redimensionar.
          </p>
          <button
            type="button"
            onClick={fitHeightsToContent}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 font-medium text-foreground hover:bg-secondary pointer-coarse:min-h-10"
          >
            <FoldVertical className="size-3.5" aria-hidden="true" />
            Ajustar alturas ao conteúdo
          </button>
        </div>
      ) : null}
      {mounted && width > 0 ? (
        <div ref={gridRootRef} className="relative">
          {guideStyle ? (
            <div
              aria-hidden="true"
              data-grid-guides=""
              className="pointer-events-none absolute inset-0"
              style={guideStyle}
            />
          ) : null}
          <GridLayout
            width={width}
            layout={shownLayout}
            autoSize
            gridConfig={gridConfig}
            dragConfig={{
              enabled: organizing,
              handle: `.${DASHBOARD_GRID_DRAG_SURFACE}`,
              threshold: DASHBOARD_GRID_DRAG_THRESHOLD,
              cancel: dashboardGridDragCancel(DASHBOARD_GRID_GRIP_CLASS),
            }}
            resizeConfig={{ enabled: organizing, handles: ["se"] }}
            compactor={DASHBOARD_GRID_COMPACTOR}
            onLayoutChange={() => {
              /* Persist only from drag/resize stop and auto-size — not mount. */
            }}
            onDragStart={() => {
              interactingRef.current = true;
              armSuppressClickAfterDrag();
            }}
            onDragStop={(next) => {
              interactingRef.current = false;
              if (Array.isArray(next)) commit(next as Layout, "user");
            }}
            onResizeStart={() => {
              interactingRef.current = true;
            }}
            onResizeStop={(next) => {
              interactingRef.current = false;
              if (Array.isArray(next)) commit(next as Layout, "user");
            }}
          >
            {ids.map((id) => (
              <div key={id} className="min-h-0 min-w-0">
                {gridCell(id)}
              </div>
            ))}
          </GridLayout>
        </div>
      ) : (
        <div className="min-h-48" />
      )}
      {confirmDialog}
    </div>
  );
}
