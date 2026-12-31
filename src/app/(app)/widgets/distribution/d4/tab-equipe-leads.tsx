"use client";

/**
 * Equipe no modo Por Leads: consultores do rodízio com recebidos, posições, peso (0–5),
 * elegibilidade (liberar/pausar até…/encerrar), status, observação e "Adicionar
 * consultores". Hooks, gravações, avisos e os diálogos de elegibilidade e
 * observação são os da clássica (`leads-view.tsx`, `leads-eligibility.tsx`).
 */
import { useMemo, useState } from "react";
import { IconCircleCheck, IconClockPause, IconNotes, IconSearch, IconUserPlus, IconUsers } from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4State, type D4Tone } from "@/components/crm/d4";
import { describeEligibilityBadge, EligibilityOverrideDialog } from "@/features/distribution/leads-eligibility";
import { useLeadsParticipants, useLeadsStats } from "@/features/distribution/leads-hooks";
import type { LeadsParticipantDto } from "@/features/distribution/leads-types";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";

import { ObservationNoteDialog, departmentLabel, formatDateTime, participantNote, useParticipantSave } from "../leads-view";
import { AddParticipantsDialog } from "./dlg-add-participants";
import { DeptTag, num } from "./dist-parts";
import { LeadsKpis, useLeadsFilters } from "./leads-parts";
import type { DistTabContext } from "./tabs";

const WEIGHTS = [0, 1, 2, 3, 4, 5] as const;
const ELIG_TONE = { ok: "success", "manual-ok": "info", "manual-off": "warning", off: "neutral" } as const satisfies Record<string, D4Tone>;

function Slots({ p }: { p: LeadsParticipantDto }) {
  const on = p.slots.filter((s) => s.active).length;
  return (
    <span className="d4-dist-slots" role="img" aria-label={`${on} de ${p.slots.length} posições do rodízio ativas`}>
      {p.slots.map((s) => (
        <span
          key={s.slotIndex}
          className="d4-dist-slot"
          data-on={s.active ? "" : undefined}
          title={
            s.active
              ? `Posição ${s.slotIndex + 1} ativa${s.lastAssignedAt ? ` — último lead em ${formatDateTime(s.lastAssignedAt)}` : " — nunca usada"}`
              : `Posição ${s.slotIndex + 1} inativa (peso ${p.weight})`
          }
        />
      ))}
    </span>
  );
}

function Row({
  p,
  received,
  canManage,
  departments,
  onNote,
  onEligibility,
}: {
  p: LeadsParticipantDto;
  received: number;
  canManage: boolean;
  departments: DistTabContext["departments"];
  onNote: (p: LeadsParticipantDto) => void;
  onEligibility: (p: LeadsParticipantDto) => void;
}) {
  const { updateMut, save } = useParticipantSave();
  const name = p.name ?? p.email ?? "Sem nome";
  const active = p.status === "ACTIVE";
  const busy = !canManage || updateMut.isPending;
  const note = participantNote(p);
  const badge = describeEligibilityBadge(p.eligibility);
  const e = p.eligibility;
  const canAct = canManage && !!e && (e.override || (e.reason !== "INACTIVE" && e.reason !== "WEIGHT_ZERO"));
  const action = e?.override ? "Alterar" : e?.eligibleNow ? "Pausar até…" : "Liberar até…";
  return (
    <tr>
      <td className="d4-stbl-main d4-dist-who">
        <div className="d4-dist-wh">
        <D4Avatar name={name} imageUrl={p.avatarUrl} size="md" srLabel={false} />
        <span className="d4-dist-whon">
          <strong>{name}</strong>
          <span className="d4-meta">{p.email ?? "—"}</span>
          {note ? (
            <span className="d4-meta d4-dist-note" title={note}>
              {note}
            </span>
          ) : null}
        </span>
        </div>
      </td>
      <td data-label="Departamentos">
        <span className="d4-tags">
          {p.departments?.length ? (
            p.departments.map((d) => <DeptTag key={d.id} name={d.name} color={departments.find((x) => x.id === d.id)?.color} />)
          ) : (
            <span className="d4-meta">{departmentLabel(p.departments)}</span>
          )}
        </span>
      </td>
      <td data-label="Recebidos">
        <span className="d4-dist-fnum">{num(received)}</span>
      </td>
      <td data-label="Rodízio">
        <Slots p={p} />
      </td>
      <td data-label="Peso">
        <span className="d4-seg d4-dist-wt" role="group" aria-label={`Peso de ${name}`}>
          {WEIGHTS.map((w) => (
            <button
              key={w}
              type="button"
              className="d4-seg-item"
              aria-pressed={p.weight === w}
              aria-disabled={busy || undefined}
              onClick={() => {
                if (!busy) save(p.userId, { weight: w });
              }}
            >
              {w}
            </button>
          ))}
        </span>
      </td>
      <td data-label="Elegível">
        {badge && e ? (
          <span className="d4-dist-stack">
            <D4Badge tone={ELIG_TONE[badge.tone]} icon={e.eligibleNow ? <IconCircleCheck aria-hidden /> : <IconClockPause aria-hidden />}>
              {badge.label}
            </D4Badge>
            <span className="d4-meta" title={badge.detail}>
              {badge.detail}
            </span>
            {canAct ? (
              <button type="button" className="d4-dist-link" aria-label={`${action} — ${name}`} onClick={() => onEligibility(p)}>
                {action}
              </button>
            ) : null}
          </span>
        ) : (
          <span className="d4-meta">—</span>
        )}
      </td>
      <td data-label="Status">
        <span className="d4-dist-stack">
          <D4Badge tone={active ? "success" : "neutral"}>{active ? "Ativo" : "Inativo"}</D4Badge>
          {canManage ? (
            <button
              type="button"
              className="d4-dist-link"
              aria-label={`${active ? "Inativar" : "Ativar"} ${name}`}
              aria-disabled={busy || undefined}
              onClick={() => {
                if (!busy) save(p.userId, { status: active ? "INACTIVE" : "ACTIVE" });
              }}
            >
              {active ? "Inativar" : "Ativar"}
            </button>
          ) : null}
        </span>
      </td>
      <td className="d4-stbl-act">
        {canManage ? (
          <span className="d4-dist-act">
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              aria-label={`${note ? "Editar" : "Adicionar"} observação de ${name}`}
              aria-haspopup="dialog"
              onClick={() => onNote(p)}
            >
              <IconNotes aria-hidden />
            </button>
          </span>
        ) : null}
      </td>
    </tr>
  );
}

