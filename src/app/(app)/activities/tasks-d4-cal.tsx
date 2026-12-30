"use client";

/**
 * Tarefas D4, parte B — grade de horários de Dia e Semana e a janelinha do
 * evento (protótipo `d4-cal.js`: grid/column/lanes e popHtml).
 * Mantém o que a grade atual já fazia: arrastar o bloco para remarcar e
 * clicar num horário vazio para criar.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  IconAddressBook,
  IconAlarm,
  IconBriefcase,
  IconCalendar,
  IconCheck,
  IconFileDescription,
  IconMapPin,
  IconRefresh,
  IconUser,
} from "@tabler/icons-react";

import type { Activity } from "@/lib/activities-data";
import { dateKey, isTaskCompleted, taskEnd, taskMatchesSituation, taskStart } from "@/lib/tasks-data";
import { byStart, hhmm, keyOf, longDay, shortDay, typeOf, type Item } from "./tasks-d4-meta";
import { d4PortalZoom, d4LayoutRect, d4Viewport } from "@/lib/ui-variant";

/** Faixa e escala do protótipo: 7h às 21h, 52 px por hora (estica se houver tarefa fora). */
export const GRID_H0 = 7;
export const GRID_H1 = 21;
export const HPX = 52;

/** Distância do cursor ao topo do elemento em px de layout: a tela pode estar
 *  em escala (`--v2-scale`), e o cursor e o rect vêm em px da janela. */
export function layoutY(clientY: number, el: HTMLElement): number {
  const r = el.getBoundingClientRect();
  const scale = el.offsetHeight > 0 && r.height > 0 ? r.height / el.offsetHeight : 1;
  return (clientY - r.top) / scale;
}
const MIN_DUR = 20;
const WEEK_ABBR = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

type Ev = { item: Item; start: number; end: number };

function minutesOf(d: Date) {
  return d.getHours() * 60 + d.getMinutes();
}

function toEv(item: Item): Ev {
  const s = taskStart(item.task);
  const e = taskEnd(item.task);
  const start = minutesOf(s);
  // Termina noutro dia: corta na meia-noite.
  const end = dateKey(e) === dateKey(s) ? Math.max(minutesOf(e), start) : 24 * 60;
  return { item, start, end };
}

/** Eventos que se sobrepõem ficam lado a lado (protótipo `lanes`). */
export function lanes(evs: Ev[]): Map<string, { col: number; n: number }> {
  const sorted = [...evs].sort((a, b) => a.start - b.start);
  const groups: Ev[][] = [];
  let cur: Ev[] = [];
  let end = -1;
  for (const e of sorted) {
    const f = e.start + Math.max(e.end - e.start, MIN_DUR);
    if (cur.length && e.start >= end) {
      groups.push(cur);
      cur = [];
      end = -1;
    }
    cur.push(e);
    end = Math.max(end, f);
  }
  if (cur.length) groups.push(cur);
  const pos = new Map<string, { col: number; n: number }>();
  for (const g of groups) {
    const cols: number[] = [];
    for (const e of g) {
      const f = e.start + Math.max(e.end - e.start, MIN_DUR);
      let c = 0;
      while (cols[c] != null && cols[c] > e.start) c++;
      cols[c] = f;
      pos.set(e.item.activity.id, { col: c, n: 0 });
    }
    for (const e of g) pos.get(e.item.activity.id)!.n = cols.length;
  }
  return pos;
}

function who(a: Activity) {
  return a.assigneeLabel || "Sem responsável";
}

export function eventLabel({ activity: a, task }: Item, now: Date) {
  const s = taskStart(task);
  const e = taskEnd(task);
  const state = isTaskCompleted(task) ? ", concluída" : taskMatchesSituation(task, "overdue", now) ? ", atrasada" : "";
  return `${typeOf(a).label}: ${a.title}, ${hhmm(s)} até ${hhmm(e)}, ${who(a)}${state}`;
}

