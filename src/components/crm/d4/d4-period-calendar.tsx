"use client";

import * as React from "react";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";

import {
  D4_WEEKDAY_INITIALS,
  D4_WEEKDAY_NAMES,
  addMonths,
  firstOfMonth,
  formatLong,
  inBounds,
  lastOfMonth,
  monthGrid,
  monthOf,
  monthTitle,
  moveFocus,
  parseIso,
} from "./d4-period-presets";

export interface D4PeriodCalendarProps {
  /** Dia que abre o foco e define o mês mostrado (aaaa-mm-dd). */
  initialDay: string;
  /** Intervalo gravado. Um lado vazio = intervalo aberto desse lado. */
  from: string;
  to: string;
  /** 1º clique já dado: o intervalo em andamento (a prévia sai dele). */
  anchor: string | null;
  today: string;
  min?: string;
  max?: string;
  onPick: (iso: string) => void;
}

/**
 * Um mês de calendário para escolher intervalo. Grade ARIA: setas andam por dia
 * e semana, PageUp/PageDown trocam de mês, Home/End vão ao começo e ao fim da
 * semana, Enter escolhe. Controlada por `from`/`to`/`anchor`; só o dia em foco e
 * a prévia ficam aqui.
 */
export function D4PeriodCalendar({ initialDay, from, to, anchor, today, min, max, onPick }: D4PeriodCalendarProps) {
  const titleId = React.useId();
  const gridRef = React.useRef<HTMLTableElement>(null);
  const wantFocus = React.useRef(false);
  const [cursor, setCursor] = React.useState(() => clampDay(initialDay, min, max));
  const [hover, setHover] = React.useState<string | null>(null);
  const { y, m } = monthOf(cursor);
  const weeks = React.useMemo(() => monthGrid(y, m), [y, m]);

  React.useLayoutEffect(() => {
    if (!wantFocus.current) return;
    wantFocus.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-iso="${cursor}"]`)?.focus({ preventScroll: true });
  }, [cursor]);

  const goMonth = (n: number) => {
    setCursor((c) => clampDay(addMonths(c, n), min, max));
  };
  const canPrev = !min || firstOfMonth(y, m) > min;
  const canNext = !max || lastOfMonth(y, m) < max;

  // Faixa: a prévia (início + dia sob o mouse/foco) ou o intervalo gravado.
  const preview = anchor && hover && inBounds(hover, min, max) ? hover : null;
  let lo = from;
  let hi = to;
  if (anchor) {
    lo = preview && preview < anchor ? preview : anchor;
    hi = preview && preview > anchor ? preview : anchor;
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTableElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const next = moveFocus(cursor, e.key, min, max);
    if (!next) return;
    e.preventDefault();
    wantFocus.current = true;
    setCursor(next);
    if (anchor) setHover(next);
  };

  return (
    <div className="d4-per-cal" data-d4-part="period-calendar">
      <div className="d4-per-cal-head">
        <button
          type="button"
          className="d4-btn d4-per-nav"
          data-variant="icon"
          aria-label="Mês anterior"
          disabled={!canPrev}
          onClick={() => goMonth(-1)}
        >
          <IconChevronLeft aria-hidden="true" />
        </button>
        <span id={titleId} className="d4-per-cal-title" aria-live="polite">
          {monthTitle(y, m)}
        </span>
        <button
          type="button"
          className="d4-btn d4-per-nav"
          data-variant="icon"
          aria-label="Próximo mês"
          disabled={!canNext}
          onClick={() => goMonth(1)}
        >
          <IconChevronRight aria-hidden="true" />
        </button>
      </div>
      <table
        ref={gridRef}
        role="grid"
        aria-labelledby={titleId}
        className="d4-per-grid"
        onKeyDown={onKeyDown}
        onPointerLeave={() => setHover(null)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover(null);
        }}
      >
        <thead>
          <tr>
            {D4_WEEKDAY_INITIALS.map((letter, i) => (
              <th key={i} scope="col" abbr={D4_WEEKDAY_NAMES[i]} className="d4-per-wd">
                <span aria-hidden="true">{letter}</span>
                <span className="d4-sr">{D4_WEEKDAY_NAMES[i]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, wi) => (
            <tr key={wi}>
              {week.map((iso, di) => {
                if (!iso) return <td key={di} className="d4-per-blank" aria-hidden="true" />;
                const enabled = inBounds(iso, min, max);
                const isStart = Boolean(lo) && iso === lo;
                const isEnd = Boolean(hi) && iso === hi;
                const inside = Boolean(lo) && Boolean(hi) && iso > lo && iso < hi;
                const selected = isStart || isEnd || inside;
                const edge = isStart && isEnd ? "single" : isStart ? "start" : isEnd ? "end" : undefined;
                const flags = [
                  iso === today && "hoje",
                  isStart && (anchor ? "primeiro dia" : "início do período"),
                  isEnd && !(isStart && isEnd) && !anchor && "fim do período",
                  !enabled && "indisponível",
                ].filter(Boolean);
                const label = flags.length ? `${formatLong(iso)}, ${flags.join(", ")}` : formatLong(iso);
                return (
                  <td
                    key={iso}
                    role="gridcell"
                    aria-selected={enabled ? selected : undefined}
                    className="d4-per-cell"
                    data-band={selected ? "true" : undefined}
                    data-edge={edge}
                    data-preview={selected && anchor ? "true" : undefined}
                    data-cap={selected ? capOf(iso) : undefined}
                    data-col={di}
                  >
                    <button
                      type="button"
                      className="d4-per-day"
                      data-iso={iso}
                      data-today={iso === today ? "true" : undefined}
                      data-selected={selected ? "true" : undefined}
                      data-edge={edge}
                      data-anchor={iso === anchor ? "true" : undefined}
                      tabIndex={iso === cursor ? 0 : -1}
                      disabled={!enabled}
                      aria-label={label}
                      aria-current={iso === today ? "date" : undefined}
                      onClick={() => {
                        setCursor(iso);
                        onPick(iso);
                      }}
                      onPointerEnter={() => setHover(iso)}
                      onFocus={() => {
                        setCursor(iso);
                        if (anchor) setHover(iso);
                      }}
                    >
                      {parseIso(iso)!.d}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function clampDay(iso: string, min?: string, max?: string): string {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
}

/** Pontas da faixa que acabam no 1º/último dia do mês: o CSS arredonda a faixa ali. */
function capOf(iso: string): string | undefined {
  const p = parseIso(iso)!;
  const first = p.d === 1;
  const last = iso === lastOfMonth(p.y, p.m);
  if (first && last) return "both";
  if (first) return "start";
  if (last) return "end";
  return undefined;
}