export function TabEquipeLeads({ ctx }: { ctx: DistTabContext }) {
  const participantsQ = useLeadsParticipants();
  const stats = useLeadsStats(useLeadsFilters(ctx.period)).data;
  const [noteTarget, setNoteTarget] = useState<LeadsParticipantDto | null>(null);
  const [eligTarget, setEligTarget] = useState<LeadsParticipantDto | null>(null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const allParticipants = useMemo(() => participantsQ.data?.participants ?? [], [participantsQ.data]);
  // Mesma busca da clássica: nome, e-mail ou departamento do consultor.
  const needle = search.trim().toLocaleLowerCase("pt-BR");
  const participants = useMemo(
    () =>
      needle
        ? allParticipants.filter((p) =>
            [p.name, p.email, departmentLabel(p.departments)].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR").includes(needle),
          )
        : allParticipants,
    [allParticipants, needle],
  );
  const received = useMemo(() => new Map((stats?.byUser ?? []).map((r) => [r.userId, r.count])), [stats?.byUser]);
  const availableToAdd = useMemo(() => {
    const configured = new Set(allParticipants.map((p) => p.userId));
    return ctx.responsibles.filter((r) => r.role === "MEMBER" && !configured.has(r.userId));
  }, [allParticipants, ctx.responsibles]);

  if (participantsQ.isLoading) {
    return (
      <div className="d4-ag-body d4-dist-body">
        <D4ListSkeleton rows={6} label="Carregando os consultores…" />
      </div>
    );
  }
  if (participantsQ.error) {
    return (
      <div className="d4-ag-body d4-dist-body">
        <D4State
          kind="error"
          icon={IconUsers}
          title="Erro ao carregar a Distribuição por Leads"
          text={participantsQ.error.message}
          actions={
            <button type="button" className="d4-btn" onClick={() => void participantsQ.refetch()}>
              Tentar de novo
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="d4-ag-body d4-dist-body">
      <LeadsKpis period={ctx.period} />
      <div className="d4-ag-tools d4-dist-tools">
        <label className="d4-search d4-ag-search">
          <IconSearch aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar consultor"
            aria-label="Buscar consultor por nome, e-mail ou departamento"
            autoComplete="off"
          />
        </label>
        <p className="d4-sr">
          Status e peso valem só para novos recebimentos. Peso 0–5 = quantas das 5 posições entram no rodízio. Peso 0 não recebe: o lead espera e é
          distribuído quando algum ativo ficar com peso maior que zero.
        </p>
        <span className="d4-tk-spacer" />
        {ctx.canManage && availableToAdd.length > 0 ? (
          <button type="button" className="d4-btn" aria-haspopup="dialog" onClick={() => setAdding(true)}>
            <IconUserPlus aria-hidden />
            <span>Adicionar consultores</span>
          </button>
        ) : null}
        <span className="d4-meta" role="status">
          {num(participants.length)} {participants.length === 1 ? "consultor" : "consultores"}
          {needle ? ` de ${num(allParticipants.length)}` : ""}
        </span>
      </div>

      {participants.length === 0 ? (
        <D4State
          icon={IconUsers}
          title={needle ? "Ninguém com essa busca" : "Nenhum consultor configurado"}
          text={needle ? "Mude o texto da busca para ver os consultores do rodízio." : "Adicione consultores e defina o peso (0–5) de cada um para montar o rodízio."}
        />
      ) : (
        <section className="d4-scard" aria-label="Consultores no rodízio">
        <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label="Tabela de consultores">
          <table className="d4-stbl d4-dist-table">
            <caption className="d4-sr">Consultores no rodízio</caption>
            <thead>
              <tr>
                <th scope="col">Consultor</th>
                <th scope="col">Departamentos</th>
                <th scope="col">Recebidos</th>
                <th scope="col">Rodízio</th>
                <th scope="col" title="Peso 0–5 = quantas das 5 posições entram no rodízio. Peso 0 não recebe. Status e peso valem só para novos recebimentos.">
                  Peso
                </th>
                <th scope="col">Elegível</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="d4-sr">Observação</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {participants.map((p) => (
                <Row
                  key={p.userId}
                  p={p}
                  received={received.get(p.userId) ?? 0}
                  canManage={ctx.canManage}
                  departments={ctx.departments}
                  onNote={setNoteTarget}
                  onEligibility={setEligTarget}
                />
              ))}
            </tbody>
          </table>
        </div>
        </section>
      )}

      {eligTarget ? <EligibilityOverrideDialog key={eligTarget.userId} participant={eligTarget} onClose={() => setEligTarget(null)} /> : null}
      <ObservationNoteDialog participant={noteTarget} onClose={() => setNoteTarget(null)} />
      <AddParticipantsDialog open={adding} onClose={() => setAdding(false)} options={availableToAdd} departments={ctx.departments} />
    </div>
  );
}
