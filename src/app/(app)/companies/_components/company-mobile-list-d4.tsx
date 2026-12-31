"use client";

import { IconMail, IconPencil, IconPhone, IconUsers, IconDots } from "@tabler/icons-react";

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
 * para 412px. O cartão da lista canônica (d4-lista.css), como em Contatos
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
    <div className="md:hidden" data-testid="companies-mobile-list">
    <div className="d4-stbl d4-stbl-g">
      <div className="d4-stbl-h">
        <span className="d4-stbl-ck">
          <CheckboxGlass
            checked={allChecked}
            indeterminate={!allChecked && someChecked}
            onChange={onToggleAll}
            aria-label="Selecionar todas"
            touchTarget
          />
        </span>
        <span className="d4-stbl-allt" aria-hidden>Selecionar tudo</span>
      </div>
      <ul className="d4-stbl-ul" aria-label="Empresas">
        {items.map((c) => {
          const on = selected.has(c.id);
          return (
            <li key={c.id} className="d4-stbl-r" data-selected={on ? "" : undefined}>
              <span className="d4-stbl-ck">
                <CheckboxGlass checked={on} onChange={() => onToggleOne(c.id)} aria-label={`Selecionar ${c.name}`} touchTarget />
              </span>
              <button type="button" className="d4-stbl-main d4-mct-main" onClick={() => onEdit(c)} title={c.name}>
                <D4Avatar size="md" shape="square" name={c.name} seed={c.id} srLabel={false} />
                <span className="d4-mct-t">
                  <span className="d4-mct-name">{c.name}</span>
                  <span className="d4-meta">{companySubtitleD4(c)}</span>
                </span>
              </button>
              <span className="d4-num d4-stbl-side" data-label="Contatos">
                {c._count.contacts.toLocaleString("pt-BR")}
                <span className="d4-sr"> {c._count.contacts === 1 ? "contato" : "contatos"}</span>
              </span>
              <span className="d4-stbl-side" data-label="Negócios" data-d4-void="" title="Dado pendente: a lista de empresas ainda não recebe este dado.">—</span>
              <span className="d4-stbl-act">
                <D4Menu
                  label={`Mais ações de ${c.name}`}
                  icon={IconDots}
                  menuLabel={`Ações de ${c.name}`}
                  align="end"
                  items={companyMenuItemsD4(c, onEdit)}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
      {items.length ? <D4PendingNote fields={["Negócios"]} title="Esta coluna ainda não recebe dado." /> : null}
    </div>
  );
}
