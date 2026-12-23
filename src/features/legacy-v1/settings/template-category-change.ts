/**
 * A Meta pode trocar a categoria pedida depois de ler o texto do template
 * (oferta criada como UTILITY vira MARKETING). Estes textos avisam a troca.
 */

const norm = (v: string | null | undefined) => (v ?? "").trim().toUpperCase();

/** A categoria que vale é diferente da pedida? */
export function categoryChangedByMeta(
  requested: string | null | undefined,
  current: string | null | undefined,
): boolean {
  const from = norm(requested);
  const to = norm(current);
  return from !== "" && to !== "" && from !== to;
}

/** Aviso logo após criar. `null` = a Meta manteve a categoria. */
export function categoryChangeWarning(
  requested: string | null | undefined,
  current: string | null | undefined,
): string | null {
  if (!categoryChangedByMeta(requested, current)) return null;
  const base = `Você pediu ${norm(requested)}, mas a Meta classificou este template como ${norm(current)}.`;
  return norm(requested) === "UTILITY" && norm(current) === "MARKETING"
    ? `${base} UTILITY só vale para avisos sobre algo que a pessoa já fez ou pediu, sem oferta, preço ou convite.`
    : base;
}
