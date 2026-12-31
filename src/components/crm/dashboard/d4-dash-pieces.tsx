"use client";

/**
 * Peças do Dashboard na nova interface (protótipo d4-dash.js): alternância
 * gráfico/tabela da moldura (`card()` › `.dz-tt`), tabela (`table()`),
 * barras horizontais (`hbars()`) e o resumo em quadros (`.dz-stats`).
 * Só a nova interface usa; a atual segue com as peças de sempre.
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  IconChartBar,
  IconHelpCircle,
  IconInfoCircle,
  IconTable,
} from "@tabler/icons-react";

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

export type D4DashColumn = {
  label: ReactNode;
  /** Nome da coluna em texto, quando `label` não é só texto (rótulo do cartão no celular). */
  name?: string;
  num?: boolean;
  /** Texto longo: no celular vai por último no cartão. */
  long?: boolean;
  /** Coluna ordenável: sentido atual (ou null) e o clique. */
  sort?: { dir: "asc" | "desc" | null; onSort: () => void };
};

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
    <div className="d4-stbl-wrap d4-dz-tw" tabIndex={0} role="group" aria-label={label}>
      <table className="d4-stbl d4-dz-tbl" aria-label={label}>
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th
                key={i}
                scope="col"
                data-d4-align={col.num ? "right" : undefined}
                aria-sort={
                  col.sort?.dir === "asc" ? "ascending" : col.sort?.dir === "desc" ? "descending" : undefined
                }
              >
                {col.sort ? (
                  <button type="button" className="d4-dz-th" onClick={col.sort.onSort}>
                    {col.label}
                  </button>
                ) : (
                  col.label
                )}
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
                    <td
                      key={i}
                      data-label={columns[i]?.name ?? (typeof columns[i]?.label === "string" ? (columns[i].label as string) : undefined)}
                      className={columns[i]?.long ? "d4-stbl-long" : undefined}
                      data-d4-align={columns[i]?.num ? "right" : undefined}
                    >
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
  /** Cor da barra (ex.: do departamento); padrão = primária. */
  color?: string;
  /** Barra em partes (protótipo `segs`), no lugar de `pct`: cheia + clara. */
  segs?: { pct: number; soft?: boolean }[];
  /** Linha de apoio embaixo da barra (protótipo `sub`). */
  sub?: ReactNode;
  title?: string;
};

/** Cor cheia ou clara (42% sobre o card), como `data-soft` com a primária. */
function d4Fill(color: string, soft?: boolean) {
  return soft ? `color-mix(in oklab, ${color} 42%, var(--d-card-bg))` : color;
}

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
            {(row.segs ?? [{ pct: row.pct, soft: row.soft }]).map((seg, i) => (
              <span
                key={i}
                className="d4-dz-hb-bar"
                data-soft={seg.soft ? "" : undefined}
                style={{
                  width: `${Math.max(0, Math.min(100, seg.pct)).toFixed(2)}%`,
                  ...(row.color ? { background: d4Fill(row.color, seg.soft) } : null),
                }}
              />
            ))}
          </span>
          {row.sub ? <span className="d4-dz-hb-sub">{row.sub}</span> : null}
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
  cols,
}: {
  label: string;
  items: { label: string; value: ReactNode; hint?: ReactNode }[];
  /** Colunas no desktop (padrão 3). */
  cols?: 4;
}) {
  return (
    <dl className="d4-dz-stats" aria-label={label} data-cols={cols}>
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
export function D4DashLegend({
  items,
  line = false,
}: {
  /** Gráfico de linhas: a amostra é um traço, não um quadradinho. */
  line?: boolean;
  items: { label: string; soft?: boolean; color?: string }[];
}) {
  return (
    <ul className="d4-dz-legend">
      {items.map((item) => (
        <li key={item.label}>
          <span
            className="d4-dz-legend-sw"
            data-soft={item.soft ? "" : undefined}
            data-line={line ? "" : undefined}
            style={item.color ? { background: d4Fill(item.color, item.soft) } : undefined}
            aria-hidden="true"
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** (?) com a explicação no `title` e para leitor de tela (mesmo do `PainelCard`). */
export function D4DashHelp({ text }: { text: string }) {
  return (
    <span className="d4-dz-help" title={text}>
      <IconHelpCircle aria-hidden="true" />
      <span className="d4-sr">{text}</span>
    </span>
  );
}

/**
 * Seção sem moldura (protótipo `dz-card-flat`: "Agora", "Volume", "Tempo de
 * resposta"): título de seção, subtítulo e o conteúdo — como "Indicadores".
 */
export function D4DashSection({
  id,
  title,
  subtitle,
  info,
  children,
}: {
  id: string;
  title: string;
  subtitle?: ReactNode;
  info?: string;
  children: ReactNode;
}) {
  const titleId = `d4-dz-sec-${id}`;
  return (
    <section className="d4-dz-kpis" aria-labelledby={titleId}>
      <div className="d4-dz-kpis-head">
        <h2 className="d4-dz-kpis-title" id={titleId}>
          {title}
          {info ? <D4DashHelp text={info} /> : null}
        </h2>
        {subtitle ? <p className="d4-meta">{subtitle}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Nota de rodapé do card (protótipo `note()`): ícone (i) e texto. */
export function D4DashNote({ children, ...rest }: { children: ReactNode } & Record<`data-${string}`, string>) {
  return (
    <p className="d4-dz-note" {...rest}>
      <IconInfoCircle aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
