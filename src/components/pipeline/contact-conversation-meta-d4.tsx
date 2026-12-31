import { CONV_STATUS_LABEL } from "@/components/crm/feed/event-config";

/** Nova interface, "Conversas do contato": situação com os nomes da Inbox e data; o que falta ou não vale vira "—". */
export function ContactConversationMetaD4({ status, updatedAt }: { status?: string | null; updatedAt?: string | null }) {
  const date = updatedAt ? new Date(updatedAt) : null;
  return (
    <>
      <span className="text-[var(--text-muted)]"> · {CONV_STATUS_LABEL[(status ?? "").toUpperCase()] ?? "—"}</span>
      <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
        {date && !Number.isNaN(date.getTime()) ? date.toLocaleString("pt-BR") : "—"}
      </span>
    </>
  );
}
