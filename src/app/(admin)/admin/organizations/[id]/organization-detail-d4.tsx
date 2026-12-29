"use client";

/**
 * Detalhe da organização (/admin/organizations/[id]) na nova interface (D4). Sem par no
 * protótipo: moldura D4 (cabeçalho com voltar e ⋯), cartão de dados, números D4Kpi e os
 * cartões de convites e usuários. Estado, chamadas e confirmações vêm do
 * OrganizationDetailClient (as mesmas da clássica); aqui só o desenho.
 */
import * as React from "react";
import {
  IconArchive,
  IconCheck,
  IconCopy,
  IconHierarchy,
  IconLoader2,
  IconMail,
  IconMessages,
  IconPlugConnected,
  IconPower,
  IconShieldCheck,
  IconTrash,
  IconUsers,
  IconAddressBook,
  IconBriefcase,
} from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4Callout, D4Field, D4Input, D4Kpi, D4Menu, D4Select } from "@/components/crm/d4";
import { adminHeaderSlots } from "@/app/(admin)/_d4/admin-d4";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { useMediaQuery } from "@/hooks/use-media-query";

import { ORG_STATUS_D4 } from "../organizations-d4";
import { ADMIN_ROLE_LABEL, type AdminInvite, type AdminOrganizationDetail, type AdminOrgStatus, type AdminRole, type AdminUser } from "./organization-detail-client";

export interface OrganizationDetailD4Props {
  organization: AdminOrganizationDetail;
  createdLabel: string;
  status: AdminOrgStatus;
  invites: AdminInvite[];
  activeUsers: AdminUser[];
  erasedCount: number;
  busy: string | null;
  error: string | null;
  copiedToken: string | null;
  inviteEmail: string;
  inviteRole: AdminRole;
  onInviteEmail: (v: string) => void;
  onInviteRole: (v: AdminRole) => void;
  onCreateInvite: (e: React.FormEvent) => void;
  onCopyLink: (inv: AdminInvite) => void;
  inviteUrl: (inv: AdminInvite) => string | null;
  onSuspend: () => void;
  onReactivate: () => void;
  onArchive: () => void;
  onRemoveUser: (u: AdminUser) => void;
  dialog: React.ReactNode;
}

const ROLE_OPTIONS: { value: AdminRole; label: string }[] = [
  { value: "ADMIN", label: "Admin (abre o assistente)" },
  { value: "MANAGER", label: "Gestor" },
  { value: "MEMBER", label: "Membro" },
];

