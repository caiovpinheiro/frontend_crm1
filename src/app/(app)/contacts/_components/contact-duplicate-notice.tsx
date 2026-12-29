"use client";

import Link from "next/link";
import { IconArrowsJoin } from "@tabler/icons-react";

import { D4Callout } from "@/components/crm/d4/d4-callout";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import type { ContactListItemDto } from "@/features/directory-v2/api";

import type { DuplicateField } from "./use-contact-duplicate";

/** Aviso "Já existe…" no topo de Novo contato (protótipo `ncDupe`). Avisa; não impede salvar. */
export function ContactDuplicateNotice({ field, contact }: { field: DuplicateField; contact: ContactListItemDto }) {
  const company = contact.company?.name;
  const owner = contact.assignedTo?.name;
  return (
    <D4Callout
      tone="warning"
      role="alert"
      className="d4-cf-dup"
      title={`Já existe ${contact.name} com este ${field === "phone" ? "telefone" : "e-mail"}`}
      actions={
        <>
          <Link href={`/contacts/${contact.number ?? contact.id}`} className="d4-btn" data-variant="secondary" data-size="sm">
            Abrir
          </Link>
          <button type="button" className="d4-btn" data-variant="secondary" data-size="sm" disabled>
            <IconArrowsJoin aria-hidden /> Mesclar
          </button>
          <D4PendingBadge title="Só dá para mesclar dois contatos já salvos. Este ainda não foi criado." />
        </>
      }
    >
      {company ? `${company} · ` : ""}responsável: {owner ?? "ninguém"}. Abra o contato em vez de criar outro, se for a mesma pessoa.
    </D4Callout>
  );
}
