"use client";

/**
 * Primeiro atendimento: o que acontece com o dono do contato e do negócio
 * quando o agente começa a atender. A conversa sempre vai para o agente nos
 * dois modos. Campo opcional em `entry`: ausente = como hoje (vira dono do
 * contato e do negócio que estão sem dono ou com outro agente de IA). A tela nunca grava o campo sozinha; escolher
 * "Como hoje (padrão)" remove a chave.
 */

import * as React from "react";

import { FieldD4, Label, SelectNative } from "./form";
import { useAgentFormD4 } from "./form-context";

export type FirstAttendanceOwnership = "take_unowned" | "conversation_only";

export const FIRST_ATTENDANCE_DEFAULT = "__default__";

/** Só "Só atender" é escolha da tela; `take_unowned` é o mesmo que o padrão. */
export function nextFirstAttendance(choice: string): FirstAttendanceOwnership | undefined {
  return choice === "conversation_only" ? "conversation_only" : undefined;
}

export function FirstAttendanceField({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (v: FirstAttendanceOwnership | undefined) => void;
}) {
  const id = React.useId();
  const d4 = useAgentFormD4();
  const current = value === "conversation_only" ? "conversation_only" : FIRST_ATTENDANCE_DEFAULT;
  const hintId = `${id}-hint`;
  const select = (
    <SelectNative id={id} aria-describedby={d4 ? undefined : hintId} value={current} onChange={(e) => onChange(nextFirstAttendance(e.target.value))}>
      <option value={FIRST_ATTENDANCE_DEFAULT}>{d4 ? "Assumir só se não houver dono humano (padrão)" : "Como hoje (padrão)"}</option>
      <option value="conversation_only">Só atender</option>
    </SelectNative>
  );
  const hint =
    current === "conversation_only"
      ? "O agente atende a conversa. O dono do contato e do negócio não muda, mesmo que esteja sem dono."
      : d4
        ? "O agente atende a conversa e vira dono do contato e do negócio que estão sem dono ou com outro agente de IA. Um dono humano nunca é trocado."
        : "Como sempre: o agente atende a conversa e vira dono do contato e do negócio que estão sem dono ou com outro agente de IA. Um dono humano nunca é trocado.";
  if (d4) {
    return (
      <FieldD4 label="Quem fica como dono" hint={hint} controlId={id}>
        {select}
      </FieldD4>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        Quem fica como dono
      </Label>
      {select}
      <p id={hintId} className="text-xs text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}
