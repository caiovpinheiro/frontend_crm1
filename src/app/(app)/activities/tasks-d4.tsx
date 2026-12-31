"use client";

/**
 * Tarefas na nova interface (D4) — protótipo `vTasks` (d4.html) + `d4-cal.js`.
 * Parte A: cabeçalho, chips de tipo com o progresso do dia, troca de visão
 * (Lista, Dia, Semana, Mês), Filtros (busca, situação, período e escopo, que a
 * tela atual já tinha) e a visão Lista em blocos (Atrasadas, Manhã, Tarde,
 * Amanhã) com concluir na linha. Parte B (`tasks-d4-cal.tsx`): grade de
 * horários de Dia/Semana, Agenda do dia e a janelinha do evento.
 */
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4FilterCard, D4FilterPanel, D4FilterPill } from "@/components/crm/d4/d4-filter-panel";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  IconAdjustmentsHorizontal,
  IconAlarm,
  IconBrandWhatsapp,
  IconCalendar,
  IconCalendarEvent,
  IconCalendarTime,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconCircleCheck,
  IconFlag,
  IconLayoutColumns,
  IconLayoutGrid,
  IconLayoutList,
  IconListCheck,
  IconListDetails,
  IconMail,
  IconPhone,
  IconPlus,
  IconSearch,
  IconSun,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { useMediaQuery } from "@/hooks/use-media-query";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { D4Avatar, D4Badge, D4Period, D4State } from "@/components/crm/d4";
import {
  SCOPE_FILTERS,
  dateAtHour,
  SITUATION_OPTIONS,
  useNow,
  type ActivityScopeFilter,
} from "@/components/crm/tasks-view";
import type { Activity, ActivityKind } from "@/lib/activities-data";
import {
  dateKey,
  isTaskCompleted,
  monthPeriodTitle,
  taskStart,
  taskInIsoRange,
  taskMatchesQuery,
  taskMatchesSituation,
  tasksForDay,
  tasksForMonth,
  tasksForWeek,
  weekDays,
  type Task,
  type TaskSituationFilter,
} from "@/lib/tasks-data";
import { activityToTask } from "@/features/directory-v2/activity-adapter";
import {
  TYPE_ONE,
  addDays,
  byStart,
  cap,
  hhmm,
  keyOf,
  longDay,
  plural,
  shortDay,
  type Item,
} from "./tasks-d4-meta";
import { EventPop, TimeGridD4 } from "./tasks-d4-cal";

type OpenFn = (a: Activity, anchor: HTMLElement) => void;

export type TasksD4View = "lista" | "dia" | "semana" | "mes";
/** "whatsapp" existe no protótipo; o CRM ainda não tem esse tipo de tarefa (ponto de backend): o chip filtra e dá vazio. */
type TypeFilter = "all" | ActivityKind | "whatsapp";

const VIEW_KEY = "crm-d4-tarefas-vista";

/** Ordem e ícones do protótipo. */
const TYPES: { id: TypeFilter; label: string; icon: TablerIcon }[] = [
  { id: "all", label: "Todas", icon: IconListDetails },
  { id: "ligacao", label: "Ligações", icon: IconPhone },
  { id: "reuniao", label: "Reuniões", icon: IconCalendarEvent },
  { id: "email", label: "E-mails", icon: IconMail },
  { id: "tarefa", label: "Tarefas", icon: IconListCheck },
  { id: "whatsapp", label: "WhatsApp", icon: IconBrandWhatsapp },
  { id: "evento", label: "Eventos", icon: IconFlag },
];

const VIEWS: { id: TasksD4View; label: string; icon: TablerIcon }[] = [
  { id: "lista", label: "Lista", icon: IconLayoutList },
  { id: "dia", label: "Dia", icon: IconCalendarTime },
  { id: "semana", label: "Semana", icon: IconLayoutColumns },
  { id: "mes", label: "Mês", icon: IconLayoutGrid },
];

type Bucket = "late" | "morning" | "afternoon" | "tomorrow";
const BUCKETS: { id: Bucket; label: string; icon: TablerIcon; danger?: boolean }[] = [
  { id: "late", label: "Atrasadas", icon: IconAlarm, danger: true },
  { id: "morning", label: "Manhã", icon: IconSun },
  { id: "afternoon", label: "Tarde", icon: IconClock },
  { id: "tomorrow", label: "Amanhã", icon: IconCalendar },
];


/** Bloco da Lista; `null` = fora da Lista (outros dias ou concluída antes de hoje). */
export function bucketOf(task: Task, now: Date): Bucket | null {
  if (taskMatchesSituation(task, "overdue", now)) return "late";
  const key = keyOf(task);
  if (key === dateKey(addDays(now, 1))) return "tomorrow";
  if (key !== dateKey(now)) return null;
  return taskStart(task).getHours() < 12 ? "morning" : "afternoon";
}

