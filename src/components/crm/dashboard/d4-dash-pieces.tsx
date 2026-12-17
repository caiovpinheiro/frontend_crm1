"use client";

/**
 * Peças do Dashboard na nova interface (protótipo d4-dash.js): alternância
 * gráfico/tabela da moldura (`card()` › `.dz-tt`), tabela (`table()`),
 * barras horizontais (`hbars()`) e o resumo em quadros (`.dz-stats`).
 * Só a nova interface usa; a atual segue com as peças de sempre.
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { IconChartBar, IconTable } from "@tabler/icons-react";

/** Estado da alternância gráfico/tabela de um card (não é salvo). */
export function useD4TableView() {
  return useState(false);
}

export function D4TableToggle({
  on,
  onToggle,
  title,
}: {
  on: boolean;
  onToggle: () => void;
  title: string;
}) {
  const Icon = on ? IconChartBar : IconTable;
  return (
    <button
      type="button"
      className="d4-btn d4-dz-tt"
      data-variant="ghost"
      aria-pressed={on}
      aria-label={`${on ? "Ver gráfico de" : "Ver tabela de"} ${title}`}
      onClick={onToggle}
    >
      <Icon aria-hidden="true" />
      <span>{on ? "Gráfico" : "Tabela"}</span>
    </button>
  );
}

export type D4DashColumn = { label: ReactNode; num?: boolean };

/** Tabela do card: 1ª coluna é o cabeçalho da linha; números à direita. */
export function D4DashTable({
  label,
  columns,
  rows,
}: {
  label: string;
  columns: D4DashColumn[];
  rows: { key: string; cells: ReactNode[]; muted?: boolean }[];
}) {
  return (
    <div className="d4-stbl-wrap d4-dz-tw">
      <table className="d4-stbl d4-dz-tbl" aria-label={label}>
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th key={i} scope="col" data-d4-align={col.num ? "right" : undefined}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="d4-dz-tbl-empty">
                Não há dados no período
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.key} data-d4-off={row.muted ? "" : undefined}>
                {row.cells.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={i} data-d4-align={columns[i]?.num ? "right" : undefined}>
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export type D4HBarRow = {
  id: string;
  label: string;
  /** Antes do nome (ex.: avatar). */
  pre?: ReactNode;
  /** Depois do nome (ex.: alerta). */
  flag?: ReactNode;
  /** 0–100. */
  pct: number;
  text: ReactNode;
  detail?: ReactNode;
  /** Barra clara (ex.: abaixo da média). */
  soft?: boolean;
  title?: string;
};

export function D4HBars({
  label,
  rows,
  average,
  thick = false,
}: {
  label: string;
  rows: D4HBarRow[];
  average?: { pct: number; label: string } | null;
  thick?: boolean;
}) {
  return (
    <div
      className="d4-dz-hb"
      role="list"
      aria-label={label}
      data-avg={average ? "" : undefined}
      data-thick={thick ? "" : undefined}
    >
      {rows.map((row) => (
        <div key={row.id} className="d4-dz-hb-row" role="listitem" title={row.title}>
          <span className="d4-dz-hb-l">
            {row.pre}
            <span className="d4-dz-hb-n">{row.label}</span>
            {row.flag}
          </span>
          <span className="d4-dz-hb-v">
            {row.text}
            {row.detail ? <span className="d4-dz-hb-d"> {row.detail}</span> : null}
          </span>
          <span className="d4-dz-hb-track" aria-hidden="true">
            <span
              className="d4-dz-hb-bar"
              data-soft={row.soft ? "" : undefined}
              style={{ width: `${Math.max(0, Math.min(100, row.pct)).toFixed(2)}%` }}
            />
          </span>
        </div>
      ))}
      {average ? (
        <span
          className="d4-dz-hb-avg"
          aria-hidden="true"
          data-end={average.pct > 70 ? "" : undefined}
          style={{ "--d4-dz-x": `${Math.max(0, Math.min(100, average.pct)).toFixed(2)}%` } as CSSProperties}
        >
          <span>{average.label}</span>
        </span>
      ) : null}
    </div>
  );
}

export function D4DashStats({
  label,
  items,
}: {
  label: string;
  items: { label: string; value: ReactNode; hint?: ReactNode }[];
}) {
  return (
    <dl className="d4-dz-stats" aria-label={label}>
      {items.map((item) => (
        <div key={item.label}>
          <dt className="d4-dz-stat-l">{item.label}</dt>
          <dd>
            <strong>{item.value}</strong>
            {item.hint ? <span className="d4-meta">{item.hint}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Legenda (quadradinho + rótulo), como `legend()` do protótipo. */
export function D4DashLegend({ items }: { items: { label: string; soft?: boolean }[] }) {
  return (
    <ul className="d4-dz-legend">
      {items.map((item) => (
        <li key={item.label}>
          <span className="d4-dz-legend-sw" data-soft={item.soft ? "" : undefined} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