export function TimeGridD4({
  days,
  items,
  now,
  wide = false,
  onOpen,
  onOpenDay,
  onCreateAt,
  onReschedule,
}: {
  days: Date[];
  items: Item[];
  now: Date;
  /** Dia: bloco alto mostra responsável e local. */
  wide?: boolean;
  onOpen: (a: Activity, anchor: HTMLElement) => void;
  onOpenDay?: (d: Date) => void;
  onCreateAt: (d: Date) => void;
  onReschedule: (a: Activity, next: Date) => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; offset: number } | null>(null);
  const keys = days.map(dateKey);
  const byDay = new Map<string, Ev[]>(keys.map((k) => [k, []]));
  for (const it of items) byDay.get(keyOf(it.task))?.push(toEv(it));
  const all = [...byDay.values()].flat();
  const h0 = Math.min(GRID_H0, ...all.map((e) => Math.floor(e.start / 60)));
  const h1 = Math.min(24, Math.max(GRID_H1, ...all.map((e) => Math.ceil(e.end / 60))));
  const today = dateKey(now);
  const nowMin = minutesOf(now);
  const byId = new Map(items.map((i) => [i.activity.id, i.activity]));
  const rangeKey = keys.join(",");
  const firstStart = all.length ? Math.min(...all.map((e) => e.start)) : null;

  // Ao abrir o período, a grade rola até o primeiro compromisso (no máximo até 8h).
  useEffect(() => {
    const b = bodyRef.current;
    if (!b) return;
    const top = firstStart == null ? 0 : ((firstStart - h0 * 60) / 60) * HPX - 12;
    b.scrollTop = Math.max(0, Math.min(top, (8 - h0) * HPX));
    // Só quando muda o período (não a cada nova tarefa).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeKey]);

  function minuteAt(e: { clientY: number }, col: HTMLElement, offset: number, step: number) {
    const y = layoutY(e.clientY, col) - offset;
    const m = h0 * 60 + Math.round(((y / HPX) * 60) / step) * step;
    return Math.max(0, Math.min(24 * 60 - step, m));
  }
  function at(day: Date, m: number) {
    const d = new Date(day);
    d.setHours(Math.floor(m / 60), m % 60, 0, 0);
    return d;
  }
  function onColClick(e: MouseEvent<HTMLUListElement>, day: Date) {
    // Só o vazio da coluna cria; pelo teclado, "Nova tarefa".
    if (e.target !== e.currentTarget) return;
    const y = layoutY(e.clientY, e.currentTarget);
    const m = h0 * 60 + Math.floor(((y / HPX) * 60) / 30) * 30;
    onCreateAt(at(day, m));
  }
  function onDrop(e: DragEvent<HTMLUListElement>, day: Date) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    e.preventDefault();
    const a = byId.get(d.id);
    if (!a) return;
    const next = at(day, minuteAt(e, e.currentTarget, d.offset, 15));
    if (next.getTime() !== new Date(a.start).getTime()) onReschedule(a, next);
  }

  const gridCols = { "--d4-days": String(days.length), "--d4-hpx": `${HPX}px` } as CSSProperties;
  const regionLabel = days.length > 1 ? "Horários de toda a semana" : `Horários de ${shortDay(days[0]).toLowerCase()}`;

  return (
    <div className="d4-cal-tg" style={gridCols}>
      {days.length > 1 ? (
        <div className="d4-cal-wh">
          <span />
          {days.map((d, i) => {
            const k = keys[i];
            const n = byDay.get(k)?.length ?? 0;
            return (
              <button
                key={k}
                type="button"
                className="d4-cal-dh"
                aria-current={k === today ? "date" : undefined}
                aria-label={`${shortDay(d)}: ${n} ${n === 1 ? "tarefa" : "tarefas"}. Abrir dia`}
                onClick={() => onOpenDay?.(d)}
              >
                <span className="d4-cal-dh-w">{WEEK_ABBR[d.getDay()]}</span>
                <span className="d4-cal-dh-n">{d.getDate()}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      <div ref={bodyRef} className="d4-cal-tg-body" tabIndex={0} role="region" aria-label={regionLabel}>
        <div className="d4-cal-tg-in" style={{ height: (h1 - h0) * HPX }}>
          <div className="d4-cal-gut" aria-hidden>
            {Array.from({ length: h1 - h0 }, (_, i) => (
              <span key={i} style={{ top: i * HPX }}>
                {String(h0 + i).padStart(2, "0")}:00
              </span>
            ))}
          </div>
          {days.map((day, i) => {
            const k = keys[i];
            const evs = (byDay.get(k) ?? []).sort((a, b) => byStart(a.item, b.item));
            const pos = lanes(evs);
            const showNow = k === today && nowMin >= h0 * 60 && nowMin <= h1 * 60;
            return (
              <ul
                key={k}
                className="d4-cal-col"
                data-today={k === today || undefined}
                aria-label={shortDay(day)}
                onClick={(e) => onColClick(e, day)}
                onDragOver={(e) => {
                  if (drag.current) e.preventDefault();
                }}
                onDrop={(e) => onDrop(e, day)}
              >
                {evs.map((ev) => {
                  const { activity: a, task } = ev.item;
                  const p = pos.get(a.id) ?? { col: 0, n: 1 };
                  const top = Math.max(0, ((ev.start - h0 * 60) / 60) * HPX);
                  const ht = Math.max(((ev.end - ev.start) / 60) * HPX - 2, 22);
                  const done = isTaskCompleted(task);
                  const late = taskMatchesSituation(task, "overdue", now);
                  const ty = typeOf(a);
                  return (
                    <li
                      key={a.id}
                      className="d4-cal-slot"
                      style={{
                        top,
                        height: ht,
                        left: `calc(${((p.col / p.n) * 100).toFixed(3)}% + 2px)`,
                        width: `calc(${(100 / p.n).toFixed(3)}% - 4px)`,
                      }}
                    >
                      <button
                        type="button"
                        className="d4-cal-ev d4-cal-ev-blk"
                        data-tc={a.kind}
                        data-done={done || undefined}
                        data-late={late || undefined}
                        data-short={ht < 40 || undefined}
                        draggable
                        aria-haspopup="dialog"
                        aria-label={eventLabel(ev.item, now)}
                        onDragStart={(e) => {
                          drag.current = { id: a.id, offset: layoutY(e.clientY, e.currentTarget) };
                          e.dataTransfer.setData("text/plain", a.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          drag.current = null;
                        }}
                        onClick={(e) => onOpen(a, e.currentTarget)}
                      >
                        <span className="d4-cal-ev-in">
                        <span className="d4-cal-ev-top">
                          <ty.icon aria-hidden />
                          <span className="d4-cal-ev-n">{hhmm(taskStart(task))}</span>
                          {late ? <IconAlarm aria-hidden className="d4-cal-ev-late" /> : null}
                        </span>
                        <span className="d4-cal-ev-t">{a.title}</span>
                        {wide && ht > 64 ? (
                          <span className="d4-cal-ev-m">
                            {who(a)}
                            {a.location ? ` · ${a.location}` : ""}
                          </span>
                        ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {showNow ? (
                  <li className="d4-cal-now" style={{ top: ((nowMin - h0 * 60) / 60) * HPX }} aria-hidden />
                ) : null}
              </ul>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Janelinha do evento (protótipo `.cal-pop`): resumo, Concluir/Reabrir, Abrir negócio e Detalhes. */
export function EventPop({
  item,
  anchor,
  now,
  pending,
  onClose,
  onToggleDone,
  onDetails,
}: {
  item: Item;
  anchor: HTMLElement;
  now: Date;
  pending?: boolean;
  onClose: (restoreFocus: boolean) => void;
  onToggleDone: (a: Activity, done: boolean) => void;
  onDetails: (a: Activity) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const { activity: a, task } = item;
  const done = isTaskCompleted(task);
  const late = taskMatchesSituation(task, "overdue", now);
  const ty = typeOf(a);
  const s = taskStart(task);
  const e = taskEnd(task);
  const mins = Math.max(0, Math.round((e.getTime() - s.getTime()) / 60000));
  const titleId = `d4-tk-pop-${a.id}`;

  // Abaixo do item (ou acima, se não couber), dentro da tela — como o openPop do protótipo.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = d4LayoutRect(anchor);
    const vp = d4Viewport();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = Math.max(8, Math.min(r.left, vp.width - w - 8));
    let top = r.bottom + 6;
    if (top + h > vp.height - 8) top = Math.max(8, r.top - h - 6);
    setPos({ left, top });
  }, [anchor]);

  // Foco na primeira ação ao abrir.
  useEffect(() => {
    if (pos) ref.current?.querySelector<HTMLElement>("button, a")?.focus();
  }, [pos]);

  useEffect(() => {
    function onDown(ev: globalThis.MouseEvent) {
      const t = ev.target as Node;
      if (ref.current?.contains(t) || anchor.contains(t)) return;
      onClose(false);
    }
    function onKey(ev: KeyboardEvent) {
      if (ev.key !== "Escape" || ev.defaultPrevented) return;
      ev.preventDefault();
      onClose(true);
    }
    function onResize() {
      onClose(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [anchor, onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={ref}
      className="d4-menu d4-tk-pop"
      role="dialog"
      aria-labelledby={titleId}
      style={{
        ...d4PortalZoom(),
        position: "fixed",
        left: pos?.left ?? 0,
        top: pos?.top ?? 0,
        visibility: pos ? "visible" : "hidden",
        zIndex: "var(--z-popover)",
      }}
    >
      <div className="d4-tk-pop-h">
        <span className="d4-tk-pop-tile" data-tc={a.kind}>
          <ty.icon aria-hidden />
        </span>
        <div>
          <p className="d4-tk-pop-k">
            {ty.label}
            {late ? (
              <>
                {" · "}
                <span className="d4-tk-late">Atrasada</span>
              </>
            ) : done ? (
              " · Concluída"
            ) : null}
          </p>
          <h2 className="d4-tk-pop-t" id={titleId}>
            {a.title}
          </h2>
        </div>
      </div>
      <ul className="d4-tk-pop-l">
        <li>
          <IconCalendar aria-hidden />
          <span>
            {longDay(s)} · {hhmm(s)}–{hhmm(e)} ({mins} min)
          </span>
        </li>
        <li>
          <IconUser aria-hidden />
          <span>{who(a)}</span>
        </li>
        {a.contactName ? (
          <li>
            <IconAddressBook aria-hidden />
            <span>{a.contactName}</span>
          </li>
        ) : null}
        {a.location ? (
          <li>
            <IconMapPin aria-hidden />
            <span>{a.location}</span>
          </li>
        ) : null}
      </ul>
      <div className="d4-tk-pop-a">
        <button
          type="button"
          className="d4-btn"
          data-variant={done ? undefined : "primary"}
          aria-disabled={pending || undefined}
          onClick={() => {
            if (pending) return;
            onToggleDone(a, !done);
            onClose(true);
          }}
        >
          {done ? <IconRefresh aria-hidden /> : <IconCheck aria-hidden />}
          {done ? "Reabrir" : "Concluir"}
        </button>
        {a.dealId ? (
          <Link className="d4-btn" data-variant="ghost" href={`/pipeline/${a.dealId}`}>
            <IconBriefcase aria-hidden />
            Abrir negócio
          </Link>
        ) : null}
        <button
          type="button"
          className="d4-btn"
          data-variant="ghost"
          aria-haspopup="dialog"
          onClick={() => {
            onClose(false);
            onDetails(a);
          }}
        >
          <IconFileDescription aria-hidden />
          Detalhes
        </button>
      </div>
    </div>,
    document.body,
  );
}
