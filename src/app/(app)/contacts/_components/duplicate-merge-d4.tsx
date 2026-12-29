"use client";

import { IconArrowMerge, IconCheck, IconLoader2 } from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import type { DuplicateContactSnap, DuplicateGroup } from "@/features/directory-v2/api";
import { formatPhoneDisplay } from "@/lib/phone";

const FIELDS: { label: string; get: (c: DuplicateContactSnap) => string }[] = [
  { label: "Nome", get: (c) => c.name },
  { label: "Telefone", get: (c) => (c.phone ? formatPhoneDisplay(c.phone) || c.phone : "") },
  { label: "E-mail", get: (c) => c.email ?? "" },
  { label: "Empresa", get: (c) => c.company?.name ?? "" },
  { label: "Responsável", get: (c) => c.assignedTo?.name ?? "" },
];

const FIELD_PENDING = "Hoje a mescla guarda todos os dados do contato escolhido. Escolher campo a campo ainda não é possível.";

function day(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR");
}

const letter = (i: number) => String.fromCharCode(65 + i);

/**
 * Um grupo de contatos repetidos na janela Mesclar (protótipo `c1-mg`): cartões e
 * campos lado a lado. "Manter este" mescla na hora, como na produção. O servidor
 * mescla o contato inteiro, então as opções por campo só mostram o que muda.
 * Vale para grupo com mais de dois contatos (A, B, C…).
 */
export function DuplicateMergeD4({
  group,
  busy,
  onKeep,
}: {
  group: DuplicateGroup;
  busy: boolean;
  /** Mescla o grupo no contato escolhido. */
  onKeep: (id: string) => void;
}) {
  const kind = group.field === "phone" ? "telefone" : "e-mail";
  const many = group.contacts.length > 2;

  return (
    <section className="d4-mg" data-many={many ? "" : undefined} aria-label={`Contatos com o mesmo ${kind}: ${group.key}`}>
      <p className="d4-mg-h">
        Mesmo {kind} <strong>{group.field === "phone" ? formatPhoneDisplay(group.key) || group.key : group.key}</strong>
        <span className="d4-meta">· {group.contacts.length.toLocaleString("pt-BR")} contatos</span>
      </p>
      <div className="d4-mg-heads">
        {group.contacts.map((c, i) => {
          return (
            <div key={c.id} className="d4-mg-id">
              <D4Avatar size="md" name={c.name} seed={c.id} imageUrl={c.avatarUrl} srLabel={false} />
              <div className="d4-mg-idt">
                <span className="d4-meta">Contato {letter(i)}</span>
                <strong>{c.name}</strong>
                {day(c.createdAt) ? <span className="d4-meta">Criado em {day(c.createdAt)}</span> : null}
              </div>
              <button
                type="button"
                className="d4-btn"
                data-variant="secondary"
                aria-label={`Manter este: contato ${letter(i)}, ${c.name}`}
                disabled={busy}
                onClick={() => onKeep(c.id)}
              >
                <IconArrowMerge aria-hidden />
                Manter este
              </button>
            </div>
          );
        })}
      </div>
      {busy ? (
        <p className="d4-mg-note" role="status">
          <IconLoader2 size={14} className="animate-spin" aria-hidden /> Mesclando…
        </p>
      ) : null}

      <p className="d4-mg-note">
        Escolher campo a campo <D4PendingBadge title={FIELD_PENDING} />
      </p>
      {FIELDS.map((f) => {
        const values = group.contacts.map(f.get);
        if (values.every((v) => v === values[0])) {
          return (
            <div key={f.label} className="d4-mg-row">
              <span className="d4-fld-label">{f.label}</span>
              <p className="d4-mg-same">
                <IconCheck aria-hidden />
                <span>{values[0] || "Não informado"}</span>
                <span className="d4-meta">{many ? "igual em todos" : "igual nos dois"}</span>
              </p>
            </div>
          );
        }
        return (
          <fieldset key={f.label} className="d4-mg-row" disabled>
            <legend className="d4-fld-label">{f.label}</legend>
            <div className="d4-mg-opts">
              {values.map((v, i) => (
                <label key={group.contacts[i].id} className="d4-mg-opt" title={FIELD_PENDING}>
                  <input type="radio" name={`mg-${group.field}-${group.key}-${f.label}`} checked={false} readOnly disabled />
                  <span className="d4-mg-optm">
                    <span className="d4-meta">Contato {letter(i)}</span>
                    <span>{v || <span className="d4-meta">Não informado</span>}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </section>
  );
}
