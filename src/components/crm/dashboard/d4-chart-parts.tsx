"use client";

/**
 * Balão dos gráficos do Dashboard na nova interface (protótipo
 * d4-dash.js `tip()`/`showTip()`). A interface atual não usa.
 */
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
