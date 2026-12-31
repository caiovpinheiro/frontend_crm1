"use client";

/**
 * Aba "Departamentos". Modo Inteligente: um cartão por departamento (liga/desliga
 * a distribuição dele e mostra os números da API). Modo Por Leads: as regras de
 * horário por departamento (switch geral, cartões, lista no diálogo da clássica).
 * No topo, "Como a conversa chega a um departamento" (modo, respeitar departamento
 * e destino sem departamento).
 */
import Link from "next/link";
import { useState } from "react";
import { IconBuilding, IconClockHour4, IconPlayerPlay, IconUsers } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Avatar, D4Badge, D4Field, D4Select, D4State } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { useUpdateDepartment, type Department } from "@/features/conversations-settings/hooks/use-departments";
import { useDistributionDepartmentStats } from "@/features/distribution/hooks";
import {
  useLeadsDepartmentRulesSummary,
  useLeadsSettings,
  useUpdateLeadsSettings,
} from "@/features/distribution/leads-hooks";
import {
  RulesDialog,
  formatNextChange,
  ruleLabel,
  weekdaysLabel,
} from "@/features/distribution/leads-department-rules-section";
import type { LeadsDepartmentSummaryDto } from "@/features/distribution/leads-types";
import { D4CardSkeleton } from "@/components/crm/d4/d4-skeleton";

import { DeptOrgCard } from "./dept-org-card";
import { DistSwitch, displayName, num } from "./dist-parts";
import type { DistTabContext } from "./tabs";
import { TEAM_DEPARTMENTS_HREF } from "./use-team-departments-access";

const noop = () => undefined;
const DEPT_PENDING =
  "O tipo, o que fazer quando ninguém pode receber e o alerta de espera ainda não mudam por departamento nesta tela.";
const MEMBERS_WHERE = "Os membros mudam em Configurações › Equipe › Departamentos";

const DAY_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "Seg a sex · 08:00–20:00" a partir do horário do departamento (padrão da clássica: seg–sex 09:00–18:00). */
function hoursLabel(d: Department): string {
  const h = d.operatingHours ?? { start: "09:00", end: "18:00", weekdays: [1, 2, 3, 4, 5] };
  const days = [...h.weekdays].sort((a, b) => a - b);
  const seguidos = days.length > 2 && days.every((x, i) => i === 0 || x === days[i - 1]! + 1);
  const dayStr = seguidos
    ? `${DAY_SHORT[days[0]!]} a ${DAY_SHORT[days.at(-1)!]}`
    : days.map((x) => DAY_SHORT[x]).join(", ");
  return `${dayStr.charAt(0).toUpperCase()}${dayStr.slice(1)} · ${h.start}–${h.end}`;
}

