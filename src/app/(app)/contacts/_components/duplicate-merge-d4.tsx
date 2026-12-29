"use client";

import { IconCheck, IconInfoCircle } from "@tabler/icons-react";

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
 * Um grupo de contatos repetidos na janela Mesclar (protótipo `c1-mg`): cartões com
 * "Usar tudo deste", os campos lado a lado e como fica o contato final. O servidor
 * mescla o contato inteiro, então as opções por campo só mostram o que muda.
 * Vale para grupo com mais de dois contatos (A, B, C…).
 */
export function DuplicateMergeD4({
  group,
  keepId,
  busy,
  onKeep,
  onMerge,
}: {
  group: DuplicateGroup;
  keepId: string;
  busy: boolean;
  onKeep: (id: string) => void;
  /** Sem isto o botão de mesclar fica no rodapé da janela (grupo único). */
  onMerge?: () => void;
}) {
  const kind = group.field === "phone" ? "telefone" : "e-mail";
  const keepIndex = Math.max(0, group.contacts.findIndex((c) => c.id === keepId));
  const keep = group.contacts[keepIndex];
  const many = group.contacts.length > 2;

  return (
    <section className="d4-mg" data-many={many ? "" : undefined} aria-label={`Contatos com o mesmo ${kind}: ${group.key}`}>
      <p className="d4-mg-h">
        Mesmo {kind} <strong>{group.field === "phone" ? formatPhoneDisplay(group.key) || group.key : group.key}</strong>
        <span className="d4-meta">· {group.contacts.length.toLocaleString("pt-BR")} contatos</span>
      </p>
      <div className="d4-mg-heads">
        {group.contacts.map((c, i) => {
          const on = i === keepIndex;
          return (
            <div key={c.id} className="d4-mg-id" data-on={on ? "" : undefined}>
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
                aria-pressed={on}
                aria-label={`Usar tudo deste: contato ${letter(i)}, ${c.name}`}
                disabled={busy}
                onClick={() => onKeep(c.id)}
              >
                {on ? <IconCheck aria-hidden /> : null}
                Usar tudo deste
              </button>
            </div>
          );
        })}
      </div>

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
                <label key={group.contacts[i].id} className="d4-mg-opt" data-on={i === keepIndex ? "" : undefined} title={FIELD_PENDING}>
                  <input type="radio" name={`mg-${group.field}-${group.key}-${f.label}`} checked={i === keepIndex} readOnly disabled />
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

      <section className="d4-mg-sum" aria-live="polite">
        <h3 className="d4-fld-label">Como fica o contato final</h3>
        <dl>
          {FIELDS.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.get(keep) || <span className="d4-meta">Não informado</span>}</dd>
            </div>
          ))}
        </dl>
        <p className="d4-meta">
          <IconInfoCircle aria-hidden />
          <span>
            Conversas, negócios e notas {many ? "dos outros contatos passam" : "do outro contato passam"} para o contato {letter(keepIndex)}.
            Os dados acima que forem diferentes {many ? "nos outros" : "no outro"} não são guardados.
          </span>
        </p>
      </section>
      {onMerge ? (
        <div className="d4-mg-act">
          <button type="button" className="d4-btn d4-btn-primary" disabled={busy} onClick={onMerge}>
            <IconCheck aria-hidden /> {busy ? "Mesclando…" : "Mesclar contatos"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
