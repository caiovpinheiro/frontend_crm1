"use client";

import { IconMail, IconPencil, IconPhone, IconUsers } from "@tabler/icons-react";

import { CheckboxGlass } from "@/components/crm/checkbox-glass";
import { D4Avatar } from "@/components/crm/d4";
import { D4Menu } from "@/components/crm/d4/d4-menu";
import { D4PendingNote } from "@/components/crm/d4/d4-pending-note";
import type { CompanyListItemDto } from "@/features/directory-v2/api";
import { normalizePhone } from "@/lib/phone";

/** Segunda linha da empresa na lista: número e segmento (protótipo: segmento). */
export function companySubtitleD4(c: CompanyListItemDto): string {
  return [c.number != null ? `#${c.number}` : "", c.industry?.trim() || "Sem segmento"].filter(Boolean).join(" · ");
}

/** Ações do ⋯ de cada empresa: as mesmas na tabela e na lista do celular. */
export function companyMenuItemsD4(c: CompanyListItemDto, onEdit: (c: CompanyListItemDto) => void) {
  return [
    { label: "Ver contatos", icon: IconUsers, onSelect: () => { window.location.href = `/companies/${c.id}`; } },
    { label: "Ligar", icon: IconPhone, disabled: !c.phone, onSelect: () => { if (c.phone) window.location.href = `tel:${normalizePhone(c.phone) ?? c.phone}`; } },
    { label: "Enviar e-mail", icon: IconMail, disabled: !c.domain, onSelect: () => { if (c.domain) window.location.href = `mailto:${c.domain}`; } },
    { label: "Editar empresa", icon: IconPencil, separated: true, onSelect: () => onEdit(c) },
  ];
}

/**
 * Empresas em lista no celular (nova interface): a tabela tem colunas demais
 * para 412px. Mesmo desenho e mesmas classes da lista de Contatos no celular
 * (`contact-mobile-cards.tsx`): seleção, avatar com nome e segmento, contatos e ⋯.
 */
export function CompanyMobileListD4({
  items,
  selected,
  allChecked,
  someChecked,
  onToggleAll,
  onToggleOne,
  onEdit,
}: {
  items: CompanyListItemDto[];
  selected: Set<string>;
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  onEdit: (c: CompanyListItemDto) => void;
}) {
  return (
    <div className="d4-mct d4-mct-co md:hidden" data-testid="companies-mobile-list">
      <div className="d4-mct-head">
        <CheckboxGlass
          checked={allChecked}
          indeterminate={!allChecked && someChecked}
          onChange={onToggleAll}
          aria-label="Selecionar todas"
          touchTarget
        />
        <span>Empresa</span>
        <span className="d4-mct-r">Contatos</span>
        <span className="d4-mct-r">Negócios</span>
        <span aria-hidden />
      </div>
      <ul className="d4-mct-list" aria-label="Empresas">
        {items.map((c) => {
          const on = selected.has(c.id);
          return (
            <li key={c.id} className="d4-mct-row" data-selected={on ? "" : undefined}>
              <CheckboxGlass checked={on} onChange={() => onToggleOne(c.id)} aria-label={`Selecionar ${c.name}`} touchTarget />
              <button type="button" className="d4-mct-main" onClick={() => onEdit(c)} title={c.name}>
                <D4Avatar size="md" shape="square" name={c.name} seed={c.id} srLabel={false} />
                <span className="d4-mct-t">
                  <span className="d4-mct-name">{c.name}</span>
                  <span className="d4-meta">{companySubtitleD4(c)}</span>
                </span>
              </button>
              <span className="d4-mct-r d4-mct-n">
                {c._count.contacts.toLocaleString("pt-BR")}
                <span className="d4-sr"> {c._count.contacts === 1 ? "contato" : "contatos"}</span>
              </span>
              <span className="d4-mct-r d4-meta" title="Dado pendente: a lista de empresas ainda não recebe este dado.">—</span>
              <D4Menu
                label={`Mais ações de ${c.name}`}
                menuLabel={`Ações de ${c.name}`}
                align="end"
                items={companyMenuItemsD4(c, onEdit)}
              />
            </li>
          );
        })}
      </ul>
      {items.length ? <D4PendingNote fields={["Negócios"]} title="Esta coluna ainda não recebe dado." /> : null}
    </div>
  );
}
