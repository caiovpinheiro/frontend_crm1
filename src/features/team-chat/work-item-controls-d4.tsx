"use client";

/**
 * Prazo e responsável do tópico na nova interface (D4). Só apresentação: quem
 * grava é quem chama (`onChange`), igual à versão clássica (`DatePicker` e
 * `DropdownMenu`). Calendário: `D4PeriodCalendar` numa `D4Layer`; responsável:
 * `D4OptionList` numa `D4ChoiceLayer`, com "Sem responsável" no topo.
 */
import { useRef, useState } from "react";
import { IconCalendar, IconUser } from "@tabler/icons-react";

import { D4Avatar, D4ChoiceLayer, D4OptionList, D4_NO_PERSON, d4PersonOptions, useD4Choice } from "@/components/crm/d4";
import { D4Layer } from "@/components/crm/d4/d4-layer";
import { D4PeriodCalendar } from "@/components/crm/d4/d4-period-calendar";
import { formatBr, todayIso } from "@/components/crm/d4/d4-period-presets";

import type { TeamChatPerson } from "./types";

export function DeadlineFieldD4({
  day,
  onPick,
  disabled,
}: {
  /** aaaa-mm-dd ou vazio. */
  day: string;
  /** aaaa-mm-dd; vazio limpa o prazo. */
  onPick: (day: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const today = todayIso();
  const pick = (next: string) => {
    setOpen(false);
    onPick(next);
  };
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="d4-btn d4-wi-date"
        data-empty={day ? undefined : ""}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={day ? `Prazo: ${formatBr(day)}` : "Definir prazo"}
        onClick={() => setOpen((o) => !o)}
      >
        <IconCalendar aria-hidden />
        <span>{day ? formatBr(day) : "Prazo"}</span>
      </button>
      <D4Layer open={open} onClose={() => setOpen(false)} anchor={ref} align="start" role="dialog" aria-label="Prazo" className="d4-wi-cal">
        <D4PeriodCalendar initialDay={day || today} from={day} to={day} anchor={null} today={today} onPick={pick} />
        <div className="d4-wi-cal-foot">
          <button type="button" className="d4-btn" data-variant="ghost" disabled={!day} onClick={() => pick("")}>
            Limpar
          </button>
          <button type="button" className="d4-btn" data-variant="ghost" onClick={() => pick(today)}>
            Hoje
          </button>
        </div>
      </D4Layer>
    </>
  );
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

export function AssigneePickerD4({
  people,
  loading,
  selected,
  onPick,
  disabled,
}: {
  people: readonly Pick<TeamChatPerson, "id" | "name" | "avatarUrl">[];
  loading: boolean;
  selected: { id: string; name: string } | null;
  onPick: (next: { id: string | null; name: string | null }) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(ref);
  const options = d4PersonOptions(
    people.map((p) => ({ id: p.id, name: p.name, imageUrl: p.avatarUrl })),
    { noneLabel: "Sem responsável" },
  );
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="d4-btn d4-wi-who"
        data-empty={selected ? undefined : ""}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={choice.open}
        aria-controls={choice.open ? choice.layer.id : undefined}
        aria-label={selected ? `Responsável: ${selected.name}` : "Definir responsável"}
        onClick={choice.toggle}
      >
        {selected ? (
          <>
            <D4Avatar name={selected.name} size="xs" srLabel={false} />
            <span>{firstName(selected.name)}</span>
          </>
        ) : (
          <>
            <IconUser aria-hidden />
            <span>Responsável</span>
          </>
        )}
      </button>
      <D4ChoiceLayer {...choice.layer} anchor={ref} label="Responsável do tópico" title="Responsável do tópico" align="end" className="d4-wi-who-layer">
        <D4OptionList
          options={options}
          label="Responsável do tópico"
          searchable
          searchPlaceholder="Buscar no sistema"
          loading={loading && people.length === 0}
          emptyText="Nenhum colega encontrado."
          value={selected?.id ?? D4_NO_PERSON}
          onValueChange={(v) => {
            choice.close();
            if (v === D4_NO_PERSON) {
              onPick({ id: null, name: null });
              return;
            }
            const person = people.find((p) => p.id === v);
            onPick({ id: v, name: person?.name ?? null });
          }}
        />
      </D4ChoiceLayer>
    </>
  );
}
