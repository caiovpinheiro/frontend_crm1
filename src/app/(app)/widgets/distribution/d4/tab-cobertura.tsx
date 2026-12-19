"use client";

/**
 * Aba "Cobertura": leitura como no protótipo (trilha de cada pessoa, faixa "Por hora"
 * e "hora sem ninguém" por departamento, tudo pelo expediente cadastrado) e a edição
 * da clássica: expediente de cada pessoa, "aparece na cobertura", aplicar em lote,
 * horário do departamento, ocultos e dia da semana. Os dados e os PUTs são os da grade
 * clássica (`useCoverageAgents`, `useCoverageScheduleEditing`, `DepartmentHoursControl`).
 */
import { useMemo, useState } from "react";
import {
  IconAlertTriangle,
  IconBuilding,
  IconClock,
  IconEye,
  IconEyeOff,
  IconPencil,
  IconSearch,
  IconX,
} from "@tabler/icons-react";

import { D4Avatar, D4Menu, D4Select, D4State } from "@/components/crm/d4";
import {
  DepartmentHoursControl,
  useCoverageAgents,
  useCoverageScheduleEditing,
} from "@/features/settings/coverage/coverage-board";
import {
  axisRange,
  daySummary,
  firstName as covFirstName,
  pct,
  type CoverageAgent,
} from "@/features/settings/coverage/schedule-data";
import { WEEKDAYS } from "@/features/settings/schedules/schedule-shared";

import { deptWindow, hourCells, hourShort, trackSegments } from "./cobertura-derive";
import { DeptTag, num } from "./dist-parts";
import type { DistTabContext } from "./tabs";
import { useNow } from "./use-now";

type PresenceFilter = "" | "ONLINE" | "AWAY" | "OFFLINE";

const WEEKDAY_LONG = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

/** Mesmo filtro da grade clássica (ocultos, departamento, presença e busca). */
export function filterCoverageAgents(
  agents: CoverageAgent[],
  f: { search: string; deptId: string; presence: PresenceFilter; showHidden: boolean },
): CoverageAgent[] {
  const q = f.search.trim().toLowerCase();
  let arr = agents;
  if (!f.showHidden) {
    arr = arr.filter((a) => {
      if (a.visibleInCoverage !== false) return true;
      // A busca ainda acha quem foi escondido, para dar para restaurar.
      if (!q) return false;
      return a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q);
    });
  }
  if (f.deptId) arr = arr.filter((a) => a.departments.some((d) => d.id === f.deptId));
  if (f.presence) arr = arr.filter((a) => (a.agentStatus?.status ?? "OFFLINE") === f.presence);
  if (q) arr = arr.filter((a) => a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q));
  return arr;
}

const KIND_LABEL = { work: "recebe leads", stop: "para de receber", lunch: "almoço" } as const;

function Track({
  agent,
  weekday,
  pre,
  dayStart,
  dayEnd,
  nowHour,
}: {
  agent: CoverageAgent;
  weekday: number;
  pre: number;
  dayStart: number;
  dayEnd: number;
  nowHour: number | null;
}) {
  const segs = agent.participates === false ? [] : trackSegments(agent.schedule, weekday, pre);
  const text =
    agent.participates === false
      ? "Fora da distribuição"
      : segs.length
        ? segs.map((s) => `${KIND_LABEL[s.kind]} das ${hourShort(s.from)}${s.from % 1 ? `${String(Math.round((s.from % 1) * 60)).padStart(2, "0")}` : ""} às ${hourShort(s.to)}${s.to % 1 ? `${String(Math.round((s.to % 1) * 60)).padStart(2, "0")}` : ""}`).join("; ")
        : daySummary(agent.schedule, weekday);
  return (
    <span className="d4-dist-cv-track" role="img" aria-label={`${agent.name}: ${text}`}>
      {segs.map((s, i) => (
        <span
          key={i}
          className="d4-dist-cv-seg"
          data-kind={s.kind}
          style={{ left: `${pct(Math.max(s.from, dayStart), dayStart, dayEnd)}%`, width: `${pct(Math.min(s.to, dayEnd), dayStart, dayEnd) - pct(Math.max(s.from, dayStart), dayStart, dayEnd)}%` }}
        />
      ))}
      {nowHour !== null && nowHour >= dayStart && nowHour <= dayEnd ? (
        <span className="d4-dist-cv-now" style={{ left: `${pct(nowHour, dayStart, dayEnd)}%` }} />
      ) : null}
    </span>
  );
}