function readView(): TasksD4View {
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    if (v === "lista" || v === "dia" || v === "semana" || v === "mes") return v;
  } catch {
    /* sem localStorage: fica a Lista */
  }
  return "lista";
}

export function TasksD4({
  activities,
  loading,
  error,
  scope,
  onScopeChange,
  onOpen,
  onCreate,
  onCreateAt,
  onReschedule,
  onToggleDone,
  pendingId,
}: {
  activities: Activity[];
  loading: boolean;
  error: string | null;
  scope: ActivityScopeFilter;
  onScopeChange: (s: ActivityScopeFilter) => void;
  onOpen: (a: Activity) => void;
  onCreate: () => void;
  onCreateAt: (d: Date) => void;
  onReschedule: (a: Activity, next: Date) => void;
  onToggleDone: (a: Activity, done: boolean) => void;
  pendingId?: string | null;
}) {
  const now = useNow();
  // O corte do CSS do cabeçalho: até aqui tipos, visões e filtros ficam nas linhas de baixo.
  const phone = useMediaQuery("(max-width: 760px)");
  const [view, setViewState] = useState<TasksD4View>("lista");
  const [cursor, setCursor] = useState(() => new Date());
  const [type, setType] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [situation, setSituation] = useState<TaskSituationFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Visão salva (como o protótipo): lida depois de montar para não divergir do SSR.
  useEffect(() => {
    const saved = readView();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência local lida uma vez
    if (saved !== "lista") setViewState(saved);
  }, []);
  function setView(v: TasksD4View) {
    setViewState(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignora */
    }
  }

  const items: Item[] = useMemo(
    () => activities.filter((a) => Boolean(a.start)).map((a) => ({ activity: a, task: activityToTask(a) })),
    [activities],
  );

  // Filtros da barra (busca, situação, período) valem para todas as visões; o tipo vem dos chips.
  const filtered = useMemo(
    () =>
      items.filter(
        ({ task }) =>
          (type === "all" || task.type === type) &&
          taskMatchesQuery(task, search) &&
          taskInIsoRange(task, from, to) &&
          taskMatchesSituation(task, situation, now),
      ),
    [items, type, search, from, to, situation, now],
  );

  // Progresso do dia: todas as tarefas de hoje, sem os filtros (como o protótipo).
  const today = dateKey(now);
  const todays = items.filter(({ task }) => keyOf(task) === today);
  const doneToday = todays.filter(({ task }) => isTaskCompleted(task)).length;
  const pendingToday = todays.length - doneToday;

  const activeFilters =
    (search.trim() ? 1 : 0) + (situation !== "all" ? 1 : 0) + (from || to ? 1 : 0) + (scope !== "all" ? 1 : 0);

  function clearFilters() {
    setSearch("");
    setSituation("all");
    setFrom("");
    setTo("");
    onScopeChange("all");
  }

  // Janelinha do evento (decisão 3a): todo clique numa tarefa abre o resumo; "Detalhes" abre o diálogo completo.
  const [pop, setPop] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const popRef = useRef(pop);
  const openPop: OpenFn = (a, anchor) => {
    popRef.current = { id: a.id, anchor };
    setPop(popRef.current);
  };
  const closePop = useCallback((restoreFocus: boolean) => {
    const p = popRef.current;
    popRef.current = null;
    setPop(null);
    if (restoreFocus && p?.anchor.isConnected) p.anchor.focus();
  }, []);
  const popItem = pop ? items.find((i) => i.activity.id === pop.id) : undefined;

  let body: ReactNode;
  if (error) {
    body = (
      <section className="d4-scard">
        <D4State kind="error" icon={IconAlarm} title="Não foi possível carregar as tarefas" text={error} />
      </section>
    );
  } else if (loading) {
    body = (
      <section className="d4-scard">
        <D4State kind="loading" icon={IconListCheck} title="Carregando tarefas…" />
      </section>
    );
  } else if (view === "lista") {
    body = (
      <Planner
        items={filtered}
        now={now}
        type={type}
        filtered={activeFilters > 0}
        onClearType={() => setType("all")}
        onOpen={openPop}
        onToggleDone={onToggleDone}
        pendingId={pendingId}
      />
    );
  } else {
    body = (
      <CalendarBody
        view={view}
        cursor={cursor}
        items={filtered}
        now={now}
        onSelectDate={setCursor}
        onOpenDay={(d) => {
          setCursor(d);
          setView("dia");
        }}
        onOpen={openPop}
        onCreateAt={onCreateAt}
        onReschedule={onReschedule}
        onToggleDone={onToggleDone}
        pendingId={pendingId}
      />
    );
  }

  const dayText = longDay(now);
  const views = (
    <div className="d4-seg d4-tk-views" role="group" aria-label="Visualização">
      {VIEWS.map((v) => (
        <button key={v.id} type="button" className="d4-seg-item" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
          <v.icon aria-hidden />
          <span data-l={v.label}>{v.label}</span>
        </button>
      ))}
    </div>
  );
  // No computador a busca fica no cabeçalho; no celular, dentro do painel de filtros.
  const filters = (
    <FiltersButton
      count={activeFilters - (!phone && search.trim() ? 1 : 0)}
      search={search}
      onSearch={phone ? setSearch : undefined}
      situation={situation}
      onSituation={setSituation}
      from={from}
      to={to}
      onRange={(f, t) => {
        setFrom(f);
        setTo(t);
      }}
      scope={scope}
      onScope={onScopeChange}
      onClear={clearFilters}
    />
  );

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-tk-tasks min-w-0 overflow-auto" data-view={view} aria-busy={loading}>
        <D4PageHeader
          as="header"
          title="Tarefas"
          hint={dayText}
          standard={{
            narrowSplit: true, // protótipo: d4.html:2197
            phoneGap: 8,
            phoneSubtitle: `${dayText} · ${plural(pendingToday, "pendente hoje", "pendentes hoje")}`,
            summary:
              loading || error
                ? undefined
                : {
                    items: [
                      <><strong>{pendingToday}</strong> {pendingToday === 1 ? "pendente hoje" : "pendentes hoje"}</>,
                      <><strong>{doneToday}</strong> de {todays.length} concluídas</>,
                    ],
                  },
            ...(phone
              ? null
              : {
                  search: (
                    <label className="d4-search">
                      <IconSearch aria-hidden />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar tarefas"
                        aria-label="Buscar tarefas"
                        autoComplete="off"
                      />
                    </label>
                  ),
                  filters,
                  shortcuts: <D4HeaderChips label="Filtrar por tipo" options={TYPES.map((t) => ({ ...t, tone: t.id === "all" ? undefined : t.id }))} value={type} onChange={setType} />,
                  views,
                }),
            primary: (
              <button type="button" className="d4-btn d4-tk-new" data-d4-cta onClick={onCreate}>
                <IconPlus aria-hidden />
                <span>Nova tarefa</span>
              </button>
            ),
          }}
        />

        {phone ? (
          <div className="d4-tk-bar" role="group" aria-label="Filtrar por tipo">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                className="d4-tchip"
                data-tc={t.id === "all" ? undefined : t.id}
                aria-pressed={type === t.id}
                onClick={() => setType(t.id)}
              >
                <t.icon aria-hidden />
                {t.label}
              </button>
            ))}
            <span className="d4-tk-spacer" />
            <span className="d4-tk-prog">
              <span
                className="d4-progress"
                role="img"
                aria-label={`${doneToday} de ${todays.length} concluídas hoje`}
              >
                <span style={{ width: `${Math.round((doneToday / (todays.length || 1)) * 100)}%` }} />
              </span>
              <span aria-hidden>
                {doneToday} de {todays.length} concluídas hoje
              </span>
            </span>
          </div>
        ) : null}

        {phone || view !== "lista" ? (
          <div className="d4-tk-nav">
            {phone ? (
              <>
                {views}
                <span className="d4-tk-spacer" />
              </>
            ) : null}
            {view !== "lista" ? (
              <>
                <RangeNav part="step" view={view} cursor={cursor} tasks={filtered.map((i) => i.task)} now={now} onCursor={setCursor} />
                <RangeNav part="title" view={view} cursor={cursor} tasks={filtered.map((i) => i.task)} now={now} onCursor={setCursor} />
              </>
            ) : null}
            {phone ? filters : null}
          </div>
        ) : null}

        {body}
      </main>
      {pop && popItem ? (
        <EventPop
          item={popItem}
          anchor={pop.anchor}
          now={now}
          pending={pendingId === popItem.activity.id}
          onClose={closePop}
          onToggleDone={onToggleDone}
          onDetails={onOpen}
        />
      ) : null}
    </div>
  );
}

