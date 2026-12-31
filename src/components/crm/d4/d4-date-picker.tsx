"use client";

import * as React from "react";
import { IconCalendar } from "@tabler/icons-react";

import { useD4FieldContext } from "./d4-field";
import { D4Layer } from "./d4-layer";
import { D4PeriodCalendar } from "./d4-period-calendar";
import { formatBr, inBounds, isIso, todayIso } from "./d4-period-presets";
import { D4SelectTrigger } from "./d4-select";

export interface D4DatePickerProps {
  /** "aaaa-mm-dd" (ou ISO com hora: vale o dia). Vazio = sem data. */
  value?: string | null;
  /** "aaaa-mm-dd"; vazio limpa. */
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
  /** Limites "aaaa-mm-dd"; dias fora ficam desligados. */
  min?: string;
  max?: string;
  /** Lido como campo com valor (padrão: dentro de um `D4Field` ou com `id`). Sem isto é um botão, e o nome já traz o valor. */
  combobox?: boolean;
  "aria-label"?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
  "aria-describedby"?: string;
}

/**
 * Escolher UM dia na nova interface: gatilho com cara de campo e o mesmo mês do
 * seletor de período, na camada única (folha de baixo no celular).
 */
export function D4DatePicker({
  value,
  onChange,
  placeholder = "Selecionar data",
  className,
  disabled,
  id,
  min,
  max,
  combobox,
  ...aria
}: D4DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLButtonElement>(null);
  const inField = Boolean(useD4FieldContext());
  const today = todayIso();
  const day = value ? value.slice(0, 10) : "";
  const valid = isIso(day);
  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
  };
  return (
    <>
      <D4SelectTrigger
        ref={ref}
        role={(combobox ?? (Boolean(id) || inField)) ? "combobox" : undefined}
        id={id}
        disabled={disabled}
        {...aria}
        aria-haspopup="dialog"
        open={open}
        empty={!valid}
        icon={<IconCalendar />}
        className={className}
        onClick={() => setOpen((o) => !o)}
        onArrow={() => setOpen(true)}
      >
        {valid ? formatBr(day) : placeholder}
      </D4SelectTrigger>
      <D4Layer
        open={open}
        onClose={() => setOpen(false)}
        anchor={ref}
        role="dialog"
        aria-label="Calendário"
        className="d4-date-cal"
        // Quem ouve "clique fora" do calendário reconhece por aqui (ver `DATE_PICKER_PORTAL_SELECTOR`).
        data-date-picker-portal="d4"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <D4PeriodCalendar
          initialDay={valid ? day : today}
          from={valid ? day : ""}
          to={valid ? day : ""}
          anchor={null}
          today={today}
          min={min}
          max={max}
          onPick={pick}
        />
        <div className="d4-date-cal-foot">
          <button type="button" className="d4-btn" data-variant="ghost" disabled={!day} onClick={() => pick("")}>
            Limpar
          </button>
          <button
            type="button"
            className="d4-btn"
            data-variant="ghost"
            disabled={!inBounds(today, min, max)}
            onClick={() => pick(todayIso())}
          >
            Hoje
          </button>
        </div>
      </D4Layer>
    </>
  );
}
