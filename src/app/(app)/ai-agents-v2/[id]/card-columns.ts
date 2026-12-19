"use client";

/**
 * Cartões de alturas diferentes em duas colunas sem buracos (protótipo
 * d4-ag.js `balanceFlow`). A ordem no HTML não muda: cada cartão só recebe a
 * coluna e a linha. A coluna é escolhida uma vez, para um cartão não trocar de
 * lado enquanto a pessoa o edita.
 */
import * as React from "react";

export type FlowItem = { height: number; wide: boolean; column?: 1 | 2 };
export type FlowPlace = { column: 1 | 2 | "all"; start: number };

/** Puro: onde cada cartão fica. Cartão sozinho entre dois largos ocupa a linha toda. */
export function placeCards(items: FlowItem[], gap: number): FlowPlace[] {
  const out: FlowPlace[] = [];
  let top = 0;
  let i = 0;
  while (i < items.length) {
    let end = i;
    while (end < items.length && !items[end].wide) end += 1;
    const run = end - i;
    if (run <= 1) {
      out.push({ column: "all", start: top });
      top += items[i].height + gap;
      i += 1;
      continue;
    }
    const next = [top, top];
    const filled = [0, 0];
    for (; i < end; i += 1) {
      const side = items[i].column ? items[i].column! - 1 : filled[0] <= filled[1] ? 0 : 1;
      out.push({ column: (side + 1) as 1 | 2, start: next[side] });
      next[side] += items[i].height + gap;
      filled[side] += items[i].height;
    }
    top = Math.max(next[0], next[1]);
  }
  return out;
}

/** Cartões e blocos largos do fluxo, atravessando os agrupadores (`d4-ag-steps`). */
function collect(root: Element): HTMLElement[] {
  return [...root.children].flatMap((el) =>
    el.classList.contains("d4-ag-steps") ? collect(el) : [el as HTMLElement],
  );
}

export function useCardColumns(ref: React.RefObject<HTMLElement | null>): void {
  React.useLayoutEffect(() => {
    const flow = ref.current;
    if (!flow || typeof ResizeObserver === "undefined") return;
    let columns = new WeakMap<Element, 1 | 2>();
    const watched = new Set<Element>();

    const layout = () => {
      const items = collect(flow);
      const style = getComputedStyle(flow);
      if (style.getPropertyValue("--d4-cols").trim() !== "2") {
        columns = new WeakMap();
        flow.style.gridAutoRows = "";
        flow.style.rowGap = "";
        for (const el of items) {
          el.style.gridColumn = "";
          el.style.gridRow = "";
        }
        return;
      }
      const wide = items.map((el) => !el.classList.contains("d4-ag-c") || el.hasAttribute("data-wide"));
      const gap = parseFloat(style.columnGap) || 0;
      flow.style.gridAutoRows = "1px";
      flow.style.rowGap = "0px";
      // A largura vem antes da altura: ela muda a quebra do texto.
      items.forEach((el, i) => {
        const solo = wide[i] || ((wide[i - 1] ?? true) && (wide[i + 1] ?? true));
        el.style.gridColumn = solo ? "1 / -1" : String(columns.get(el) ?? 1);
      });
      // Em px de layout: o rect vem multiplicado pela escala da página (`--v2-scale`).
      const heights = items.map((el) => {
        const r = el.getBoundingClientRect();
        const scale = el.offsetWidth > 0 && r.width > 0 ? r.width / el.offsetWidth : 1;
        return Math.ceil(r.height / scale - 0.01);
      });
      const places = placeCards(
        items.map((el, i) => ({ height: heights[i], wide: wide[i], column: columns.get(el) })),
        gap,
      );
      items.forEach((el, i) => {
        const p = places[i];
        el.style.gridColumn = p.column === "all" ? "1 / -1" : String(p.column);
        el.style.gridRow = `${Math.round(p.start) + 1} / span ${Math.max(1, heights[i])}`;
        if (p.column !== "all") columns.set(el, p.column);
      });
    };

    const resize = new ResizeObserver(layout);
    const watch = () => {
      const now = new Set<Element>([flow, ...collect(flow)]);
      watched.forEach((el) => {
        if (!now.has(el)) {
          resize.unobserve(el);
          watched.delete(el);
        }
      });
      now.forEach((el) => {
        if (!watched.has(el)) {
          resize.observe(el);
          watched.add(el);
        }
      });
    };
    const refresh = () => {
      watch();
      layout();
    };
    refresh();
    const mutations = new MutationObserver(refresh);
    mutations.observe(flow, { childList: true, subtree: true });
    return () => {
      resize.disconnect();
      mutations.disconnect();
    };
  }, [ref]);
}