/* ── Navegação do período (protótipo .cal-step + .cal-range) ── */

function RangeNav({
  part,
  view,
  cursor,
  tasks,
  now,
  onCursor,
}: {
  part: "step" | "title";
  view: Exclude<TasksD4View, "lista">;
  cursor: Date;
  tasks: Task[];
  now: Date;
  onCursor: (d: Date) => void;
}) {
  const inRange =
    view === "dia" ? tasksForDay(cursor, tasks) : view === "semana" ? tasksForWeek(cursor, tasks) : tasksForMonth(cursor, tasks);
  const late = inRange.filter((t) => taskMatchesSituation(t, "overdue", now)).length;
  const title = view === "dia" ? longDay(cursor) : view === "semana" ? weekTitle(cursor) : cap(monthPeriodTitle(cursor));
  const unit = view === "dia" ? ["Dia anterior", "Próximo dia"] : view === "semana" ? ["Semana anterior", "Próxima semana"] : ["Mês anterior", "Próximo mês"];
  function step(dir: number) {
    const next = new Date(cursor);
    if (view === "dia") next.setDate(next.getDate() + dir);
    else if (view === "semana") next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir, 1);
    onCursor(next);
  }
  if (part === "step")
    return (
      <div className="d4-tk-step">
        <button type="button" className="d4-btn" data-variant="icon" aria-label={unit[0]} onClick={() => step(-1)}>
          <IconChevronLeft aria-hidden />
        </button>
        <button type="button" className="d4-btn d4-tk-today" onClick={() => onCursor(new Date())}>
          Hoje
        </button>
        <button type="button" className="d4-btn" data-variant="icon" aria-label={unit[1]} onClick={() => step(1)}>
          <IconChevronRight aria-hidden />
        </button>
      </div>
    );
  return (
    <div className="d4-tk-range">
      <h2 className="d4-tk-range-t" aria-live="polite">
        {title}
      </h2>
      <p className="d4-tk-range-m">
        {plural(inRange.length, "tarefa", "tarefas")}
        {late ? (
          <>
            {" · "}
            <span className="d4-tk-late">{plural(late, "atrasada", "atrasadas")}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "13 – 19 de dezembro de 2026" (protótipo rangeLabel). */
export function weekTitle(cursor: Date) {
  const [a, b] = [weekDays(cursor)[0], weekDays(cursor)[6]];
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} de ${MONTHS[b.getMonth()]} de ${b.getFullYear()}`;
  const y = a.getFullYear() !== b.getFullYear() ? ` de ${a.getFullYear()}` : "";
  return `${a.getDate()} de ${MONTHS[a.getMonth()]}${y} – ${b.getDate()} de ${MONTHS[b.getMonth()]} de ${b.getFullYear()}`;
}

/* ── Lista (protótipo .planner) ── */

function Planner({
  items,
  now,
  type,
  filtered,
  onClearType,
  onOpen,
  onToggleDone,
  pendingId,
}: {
  items: Item[];
  now: Date;
  type: TypeFilter;
  filtered: boolean;
  onClearType: () => void;
  onOpen: OpenFn;
  onToggleDone: (a: Activity, done: boolean) => void;
  pendingId?: string | null;
}) {
  const groups = new Map<Bucket, Item[]>();
  for (const it of items) {
    const b = bucketOf(it.task, now);
    if (!b) continue;
    const list = groups.get(b) ?? [];
    list.push(it);
    groups.set(b, list);
  }
  for (const list of groups.values()) list.sort(byStart);
  const total = [...groups.values()].reduce((n, l) => n + l.length, 0);

  if (total === 0) {
    const t = TYPES.find((x) => x.id === type) ?? TYPES[0];
    return (
      <div className="d4-planner">
        <section className="d4-scard d4-tk-empty">
          <D4State
            kind="empty"
            icon={t.icon}
            title={type === "all" ? "Nada para hoje nem amanhã" : `Nenhuma tarefa em “${t.label}”`}
            text={
              type === "all"
                ? filtered
                  ? "Nenhuma tarefa com estes filtros hoje nem amanhã."
                  : "Os próximos dias aparecem em Semana e Mês."
                : "Não há tarefas deste tipo hoje nem amanhã."
            }
            actions={
              type !== "all" ? (
                <button type="button" className="d4-btn d4-btn-card" onClick={onClearType}>
                  Limpar filtro
                </button>
              ) : undefined
            }
          />
        </section>
      </div>
    );
  }

  return (
    <div className="d4-planner">
      {BUCKETS.map((b) => {
        const list = groups.get(b.id) ?? [];
        if (!list.length && (b.id !== "late" || type !== "all")) return null;
        const hid = `d4-pl-${b.id}`;
        return (
          <section key={b.id} className="d4-scard d4-plan" aria-labelledby={hid}>
            <div className="d4-scard-head d4-plan-head" data-tone={b.danger ? "danger" : undefined}>
              <span className="d4-scard-ic">
                <b.icon aria-hidden />
              </span>
              <h2 className="d4-scard-title" id={hid}>
                {b.label}
              </h2>
              <span className="d4-count" aria-label={plural(list.length, "tarefa", "tarefas")}>
                {list.length}
              </span>
            </div>
            {list.length ? (
              <TaskList items={list} now={now} onOpen={onOpen} onToggleDone={onToggleDone} pendingId={pendingId} />
            ) : (
              <D4State kind="empty" icon={IconCircleCheck} title="Nenhuma tarefa atrasada" text="Tudo em dia. Bom trabalho!" headingLevel={3} />
            )}
          </section>
        );
      })}
    </div>
  );
}

export function TaskList({
  items,
  now,
  onOpen,
  onToggleDone,
  pendingId,
  typeColor = false,
}: {
  items: Item[];
  now: Date;
  onOpen: OpenFn;
  onToggleDone: (a: Activity, done: boolean) => void;
  pendingId?: string | null;
  /** Dia, Semana e Mês (protótipo d4-cal.js): selo na cor do tipo, sem o quadrado do ícone. A Lista tem o quadrado e o selo cinza. */
  typeColor?: boolean;
}) {
  return (
    <ul className="d4-tk-list d4-stbl-fl">
      {items.map(({ activity: a, task }) => {
        const done = isTaskCompleted(task);
        const late = taskMatchesSituation(task, "overdue", now);
        const ty = TYPE_ONE[a.kind] ?? TYPE_ONE.tarefa;
        const start = taskStart(task);
        const tomorrow = keyOf(task) === dateKey(addDays(now, 1));
        const near = tomorrow || keyOf(task) === dateKey(now);
        const time = near
          ? // Na agenda o dia já está no título; na Lista, a linha diz "amanhã" (protótipo).
            `${tomorrow && !typeColor ? "amanhã " : ""}${hhmm(start)}`
          : `${String(start.getDate()).padStart(2, "0")}/${String(start.getMonth() + 1).padStart(2, "0")} ${hhmm(start)}`;
        return (
          <li key={a.id} className="d4-tk d4-stbl-fr" data-done={done || undefined}>
            <button
              type="button"
              className="d4-tk-check"
              role="checkbox"
              aria-checked={done}
              aria-label={`Concluída: ${a.title}`}
              aria-disabled={pendingId === a.id || undefined}
              onClick={() => {
                // aria-disabled (não disabled) para o foco ficar na linha enquanto grava.
                if (pendingId !== a.id) onToggleDone(a, !done);
              }}
            >
              <IconCheck aria-hidden />
            </button>
            <div className="d4-tk-main">
              <button type="button" className="d4-tk-title" aria-haspopup="dialog" onClick={(e) => onOpen(a, e.currentTarget)}>
                {a.title}
              </button>
              <span className="d4-tk-meta">
                <span className="d4-tk-num">{time}</span>
                {late ? (
                  <D4Badge tone="danger" icon={<IconAlarm aria-hidden />}>
                    Atrasada
                  </D4Badge>
                ) : null}
                {done ? (
                  <D4Badge tone="success" icon={<IconCheck aria-hidden />}>
                    Concluída
                  </D4Badge>
                ) : null}
                {typeColor ? (
                  <span className="d4-badge d4-tk-type" data-tc={a.kind}>
                    <ty.icon aria-hidden />
                    {ty.label}
                  </span>
                ) : (
                  <D4Badge icon={<ty.icon aria-hidden />}>{ty.label}</D4Badge>
                )}
                {a.dealId && a.dealTitle ? (
                  <Link className="d4-tk-link" href={`/pipeline/${a.dealId}`}>
                    {a.dealTitle}
                  </Link>
                ) : a.contactId && a.contactName ? (
                  <Link className="d4-tk-link" href={`/contacts/${a.contactId}`}>
                    {a.contactName}
                  </Link>
                ) : null}
              </span>
            </div>
            <div className="d4-tk-end">
              {typeColor ? null : (
                <span className="d4-tk-tile" data-tc={a.kind}>
                  <ty.icon aria-hidden />
                </span>
              )}
              {a.assigneeLabel ? (
                a.assigneeType === "user" || !a.assigneeType ? (
                  <span title={a.assigneeLabel}>
                    <D4Avatar name={a.assigneeLabel} size="xs" srLabel={false} />
                    <span className="d4-sr">Responsável: {a.assigneeLabel}</span>
                  </span>
                ) : (
                  <span className="d4-tk-dept">{a.assigneeLabel}</span>
                )
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ── Dia, Semana e Mês (protótipo d4-cal.js) ── */

function CalendarBody({
  view,
  cursor,
  items,
  now,
  onSelectDate,
  onOpenDay,
  onOpen,
  onCreateAt,
  onReschedule,
  onToggleDone,
  pendingId,
}: {
  view: Exclude<TasksD4View, "lista">;
  cursor: Date;
  items: Item[];
  now: Date;
  onSelectDate: (d: Date) => void;
  onOpenDay: (d: Date) => void;
  onOpen: OpenFn;
  onCreateAt: (d: Date) => void;
  onReschedule: (a: Activity, next: Date) => void;
  onToggleDone: (a: Activity, done: boolean) => void;
  pendingId?: string | null;
}) {
  // Celular, Semana: um cartão por dia com a lista (protótipo .cal-wk-m).
  const mobileWeek = view === "semana" ? (
    <div className="d4-tk-wk-m">
      {weekDays(cursor).map((d) => {
        const key = dateKey(d);
        const list = items
          .filter((i) => keyOf(i.task) === key)
          .sort(byStart);
        const isToday = key === dateKey(now);
        return (
          <section key={key} className="d4-scard" aria-labelledby={`d4-wk-${key}`}>
            <div className="d4-scard-head">
              <h2 className="d4-scard-title" id={`d4-wk-${key}`}>
                <button type="button" className="d4-tk-daylink" aria-current={isToday ? "date" : undefined} onClick={() => onOpenDay(d)}>
                  {shortDay(d)}
                </button>
              </h2>
              {isToday ? <D4Badge tone="info">Hoje</D4Badge> : null}
              <span className="d4-count" aria-label={plural(list.length, "tarefa", "tarefas")}>
                {list.length}
              </span>
            </div>
            {list.length ? (
              <TaskList items={list} now={now} onOpen={onOpen} onToggleDone={onToggleDone} pendingId={pendingId} typeColor />
            ) : (
              <p className="d4-tk-free">Dia livre.</p>
            )}
          </section>
        );
      })}
    </div>
  ) : null;

  // Celular, Mês: abaixo da tabela de pontos, a agenda do dia escolhido (protótipo #cal-msel).
  let monthDay: ReactNode = null;
  if (view === "mes") {
    const sel = cursor;
    const key = dateKey(sel);
    const list = items.filter((i) => keyOf(i.task) === key).sort(byStart);
    monthDay = (
      <section className="d4-scard d4-tk-msel" aria-labelledby="d4-tk-msel">
        <div className="d4-scard-head">
          <h2 className="d4-scard-title" id="d4-tk-msel">
            {shortDay(sel)}
          </h2>
          <span className="d4-count" aria-label={plural(list.length, "tarefa", "tarefas")}>
            {list.length}
          </span>
        </div>
        {list.length ? (
          <TaskList items={list} now={now} onOpen={onOpen} onToggleDone={onToggleDone} pendingId={pendingId} typeColor />
        ) : (
          <p className="d4-tk-free">Dia livre.</p>
        )}
      </section>
    );
  }

  const grid =
    view === "mes" ? null : (
      <TimeGridD4
        days={view === "dia" ? [cursor] : weekDays(cursor)}
        items={items}
        now={now}
        wide={view === "dia"}
        onOpen={onOpen}
        onOpenDay={onOpenDay}
        onCreateAt={onCreateAt}
        onReschedule={onReschedule}
      />
    );

  // Dia: grade + "Agenda do dia" ao lado (protótipo vDia).
  if (view === "dia") {
    const key = dateKey(cursor);
    const day = items.filter((i) => keyOf(i.task) === key).sort(byStart);
    const pend = day.filter((i) => !isTaskCompleted(i.task)).length;
    return (
      <div className="d4-cal-day">
        <section className="d4-scard d4-tk-cal" data-grid="" aria-label="Calendário do dia">
          {grid}
        </section>
        <section className="d4-scard d4-cal-side" aria-labelledby="d4-cal-ag">
          <div className="d4-scard-head">
            <span className="d4-scard-ic">
              <IconListCheck aria-hidden />
            </span>
            <h2 className="d4-scard-title" id="d4-cal-ag">
              Agenda do dia
            </h2>
            <span className="d4-count" aria-label={plural(pend, "pendente", "pendentes")}>
              {pend}
            </span>
          </div>
          {day.length ? (
            <TaskList items={day} now={now} onOpen={onOpen} onToggleDone={onToggleDone} pendingId={pendingId} typeColor />
          ) : (
            <D4State kind="empty" icon={IconCalendar} title="Nada agendado" text="Nenhuma tarefa neste dia." headingLevel={3} />
          )}
        </section>
      </div>
    );
  }

  return (
    <>
      {mobileWeek}
      <section
        className="d4-scard d4-tk-cal"
        data-month={view === "mes" ? "" : undefined}
        data-grid={view === "mes" ? undefined : ""}
        data-has-mobile={mobileWeek ? "" : undefined}
        aria-label={view === "semana" ? "Semana" : "Mês"}
      >
        {view === "mes" ? (
          <MonthTable
            cursor={cursor}
            items={items}
            now={now}
            onSelect={onSelectDate}
            onOpenDay={onOpenDay}
            onOpen={onOpen}
            onCreateAt={onCreateAt}
          />
        ) : (
          grid
        )}
      </section>
      {monthDay}
    </>
  );
}

const WEEK_ABBR = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEK_LONG = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const MONTH_FIT = 3;
/** Protótipo fitMonth(): altura de um evento e da cabeça da célula. */
const EV_H = 26;
const CELL_HEAD = 40;
/** Altura mínima da semana (.d4-cal-mc); com a tela baixa o cartão rola. */
const WEEK_MIN_H = 124;

/** Mês do protótipo (vMes): tabela com dia, até 3 eventos e "+N mais"; no celular, pontos por dia. */
function MonthTable({
  cursor,
  items,
  now,
  onSelect,
  onOpenDay,
  onOpen,
  onCreateAt,
}: {
  cursor: Date;
  items: Item[];
  now: Date;
  onSelect: (d: Date) => void;
  onOpenDay: (d: Date) => void;
  onOpen: OpenFn;
  onCreateAt: (d: Date) => void;
}) {
  const tableRef = useRef<HTMLTableElement>(null);
  const [fit, setFit] = useState(MONTH_FIT);
  const month = cursor.getMonth();
  const first = new Date(cursor.getFullYear(), month, 1);
  const last = new Date(cursor.getFullYear(), month + 1, 0);
  const start = weekDays(first)[0];
  const byDay = new Map<string, Item[]>();
  for (const it of items) {
    const k = keyOf(it.task);
    const l = byDay.get(k) ?? [];
    l.push(it);
    byDay.set(k, l);
  }
  for (const l of byDay.values()) l.sort(byStart);
  const today = dateKey(now);
  const selKey = dateKey(cursor);
  const rows: Date[][] = [];
  for (let w = 0; w < 6; w++) {
    const row = Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i));
    rows.push(row);
    if (addDays(start, (w + 1) * 7) > last) break;
  }
  const rowCount = rows.length;
  // Altura toda: as linhas dividem o cartão e cada célula mostra os eventos que couberem (o resto vira "+N mais").
  useEffect(() => {
    const table = tableRef.current;
    const card = table?.parentElement;
    if (!table || !card) return;
    const measure = () => {
      if (!card.clientHeight || window.matchMedia("(max-width: 720px)").matches) return setFit(MONTH_FIT);
      const head = table.tHead?.offsetHeight ?? 0;
      const rowH = Math.max(WEEK_MIN_H, (card.clientHeight - head) / rowCount);
      setFit(Math.max(1, Math.floor((rowH - CELL_HEAD) / EV_H)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(card);
    return () => ro.disconnect();
  }, [rowCount]);
  return (
    <table className="d4-cal-m" ref={tableRef}>
      <caption className="d4-sr">{cap(monthPeriodTitle(cursor))}</caption>
      <thead>
        <tr>
          {WEEK_ABBR.map((d, i) => (
            <th key={d} scope="col">
              <abbr title={WEEK_LONG[i]}>{d}</abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={dateKey(row[0])}>
            {row.map((d) => {
              const k = dateKey(d);
              const ev = byDay.get(k) ?? [];
              const lateN = ev.filter((i) => taskMatchesSituation(i.task, "overdue", now)).length;
              const label =
                shortDay(d) +
                ": " +
                (ev.length
                  ? plural(ev.length, "tarefa", "tarefas") + (lateN ? `, ${plural(lateN, "atrasada", "atrasadas")}` : "")
                  : "sem tarefas");
              const shown = ev.length <= fit ? ev : ev.slice(0, Math.max(1, fit - 1));
              const more = ev.length - shown.length;
              return (
                <td
                  key={k}
                  className="d4-cal-mc"
                  data-out={d.getMonth() !== month || undefined}
                  data-today={k === today || undefined}
                  onClick={(e) => {
                    // Clique no vazio da célula cria às 9h (como a grade atual); pelo teclado, "Nova tarefa".
                    if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.d4Cell != null) {
                      onCreateAt(dateAtHour(d, 9));
                    }
                  }}
                >
                  <div className="d4-cal-mc-in" data-d4-cell="">
                    <button
                      type="button"
                      className="d4-cal-mc-n"
                      aria-current={k === today ? "date" : undefined}
                      aria-label={`${label}. Abrir dia`}
                      onClick={() => onOpenDay(d)}
                    >
                      {d.getDate()}
                    </button>
                    {shown.length ? (
                      <ul className="d4-cal-mc-l">
                        {shown.map(({ activity: a, task }) => {
                          const ty = TYPE_ONE[a.kind] ?? TYPE_ONE.tarefa;
                          const late = taskMatchesSituation(task, "overdue", now);
                          const done = isTaskCompleted(task);
                          return (
                            <li key={a.id}>
                              <button
                                type="button"
                                className="d4-cal-ev"
                                data-tc={a.kind}
                                data-late={late || undefined}
                                data-done={done || undefined}
                                aria-haspopup="dialog"
                                aria-label={`${ty.label}: ${a.title}, ${hhmm(taskStart(task))}${late ? ", atrasada" : done ? ", concluída" : ""}`}
                                onClick={(e) => onOpen(a, e.currentTarget)}
                              >
                                <ty.icon aria-hidden />
                                <span className="d4-cal-ev-n">{hhmm(taskStart(task))}</span>
                                <span className="d4-cal-ev-t">{a.title}</span>
                                {late ? <IconAlarm aria-hidden className="d4-cal-ev-late" /> : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                    {more > 0 ? (
                      <button
                        type="button"
                        className="d4-cal-more"
                        aria-label={`Mais ${plural(more, "tarefa", "tarefas")} em ${d.getDate()}/${d.getMonth() + 1}`}
                        onClick={() => onOpenDay(d)}
                      >
                        +{more} mais
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="d4-cal-mc-b"
                    aria-pressed={k === selKey}
                    aria-label={label}
                    onClick={() => onSelect(d)}
                  >
                    <span>{d.getDate()}</span>
                    <span className="d4-cal-dots" aria-hidden>
                      {ev.slice(0, 3).map(({ activity: a, task }) => (
                        <i
                          key={a.id}
                          data-tc={a.kind}
                          data-late={taskMatchesSituation(task, "overdue", now) || undefined}
                        />
                      ))}
                    </span>
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ── Filtros (busca, situação, período, escopo): o que a tela atual já tinha ── */

function FiltersButton({
  count,
  search,
  onSearch,
  situation,
  onSituation,
  from,
  to,
  onRange,
  scope,
  onScope,
  onClear,
}: {
  count: number;
  search: string;
  /** Sem ela a busca não aparece no painel (já está no cabeçalho). */
  onSearch?: (s: string) => void;
  situation: TaskSituationFilter;
  onSituation: (s: TaskSituationFilter) => void;
  from: string;
  to: string;
  onRange: (from: string, to: string) => void;
  scope: ActivityScopeFilter;
  onScope: (s: ActivityScopeFilter) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Cada escolha já vale na lista (como sempre valeu aqui): o painel só reúne os grupos.
  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`d4-btn d4-tk-filters${onSearch ? "" : " d4-fbtn"}`}
        data-on={count > 0 || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <IconAdjustmentsHorizontal aria-hidden />
        <span>Filtros</span>
        {count > 0 ? (
          <span className="d4-count" aria-label={plural(count, "filtro ativo", "filtros ativos")}>
            {count}
          </span>
        ) : null}
      </button>
      <D4FilterPanel
        open={open}
        onClose={close}
        onClear={onClear}
        count={count}
        label="Filtros das tarefas"
        description="Cada escolha já vale na lista."
      >
        {onSearch ? (
          <D4FilterCard title="Busca" count={search.trim() ? 1 : 0} onClear={() => onSearch("")}>
            <label className="d4-tk-fsearch">
              <IconSearch aria-hidden />
              <span className="d4-sr">Buscar tarefas</span>
              <input type="search" value={search} placeholder="Buscar tarefas" onChange={(e) => onSearch(e.target.value)} />
            </label>
          </D4FilterCard>
        ) : null}
        <D4FilterCard title="Situação" count={situation !== "all" ? 1 : 0} onClear={() => onSituation("all")}>
          {SITUATION_OPTIONS.map((o) => (
            <D4FilterPill key={o.id} selected={situation === o.id} onClick={() => onSituation(o.id)}>
              {o.label}
            </D4FilterPill>
          ))}
        </D4FilterCard>
        <D4FilterCard title="Responsável" count={scope !== "all" ? 1 : 0} onClear={() => onScope("all")}>
          {SCOPE_FILTERS.map((f) => (
            <D4FilterPill key={f.key} selected={scope === f.key} onClick={() => onScope(f.key)}>
              {f.label}
            </D4FilterPill>
          ))}
        </D4FilterCard>
        <D4FilterCard title="Período" count={from || to ? 1 : 0} onClear={() => onRange("", "")}>
          <D4Period className="d4-per-fill" value={{ from, to }} onChange={(p) => onRange(p.from, p.to)} />
        </D4FilterCard>
      </D4FilterPanel>
    </>
  );
}
