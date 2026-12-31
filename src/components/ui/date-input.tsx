"use client";

import * as React from "react";

import { D4DatePicker } from "@/components/crm/d4/d4-date-picker";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

/** O que os campos de data usam do evento nativo: só o valor. */
type DateChange = { target: { value: string } };

export interface DateInputProps extends Omit<React.ComponentPropsWithoutRef<"input">, "type" | "value" | "onChange" | "min" | "max"> {
  type: "date" | "datetime-local";
  value: string;
  onChange: (e: DateChange) => void;
  min?: string;
  max?: string;
  /** O campo da interface atual (`Input`, `InputGlass`…). Padrão: `<input>`. */
  as?: React.ElementType;
  /** Classe do gatilho na nova interface. */
  d4ClassName?: string;
}

/**
 * Campo de data (e de data e hora) nas duas interfaces. Na atual é o campo nativo,
 * sem mudar nada. Na nova, o dia sai do calendário do app e a hora continua
 * nativa. O texto devolvido é o MESMO do campo nativo: "aaaa-mm-dd" ou
 * "aaaa-mm-ddThh:mm", vazio enquanto falta o dia ou a hora.
 */
export function DateInput({ as: Field = "input", d4ClassName, ...props }: DateInputProps) {
  const d4 = useUiD4Active();
  if (!d4) return <Field {...props} />;
  return <DateInputD4 {...props} className={d4ClassName} />;
}

const EMPTY = { day: "", time: "" };

function DateInputD4({
  type,
  value,
  onChange,
  min,
  max,
  className,
  id,
  disabled,
  "aria-label": label,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: Omit<DateInputProps, "as" | "d4ClassName">) {
  /** Só um dos dois foi escolhido: o valor da tela continua vazio, como no campo nativo. */
  const [half, setHalf] = React.useState(EMPTY);
  /** O último valor que este campo conhece: o da tela ou o que ele mesmo acabou de mandar. */
  const [known, setKnown] = React.useState(value);
  const [seen, setSeen] = React.useState(value);
  if (value !== seen) {
    setSeen(value);
    // Trocado por fora (outra conta, formulário limpo): a metade guardada era do valor antigo.
    if (value !== known) {
      setKnown(value);
      setHalf(EMPTY);
    }
  }
  const day = value ? value.slice(0, 10) : half.day;
  const time = value ? value.slice(11) : half.time;
  const emit = (next: string) => {
    setKnown(next);
    onChange({ target: { value: next } });
  };

  const picker = (
    <D4DatePicker
      combobox
      id={id}
      className={type === "date" ? className : undefined}
      disabled={disabled}
      min={min?.slice(0, 10)}
      max={max?.slice(0, 10)}
      aria-label={label}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      value={type === "date" ? value : day}
      onChange={(d) => {
        if (type === "date") return emit(d);
        // Limpar o dia limpa o campo inteiro.
        setHalf({ day: d, time: d ? time : "" });
        if (d && time) emit(`${d}T${time}`);
        else if (value) emit("");
      }}
    />
  );
  if (type === "date") return <span data-d4-date="" className="d4-date">{picker}</span>;
  return (
    <span data-d4-date="" className={cn("d4-date", className)}>
      {picker}
      <input
        type="time"
        className="d4-fld-ctl d4-date-time"
        aria-label={label ? `${label}: hora` : "Hora"}
        aria-invalid={invalid}
        disabled={disabled}
        value={time}
        onChange={(e) => {
          const t = e.target.value;
          setHalf({ day, time: t });
          if (day && t) emit(`${day}T${t}`);
          else if (value) emit("");
        }}
      />
    </span>
  );
}
