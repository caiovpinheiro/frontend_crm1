"use client";

import Link from "next/link";
import { IconChevronRight, IconMapPin, IconUsersGroup } from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4PendingNote } from "@/components/crm/d4/d4-pending-note";
import { CheckboxGlass } from "@/components/crm/checkbox-glass";
import type { CompanyListItemDto } from "@/features/directory-v2/api";

/**
 * Cartões de empresa da nova interface (protótipo d4-b.js `companiesBody`, `.b-co`):
 * avatar quadrado, nome, segmento, cidade, porte, três números (Contatos, Negócios,
 * Em aberto), responsável e "Ver contatos". A API de empresas só devolve a contagem de
 * contatos; porte, negócios, valor em aberto e responsável são dado pendente.
 */
export function CompanyCardsD4({
  items,
  selected,
  onToggleOne,
  onEdit,
}: {
  items: CompanyListItemDto[];
  selected: Set<string>;
  onToggleOne: (id: string) => void;
  onEdit: (c: CompanyListItemDto) => void;
}) {
  return (
    <>
    <ul className="d4-cos" aria-label="Empresas">
      {items.map((c) => {
        const place = [c.city, c.state].filter(Boolean).join(", ");
        const on = selected.has(c.id);
        return (
          <li key={c.id} className="d4-ec" data-selected={on ? "" : undefined}>
            <div className="d4-ec-top">
              <D4Avatar size="lg" shape="square" name={c.name} seed={c.id} srLabel={false} />
              <div className="d4-ec-id">
                <h2 className="d4-ec-name">
                  <button type="button" className="d4-ec-open" onClick={() => onEdit(c)} title={c.name}>
                    {c.name}
                  </button>
                </h2>
                {c.industry ? <span className="d4-ec-seg" title={c.industry}>{c.industry}</span> : <span className="d4-meta">Sem segmento</span>}
              </div>
              <span className="d4-ec-check">
                <CheckboxGlass checked={on} onChange={() => onToggleOne(c.id)} aria-label={`Selecionar ${c.name}`} touchTarget />
              </span>
            </div>
            <ul className="d4-ec-info">
              <li>
                <IconMapPin aria-hidden />
                <span>{place || <span className="d4-meta">Sem cidade</span>}</span>
              </li>
              <li>
                <IconUsersGroup aria-hidden />
                {/* O campo `size` da API guarda o CNPJ (é onde o formulário grava): nunca mostrar aqui como porte. */}
                <span>Porte</span>
                <D4PendingBadge title="O porte da empresa ainda não é guardado." />
              </li>
            </ul>
            <dl className="d4-ec-stats">
              <div>
                <dt>Contatos</dt>
                <dd>{c._count.contacts.toLocaleString("pt-BR")}</dd>
              </div>
              <div>
                <dt>Negócios</dt>
                <dd title="Dado pendente: os negócios da empresa ainda não chegam aqui.">—</dd>
              </div>
              <div>
                <dt>Em aberto</dt>
                <dd title="Dado pendente: o valor em aberto ainda não chega aqui.">—</dd>
              </div>
            </dl>
            <div className="d4-ec-foot">
              <span className="d4-meta" title="Dado pendente: a empresa ainda não tem responsável guardado.">Responsável: —</span>
              <Link className="d4-btn" data-variant="ghost" data-size="sm" href={`/companies/${c.id}`} aria-label={`Ver contatos de ${c.name}`}>
                <span>Ver contatos</span>
                <IconChevronRight aria-hidden />
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
    <D4PendingNote fields={["Negócios", "Em aberto", "Responsável"]} title="Os cartões ainda não recebem estes dados da empresa." />
    </>
  );
}
