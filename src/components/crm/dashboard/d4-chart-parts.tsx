"use client";

/**
 * Balão e pontas dos gráficos do Dashboard na nova interface (protótipo
 * d4-dash.js `tip()`/`showTip()` e `areaChart()`). A interface atual não usa.
 */
import type { ReactElement } from "react";
import { Tooltip } from "recharts";

type TipItem = { name?: string | number; value?: unknown; color?: string; payload?: { incomplete?: boolean } };

const fmtNumber = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** Miolo do balão: dia em cima e, por série, traço da cor + valor + nome. */
export function D4ChartTip({
  active,
  label,
  payload,
  total = false,
  format = fmtNumber,
}: {
  active?: boolean;
  label?: string | number;
  payload?: readonly TipItem[];
  /** Séries empilhadas: soma do que já está no gráfico. */
  total?: boolean;
  format?: (v: number) => string;
}) {
  const items = (payload ?? []).filter((i) => i.value != null);
  if (!active || items.length === 0) return null;
  const partial = items.some((i) => i.payload?.incomplete);
  return (
    <div className="d4-dz-tip" role="tooltip">
      <div className="d4-dz-tip-t">
        {label}
        {partial ? " · parcial" : ""}
      </div>
      {items.map((i, n) => (
        <div key={`${i.name}-${n}`} className="d4-dz-tip-r">
          <span className="d4-dz-tip-k" style={{ background: i.color }} aria-hidden="true" />
          <strong>{format(Number(i.value))}</strong>
          <span>{i.name}</span>
        </div>
      ))}
      {total && items.length > 1 ? (
        <div className="d4-dz-tip-r">
          <span aria-hidden="true" />
          <strong>{format(items.reduce((a, i) => a + Number(i.value), 0))}</strong>
          <span>Total</span>
        </div>
      ) : null}
    </div>
  );
}

/** `<Tooltip>` do Recharts com o balão acima, na ordem das séries, e o realce discreto do dia. */
export function D4ChartTooltip({
  bars = false,
  total,
  format,
}: {
  bars?: boolean;
  total?: boolean;
  format?: (v: number) => string;
}) {
  return (
    <Tooltip
      content={<D4ChartTip total={total} format={format} />}
      itemSorter={() => 0}
      cursor={
        bars
          ? { fill: "var(--muted-foreground)", fillOpacity: 0.08 }
          : { stroke: "var(--muted-foreground)", strokeOpacity: 0.55 }
      }
      wrapperStyle={{ zIndex: 10 }}
    />
  );
}

const END_LABEL_CHARS = 15;
/** Folga para o ponto do último dia não ser cortado. */
export const D4_LINE_MARGIN = { top: 8, right: 10, bottom: 5, left: 5 };
/** Altura da área de desenho dos gráficos de linha (168 menos eixo e margens). */
export const D4_LINE_PLOT_H = 125;
/** Espaço à direita do gráfico para o nome das séries. */
export const D4_END_LABEL_MARGIN = 124;

/** Ponto só no último dia com valor; com `name`, o nome da série ao lado. */
export function d4EndDot(values: readonly (number | null | undefined)[], color: string, name?: string) {
  let last = values.length - 1;
  while (last >= 0 && values[last] == null) last -= 1;
  return function EndDot({ cx, cy, index }: { cx?: number; cy?: number; index?: number }): ReactElement {
    if (index !== last || cx == null || cy == null) return <g key={`p${index}`} />;
    return (
      <g key={`p${index}`} data-d4-end="">
        <circle cx={cx} cy={cy} r={5} fill={color} stroke="var(--d-card-bg)" strokeWidth={2} />
        {name ? (
          <text x={cx + 10} y={cy} dy="0.35em" fontSize={12} fontWeight={500} fill="var(--foreground)">
            <title>{name}</title>
            {name.length > END_LABEL_CHARS ? `${name.slice(0, END_LABEL_CHARS - 1).trimEnd()}…` : name}
          </text>
        ) : null}
      </g>
    );
  };
}

function niceStep(raw: number) {
  if (raw <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

/** Como no protótipo: nome no fim só com 2 a 4 linhas e quando nenhum nome cobre o outro. */
export function d4EndLabelsFit(lines: readonly (readonly number[])[], plotHeight: number) {
  if (lines.length < 2 || lines.length > 4) return false;
  const max = Math.max(0, ...lines.flat());
  if (max === 0) return false;
  const step = niceStep(max / 4);
  const top = Math.ceil(max / step) * step;
  const ends = lines.map((l) => ((l[l.length - 1] ?? 0) / top) * plotHeight).sort((a, b) => a - b);
  return ends.every((y, i) => i === 0 || y - ends[i - 1]! >= 16);
}
