"use client";

/**
 * Quem passa a ser o dono ao transferir para um destino (conversa, contato e
 * negócios). Opcional em cada destino: campo ausente = comportamento de sempre
 * ("Como hoje"). A tela nunca grava o campo sozinha; escolher "Como hoje"
 * remove a chave do destino em vez de gravar um valor padrão.
 */

import * as React from "react";

import { FieldD4, Label, SelectNative } from "./form";
import { useAgentFormD4 } from "./form-context";

export type DestinationOwnership = "follow_department" | "conversation_only" | "take_over" | "take_over_unless_human";

export type DestinationValue = { type?: string; id?: string; message?: string; ownership?: DestinationOwnership; [k: string]: unknown };

/** Valor da lista que representa "campo ausente". Nunca vai para a configuração. */
export const OWNERSHIP_DEFAULT = "__default__";

export const OWNERSHIP_OPTIONS: Array<{ value: DestinationOwnership; label: string; hint: string }> = [
  { value: "follow_department", label: "Seguir o departamento", hint: "Vale a regra de dono do cadastro do departamento que recebe." },
  { value: "conversation_only", label: "Só atender", hint: "Quem recebe cuida da conversa. O dono do negócio e do contato não muda." },
  {
    value: "take_over",
    label: "Assumir tudo",
    hint: "A conversa, os negócios abertos e o contato passam para quem recebe. Atenção: pode trocar um dono humano.",
  },
  {
    value: "take_over_unless_human",
    label: "Assumir só se não houver dono humano",
    hint: "A conversa passa para quem recebe. Contato e negócio só mudam se não tiverem dono ou se o dono for um agente de IA.",
  },
];

const VALID = new Set<string>(OWNERSHIP_OPTIONS.map((o) => o.value));

export function isOwnership(v: unknown): v is DestinationOwnership {
  return typeof v === "string" && VALID.has(v);
}

/** Tipos de destino que escolhem um dono. Automação não recebe a conversa. */
export function destinationHasOwnership(type: string | undefined): boolean {
  return type === "department" || type === "distribution_rule" || type === "user" || type === "ai_agent";
}

export type DestinationChange =
  | { kind: "type"; type: string }
  | { kind: "id"; id: string }
  | { kind: "message"; message: string }
  | { kind: "ownership"; ownership: string | undefined };

/**
 * Próximo valor do destino. A escolha de dono é do destino em que foi feita:
 * trocar o tipo ou o id descarta a escolha (nunca herda para outro destino) e
 * a tela volta a "Como hoje". Editar a mensagem preserva tudo o que já existe.
 */
export function nextDestination(value: DestinationValue | null | undefined, change: DestinationChange): DestinationValue {
  const cur = value ?? {};
  const kind = cur.type ?? "department";
  switch (change.kind) {
    case "type":
      return { type: change.type };
    case "id": {
      const { ownership: _drop, ...rest } = cur;
      void _drop;
      return { ...rest, type: kind, id: change.id, message: cur.message };
    }
    case "message":
      return { ...cur, type: kind, id: cur.id ?? "", message: change.message };
    case "ownership": {
      const { ownership: _drop, ...rest } = cur;
      void _drop;
      const next: DestinationValue = { ...rest, type: kind };
      if (cur.id !== undefined) next.id = cur.id;
      if (isOwnership(change.ownership)) next.ownership = change.ownership;
      return next;
    }
  }
}

export function ownershipSelectValue(ownership: unknown): string {
  return isOwnership(ownership) ? ownership : OWNERSHIP_DEFAULT;
}

/** Nova interface: o que acontece de fato sem escolha no destino (motor: `routeToDestination`). */
export function ownershipDefaultD4(type: string | undefined): { label: string; hint: string } {
  if ((type ?? "department") === "department")
    return {
      label: "Usar a regra do agente (padrão)",
      hint: "Vale o que está em “O que transferir”, em “Como a conversa entra no departamento”.",
    };
  if (type === "distribution_rule")
    return {
      label: "Só a conversa (padrão)",
      hint: "A conversa passa para a pessoa que a regra escolher. O dono do negócio e do contato não muda. Sem ninguém disponível, a conversa vai para a fila.",
    };
  return { label: "Só a conversa (padrão)", hint: "Quem recebe cuida da conversa. O dono do negócio e do contato não muda." };
}

export function DestinationOwnershipField({
  value,
  onChange,
  idPrefix,
  agentTransferScope = false,
}: {
  value: DestinationValue | null | undefined;
  onChange: (v: DestinationValue) => void;
  idPrefix: string;
  /** O agente já usa "O que transferir" (só vale em departamento). */
  agentTransferScope?: boolean;
}) {
  const d4 = useAgentFormD4();
  const current = ownershipSelectValue(value?.ownership);
  const option = OWNERSHIP_OPTIONS.find((o) => o.value === current);
  const standard = d4 ? ownershipDefaultD4(value?.type) : { label: "Como hoje (padrão)", hint: "Sem escolha aqui, vale o que já valia. Nada muda para quem não mexer." };
  const selectId = `${idPrefix}-ownership`;
  const hintId = `${idPrefix}-ownership-hint`;
  const select = (
    <SelectNative
      id={selectId}
      aria-describedby={d4 ? undefined : hintId}
      value={current}
      onChange={(e) => {
        const v = e.target.value;
        onChange(nextDestination(value, { kind: "ownership", ownership: v === OWNERSHIP_DEFAULT ? undefined : v }));
      }}
    >
      <option value={OWNERSHIP_DEFAULT}>{standard.label}</option>
      {OWNERSHIP_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </SelectNative>
  );
  const hint =
    (option ? option.hint : standard.hint) +
    (option && value?.type === "department" && agentTransferScope
      ? ` Esta escolha vence “O que transferir”, em “${d4 ? "Como a conversa entra no departamento" : "Quando chama a equipe"}”.`
      : "");
  if (d4) {
    return (
      <FieldD4 label="Quem fica como dono" hint={hint} controlId={selectId}>
        {select}
      </FieldD4>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={selectId} className="text-xs text-muted-foreground">
        Quem fica como dono
      </Label>
      {/* Lista nativa: abre, navega e escolhe pelo teclado e por leitor de tela. */}
      {select}
      <p id={hintId} className={current === "take_over" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
        {hint}
      </p>
    </div>
  );
}
