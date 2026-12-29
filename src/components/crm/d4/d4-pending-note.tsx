import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";

/** Ao fim de uma lista: explica, sem precisar passar o mouse, os "—" de dados que ainda não chegam. */
export function D4PendingNote({ fields, title, className }: { fields: string[]; title: string; className?: string }) {
  if (!fields.length) return null;
  const names = fields.length > 1 ? `${fields.slice(0, -1).join(", ")} e ${fields.at(-1)}` : fields[0];
  return (
    <p className={["d4-pend-note", className].filter(Boolean).join(" ")}>
      <span>{names}</span> <D4PendingBadge title={title} />
    </p>
  );
}
