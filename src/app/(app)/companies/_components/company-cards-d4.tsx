"use client";

import Link from "next/link";
import { IconChevronRight, IconMapPin, IconUsersGroup } from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4";
import { CheckboxGlass } from "@/components/crm/checkbox-glass";
import type { CompanyListItemDto } from "@/features/directory-v2/api";

/**
 * Cartões de empresa da nova interface (protótipo d4-b.js `companiesBody`, `.b-co`):
 * avatar quadrado, nome, segmento, cidade, porte, três números (Contatos, Negócios,
 * Em aberto), responsável e "Ver contatos". A API de empresas só devolve a contagem de
 * contatos; negócios, valor em aberto e responsável aparecem como "—" (dado pendente).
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
    <ul className="d4-cos" aria-label="Empresas">
      {items.map((c) => {
        const place = [c.city, c.state].filter(Boolean).join(", ");
        const on = selected.has(c.id);
        return (
          <li key={c.id} className="d4-co" data-selected={on ? "" : undefined}>
            <div className="d4-co-top">
              <D4Avatar size="lg" shape="square" name={c.name} seed={c.id} srLabel={false} />
              <div className="d4-co-id">
                <h2 className="d4-co-name">
                  <button type="button" className="d4-co-open" onClick={() => onEdit(c)} title={c.name}>
                    {c.name}
                  </button>
                </h2>
                {c.industry ? <span className="d4-co-seg" title={c.industry}>{c.industry}</span> : <span className="d4-meta">Sem segmento</span>}
              </div>
              <span className="d4-co-check">
                <CheckboxGlass checked={on} onChange={() => onToggleOne(c.id)} aria-label={`Selecionar ${c.name}`} touchTarget />
              </span>
            </div>
            <ul className="d4-co-info">
              <li>
                <IconMapPin aria-hidden />
                <span>{place || <span className="d4-meta">Sem cidade</span>}</span>
              </li>
              <li>
                <IconUsersGroup aria-hidden />
                <span>{c.size ? <><span className="d4-co-num">{c.size}</span> pessoas</> : <span className="d4-meta">Porte não informado</span>}</span>
              </li>
            </ul>
            <dl className="d4-co-stats">
              <div>
                <dt>Contatos</dt>
                <dd>{c._count.contacts.toLocaleString("pt-BR")}</dd>
              </div>
              <div>
                <dt>Negócios</dt>
                <dd title="Dado pendente: a API de empresas ainda não devolve negócios.">—</dd>
              </div>
              <div>
                <dt>Em aberto</dt>
                <dd title="Dado pendente: a API de empresas ainda não devolve o valor em aberto.">—</dd>
              </div>
            </dl>
            <div className="d4-co-foot">
              <span className="d4-meta" title="Dado pendente: a API de empresas ainda não devolve o responsável.">Sem responsável</span>
              <Link className="d4-btn" data-variant="ghost" data-size="sm" href={`/companies/${c.id}`} aria-label={`Ver contatos de ${c.name}`}>
                <span>Ver contatos</span>
                <IconChevronRight aria-hidden />
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
