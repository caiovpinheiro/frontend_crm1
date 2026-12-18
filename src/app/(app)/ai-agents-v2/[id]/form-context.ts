"use client";

/**
 * Diz às peças de formulário do editor de agente se estão na nova interface
 * (D4). O valor só é `true` dentro de `AgentFormD4`; fora dele tudo continua
 * com a aparência clássica.
 */
import * as React from "react";

export const AgentFormContext = React.createContext(false);

export function useAgentFormD4(): boolean {
  return React.useContext(AgentFormContext);
}

/** Rótulo do campo em volta: dá nome ao controle que está dentro dele. */
export type FieldInfo = { label: string; labelId: string; controlId: string; hintId?: string };
export const FieldContext = React.createContext<FieldInfo | null>(null);

export function useFieldInfo(): FieldInfo | null {
  return React.useContext(FieldContext);
}
