"use client";

/**
 * Miolo da janela "Distribuição de <pessoa>" na D4 (protótipo d4-dist.js `editDlg`).
 * Só desenho: os valores, a regra e o que grava são de `edit-responsible-dialog.tsx`.
 * O que o protótipo tem e esta janela não grava fica à vista, desligado e com o selo.
 * O que só o CRM tem (peso por departamento) vem depois.
 */
import { useId, type ReactNode } from "react";
import { IconEye, IconEyeOff } from "@tabler/icons-react";

import { D4Field, D4Input, D4Select } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import type { DistributionResponsibleDto } from "@/features/distribution/types";

import { DistSwitch, PersonAvatar, StatusBadge, agoLabel, displayName, presenceOf } from "./dist-parts";
import { useNow } from "./use-now";

const PRESENCE = { online: "Online", away: "Ausente", offline: "Offline" } as const;
const DAYS = [
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
];
const noop = () => undefined;

export interface EditResponsibleD4Props {
  r: DistributionResponsibleDto;
  participates: boolean;
  setParticipates: (v: boolean) => void;
  paused: boolean;
  setPaused: (v: boolean) => void;
  queueLimit: string;
  setQueueLimit: (v: string) => void;
  volume: string;
  setVolume: (v: string) => void;
  type: string;
  setType: (v: string) => void;
  startTime: string;
  setStartTime: (v: string) => void;
  endTime: string;
  setEndTime: (v: string) => void;
  lunchStart: string;
  setLunchStart: (v: string) => void;
  lunchEnd: string;
  setLunchEnd: (v: string) => void;
  preLunchStop: string;
  setPreLunchStop: (v: string) => void;
  saturdayEnabled: boolean;
  setSaturdayEnabled: (v: boolean) => void;
  satStart: string;
  setSatStart: (v: string) => void;
  satEnd: string;
  setSatEnd: (v: string) => void;
  departments: { id: string; name: string }[] | undefined;
  departmentsLoading: boolean;
  deptIds: string[];
  toggleDept: (id: string) => void;
  deptWeights: Record<string, string>;
  setDeptWeight: (id: string, v: string) => void;
}

function Opt({ title, badge, hint, children }: { title: string; badge?: ReactNode; hint?: string; children: (labelId: string) => ReactNode }) {
  const id = useId();
  return (
    <li>
      <div className="d4-dist-fopt">
        <p className="d4-dist-foptt">
          <span id={id}>{title}</span> {badge}
        </p>
        {hint ? <p className="d4-meta">{hint}</p> : null}
      </div>
      {children(id)}
    </li>
  );
}

