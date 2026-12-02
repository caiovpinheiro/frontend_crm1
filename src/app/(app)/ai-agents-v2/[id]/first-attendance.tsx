"use client";

/**
 * Primeiro atendimento: quem passa a ser o dono quando o agente começa a
 * atender uma conversa. Campo opcional em `entry`: ausente = como hoje (assume
 * o que está sem dono ou com IA). A tela nunca grava o campo sozinha; escolher
 * "Como hoje (padrão)" remove a chave.
 */

import * as React from "react";

import { SelectNative } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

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
  const current = value === "conversation_only" ? "conversation_only" : FIRST_ATTENDANCE_DEFAULT;
  const hintId = `${id}-hint`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        Quem fica como dono
      </Label>
      <SelectNative id={id} aria-describedby={hintId} value={current} onChange={(e) => onChange(nextFirstAttendance(e.target.value))}>
        <option value={FIRST_ATTENDANCE_DEFAULT}>Como hoje (padrão)</option>
        <option value="conversation_only">Só atender</option>
      </SelectNative>
      <p id={hintId} className="text-xs text-muted-foreground">
        {current === "conversation_only"
          ? "O agente cuida da conversa. O dono do negócio e do contato não muda. Um dono humano nunca é trocado."
          : "Como sempre: o agente assume a conversa que está sem dono ou com um agente de IA. Um dono humano nunca é trocado."}
      </p>
    </div>
  );
}