function DeptCard({ d, ctx, stat, locked }: { d: Department; ctx: DistTabContext; stat?: { distributed: number; distributedByAi: number; pending: number }; locked: boolean }) {
  const update = useUpdateDepartment();
  const on = !!d.distributionEnabled;
  const people = ctx.responsibles.filter((r) => r.departments?.some((x) => x.id === d.id));
  const eligible = people.filter((r) => r.participates && r.eligible).length;
  const members = d._count?.members ?? people.length;
  const toggle = () => {
    if (update.isPending || locked) return;
    update.mutate(
      { id: d.id, distributionEnabled: !on },
      { onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao atualizar departamento.") },
    );
  };
  const labelId = `d4-dist-dept-${d.id}`;
  return (
    <section className="d4-scard d4-dist-dept" data-off={on ? undefined : ""} aria-labelledby={labelId}>
      <header className="d4-scard-head">
        <span className="d4-scard-ic" aria-hidden>
          <IconBuilding />
        </span>
        <div className="d4-scard-t">
          <h2 id={labelId} className="d4-scard-title">
            {d.name}
          </h2>
          <p className="d4-meta">
            {num(members)} {members === 1 ? "membro" : "membros"} · {num(eligible)} {eligible === 1 ? "elegível" : "elegíveis"} agora
          </p>
        </div>
        {ctx.canManage ? (
          <span className="d4-swl">
            <DistSwitch checked={on} busy={update.isPending || locked} label={`Distribuição automática em ${d.name}`} onToggle={toggle} />
          </span>
        ) : (
          <D4Badge tone={on ? "success" : "neutral"}>{on ? "Ligada" : "Desligada"}</D4Badge>
        )}
      </header>
      <dl className="d4-ag-stats d4-dist-dstats">
        <div>
          <dt>Distribuídos</dt>
          <dd>{stat ? num(stat.distributed) : "—"}</dd>
        </div>
        <div>
          <dt>Pela Bwipo IA</dt>
          <dd>{stat ? num(stat.distributedByAi) : "—"}</dd>
        </div>
        <div>
          <dt>Pendentes</dt>
          <dd data-tone={stat && stat.pending > 0 ? "warning" : undefined}>{stat ? num(stat.pending) : "—"}</dd>
        </div>
      </dl>
      {/* Um selo só por cartão: os três campos têm o mesmo motivo. */}
      <D4Field label="Tipo de distribuição" badge={<D4PendingBadge title={DEPT_PENDING} />} disabled>
        <D4Select
          value=""
          disabled
          onValueChange={noop}
          options={[{ value: "", label: `${ctx.mode === "leads" ? "Por Leads" : "Inteligente"}, para a organização inteira` }]}
        />
      </D4Field>
      <div className="d4-dist-fg">
        <D4Field label="Se ninguém puder receber" disabled>
          <D4Select value="" disabled onValueChange={noop} options={[{ value: "", label: "—" }]} />
        </D4Field>
        <D4Field label="Alerta de espera" disabled>
          <D4Select value="" disabled onValueChange={noop} options={[{ value: "", label: "—" }]} />
        </D4Field>
      </div>
      <footer className="d4-dist-dfoot">
        <span className="d4-dist-avs" role="group" aria-label={`Membros: ${people.map(displayName).join(", ") || "nenhum"}`}>
          {people.slice(0, 5).map((r) => (
            <D4Avatar key={r.userId} name={displayName(r)} imageUrl={r.avatarUrl} size="xs" srLabel={false} />
          ))}
          {people.length > 5 ? <span className="d4-meta">+{people.length - 5}</span> : null}
        </span>
        <span className="d4-meta d4-dist-dhours">
          <IconClockHour4 aria-hidden /> {hoursLabel(d)}
        </span>
        <span className="d4-tk-spacer" />
        {ctx.canOpenTeamDepartments ? (
          <Link href={TEAM_DEPARTMENTS_HREF} className="d4-btn" data-variant="ghost" title={MEMBERS_WHERE}>
            <IconUsers aria-hidden />
            <span>Membros</span>
          </Link>
        ) : null}
        <button type="button" className="d4-btn" aria-haspopup="dialog" onClick={ctx.openSimulate}>
          <IconPlayerPlay aria-hidden />
          <span>Simular</span>
        </button>
      </footer>
      <p className="d4-meta">{MEMBERS_WHERE}</p>
    </section>
  );
}

function SmartDepartments({ ctx }: { ctx: DistTabContext }) {
  const stats = useDistributionDepartmentStats(true);
  const respect = ctx.settings?.respectDepartment ?? false;
  const byId = new Map((stats.data?.departments ?? []).map((s) => [s.departmentId, s]));
  if (ctx.departments.length === 0) {
    return (
      <D4State
        icon={IconBuilding}
        title="Nenhum departamento"
        text="Crie departamentos em Configurações → Equipe → Departamentos."
      />
    );
  }
  return (
    <>
      <p className="d4-meta">
        Ligue para o departamento distribuir automaticamente entre seus membros os leads roteados a ele. Desligado = leads desse
        departamento ficam na fila de espera.
        {respect ? "" : " Ligue “Respeitar o departamento da conversa” acima para usar estes botões."}
      </p>
      {stats.error ? <p className="d4-meta">Não foi possível carregar os números por departamento.</p> : null}
      <div className="d4-dist-depts-grid" data-locked={respect ? undefined : ""}>
        {ctx.departments.map((d) => (
          <DeptCard key={d.id} d={d} ctx={ctx} stat={byId.get(d.id)} locked={!respect} />
        ))}
      </div>
    </>
  );
}

function RuleCard({ dept, rulesEnabled, serverNow }: { dept: LeadsDepartmentSummaryDto; rulesEnabled: boolean; serverNow: string }) {
  const enabledRules = dept.rules.filter((r) => r.enabled);
  const state = !dept.hasEnabledRule
    ? { tone: "neutral" as const, text: "Sem regra" }
    : dept.availableNow
      ? { tone: "success" as const, text: rulesEnabled ? "Disponível" : "Disponível (regras desligadas)" }
      : { tone: "warning" as const, text: "Fora do horário" };
  const labelId = `d4-dist-lrule-${dept.departmentId}`;
  return (
    <section className="d4-scard d4-dist-dept" aria-labelledby={labelId}>
      <header className="d4-scard-head">
        <span className="d4-scard-ic" aria-hidden>
          <IconBuilding />
        </span>
        <div className="d4-scard-t">
          <h2 id={labelId} className="d4-scard-title">
            {dept.name}
          </h2>
          <p className="d4-meta">
            {enabledRules.length === 0
              ? "Não participa da distribuição"
              : enabledRules.map((r) => `${ruleLabel(r)} · ${weekdaysLabel(r.weekdays)}`).join(" · ")}
          </p>
        </div>
        <D4Badge tone={state.tone}>{state.text}</D4Badge>
      </header>
      <dl className="d4-ag-stats d4-dist-dstats" data-cols="4">
        <div>
          <dt>Consultores</dt>
          <dd>{num(dept.totalMembers)}</dd>
        </div>
        <div>
          <dt>Ativos</dt>
          <dd>{num(dept.activeMembers)}</dd>
        </div>
        <div>
          <dt>Inativos</dt>
          <dd>{num(dept.inactiveMembers)}</dd>
        </div>
        <div>
          <dt>Elegíveis</dt>
          <dd data-tone="primary">{num(dept.eligibleMembers)}</dd>
        </div>
      </dl>
      {dept.nextChangeAt ? (
        <p className="d4-meta d4-dist-dhours">
          <IconClockHour4 aria-hidden /> {dept.nextChangeKind === "activates" ? "Ativa " : "Encerra "}
          {formatNextChange(dept.nextChangeAt, serverNow)}
        </p>
      ) : null}
    </section>
  );
}

function LeadsDepartments({ ctx }: { ctx: DistTabContext }) {
  const summaryQ = useLeadsDepartmentRulesSummary();
  const settingsQ = useLeadsSettings();
  const updateSettings = useUpdateLeadsSettings();
  const [rulesOpen, setRulesOpen] = useState(false);
  const summary = summaryQ.data;
  const rulesEnabled =
    (updateSettings.isPending ? updateSettings.variables?.departmentRulesEnabled : undefined) ??
    settingsQ.data?.departmentRulesEnabled ??
    summary?.rulesEnabled ??
    false;
  const departments = summary?.departments ?? [];
  const busy = updateSettings.isPending || settingsQ.isLoading;

  const toggle = () => {
    if (busy) return;
    updateSettings.mutate(
      { departmentRulesEnabled: !rulesEnabled },
      {
        onSuccess: (data) =>
          toast.success(data.departmentRulesEnabled ? "Regras por departamento ligadas." : "Regras por departamento desligadas."),
        onError: (e) => toast.error(e.message || "Erro ao salvar."),
      },
    );
  };

  return (
    <>
      <section className="d4-scard" aria-label="Regras automáticas por departamento">
        <div className="d4-sopt d4-dist-opt" data-d4-wrap>
          <div className="d4-sopt-t">
            <span className="d4-sopt-title" id="d4-dist-rules-l">
              Regras automáticas por departamento
            </span>
            <span className="d4-meta">
              {rulesEnabled
                ? "Ligado: só consultores de departamento em horário ativo entram no sorteio."
                : "Desligado: o rodízio ignora departamentos e horários (comportamento padrão)."}
            </span>
          </div>
          <div className="d4-sopt-c">
            <button type="button" className="d4-btn" aria-haspopup="dialog" disabled={summaryQ.isLoading} onClick={() => setRulesOpen(true)}>
              <IconClockHour4 aria-hidden />
              <span>Regras de horário</span>
            </button>
            {ctx.canManage ? <DistSwitch checked={rulesEnabled} busy={busy} labelledBy="d4-dist-rules-l" onToggle={toggle} /> : null}
          </div>
        </div>
      </section>
      {summaryQ.isLoading ? (
        <D4CardSkeleton cards={3} label="Carregando os departamentos…" />
      ) : summaryQ.error ? (
        <D4State
          kind="error"
          icon={IconBuilding}
          title="Erro ao carregar os departamentos"
          text={summaryQ.error.message}
          actions={
            <button type="button" className="d4-btn" onClick={() => void summaryQ.refetch()}>
              Tentar de novo
            </button>
          }
        />
      ) : departments.length === 0 ? (
        <D4State
          icon={IconBuilding}
          title="Nenhum departamento"
          text="Cadastre departamentos e seus membros para usar as regras automáticas."
        />
      ) : (
        <div className="d4-dist-depts-grid">
          {departments.map((d) => (
            <RuleCard key={d.departmentId} dept={d} rulesEnabled={rulesEnabled} serverNow={summary?.serverNow ?? new Date().toISOString()} />
          ))}
        </div>
      )}
      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} departments={departments} canManage={ctx.canManage} />
    </>
  );
}

export function TabDepartamentos({ ctx }: { ctx: DistTabContext }) {
  return (
    <div className="d4-ag-body d4-dist-body">
      <DeptOrgCard ctx={ctx} />
      {ctx.viewMode === "leads" ? <LeadsDepartments ctx={ctx} /> : <SmartDepartments ctx={ctx} />}
    </div>
  );
}
