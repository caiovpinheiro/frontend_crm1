import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { pendingTitle } from "@/components/crm/d4/d4-config-j2";

/**
 * Selo "Dado pendente". O motivo aparece ao passar o mouse e também como texto
 * para leitor de tela; com `id`, a célula desligada aponta para ele.
 */
export function PendingBadgeD4({ why, id, mobileOnly }: { why: string; id?: string; mobileOnly?: boolean }) {
  return (
    <span className="d4-pm-pend" data-mobile={mobileOnly || undefined} title={pendingTitle(why)}>
      <D4Badge tone="warning" className="d4-pend">Dado pendente</D4Badge>
      <span className="d4-sr" id={id}>
        {why}
      </span>
    </span>
  );
}
