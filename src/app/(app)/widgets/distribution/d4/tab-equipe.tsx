"use client";

/**
 * Aba "Equipe" (modo Inteligente): quem participa, situação de agora, fila e
 * limite, expediente, pausa e as ações Editar / Redistribuir. Filtros e
 * contas são os da clássica (`filterResponsibles`); Editar, Redistribuir e o
 * limite inline são os mesmos componentes dela. No modo Por Leads a aba
 * mostra os consultores do rodízio (`tab-equipe-leads.tsx`).
 */
import { useMemo, useState } from "react";
import {
  IconArrowsShuffle,
  IconDots,
  IconEye,
  IconEyeOff,
  IconPencil,
  IconSearch,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Menu, D4Select, D4State } from "@/components/crm/d4";
import { sortByPresence } from "@/components/crm/system-presence-indicator";
import {
  filterResponsibles,
  hhmm,
  resolveSchedulePresenceAlert,
  type PresenceKey,
} from "@/features/distribution/derive";
import { EditResponsibleDialog } from "@/features/distribution/edit-responsible-dialog";
import { InlineQueueLimit } from "@/features/distribution/inline-queue-limit";
import { RedistributeDialog } from "@/features/distribution/redistribute-dialog";
import { useSetAgentStatus, useUpdateResponsible } from "@/features/distribution/hooks";
import type { DistributionResponsibleDto } from "@/features/distribution/types";

import { TabEquipeLeads } from "./tab-equipe-leads";
import { CrmBadge, DeptTag, PersonAvatar, QueueBar, StatusBadge, displayName, firstName, num } from "./dist-parts";
import type { DistTabContext } from "./tabs";
import { useNow } from "./use-now";

const PRESENCE_SEG: { id: PresenceKey | "all"; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "ONLINE", label: "Online" },
  { id: "AWAY", label: "Ausente ou em pausa" },
  { id: "OFFLINE", label: "Offline" },
  { id: "INACTIVE", label: "Fora da distribuição" },
];

function PauseSwitch({ r, canManage }: { r: DistributionResponsibleDto; canManage: boolean }) {
  const update = useUpdateResponsible();
  const name = displayName(r);
  if (!canManage || !r.participates) {
    return <span className="d4-meta">{r.paused ? "Em pausa" : "—"}</span>;
  }
  const next = !r.paused;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={r.paused}
      aria-label={`${name} em pausa`}
      className="d4-sw"
      data-size="lg"
      aria-disabled={update.isPending}
      onClick={() => {
        if (update.isPending) return;
        update.mutate(
          { userId: r.userId, input: { paused: next } },
          {
            onSuccess: () => toast.success(next ? `${firstName(r.name, r.email)} está em pausa e sai da vez.` : `${firstName(r.name, r.email)} voltou para a vez.`),
            onError: (e) => toast.error(e.message || "Erro ao atualizar responsável."),
          },
        );
      }}
    />
  );
}

function ScheduleCell({ r, now }: { r: DistributionResponsibleDto; now: number }) {
  const s = r.schedule;
  if (!s) return <span className="d4-meta">—</span>;
  const alert = resolveSchedulePresenceAlert({ schedule: s, preMinutes: r.preLunchStopMinutes ?? 30, now: new Date(now) });
  return (
    <>
      <span className="d4-dist-num">
        {hhmm(s.startTime)}–{hhmm(s.endTime)}
      </span>
      <span className="d4-meta">
        almoço {hhmm(s.lunchStart)}–{hhmm(s.lunchEnd)}
        {s.saturdayEnabled && s.saturdayStart && s.saturdayEnd ? ` · sáb ${hhmm(s.saturdayStart)}–${hhmm(s.saturdayEnd)}` : ""}
      </span>
      {alert ? (
        <span className="d4-meta d4-dist-alert" title={alert.title}>
          {alert.label}
        </span>
      ) : null}
    </>
  );
}

