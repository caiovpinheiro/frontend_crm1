"use client"

import { IconUser } from "@tabler/icons-react"
import { toast } from "sonner"

import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import type { Message } from "./types"

type SharedContact = NonNullable<Message["sharedContacts"]>[number]

export function copySharedPhone(phone: string) {
  void navigator.clipboard.writeText(phone).then(
    () => toast.success("Copiado"),
    () => toast.error("Falha ao copiar"),
  )
}

function ContactCard({ contact }: { contact: SharedContact }) {
  const phones = contact.phones ?? []
  const emails = contact.emails ?? []
  const title = contact.name?.trim() || phones[0]?.phone || emails[0]?.email || "Contato"
  const extra = [contact.company, contact.title].filter(Boolean).join(" · ")
  const d4 = useUiD4Active()
  if (d4) {
    // D4: sem par no protótipo — cabeçalho de `.bub-file` (ladrilho + nome) e
    // as linhas de telefone/e-mail abaixo, sem cartão dentro da bolha.
    return (
      <div className="d4-bub-ct">
        <div className="d4-bub-file">
          <span className="d4-bub-tile" aria-hidden="true">
            <IconUser />
          </span>
          <span className="d4-bub-file-tx">
            <strong className="d4-bub-file-full">{title}</strong>
            {extra ? <span>{extra}</span> : null}
          </span>
        </div>
        {phones.length > 0 || emails.length > 0 ? (
          <ul className="d4-bub-ct-l">
            {phones.map((entry) => (
              <li key={entry.phone}>
                <span>{entry.phone}</span>
                <button
                  type="button"
                  className="d4-bub-file-act d4-bub-ct-copy"
                  onClick={(event) => {
                    event.stopPropagation()
                    event.preventDefault()
                    copySharedPhone(entry.phone)
                  }}
                >
                  Copiar telefone
                </button>
              </li>
            ))}
            {emails.map((entry) => (
              <li key={entry.email}>
                <span>{entry.email}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    )
  }
  return (
    <div className="flex min-w-[200px] max-w-[280px] flex-col gap-1 rounded-[var(--radius-md)] bg-[var(--glass-bg-strong)] px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">
          <IconUser size={16} />
        </span>
        <span className="min-w-0 truncate text-[13px] font-semibold text-[var(--text-primary)]">
          {title}
        </span>
      </div>
      {phones.map((entry) => (
        <div key={entry.phone} className="flex min-w-0 items-center justify-between gap-2 pl-10">
          <span className="min-w-0 truncate text-[12px] text-[var(--text-muted)]">{entry.phone}</span>
          <button
            type="button"
            className="shrink-0 text-[11px] font-medium text-[var(--brand-primary)]"
            onClick={(event) => {
              event.stopPropagation()
              event.preventDefault()
              copySharedPhone(entry.phone)
            }}
          >
            Copiar telefone
          </button>
        </div>
      ))}
      {emails.map((entry) => (
        <span key={entry.email} className="truncate pl-10 text-[12px] text-[var(--text-muted)]">
          {entry.email}
        </span>
      ))}
      {extra ? (
        <span className="truncate pl-10 text-[12px] text-[var(--text-muted)]">{extra}</span>
      ) : null}
    </div>
  )
}

export function SharedContactCards({ contacts }: { contacts: SharedContact[] }) {
  const d4 = useUiD4Active()
  return (
    <div className={d4 ? "d4-bub-cts" : "flex flex-col gap-2"}>
      {contacts.map((contact, index) => (
        <ContactCard key={`${contact.name}-${index}`} contact={contact} />
      ))}
    </div>
  )
}
