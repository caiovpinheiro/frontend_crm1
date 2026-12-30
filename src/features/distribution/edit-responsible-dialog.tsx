"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconLoader2, IconX } from "@tabler/icons-react";
import { toast } from "sonner";
import { useModalA11y } from "@/features/distribution/use-modal-a11y";
import { useSheetOpenMark } from "@/components/crm/d4/d4-sheet-open";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";
import { DialogDiscardPrompt } from "@/components/ui/dialog-discard";
import { EditResponsibleD4, type EditShortcut } from "@/app/(app)/widgets/distribution/d4/edit-responsible-d4";
import { firstName } from "@/app/(app)/widgets/distribution/d4/dist-parts";
import { useUpdateResponsible } from "@/features/distribution/hooks";
import { type DistributionResponsibleDto } from "@/features/distribution/types";
import { useDepartments } from "@/features/conversations-settings/hooks/use-departments";
import { buildDepartmentWeights } from "@/features/distribution/department-weights";

export function EditResponsibleDialog({
  responsible,
  onClose,
  canEditCoverage = false,
  onGo,
}: {
  responsible: DistributionResponsibleDto;
  onClose: () => void;
  /** Só D4: pode mudar dias e "aparece na cobertura" (quem abre a janela do Expediente na aba Cobertura). */
  canEditCoverage?: boolean;
  /** Só D4: atalhos para onde presença, cotas e fim de semana mudam. Com mudança não salva, pergunta antes. */
  onGo?: (to: EditShortcut) => void;
}) {
  const updateMut = useUpdateResponsible();
  const deptsQuery = useDepartments();
  const [participates, setParticipates] = useState(responsible.participates);
  const [paused, setPaused] = useState(responsible.paused);
  const [queueLimit, setQueueLimit] = useState(String(responsible.queueLimit));
  const [volume, setVolume] = useState(String(responsible.volume ?? 1));
  const [type, setType] = useState(responsible.type ?? "");
  const [lunchStart, setLunchStart] = useState(
    responsible.schedule?.lunchStart ?? "12:00",
  );
  const [lunchEnd, setLunchEnd] = useState(
    responsible.schedule?.lunchEnd ?? "13:00",
  );
  const [startTime, setStartTime] = useState(
    responsible.schedule?.startTime ?? "08:00",
  );
  const [endTime, setEndTime] = useState(
    responsible.schedule?.endTime ?? "18:00",
  );
  const [preLunchStop, setPreLunchStop] = useState(
    String(responsible.preLunchStopMinutes ?? 30),
  );
  const [saturdayEnabled, setSaturdayEnabled] = useState(
    responsible.schedule?.saturdayEnabled ?? false,
  );
  const [satStart, setSatStart] = useState(
    responsible.schedule?.saturdayStart ?? "09:00",
  );
  const [satEnd, setSatEnd] = useState(
    responsible.schedule?.saturdayEnd ?? "13:00",
  );
  // Só a D4 muda estes dois; na clássica seguem o valor recebido.
  const [weekdays, setWeekdays] = useState<number[]>(
    responsible.schedule?.weekdays ?? [1, 2, 3, 4, 5],
  );
  const [visible, setVisible] = useState(responsible.visibleInCoverage);
  const [deptIds, setDeptIds] = useState<string[]>(
    responsible.departments?.map((d) => d.id) ?? [],
  );
  // Peso por departamento: "" = usa o peso geral.
  const [deptWeights, setDeptWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (responsible.departments ?? []).map((d) => [
        d.id,
        d.weight != null ? String(d.weight) : "",
      ]),
    ),
  );

  // Retrato dos campos para saber se há mudança não salva (a ordem de marcar não conta).
  const fields = JSON.stringify([
    participates, paused, queueLimit, volume, type, startTime, endTime, lunchStart, lunchEnd, preLunchStop,
    saturdayEnabled, satStart, satEnd, visible,
    [...weekdays].sort(),
    [...deptIds].sort(),
    Object.entries(deptWeights).filter(([, v]) => v !== "").sort(([a], [b]) => a.localeCompare(b)),
  ]);
  const [initialFields] = useState(fields);
  const [leaving, setLeaving] = useState<EditShortcut | null>(null);
  // Esc com a pergunta aberta responde só a ela (o valor cai depois do evento que a fechou).
  const asking = useRef(false);
  const go = onGo
    ? (to: EditShortcut) => {
        if (fields === initialFields) return onGo(to);
        asking.current = true;
        setLeaving(to);
      }
    : undefined;
  const answerLeave = (discard: boolean) => {
    const to = leaving;
    setLeaving(null);
    window.setTimeout(() => {
      asking.current = false;
    }, 0);
    if (discard && to) onGo?.(to);
  };

  const toggleDept = (id: string) =>
    setDeptIds((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !asking.current) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const panelRef = useRef<HTMLFormElement>(null);
  // Foco preso, devolvido e atributos de diálogo valem só na D4: a interface atual fica como era.
  const d4 = useUiD4Active();
  // Janela própria (não é <dialog>): no celular, avisos sobem ao topo e não cobrem o Salvar.
  useSheetOpenMark(d4);
  useModalA11y(panelRef, d4);

  if (typeof document === "undefined") return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = Math.max(0, Math.floor(Number(queueLimit) || 0));
    const weight = Math.max(1, Math.floor(Number(volume) || 1));
    const departmentWeights = buildDepartmentWeights(deptIds, deptWeights);
    const preMins = Math.min(
      180,
      Math.max(0, Math.floor(Number(preLunchStop) || 0)),
    );
    const toHhmm = (v: string) => v.slice(0, 5);
    updateMut.mutate(
      {
        userId: responsible.userId,
        input: {
          participates,
          // Vai só quando mudou: sem mexer, o corpo é o de sempre.
          ...(visible !== responsible.visibleInCoverage ? { visibleInCoverage: visible } : {}),
          paused,
          queueLimit: limit,
          volume: weight,
          type: type.trim() || null,
          departmentIds: deptIds,
          departmentWeights,
          preLunchStopMinutes: preMins,
          schedule: {
            lunchStart: toHhmm(lunchStart),
            lunchEnd: toHhmm(lunchEnd),
            startTime: toHhmm(startTime),
            endTime: toHhmm(endTime),
            timezone: responsible.schedule?.timezone ?? "America/Sao_Paulo",
            weekdays,
            saturdayEnabled,
            saturdayStart: toHhmm(satStart),
            saturdayEnd: toHhmm(satEnd),
          },
        },
      },
      {
        onSuccess: () => {
          toast.success("Responsável atualizado.");
          onClose();
        },
        onError: (err) => toast.error(err.message || "Erro ao atualizar."),
      },
    );
  };

  if (d4) {
    const panel = createPortal(
      // O papel de diálogo não vale em `form`: fica no fundo que envolve o painel.
      <div
        data-d4-part="dlg"
        role="dialog"
        aria-modal
        aria-labelledby="d4-edit-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <form ref={panelRef} tabIndex={-1} data-d4-part="dlg-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSave} className="d4-dist-form">
          <div className="d4-dist-fh">
            <div>
              <h2 id="d4-edit-title" data-d4-part="dlg-title">
                Distribuição de {firstName(responsible.name, responsible.email)}
              </h2>
              <p data-d4-part="dlg-desc">Vale para todos os departamentos da pessoa.</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar" data-d4-part="dlg-close">
              <IconX aria-hidden />
            </button>
          </div>
          <EditResponsibleD4
            r={responsible}
            {...{ participates, setParticipates, paused, setPaused, queueLimit, setQueueLimit, volume, setVolume, type, setType }}
            {...{ startTime, setStartTime, endTime, setEndTime, lunchStart, setLunchStart, lunchEnd, setLunchEnd, preLunchStop, setPreLunchStop }}
            {...{ saturdayEnabled, setSaturdayEnabled, satStart, setSatStart, satEnd, setSatEnd, deptIds, toggleDept, deptWeights }}
            {...{ weekdays, setWeekdays, visible, setVisible, canEditCoverage, onGo: go }}
            departments={deptsQuery.data}
            departmentsLoading={deptsQuery.isLoading}
            setDeptWeight={(id, v) => setDeptWeights((cur) => ({ ...cur, [id]: v }))}
          />
          <div data-d4-part="dlg-foot" className="flex justify-end gap-2">
            <button type="button" data-d4-role="cancel" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" disabled={updateMut.isPending}>
              {updateMut.isPending ? <IconLoader2 size={16} className="animate-spin" aria-hidden /> : null}
              Salvar
            </button>
          </div>
        </form>
      </div>,
      document.body,
    );
    // Fora do painel: o clique na pergunta não pode chegar ao fundo dele, que fecha a janela.
    return (
      <>
        {panel}
        {leaving ? <DialogDiscardPrompt onAnswer={answerLeave} /> : null}
      </>
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] p-6 shadow-[var(--glass-shadow)]"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
              Editar responsável
            </h2>
            <p className="font-body text-[13px] text-[var(--text-muted)]">
              {responsible.name ?? responsible.email ?? "—"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--glass-bg-overlay)]"
            aria-label="Fechar"
          >
            <IconX size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <ToggleField
            label="Ativo na distribuição"
            hint="Desligado = inativo (não recebe leads)."
            checked={participates}
            onChange={setParticipates}
          />
          <ToggleField
            label="Em pausa"
            hint="Pausa temporária — não recebe leads enquanto ativa."
            checked={paused}
            onChange={setPaused}
          />

          <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)]/40 p-3">
            <span className="font-body text-[12px] font-semibold text-[var(--text-secondary)]">
              Expediente
            </span>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--text-muted)]">Início</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                  required
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--text-muted)]">Saída</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                  required
                />
              </label>
            </div>
            <span className="font-body text-[12px] font-semibold text-[var(--text-secondary)]">
              Almoço
            </span>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--text-muted)]">Início</span>
                <input
                  type="time"
                  value={lunchStart}
                  onChange={(e) => setLunchStart(e.target.value)}
                  className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                  required
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--text-muted)]">Fim</span>
                <input
                  type="time"
                  value={lunchEnd}
                  onChange={(e) => setLunchEnd(e.target.value)}
                  className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                  required
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[var(--text-muted)]">
                Parar de receber leads (min antes do almoço e da saída)
              </span>
              <input
                type="number"
                min={0}
                max={180}
                value={preLunchStop}
                onChange={(e) => setPreLunchStop(e.target.value)}
                className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
              />
              <span className="text-[11px] text-[var(--text-muted)]">
                Default 30. Ex.: almoço 12:00 e saída 18:00 com 30 min → para às
                11:30 e às 17:30. 0 = só no intervalo de almoço (sem pré-corte).
              </span>
            </label>
          </div>

          <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)]/40 p-3">
            <ToggleField
              label="Trabalha no sábado"
              hint="Ligado = fica elegível no sábado dentro do horário abaixo (sem almoço). Desligado = sábado fora do expediente."
              checked={saturdayEnabled}
              onChange={setSaturdayEnabled}
            />
            <div
              className={cn(
                "grid grid-cols-2 gap-2 transition-opacity",
                saturdayEnabled ? "" : "pointer-events-none opacity-50",
              )}
            >
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--text-muted)]">Início</span>
                <input
                  type="time"
                  value={satStart}
                  onChange={(e) => setSatStart(e.target.value)}
                  className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--text-muted)]">Saída</span>
                <input
                  type="time"
                  value={satEnd}
                  onChange={(e) => setSatEnd(e.target.value)}
                  className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                />
              </label>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-body text-[12px] font-semibold text-[var(--text-secondary)]">
              Limite de fila (conversas aguardando resposta)
            </span>
            <input
              type="number"
              min={0}
              value={queueLimit}
              onChange={(e) => setQueueLimit(e.target.value)}
              className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
            />
            <span className="text-[11px] text-[var(--text-muted)]">
              Máximo de cards Entrada + Aguardando. Ao atingir, para de receber
              até a fila cair. 0 = não recebe.
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body text-[12px] font-semibold text-[var(--text-secondary)]">
              Peso (volume)
            </span>
            <input
              type="number"
              min={1}
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
              className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
            />
            <span className="text-[11px] text-[var(--text-muted)]">
              Peso geral no rateio entre consultores elegíveis. Maior = recebe
              mais. Pode ser trocado por departamento logo abaixo.
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body text-[12px] font-semibold text-[var(--text-secondary)]">
              Tipo / segmento (opcional)
            </span>
            <input
              type="text"
              value={type}
              onChange={(e) => setType(e.target.value)}
              placeholder="ex.: inbound, vendas, suporte"
              className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-2 font-body text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="font-body text-[12px] font-semibold text-[var(--text-secondary)]">
              Departamentos (o que este consultor recebe)
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              O consultor só recebe leads roteados para os departamentos marcados.
            </span>
            {deptsQuery.isLoading ? (
              <p className="py-1 text-[12px] text-[var(--text-muted)]">Carregando…</p>
            ) : (deptsQuery.data?.length ?? 0) === 0 ? (
              <p className="py-1 text-[12px] text-[var(--text-muted)]">
                Nenhum departamento cadastrado.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {deptsQuery.data?.map((d) => {
                  const on = deptIds.includes(d.id);
                  return (
                    <span key={d.id} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleDept(d.id)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-display text-[12px] font-bold transition-colors",
                          on
                            ? "border-[var(--brand-primary)] bg-[var(--color-primary-soft)] text-[var(--brand-primary)]"
                            : "border-[var(--glass-border)] bg-[var(--glass-bg-base)] text-[var(--text-secondary)] hover:bg-[var(--glass-bg-overlay)]",
                        )}
                      >
                        {on && <IconCheck size={12} stroke={2.4} />}
                        {d.name}
                      </button>
                      {on && (
                        <input
                          type="number"
                          min={1}
                          max={100}
                          inputMode="numeric"
                          aria-label={`Peso em ${d.name}`}
                          title={`Peso em ${d.name} (vazio = peso geral)`}
                          placeholder={volume || "1"}
                          value={deptWeights[d.id] ?? ""}
                          onChange={(e) =>
                            setDeptWeights((cur) => ({
                              ...cur,
                              [d.id]: e.target.value,
                            }))
                          }
                          className="w-14 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-1.5 py-1 text-center font-body text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--brand-primary)]"
                        />
                      )}
                    </span>
                  );
                })}
              </div>
            )}
            {deptIds.length > 0 && (
              <span className="text-[11px] text-[var(--text-muted)]">
                O número ao lado de cada departamento é o peso só ali: 3 = 3
                chances para cada 1 de um colega com peso 1. Vazio = Peso
                (volume).
              </span>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full border border-[var(--glass-border)] px-4 py-2 font-body text-[13px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--glass-bg-overlay)]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={updateMut.isPending}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 py-2 font-display text-[13px] font-bold text-white disabled:opacity-50"
          >
            {updateMut.isPending && <IconLoader2 size={15} className="animate-spin" />}
            Salvar
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

function ToggleField({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-body text-[13px] font-semibold text-[var(--text-primary)]">{label}</p>
        <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors",
          checked
            ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]"
            : "border-[var(--text-muted)]/40 bg-[var(--text-muted)]/25",
        )}
      >
        <span
          className={cn(
            "absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border border-black/10 bg-white shadow-sm transition-all",
            checked ? "right-0.5" : "left-0.5",
          )}
        />
      </button>
    </div>
  );
}