function Row({
  r,
  ctx,
  now,
  onEdit,
  onRedistribute,
}: {
  r: DistributionResponsibleDto;
  ctx: DistTabContext;
  now: number;
  onEdit: (r: DistributionResponsibleDto) => void;
  onRedistribute: (r: DistributionResponsibleDto) => void;
}) {
  const statusMut = useSetAgentStatus();
  const name = displayName(r);
  const isMe = r.userId === ctx.currentUserId;
  const online = (r.status ?? "OFFLINE") === "ONLINE";
  const canPresence = r.participates && (ctx.canManage || isMe);
  const canRedis = r.queueCount > 0;
  return (
    <tr>
      <td className="d4-stbl-main d4-dist-who">
        <div className="d4-dist-wh">
        <PersonAvatar r={r} size="md" />
        <span className="d4-dist-whon">
          <strong>
            {name}
            {isMe ? <span className="d4-meta"> (você)</span> : null}
          </strong>
          <span className="d4-meta">{r.email ?? r.role}</span>
        </span>
        </div>
      </td>
      <td data-label="Departamentos">
        <span className="d4-tags">
          {(r.departments ?? []).length ? (
            r.departments!.map((d) => (
              <DeptTag key={d.id} name={d.name} color={ctx.departments.find((x) => x.id === d.id)?.color} />
            ))
          ) : (
            <span className="d4-meta">—</span>
          )}
        </span>
      </td>
      <td data-label="Situação · CRM">
        <span className="d4-dist-stack">
          {r.participates ? <StatusBadge r={r} /> : <StatusBadge r={{ ...r, eligible: false, blockedReasons: ["INACTIVE"] }} />}
          <CrmBadge r={r} now={now} />
        </span>
      </td>
      <td data-label="Fila · peso">
        <span className="d4-dist-fila">
          <QueueBar count={r.queueCount} limit={r.queueLimit} />
          <span className="d4-dist-fnum">
            <span className="d4-dist-num">{r.queueCount}/</span>
            <span className="d4-dist-lim">
              <InlineQueueLimit userId={r.userId} value={r.queueLimit} canEdit={ctx.canManage} />
            </span>
          </span>
        </span>
        <span className="d4-meta">peso {r.volume}</span>
      </td>
      <td data-label="Perfil">{r.type ?? <span className="d4-meta">—</span>}</td>
      <td data-label="Expediente">
        <span className="d4-dist-stack">
          <ScheduleCell r={r} now={now} />
        </span>
      </td>
      <td data-label="Em pausa">
        <PauseSwitch r={r} canManage={ctx.canManage} />
      </td>
      <td className="d4-stbl-act">
        <span className="d4-dist-act">
        {ctx.canManage ? (
          <>
            <D4Tip label={`Editar ${name}`}>
              <button type="button" className="d4-btn" data-variant="icon" aria-label={`Editar ${name}`} onClick={() => onEdit(r)}>
                <IconPencil aria-hidden />
              </button>
            </D4Tip>
            <D4Tip label={`Redistribuir a fila de ${name}`}>
              <button
                type="button"
                className="d4-btn"
                data-variant="icon"
                aria-label={`Redistribuir a fila de ${name}`}
                aria-disabled={!canRedis}
                onClick={() => canRedis && onRedistribute(r)}
              >
                <IconArrowsShuffle aria-hidden />
              </button>
            </D4Tip>
          </>
        ) : null}
        {canPresence ? (
          <D4Menu
            label={`Mais ações de ${name}`}
            icon={IconDots}
            menuLabel={`Ações de ${name}`}
            items={[
              {
                label: online ? "Ficar offline" : "Ficar online",
                icon: online ? IconEyeOff : IconEye,
                onSelect: () =>
                  statusMut.mutate(
                    { userId: r.userId, status: online ? "OFFLINE" : "ONLINE" },
                    { onError: (e) => toast.error(e.message || "Erro ao alterar status.") },
                  ),
              },
            ]}
          />
        ) : null}
        </span>
      </td>
    </tr>
  );
}

