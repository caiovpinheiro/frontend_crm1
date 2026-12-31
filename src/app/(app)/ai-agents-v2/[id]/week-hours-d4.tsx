"use client";

/**
 * Expediente da equipe na D4 (protótipo d4-ag.js, cartão "Horário de
 * atendimento"): os sete dias, cada um com sua chave. Um dia pode ter mais de
 * um intervalo (almoço), como já era possível.
 */
import * as React from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconPlus, IconX } from "@tabler/icons-react";

import { Switch } from "./form";

export type WeekSlot = { day?: number; start?: string; end?: string; [k: string]: unknown };

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DAYS_LONG = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const dayOf = (s: WeekSlot) => Number(s.day ?? 1);

/** Põe os intervalos do dia depois dos dias anteriores, sem mexer nos outros. */
export function addSlots(slots: WeekSlot[], day: number, added: WeekSlot[]): WeekSlot[] {
  let at = 0;
  slots.forEach((s, i) => {
    if (dayOf(s) <= day) at = i + 1;
  });
  return [...slots.slice(0, at), ...added, ...slots.slice(at)];
}

export function WeekHoursD4({ slots, onChange }: { slots: WeekSlot[]; onChange: (next: WeekSlot[]) => void }) {
  // Desligar e ligar um dia sem sair da tela devolve os horários que ele tinha.
  const kept = React.useRef(new Map<number, WeekSlot[]>());
  const edit = (index: number, patch: WeekSlot) => onChange(slots.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const toggle = (day: number, on: boolean) => {
    if (on) {
      onChange(addSlots(slots, day, kept.current.get(day) ?? [{ day, start: "08:00", end: "18:00" }]));
      return;
    }
    kept.current.set(day, slots.filter((s) => dayOf(s) === day));
    onChange(slots.filter((s) => dayOf(s) !== day));
  };
  return (
    <ul className="d4-ag-days" aria-label="Dias e horários">
      {DAYS.map((label, day) => {
        const mine = slots.map((s, index) => ({ s, index })).filter(({ s }) => dayOf(s) === day);
        const on = mine.length > 0;
        return (
          <li key={day} className="d4-ag-day">
            <span className="d4-ag-strong">{label}</span>
            <Switch checked={on} onCheckedChange={(v) => toggle(day, v)} aria-label={`Atende ${DAYS_LONG[day]}`} />
            {on ? (
              <div className="d4-ag-slots">
                {mine.map(({ s, index }, n) => {
                  const which = mine.length > 1 ? `, intervalo ${n + 1}` : "";
                  return (
                    <div key={index} className="d4-ag-slot">
                      <input
                        type="time"
                        value={s.start ?? "08:00"}
                        aria-label={`${label}${which}: das`}
                        onChange={(e) => edit(index, { start: e.target.value })}
                      />
                      <span className="d4-ag-hint">às</span>
                      <input
                        type="time"
                        value={s.end ?? "18:00"}
                        aria-label={`${label}${which}: até`}
                        onChange={(e) => edit(index, { end: e.target.value })}
                      />
                      {n === 0 ? (
                        <D4Tip>
                          <button
                            type="button"
                            className="d4-btn"
                            data-variant="icon"
                            title="Adicionar intervalo"
                            aria-label={`Adicionar intervalo em ${DAYS_LONG[day]}`}
                            onClick={() => onChange(addSlots(slots, day, [{ day, start: "13:00", end: "18:00" }]))}
                          >
                            <IconPlus aria-hidden />
                          </button>
                        </D4Tip>
                      ) : (
                        <button
                          type="button"
                          className="d4-btn"
                          data-variant="icon"
                          aria-label={`Remover o intervalo ${n + 1} de ${DAYS_LONG[day]}`}
                          onClick={() => onChange(slots.filter((_, i) => i !== index))}
                        >
                          <IconX aria-hidden />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <span className="d4-ag-hint">Sem expediente</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