export function TabCobertura({ ctx }: { ctx: DistTabContext }) {
  const now = useNow(60_000);
  const cov = useCoverageAgents();
  const editing = useCoverageScheduleEditing({ onBulkApplied: () => setSelected(new Set()) });
  const [weekday, setWeekday] = useState<number>(() => new Date().getDay());
  const [search, setSearch] = useState("");
  const [deptId, setDeptId] = useState("");
  const [presence, setPresence] = useState<PresenceFilter>("");
  const [showHidden, setShowHidden] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const agents = useMemo(() => cov.data ?? [], [cov.data]);
  const today = new Date(now);
  const isToday = weekday === today.getDay();
  const nowMinutes = today.getHours() * 60 + today.getMinutes();
  const filtered = useMemo(
    () => filterCoverageAgents(agents, { search, deptId, presence, showHidden }),
    [agents, search, deptId, presence, showHidden],
  );
  // As horas sem ninguém contam o departamento inteiro: busca, presença e departamento só filtram as linhas.
  const everyone = useMemo(
    () => filterCoverageAgents(agents, { search: "", deptId: "", presence: "", showHidden }),
    [agents, showHidden],
  );
  const hiddenCount = agents.filter((a) => a.visibleInCoverage === false).length;
  const { dayStart, dayEnd, hours } = useMemo(
    () => axisRange(everyone, weekday, nowMinutes, isToday),
    [everyone, weekday, nowMinutes, isToday],
  );
  const pre = useMemo(() => new Map(ctx.responsibles.map((r) => [r.userId, r.preLunchStopMinutes ?? 30])), [ctx.responsibles]);

  // Grupos pelos departamentos que as próprias pessoas trazem; o horário do departamento vem do cadastro (mesmo id).
  const groups = useMemo(() => {
    const byDept = new Map<string, { key: string; name: string; color: string; people: CoverageAgent[] }>();
    const orphans: CoverageAgent[] = [];
    for (const a of filtered) {
      if (a.departments.length === 0) orphans.push(a);
      for (const d of a.departments) {
        const g = byDept.get(d.id) ?? { key: d.id, name: d.name, color: d.color, people: [] };
        g.people.push(a);
        byDept.set(d.id, g);
      }
    }
    const members = (key: string) =>
      everyone.filter((a) => (key === "none" ? a.departments.length === 0 : a.departments.some((d) => d.id === key)));
    const list = [...byDept.values()]
      .sort((x, y) => x.name.localeCompare(y.name, "pt-BR"))
      .map((g) => ({ ...g, all: members(g.key), hours: ctx.departments.find((d) => d.id === g.key)?.operatingHours }));
    if (orphans.length) list.push({ key: "none", name: "Sem departamento", color: "", people: orphans, all: members("none"), hours: undefined });
    return list;
  }, [ctx.departments, filtered, everyone]);

  const allSelected = filtered.length > 0 && filtered.every((a) => selected.has(a.id));
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const a of filtered) {
        if (allSelected) next.delete(a.id);
        else next.add(a.id);
      }
      return next;
    });

  const nowHour = isToday ? nowMinutes / 60 : null;
  const dateText = isToday
    ? today.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase())
    : WEEKDAY_LONG[weekday];

  return (
    <div className="d4-ag-body d4-dist-body">
      {cov.isMock ? (
        <section className="d4-callout" aria-label="Dados de exemplo da cobertura">
          <IconAlertTriangle aria-hidden />
          <div>
            <p className="d4-callout-text">Dados de exemplo: a API não devolveu agentes; equipe ilustrativa (só em desenvolvimento).</p>
          </div>
        </section>
      ) : null}
      <p className="d4-sr">{dateText} · expediente de cada consultor e quantas pessoas recebem leads em cada hora (pelo expediente cadastrado, não pela presença de agora).</p>

      <div className="d4-ag-tools d4-dist-tools">
        <label className="d4-search d4-ag-search">
          <IconSearch aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar consultor"
            aria-label="Buscar consultor por nome ou e-mail"
            autoComplete="off"
          />
        </label>
        <div className="d4-seg d4-dist-pres" role="group" aria-label="Dia da semana" title={`${dateText} · pelo expediente cadastrado, não pela presença de agora`}>
          {WEEKDAYS.map((w) => (
            <button key={w.value} type="button" className="d4-seg-item" aria-pressed={weekday === w.value} aria-label={w.label} onClick={() => setWeekday(w.value)}>
              {w.short}
            </button>
          ))}
        </div>
        {ctx.departments.length > 1 ? (
          <D4Select
            className="d4-sel-sm"
            aria-label="Departamento"
            value={deptId}
            onValueChange={setDeptId}
            options={[{ value: "", label: "Todos os departamentos" }, ...ctx.departments.map((d) => ({ value: d.id, label: d.name }))]}
          />
        ) : null}
        <D4Select
          className="d4-sel-sm"
          aria-label="Presença"
          value={presence}
          onValueChange={(v) => setPresence(v as PresenceFilter)}
          options={[
            { value: "", label: "Qualquer presença" },
            { value: "ONLINE", label: "Online" },
            { value: "AWAY", label: "Ausente" },
            { value: "OFFLINE", label: "Offline" },
          ]}
        />
        <DepartmentHoursControl
          renderTrigger={({ open, summary, disabled }) => (
            <button type="button" className="d4-btn d4-dist-dhours" aria-haspopup="dialog" disabled={disabled} title={`Horário dos departamentos: ${summary}`} onClick={open}>
              <IconBuilding aria-hidden />
              <span>{summary === "Horário do departamento" || summary.startsWith("Horários") ? summary : `Horário dos departamentos: ${summary}`}</span>
              <IconPencil aria-hidden />
            </button>
          )}
        />
        {hiddenCount > 0 ? (
          <button type="button" className="d4-btn" aria-pressed={showHidden} onClick={() => setShowHidden((v) => !v)}>
            {showHidden ? <IconEye aria-hidden /> : <IconEyeOff aria-hidden />}
            <span>
              {hiddenCount} {hiddenCount === 1 ? "oculto" : "ocultos"}
            </span>
          </button>
        ) : null}
        <label className="d4-dist-selall">
          <input type="checkbox" className="d4-check" checked={allSelected} disabled={filtered.length === 0} onChange={toggleAll} />
          <span>Selecionar todos</span>
        </label>
        <span className="d4-tk-spacer" />
        <span className="d4-meta" role="status">
          {num(filtered.length)} {filtered.length === 1 ? "consultor" : "consultores"}
        </span>
      </div>

      {cov.isLoading ? (
        <p className="d4-meta" role="status">
          Carregando os expedientes…
        </p>
      ) : cov.isError ? (
        <D4State
          kind="error"
          icon={IconAlertTriangle}
          title="Erro ao carregar expedientes"
          text="Não foi possível carregar a cobertura."
          actions={
            <button type="button" className="d4-btn" onClick={() => void cov.refetch()}>
              Tentar de novo
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <D4State
          icon={IconClock}
          title="Nenhum agente encontrado"
          text={deptId ? "Nenhum consultor nesse departamento com esses filtros." : "Mude a busca ou a presença para ver a equipe."}
          actions={
            !showHidden && hiddenCount > 0 ? (
              <button type="button" className="d4-btn" onClick={() => setShowHidden(true)}>
                Mostrar {hiddenCount} {hiddenCount === 1 ? "oculto" : "ocultos"}
              </button>
            ) : undefined
          }
        />
      ) : (
        groups.map((g, gi) => {
          const win = deptWindow(g.hours, weekday);
          const cells = hourCells(g.all, weekday, hours, win);
          const gaps = cells.filter((c) => c.gap);
          const labelId = `d4-dist-cv-${g.key}`;
          return (
            <section key={g.key} className="d4-scard d4-dist-cv" aria-labelledby={labelId}>
              <header className="d4-scard-head">
                {g.key === "none" ? <span className="d4-tag" data-d4-tc="cinza">{g.name}</span> : <DeptTag name={g.name} color={g.color} />}
                <h2 id={labelId} className="d4-sr">
                  Cobertura de {g.name}
                </h2>
                <span className="d4-meta">
                  {g.key === "none" ? "sem horário de departamento" : win.open ? `horário do departamento ${hourShort(win.start)}–${hourShort(win.end)}` : "departamento fechado neste dia"}
                </span>
                {gi === 0 ? (
                  <ul className="d4-dist-cv-leg" aria-label="Legenda">
                    <li><span className="d4-dist-cv-sw" data-kind="work" aria-hidden /> Recebe leads</li>
                    <li><span className="d4-dist-cv-sw" data-kind="stop" aria-hidden /> Para antes do almoço ou do fim</li>
                    <li><span className="d4-dist-cv-sw" data-kind="lunch" aria-hidden /> Almoço</li>
                    <li><span className="d4-dist-cv-sw" data-kind="gap" aria-hidden /> Hora sem ninguém</li>
                  </ul>
                ) : null}
              </header>
              {gaps.length > 0 ? (
                <section className="d4-callout" data-d4-tone="warning" aria-label={`Horas sem ninguém em ${g.name}`}>
                  <IconAlertTriangle aria-hidden />
                  <div>
                    <p className="d4-callout-title">Hora sem ninguém pelo expediente: {gaps.map((c) => hourShort(c.hour)).join(", ")}</p>
                    <p className="d4-callout-text">Conta o expediente cadastrado, não quem está online agora.</p>
                  </div>
                  {ctx.canManage ? (
                    <button type="button" className="d4-btn" aria-haspopup="dialog" onClick={() => editing.openBulk(g.all.map((a) => a.id))}>
                      Ajustar expedientes
                    </button>
                  ) : null}
                </section>
              ) : null}
              <div className="d4-dist-cv-grid">
                <div className="d4-dist-cv-axis" aria-hidden>
                  {hours.map((h) => (
                    <span key={h} style={{ left: `${pct(h, dayStart, dayEnd)}%` }}>
                      {h % 2 === 0 ? hourShort(h) : ""}
                    </span>
                  ))}
                </div>
                <ul className="d4-dist-cv-rows">
                  {g.people.map((a) => (
                    <li key={a.id} className="d4-dist-cv-r">
                      <span className="d4-dist-cv-who">
                        <input
                          type="checkbox"
                          className="d4-check"
                          aria-label={`Selecionar ${a.name}`}
                          checked={selected.has(a.id)}
                          onChange={() => toggleOne(a.id)}
                        />
                        <D4Avatar
                          name={a.name}
                          imageUrl={a.avatarUrl}
                          size="xs"
                          presence={a.participates === false ? "offline" : (a.agentStatus?.status ?? "OFFLINE").toLowerCase() as "online" | "away" | "offline"}
                          srLabel={false}
                        />
                        <span className="d4-dist-cv-name">{covFirstName(a.name)}</span>
                      </span>
                      <Track agent={a} weekday={weekday} pre={pre.get(a.id) ?? 30} dayStart={dayStart} dayEnd={dayEnd} nowHour={nowHour} />
                      <D4Menu
                        label={`Mais ações de ${a.name}`}
                        menuLabel={`Ações de ${a.name}`}
                        items={[{ label: "Editar expediente", icon: IconPencil, onSelect: () => editing.openEdit(a) }]}
                      />
                    </li>
                  ))}
                </ul>
                <div className="d4-dist-cv-strip" role="group" aria-label={`Pessoas por hora em ${g.name}`}>
                  <span className="d4-dist-cv-stl">Por hora</span>
                  <span className="d4-dist-cv-cells" style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }}>
                    {cells.map((c) => (
                      <span
                        key={c.hour}
                        className="d4-dist-cv-cell"
                        data-q={Math.min(3, c.work)}
                        data-gap={c.gap ? "" : undefined}
                        data-closed={c.closed ? "" : undefined}
                        title={`${hourShort(c.hour)}: ${c.work} ${c.work === 1 ? "pessoa" : "pessoas"} pelo expediente${c.gap ? " — sem ninguém" : c.closed ? " (fora do horário do departamento)" : ""}`}
                      >
                        {c.closed && c.work === 0 ? "" : c.work}
                      </span>
                    ))}
                  </span>
                </div>
              </div>
            </section>
          );
        })
      )}

      {selected.size > 0 ? (
        <div className="d4-dist-cv-bulk" role="region" aria-label="Seleção">
          <span className="d4-dist-num">
            <strong>{selected.size}</strong> {selected.size === 1 ? "agente selecionado" : "agentes selecionados"}
          </span>
          <button type="button" className="d4-btn" onClick={() => setSelected(new Set())}>
            <IconX aria-hidden />
            <span>Limpar</span>
          </button>
          <button type="button" className="d4-btn" data-d4-cta aria-haspopup="dialog" onClick={() => editing.openBulk([...selected])}>
            <IconClock aria-hidden />
            <span>Aplicar expediente</span>
          </button>
        </div>
      ) : null}
      {editing.dialogs}
    </div>
  );
}
