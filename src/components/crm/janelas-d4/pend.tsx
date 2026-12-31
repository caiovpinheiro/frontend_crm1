import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";

/** Selo ao lado do rótulo de um campo do protótipo que ainda não tem dado; a explicação fica na dica. */
export function D4Pend({ why }: { why: string }) {
  return (
    <span className="d4-jan-pend" title={`Dado pendente: ${why}`}>
      <D4Badge tone="warning" className="d4-pend">Dado pendente</D4Badge>
    </span>
  );
}