export function OrganizationDetailD4(p: OrganizationDetailD4Props) {
  const o = p.organization;
  const st = ORG_STATUS_D4[p.status];
  const spin = (k: string, Fallback: React.ComponentType<{ "aria-hidden"?: boolean }>) =>
    p.busy === k ? <IconLoader2 className="animate-spin" aria-hidden /> : <Fallback aria-hidden />;
  const n = p.activeUsers.length;
  // No celular o botão do topo viraria só um ícone: Suspender/Reativar vai para o menu, com o texto.
  const phone = useMediaQuery("(max-width: 760px)");
  const active = p.status === "ACTIVE";
  const menuItems = [
    ...(phone ? [{ label: active ? "Suspender organização" : "Reativar organização", icon: IconPower, disabled: p.busy !== null, onSelect: active ? p.onSuspend : p.onReactivate }] : []),
    ...(p.status !== "ARCHIVED" ? [{ label: "Arquivar organização", icon: IconArchive, tone: "danger" as const, disabled: p.busy !== null, onSelect: p.onArchive }] : []),
  ];
  const stats = [
    { label: "Usuários", value: o.counts.users, icon: IconUsers },
    { label: "Contatos", value: o.counts.contacts, icon: IconAddressBook },
    { label: "Negócios", value: o.counts.deals, icon: IconBriefcase },
    { label: "Funis", value: o.counts.pipelines, icon: IconHierarchy },
    { label: "Canais", value: o.counts.channels, icon: IconPlugConnected },
    { label: "Conversas", value: o.counts.conversations, icon: IconMessages },
  ];

  return (
    <>
      <D4PageHeader
        as="header"
        back={{ href: "/admin/organizations", label: "Organizações", text: true, className: "d4-k1-back" }}
        {...adminHeaderSlots({ tabs: false })}
        title={o.name}
        subtitle={`${o.slug} · Criada em ${p.createdLabel}`}
        secondaryAction={
          phone ? undefined : active ? (
            <button type="button" className="d4-btn" onClick={p.onSuspend} disabled={p.busy !== null}>
              {spin("status:SUSPENDED", IconPower)}
              <span>Suspender</span>
            </button>
          ) : (
            <button type="button" className="d4-btn" data-d4-cta onClick={p.onReactivate} disabled={p.busy !== null}>
              {spin("status:ACTIVE", IconPower)}
              <span>Reativar</span>
            </button>
          )
        }
        menu={
          menuItems.length > 0 ? (
            <D4Menu
              label="Mais ações da organização"
              menuLabel="Mais ações da organização"
              align="end"
              items={menuItems}
            />
          ) : undefined
        }
      />

      {p.error ? (
        <D4Callout tone="danger" title="Não foi possível concluir">
          {p.error}
        </D4Callout>
      ) : null}

      <section className="d4-scard d4-k1-od-info" aria-label="Dados da organização">
        <div className="d4-k1-od-badges">
          <D4Badge tone={st[0]}>{st[1]}</D4Badge>
          {o.onboardingCompletedAt ? (
            <D4Badge tone="success" icon={<IconShieldCheck aria-hidden />}>
              Onboarding concluído
            </D4Badge>
          ) : (
            <D4Badge tone="warning">Onboarding pendente</D4Badge>
          )}
        </div>
        <dl className="d4-k1-od-dl">
          {o.industry ? (
            <div>
              <dt>Setor</dt>
              <dd>{o.industry}</dd>
            </div>
          ) : null}
          {o.size ? (
            <div>
              <dt>Tamanho</dt>
              <dd>{o.size}</dd>
            </div>
          ) : null}
          {o.phone ? (
            <div>
              <dt>Telefone</dt>
              <dd>{o.phone}</dd>
            </div>
          ) : null}
          <div>
            <dt>Identificador</dt>
            <dd className="d4-k1-od-mono">{o.id}</dd>
          </div>
        </dl>
      </section>

      <section className="d4-k1-od-kpis" aria-label="Números da organização">
        {stats.map((s) => (
          <D4Kpi key={s.label} icon={<s.icon aria-hidden />} label={s.label} value={s.value.toLocaleString("pt-BR")} />
        ))}
      </section>

      <section className="d4-scard d4-k1-od-card" aria-labelledby="d4-k1-od-inv">
        <div>
          <h2 id="d4-k1-od-inv" className="d4-k1-od-h">
            Convites pendentes
          </h2>
          <p className="d4-k1-bi-meta">Gere links de onboarding (admin) ou de aceite (membro ou gestor).</p>
        </div>
        <form onSubmit={p.onCreateInvite} className="d4-k1-od-form">
          <D4Field label="E-mail" required>
            <D4Input type="email" required value={p.inviteEmail} onChange={(e) => p.onInviteEmail(e.target.value)} placeholder="admin@empresa.com" autoComplete="off" />
          </D4Field>
          <D4Field label="Papel">
            <D4Select value={p.inviteRole} onValueChange={(v) => p.onInviteRole(v as AdminRole)} options={ROLE_OPTIONS} />
          </D4Field>
          <button type="submit" className="d4-btn d4-tk-new d4-k1-od-submit" data-d4-cta disabled={p.busy === "invite"}>
            {p.busy === "invite" ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconMail aria-hidden />}
            <span>Gerar convite</span>
          </button>
        </form>
        {p.invites.length === 0 ? (
          <p className="d4-k1-bi-meta">Nenhum convite pendente.</p>
        ) : (
          <ul className="d4-k1-od-rows">
            {p.invites.map((inv) => {
              const url = p.inviteUrl(inv);
              const copied = inv.token !== null && p.copiedToken === inv.token;
              return (
                <li key={inv.id}>
                  <div className="d4-k1-od-who">
                    <strong>{inv.email}</strong>
                    <span className="d4-k1-bi-meta">
                      {ADMIN_ROLE_LABEL[inv.role]} · expira em {new Date(inv.expiresAt).toLocaleDateString("pt-BR")}
                    </span>
                    <span className="d4-k1-bi-meta d4-k1-od-mono d4-k1-od-url">{url ?? "Link enviado por e-mail (não fica armazenado)."}</span>
                  </div>
                  <button
                    type="button"
                    className="d4-btn d4-k1-sbtn"
                    onClick={() => p.onCopyLink(inv)}
                    disabled={!url}
                    title={url ? undefined : "O link foi enviado por e-mail e não fica armazenado"}
                  >
                    {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
                    <span>{copied ? "Copiado" : "Copiar link"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="d4-scard d4-k1-od-card" aria-labelledby="d4-k1-od-users">
        <div>
          <h2 id="d4-k1-od-users" className="d4-k1-od-h">
            Usuários
          </h2>
          <p className="d4-k1-bi-meta">
            {n} membro{n === 1 ? "" : "s"} ativo{n === 1 ? "" : "s"} na organização
            {p.erasedCount > 0 ? ` (${p.erasedCount} excluído${p.erasedCount === 1 ? "" : "s"})` : ""}.
          </p>
        </div>
        {n === 0 ? (
          <p className="d4-k1-bi-meta">Nenhum usuário cadastrado ainda: envie um convite para o admin inicial.</p>
        ) : (
          <ul className="d4-k1-od-rows">
            {p.activeUsers.map((u) => (
              <li key={u.id}>
                <D4Avatar name={u.name} seed={u.id} size="sm" />
                <div className="d4-k1-od-who">
                  <strong>{u.name}</strong>
                  <span className="d4-k1-bi-meta">{u.email}</span>
                </div>
                <div className="d4-k1-od-tags">
                  {u.isSuperAdmin ? <D4Badge tone="info">Super-admin</D4Badge> : null}
                  <D4Badge>{ADMIN_ROLE_LABEL[u.role]}</D4Badge>
                  {u.type === "AI" ? <D4Badge tone="ai">IA</D4Badge> : null}
                  {u.isSuperAdmin ? null : (
                    <button
                      type="button"
                      className="d4-btn d4-k1-od-del"
                      data-variant="icon"
                      disabled={p.busy !== null}
                      onClick={() => p.onRemoveUser(u)}
                      aria-label={`Excluir ${u.name}`}
                      title="Excluir usuário"
                    >
                      {p.busy === `user:${u.id}` ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconTrash aria-hidden />}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {p.dialog}
    </>
  );
}

