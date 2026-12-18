/** Estágios do ciclo de vida do contato (enum `LifecycleStage` do backend). */
export const LIFECYCLE_OPTIONS = [
  { value: "SUBSCRIBER", label: "Assinante" },
  { value: "LEAD", label: "Lead" },
  { value: "MQL", label: "MQL" },
  { value: "SQL", label: "SQL" },
  { value: "OPPORTUNITY", label: "Oportunidade" },
  { value: "CUSTOMER", label: "Cliente" },
  { value: "EVANGELIST", label: "Evangelista" },
  { value: "OTHER", label: "Outro" },
] as const;

export function lifecycleLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return LIFECYCLE_OPTIONS.find((o) => o.value === value)?.label ?? value;
}
