"use client";

/**
 * Miolo da janela "Distribuição de <pessoa>" na D4 (protótipo d4-dist.js `editDlg`).
 * Só desenho: os valores, a regra e o que grava são de `edit-responsible-dialog.tsx`.
 * Dias da semana e "aparece na cobertura" só mudam com o valor atual carregado e para quem
 * abre a janela do Expediente. Presença e cotas são leitura, com atalho para onde mudam.
 * O que só o CRM tem (peso por departamento) vem depois.
 */
import { useId, type ReactNode } from "react";
import { IconEye, IconEyeOff } from "@tabler/icons-react";

import { D4Field, D4Input, D4Select } from "@/components/crm/d4";
import type { DistributionResponsibleDto } from "@/features/distribution/types";

import { DistSwitch, PersonAvatar, StatusBadge, agoLabel, displayName } from "./dist-parts";
import { useNow } from "./use-now";

const PRESENCE = { ONLINE: "Online", AWAY: "Ausente", OFFLINE: "Offline" } as const;
const DAYS = [
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
];
// Fora do desenho, mas podem estar cadastrados pela janela do Expediente: aparecem só nesse caso.
const EXTRA_DAYS = [
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" },
];
// No sábado o servidor só olha a chave "Trabalha no sábado" (eligibility.ts:242): "Sáb" espelha a chave e não se marca aqui.
const SAT = 6;
const noop = () => undefined;

/** Atalhos da janela: Equipe em Inteligente, Equipe em Por Leads, ou Cobertura. */
export type EditShortcut = "smart" | "leads" | "cobertura";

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
  weekdays: number[];
  setWeekdays: (v: number[]) => void;
  /** `undefined` = a API não mandou o valor: somente leitura. */
  visible: boolean | undefined;
  setVisible: (v: boolean) => void;
  canEditCoverage: boolean;
  onGo?: (to: EditShortcut) => void;
}

function Opt({ title, hint, children }: { title: string; hint?: string; children: (labelId: string) => ReactNode }) {
  const id = useId();
  return (
    <li>
      <div className="d4-dist-fopt">
        <p className="d4-dist-foptt">
          <span id={id}>{title}</span>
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
  const { weekdays, visible, onGo } = p;
  const saved = r.schedule?.weekdays;
  const daysEditable = p.canEditCoverage && Array.isArray(saved);
  const days = [...DAYS, ...EXTRA_DAYS.filter((d) => saved?.includes(d.value))];
  const freeDays = weekdays.filter((d) => d !== SAT);
  const toggleDay = (day: number) =>
    p.setWeekdays(weekdays.includes(day) ? weekdays.filter((d) => d !== day) : [...weekdays, day].sort((a, b) => a - b));
  const goTeam = (view: "smart" | "leads", what: string) =>
    onGo ? (
      <button type="button" className="d4-link" aria-label={`Alterar em Equipe: ${what}`} onClick={() => onGo(view)}>
        Alterar em Equipe
      </button>
    ) : undefined;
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
        <Opt title="Aparece na lista de cobertura" hint="Desligado, a pessoa some da aba Cobertura.">
          {(id) =>
            p.canEditCoverage && visible !== undefined ? (
              <DistSwitch checked={visible} labelledBy={id} onToggle={() => p.setVisible(!visible)} />
            ) : (
              <span className="d4-meta">{visible === undefined ? "—" : visible ? "Sim" : "Não"}</span>
            )
          }
        </Opt>
      </ul>

      {r.systemOnline === undefined ? null : (
        <p className="d4-meta d4-dist-fnote">
          {r.systemOnline ? <IconEye aria-hidden /> : <IconEyeOff aria-hidden />}
          {r.systemOnline ? "Está com o CRM aberto agora." : `Sem o CRM aberto${seen ? ` · visto ${seen}` : ""}.`}
        </p>
      )}

      <div className="d4-dist-fg" data-cols="3">
        <D4Field label="Presença" hint={goTeam("smart", "presença")} disabled>
          <D4Select value="" disabled onValueChange={noop} options={[{ value: "", label: r.status ? PRESENCE[r.status] : "—" }]} />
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
        <D4Field label="Cotas por leads" hint={goTeam("leads", "cotas por leads")} disabled>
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
          {days.map((d) => {
            const on = d.value === SAT ? p.saturdayEnabled : weekdays.includes(d.value);
            // A API recusa expediente sem nenhum dia: o último marcado não sai.
            const off = d.value === SAT || !daysEditable || (on && freeDays.length === 1);
            return (
              <label key={d.value} className="d4-dist-chk" data-off={off ? "" : undefined}>
                <input type="checkbox" className="d4-check" checked={on} disabled={off} onChange={() => !off && toggleDay(d.value)} />
                <span>{d.label}</span>
              </label>
            );
          })}
        </div>
        {!saved ? (
          <p className="d4-meta">Sem expediente cadastrado: ao salvar, vale de segunda a sexta.</p>
        ) : daysEditable && freeDays.length === 1 ? (
          <p className="d4-meta">Deixe pelo menos um dia marcado.</p>
        ) : null}
        <p className="d4-meta">
          Sábado: use a opção abaixo. Domingo: altere em{" "}
          {onGo ? (
            <button type="button" className="d4-link" onClick={() => onGo("cobertura")}>
              Cobertura › Editar expediente
            </button>
          ) : (
            "Cobertura › Editar expediente"
          )}
        </p>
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