export function TabEquipe({ ctx }: { ctx: DistTabContext }) {
  const now = useNow(30_000);
  const [search, setSearch] = useState("");
  const [presence, setPresence] = useState<PresenceKey | "all">("all");
  const [deptId, setDeptId] = useState("");
  const [eligibility, setEligibility] = useState<"" | "eligible" | "blocked">("");
  const [type, setType] = useState("");
  const [showAdmins, setShowAdmins] = useState(false);
  const [editing, setEditing] = useState<DistributionResponsibleDto | null>(null);
  const [redistributing, setRedistributing] = useState<DistributionResponsibleDto | null>(null);

  const rs = ctx.responsibles;
  const adminCount = rs.filter((r) => r.role === "ADMIN").length;
  const types = useMemo(
    () => Array.from(new Set(rs.map((r) => r.type).filter((t): t is string => !!t))).sort(),
    [rs],
  );
  const list = useMemo(() => {
    const base = filterResponsibles(rs, {
      search,
      presence: presence === "all" ? [] : [presence],
      eligibility: eligibility ? [eligibility] : [],
      types: type ? [type] : [],
      showAdmins,
    }).filter((r) => !deptId || r.departments?.some((d) => d.id === deptId));
    return sortByPresence(base);
  }, [rs, search, presence, eligibility, type, showAdmins, deptId]);
  const hasFilters = !!(search.trim() || presence !== "all" || deptId || eligibility || type);
  const clear = () => {
    setSearch("");
    setPresence("all");
    setDeptId("");
    setEligibility("");
    setType("");
  };
  const adminsLabel = `${showAdmins ? "Ocultar" : "Mostrar"} ${adminCount} ${adminCount === 1 ? "administrador" : "administradores"}${showAdmins ? "" : adminCount === 1 ? " oculto" : " ocultos"}`;
  const teamCount = showAdmins ? rs.length : rs.length - adminCount;

  if (ctx.viewMode === "leads") return <TabEquipeLeads ctx={ctx} />;

  return (
    <div className="d4-ag-body d4-dist-body">
      <div className="d4-ag-tools d4-dist-tools">
        <label className="d4-search d4-ag-search">
          <IconSearch aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar consultor"
            aria-label="Buscar consultor por nome, e-mail ou perfil"
            autoComplete="off"
          />
        </label>
        <div className="d4-seg d4-dist-pres" role="group" aria-label="Presença">
          {PRESENCE_SEG.map((p) => (
            <button key={p.id} type="button" className="d4-seg-item" aria-pressed={presence === p.id} onClick={() => setPresence(p.id)}>
              {p.label}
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
          aria-label="Elegibilidade"
          value={eligibility}
          onValueChange={(v) => setEligibility(v as typeof eligibility)}
          options={[
            { value: "", label: "Elegíveis e indisponíveis" },
            { value: "eligible", label: "Elegível" },
            { value: "blocked", label: "Indisponível" },
          ]}
        />
        {types.length > 0 ? (
          <D4Select
            className="d4-sel-sm"
            aria-label="Perfil"
            value={type}
            onValueChange={setType}
            options={[{ value: "", label: "Todos os perfis" }, ...types.map((t) => ({ value: t, label: t }))]}
          />
        ) : null}
        <span className="d4-tk-spacer" />
        {adminCount > 0 ? (
          <D4Tip label={adminsLabel}>
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              aria-pressed={showAdmins}
              aria-label={adminsLabel}
              onClick={() => setShowAdmins((v) => !v)}
            >
              {showAdmins ? <IconEye aria-hidden /> : <IconEyeOff aria-hidden />}
            </button>
          </D4Tip>
        ) : null}
        <span className="d4-meta" role="status">
          {num(list.length)} {list.length === 1 ? "consultor" : "consultores"}
          {hasFilters ? ` de ${num(teamCount)}` : ""}
        </span>
      </div>

      {list.length === 0 ? (
        <D4State
          icon={hasFilters ? IconUsers : IconUsers}
          title={hasFilters ? "Ninguém com esses filtros" : "Nenhum responsável disponível"}
          text={hasFilters ? "Mude a presença ou o departamento para ver a equipe." : "Quando houver consultores na distribuição, eles aparecem aqui."}
          actions={
            hasFilters ? (
              <button type="button" className="d4-btn" onClick={clear}>
                <IconX aria-hidden />
                <span>Limpar filtros</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <section className="d4-scard" aria-label="Consultores na distribuição">
        <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label="Tabela de consultores">
          <table className="d4-stbl d4-dist-table">
            <caption className="d4-sr">Consultores na distribuição</caption>
            <thead>
              <tr>
                <th scope="col">Consultor</th>
                <th scope="col">Departamentos</th>
                <th scope="col">Situação · CRM</th>
                <th scope="col" title="Fila de agora, limite (editável) e peso. Limite 0 = a pessoa não recebe.">
                  Fila · peso
                </th>
                <th scope="col">Perfil</th>
                <th scope="col">Expediente</th>
                <th scope="col">Em pausa</th>
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <Row key={r.userId} r={r} ctx={ctx} now={now} onEdit={setEditing} onRedistribute={setRedistributing} />
              ))}
            </tbody>
          </table>
        </div>
        </section>
      )}

      {editing ? (
        <EditResponsibleDialog
          responsible={editing}
          onClose={() => setEditing(null)}
          canEditCoverage={ctx.canOpen}
          onGo={
            ctx.canOpen
              ? (to) => {
                  setEditing(null);
                  if (to === "cobertura") return ctx.goTab("cobertura");
                  ctx.setViewMode(to);
                  ctx.goTab("equipe");
                }
              : undefined
          }
        />
      ) : null}
      {redistributing ? (
        <RedistributeDialog
          source={redistributing}
          candidates={rs.filter((r) => r.userId !== redistributing.userId)}
          onClose={() => setRedistributing(null)}
        />
      ) : null}
    </div>
  );
}
