"use client";

/**
 * Organizações (/admin/organizations) na nova interface (D4). Sem par no protótipo: segue a
 * tela irmã Faturamento (#/billing) — cabeçalho D4 e uma organização por cartão. Os dados e o
 * link de cada organização são os mesmos da clássica.
 */
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { IconBuilding, IconChevronRight } from "@tabler/icons-react";

import { D4Badge, D4State, type D4Tone } from "@/components/crm/d4";
import { adminHeaderSlots } from "@/app/(admin)/_d4/admin-d4";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";

export type AdminOrgRowD4 = {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  status: "ACTIVE" | "SUSPENDED" | "ARCHIVED";
  onboardingCompletedAt: string | null;
  userCount: number;
  contactCount: number;
  createdAt: string;
};

export const ORG_STATUS_D4: Record<AdminOrgRowD4["status"], [D4Tone, string]> = {
  ACTIVE: ["success", "Ativa"],
  SUSPENDED: ["warning", "Suspensa"],
  ARCHIVED: ["neutral", "Arquivada"],
};

export function OrganizationsD4({ organizations }: { organizations: AdminOrgRowD4[] }) {
  const n = organizations.length;
  return (
    <>
      <D4PageHeader as="header" {...adminHeaderSlots()} title="Organizações" subtitle={`${n} empresa${n === 1 ? "" : "s"} cadastrada${n === 1 ? "" : "s"} no CRM`} />
      {n === 0 ? (
        <D4State icon={IconBuilding} title="Nenhuma organização ainda" text="As empresas aparecem aqui assim que um cliente se cadastra e completa o cadastro." />
      ) : (
        <ul className="d4-ag-cards d4-k1-ao-list" aria-label="Organizações">
          {organizations.map((o) => {
            const st = ORG_STATUS_D4[o.status] ?? ["neutral", o.status];
            const nameId = `d4-k1-ao-${o.id}`;
            return (
              <li key={o.id} className="d4-scard d4-ag-card" aria-labelledby={nameId}>
                <div className="d4-ag-top">
                  <span className="d4-scard-ic d4-ag-ic" aria-hidden>
                    <IconBuilding />
                  </span>
                  <D4Badge tone={st[0]}>{st[1]}</D4Badge>
                  <D4Badge tone={o.onboardingCompletedAt ? "success" : "warning"}>{o.onboardingCompletedAt ? "Onboarding concluído" : "Onboarding pendente"}</D4Badge>
                </div>
                <div>
                  <h2 className="d4-ag-name" id={nameId}>
                    {o.name}
                  </h2>
                  <p className="d4-ag-goal">
                    {o.slug}
                    {o.industry ? ` · ${o.industry}` : ""}
                  </p>
                </div>
                <p className="d4-k1-bi-meta d4-k1-num">
                  {o.userCount.toLocaleString("pt-BR")} usuário{o.userCount === 1 ? "" : "s"} · {o.contactCount.toLocaleString("pt-BR")} contato{o.contactCount === 1 ? "" : "s"} · criada{" "}
                  {formatDistanceToNow(new Date(o.createdAt), { addSuffix: true, locale: ptBR })}
                </p>
                <div className="d4-scard-foot">
                  <span className="d4-tk-spacer" />
                  <Link href={`/admin/organizations/${o.id}`} className="d4-btn" data-variant="ghost" aria-label={`Abrir ${o.name}`}>
                    <span>Abrir</span>
                    <IconChevronRight aria-hidden />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
