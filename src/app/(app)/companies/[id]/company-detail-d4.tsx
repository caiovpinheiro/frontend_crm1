"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  IconArrowLeft,
  IconBuilding,
  IconBuildingOff,
  IconChevronRight,
  IconDeviceFloppy,
  IconId,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react";

import { CompanyTasks } from "@/components/companies/company-tasks";
import { D4Avatar, D4State } from "@/components/crm/d4";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4SectionCard } from "@/components/crm/d4/d4-section-card";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import type { CompanyDetailDto } from "@/features/directory-v2/api";
import { formatPhoneDisplay } from "@/lib/phone";
import { entityPath } from "@/lib/public-path";

export type CompanyEditState = {
  name: string;
  domain: string;
  industry: string;
  size: string;
  phone: string;
  address: string;
};

/**
 * Ficha da empresa na nova interface (D4), na moldura da ficha do contato
 * (protótipo `contactPage`, d4-b.js). Os campos seguem editáveis na própria
 * tela e o Salvar só aparece com mudança; quem grava e exclui é a página.
 */
export function CompanyDetailD4({
  company: c,
  failed,
  errorMessage,
  edit,
  onField,
  dirty,
  saving,
  onSave,
  deleting,
  onDelete,
}: {
  company: CompanyDetailDto | undefined;
  failed: boolean;
  errorMessage?: string;
  edit: CompanyEditState;
  onField: (key: keyof CompanyEditState, value: string) => void;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  deleting: boolean;
  onDelete: () => void;
}) {
  return (
    <div className="v2-screen d4-scr-under grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-ct-page min-w-0 overflow-auto">
        <header className="d4-ct-head d4-emp-head">
          <D4Tip>
            <Link href="/companies" className="d4-btn d4-ct-back" data-variant="icon" aria-label="Voltar para Empresas" title="Voltar para Empresas">
              <IconArrowLeft aria-hidden="true" />
            </Link>
          </D4Tip>
          {c ? (
            <>
              <div className="d4-ct-id">
                <D4Avatar size="lg" shape="square" name={c.name} seed={c.id} srLabel={false} />
                <div className="d4-ct-idt">
                  <h1 className="d4-ct-title">{c.name}</h1>
                  <p className="d4-ct-sub">{c.domain ?? "sem e-mail"}</p>
                </div>
              </div>
              <div className="d4-ct-acts">
                {dirty ? (
                  <button type="button" className="d4-btn d4-ct-act" data-d4-cta="" onClick={onSave} disabled={saving}>
                    <IconDeviceFloppy aria-hidden="true" />
                    <span>{saving ? "Salvando..." : "Salvar"}</span>
                  </button>
                ) : null}
                <button type="button" className="d4-btn d4-ct-act" onClick={onDelete} disabled={deleting} title="Excluir">
                  <IconTrash aria-hidden="true" />
                  <span>Excluir</span>
                </button>
              </div>
            </>
          ) : (
            <div className="d4-ct-idt">
              <h1 className="d4-ct-title">Empresa</h1>
            </div>
          )}
        </header>

        {c ? (
          <div className="d4-ct-grid">
            <div className="d4-ct-col">
              <D4SectionCard icon={IconId} title="Informações">
                <div className="d4-emp-fields">
                  <TextField label="Nome da Empresa" value={edit.name} onChange={(v) => onField("name", v)} placeholder="Razão social ou nome fantasia" />
                  {/* CNPJ e e-mail moram nas colunas `size` e `domain` (ver client-page.tsx). */}
                  <TextField label="CNPJ" value={edit.size} onChange={(v) => onField("size", v)} placeholder="00.000.000/0000-00" />
                  <TextField label="Telefone" value={edit.phone} onChange={(v) => onField("phone", v)} placeholder="(11) 3333-4444" />
                  <TextField label="E-mail" value={edit.domain} onChange={(v) => onField("domain", v)} placeholder="contato@empresa.com" />
                  <TextField label="Endereço da Empresa" value={edit.address} onChange={(v) => onField("address", v)} placeholder="Rua, número, bairro, cidade — UF" />
                  <TextField label="Setor" value={edit.industry} onChange={(v) => onField("industry", v)} placeholder="Ex.: SaaS, Educação" />
                </div>
              </D4SectionCard>
            </div>
            <div className="d4-ct-col">
              <ContactsCard contacts={c.contacts} />
              <CompanyTasks companyId={c.id} companyName={c.name} title={() => null} />
            </div>
          </div>
        ) : failed ? (
          <D4State
            kind="error"
            icon={IconBuildingOff}
            title="Empresa não encontrada"
            text={errorMessage ?? "Verifique o id ou volte para a lista."}
            actions={
              <Link href="/companies" className="d4-btn">
                Voltar a Empresas
              </Link>
            }
          />
        ) : (
          <D4State kind="loading" icon={IconBuilding} title="Carregando empresa..." />
        )}
      </main>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}): ReactNode {
  return (
    <D4Field label={label}>
      <D4Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </D4Field>
  );
}

function ContactsCard({ contacts }: { contacts: CompanyDetailDto["contacts"] }) {
  return (
    <D4SectionCard icon={IconUsers} title="Contatos vinculados" count={contacts.length}>
      {contacts.length === 0 ? (
        <D4State icon={IconUsers} headingLevel={3} title="Nenhum contato" />
      ) : (
        <ul className="d4-ct-rows d4-est-rows">
          {contacts.map((ct) => (
            <li key={ct.id}>
              <Link href={entityPath("/contacts", ct.number, ct.id)} className="d4-ct-row">
                <D4Avatar name={ct.name} seed={ct.id} srLabel={false} />
                <span className="d4-ct-row-main">
                  <span className="d4-ct-row-title">{ct.name}</span>
                  <span className="d4-ct-row-meta">
                    {ct.email ?? (ct.phone ? formatPhoneDisplay(ct.phone) || ct.phone : "—")}
                  </span>
                </span>
                <span className="d4-ct-row-end">
                  <IconChevronRight aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </D4SectionCard>
  );
}