function Time({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  // O `required` vai no campo, não no rótulo: o asterisco não existe no protótipo.
  return (
    <D4Field label={label}>
      <D4Input type="time" value={value} onChange={(e) => onChange(e.target.value)} required={required} />
    </D4Field>
  );
}

export function EditResponsibleD4(p: EditResponsibleD4Props) {
  const { r } = p;
  const now = useNow(30_000);
  const seen = agoLabel(r.lastSeenAt, now);
  const weekdays = r.schedule?.weekdays ?? [1, 2, 3, 4, 5];
  const presence = presenceOf(r);
  const chosen = (p.departments ?? []).filter((d) => p.deptIds.includes(d.id));
  return (
    <div className="d4-dist-fb">
      <div className="d4-dist-fwho">
        <PersonAvatar r={r} size="lg" />
        <div>
          <p>
            <strong>{displayName(r)}</strong>
          </p>
          {r.name && r.email ? <p className="d4-meta">{r.email}</p> : null}
        </div>
        <StatusBadge r={r} />
      </div>

      <ul className="d4-dist-fopts">
        <Opt title="Participa da distribuição" hint="Desligado, a pessoa não recebe nada sozinha.">
          {(id) => <DistSwitch checked={p.participates} labelledBy={id} onToggle={() => p.setParticipates(!p.participates)} />}
        </Opt>
        <Opt title="Em pausa" hint="Pausa curta: continua no time, mas fica fora da vez.">
          {(id) => <DistSwitch checked={p.paused} labelledBy={id} onToggle={() => p.setPaused(!p.paused)} />}
        </Opt>
        <Opt
          title="Aparece na lista de cobertura"
          badge={<D4PendingBadge title="Esta janela ainda não mostra nem muda isso. Na aba Cobertura dá para ver quem está oculto." />}
          hint="Desligado, a pessoa some da aba Cobertura."
        >
          {() => <span className="d4-meta">—</span>}
        </Opt>
      </ul>

      {r.systemOnline === undefined ? null : (
        <p className="d4-meta d4-dist-fnote">
          {r.systemOnline ? <IconEye aria-hidden /> : <IconEyeOff aria-hidden />}
          {r.systemOnline ? "Está com o CRM aberto agora." : `Sem o CRM aberto${seen ? ` · visto ${seen}` : ""}.`}
        </p>
      )}

      <div className="d4-dist-fg" data-cols="3">
        <D4Field
          label="Presença"
          badge={<D4PendingBadge title="A presença não muda por esta janela. Quem tem permissão muda no menu de ações da pessoa, na aba Equipe." />}
          disabled
        >
          <D4Select value={presence} disabled onValueChange={noop} options={[{ value: presence, label: PRESENCE[presence] }]} />
        </D4Field>
        <D4Field label="Limite de fila" hint="Com a fila cheia, a pessoa sai da vez. Com 0, não recebe.">
          <D4Input type="number" min={0} value={p.queueLimit} onChange={(e) => p.setQueueLimit(e.target.value)} />
        </D4Field>
        <D4Field label="Perfil" optional>
          <D4Input value={p.type} placeholder="Ex.: vendas" onChange={(e) => p.setType(e.target.value)} />
        </D4Field>
      </div>

      <div className="d4-dist-fg">
        <D4Field label="Peso no rodízio" hint="Quem tem peso maior recebe mais.">
          <D4Input type="number" min={1} value={p.volume} onChange={(e) => p.setVolume(e.target.value)} />
        </D4Field>
        <D4Field
          label="Cotas por leads"
          badge={<D4PendingBadge title="As cotas não mudam por esta janela. Elas ficam na aba Equipe, em Ver: Por Leads." />}
          disabled
        >
          <D4Select value="" disabled onValueChange={noop} options={[{ value: "", label: "—" }]} />
        </D4Field>
      </div>

      <fieldset className="d4-dist-fs">
        <legend>Departamentos</legend>
        {p.departmentsLoading ? (
          <p className="d4-meta">Carregando…</p>
        ) : (p.departments?.length ?? 0) === 0 ? (
          <p className="d4-meta">Nenhum departamento cadastrado.</p>
        ) : (
          <>
            <div className="d4-dist-chks">
              {p.departments?.map((d) => (
                <label key={d.id} className="d4-dist-chk">
                  <input type="checkbox" className="d4-check" checked={p.deptIds.includes(d.id)} onChange={() => p.toggleDept(d.id)} />
                  <span>{d.name}</span>
                </label>
              ))}
            </div>
            <p className="d4-meta">A pessoa só recebe leads dos departamentos marcados.</p>
          </>
        )}
      </fieldset>

      <fieldset className="d4-dist-fs">
        <legend>Expediente</legend>
        <div className="d4-dist-fg" data-cols="4">
          <Time label="Início" value={p.startTime} onChange={p.setStartTime} required />
          <Time label="Almoço começa" value={p.lunchStart} onChange={p.setLunchStart} required />
          <Time label="Almoço termina" value={p.lunchEnd} onChange={p.setLunchEnd} required />
          <Time label="Fim" value={p.endTime} onChange={p.setEndTime} required />
        </div>
        <div className="d4-dist-chks" role="group" aria-label="Dias da semana">
          {DAYS.map((d) => (
            <label key={d.value} className="d4-dist-chk" data-off="">
              <input type="checkbox" className="d4-check" checked={weekdays.includes(d.value)} disabled readOnly />
              <span>{d.label}</span>
            </label>
          ))}
          <D4PendingBadge title="Os dias da semana ainda não mudam por esta janela. Aqui aparecem os que já valem." />
        </div>
        <ul className="d4-dist-fopts">
          <Opt title="Trabalha no sábado" hint="No sábado vale o horário próprio, sem almoço.">
            {(id) => <DistSwitch checked={p.saturdayEnabled} labelledBy={id} onToggle={() => p.setSaturdayEnabled(!p.saturdayEnabled)} />}
          </Opt>
        </ul>
        {p.saturdayEnabled ? (
          <div className="d4-dist-fg">
            <Time label="Sábado, início" value={p.satStart} onChange={p.setSatStart} />
            <Time label="Sábado, fim" value={p.satEnd} onChange={p.setSatEnd} />
          </div>
        ) : null}
        <D4Field
          label="Parar de receber antes do almoço e do fim (minutos)"
          hint="Evita que um lead chegue em cima da saída. O padrão é 30. Com 0, a pessoa só para no intervalo de almoço."
        >
          <D4Input type="number" min={0} max={180} value={p.preLunchStop} onChange={(e) => p.setPreLunchStop(e.target.value)} />
        </D4Field>
      </fieldset>

      {chosen.length > 0 ? (
        <fieldset className="d4-dist-fs">
          <legend>Peso por departamento</legend>
          <div className="d4-dist-fg">
            {chosen.map((d) => (
              <D4Field key={d.id} label={d.name}>
                <D4Input
                  type="number"
                  min={1}
                  max={100}
                  inputMode="numeric"
                  aria-label={`Peso em ${d.name}`}
                  placeholder={p.volume || "1"}
                  value={p.deptWeights[d.id] ?? ""}
                  onChange={(e) => p.setDeptWeight(d.id, e.target.value)}
                />
              </D4Field>
            ))}
          </div>
          <p className="d4-meta">Vale só naquele departamento: com peso 3, a pessoa tem três chances para cada uma de quem tem peso 1. Vazio usa o peso no rodízio.</p>
        </fieldset>
      ) : null}
    </div>
  );
}
