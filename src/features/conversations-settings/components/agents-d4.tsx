"use client";

import * as React from "react";
import {
  IconAlertTriangle,
  IconCheck,
  IconDeviceFloppy,
  IconInfoCircle,
  IconSearch,
  IconShieldCheck,
  IconSparkles,
  IconUser,
  IconUsers,
  IconArrowsExchange,
  IconX,
} from "@tabler/icons-react";

import {
  D4SaveBar,
  D4Avatar,
  D4Badge,
  D4Callout,
  D4Section,
  D4Select,
  D4SettingsCard,
  D4State,
  D4Switch,
} from "@/components/crm/d4";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";
import type { AgentPermissions, AgentWithPermissions } from "../hooks/use-agent-permissions";

function roleLabel(role: string) {
  if (role === "ADMIN") return "Admin";
  if (role === "SUPERVISOR") return "Supervisor";
  return "Atendente";
}

function n(value: number) {
  return value.toLocaleString("pt-BR");
}

function AgentRow({ agent, selected, onClick }: { agent: AgentWithPermissions; selected?: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" className="d4-s1-row" aria-current={selected || undefined} onClick={onClick}>
        <D4Avatar name={agent.name} imageUrl={agent.avatarUrl} presence={agent.isOnline ? "online" : "offline"} srLabel={false} />
        <span className="d4-s1-row-t">
          <span className="d4-s1-row-title">{agent.name}</span>
          <span className="d4-meta">{agent.email}</span>
          <span className="d4-s1-row-tags">
            <D4Badge tone={agent.role === "ADMIN" ? "info" : undefined}>{roleLabel(agent.role)}</D4Badge>
          </span>
        </span>
      </button>
    </li>
  );
}

export type AgentGroupD4 = {
  key: string;
  label: string;
  desc: string;
  members: AgentWithPermissions[];
  /** Ausente em "Personalizado": não há modelo para reaplicar. */
  onReapply?: () => void;
};

export function AgentGroupsD4({
  groups,
  expanded,
  onExpand,
  pending,
  onSelectAgent,
}: {
  groups: AgentGroupD4[];
  expanded: string | null;
  onExpand: (key: string | null) => void;
  pending: boolean;
  onSelectAgent: (id: string) => void;
}) {
  return (
    <div className="d4-s1-groups">
      {groups.map((g) => (
        <D4Section
          key={g.key}
          title={g.label}
          summary={n(g.members.length)}
          open={expanded === g.key}
          onOpenChange={(open) => onExpand(open ? g.key : null)}
        >
          <p className="d4-meta d4-s1-note">{g.desc}</p>
          {g.members.length === 0 ? (
            <p className="d4-meta d4-s1-note">Nenhum atendente neste grupo.</p>
          ) : (
            <>
              <ul className="d4-s1-list">
                {g.members.map((a) => (
                  <AgentRow key={a.id} agent={a} onClick={() => onSelectAgent(a.id)} />
                ))}
              </ul>
              {g.onReapply ? (
                <button type="button" className="d4-btn d4-s1-reapply" disabled={pending} onClick={g.onReapply}>
                  <IconDeviceFloppy aria-hidden />
                  <span>Reaplicar “{g.label}” a todos</span>
                </button>
              ) : null}
            </>
          )}
        </D4Section>
      ))}
    </div>
  );
}

export function AgentSummaryD4({ firstName, items }: { firstName: string; items: { tone: "ok" | "off" | "risk"; text: string }[] }) {
  return (
    <>
      <D4SettingsCard icon={IconSparkles} title={`O que ${firstName} pode fazer`} meta="Resumo atualizado em tempo real">
        <ul className="d4-s1-sum">
          {items.map((it) => (
            <li key={it.text} data-d4-tone={it.tone}>
              {it.tone === "risk" ? <IconAlertTriangle aria-hidden /> : it.tone === "ok" ? <IconCheck aria-hidden /> : <IconX aria-hidden />}
              <span>{it.text}</span>
            </li>
          ))}
        </ul>
      </D4SettingsCard>
      <D4Callout tone="info" icon={IconInfoCircle} title="Dica">
        Comece por um modelo pronto no topo da página e ajuste só o que for diferente — é mais rápido do que configurar item a item.
      </D4Callout>
    </>
  );
}

function PermRow({
  title,
  text,
  checked,
  onChange,
  disabled,
  badge,
}: {
  title: string;
  text: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  badge?: string;
}) {
  return (
    <li className="d4-sopt">
      <div className="d4-sopt-t">
        <span className="d4-sopt-title">
          {title}
          {badge ? <D4Badge tone="danger">{badge}</D4Badge> : null}
        </span>
        <span className="d4-meta">{text}</span>
      </div>
      <div className="d4-sopt-c">
        <D4Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={title} />
      </div>
    </li>
  );
}

type Option = { id: string; name: string };

function Scope({
  noun,
  all,
  desc,
  limitTitle,
  limitText,
  empty,
  options,
  selected,
  limited,
  onToggleLimit,
  onToggle,
  disabled,
}: {
  noun: string;
  all: string;
  desc: string;
  limitTitle: string;
  limitText: string;
  empty: string;
  options: Option[];
  selected: string[];
  limited: boolean;
  onToggleLimit: () => void;
  onToggle: (id: string) => void;
  disabled: boolean;
}) {
  return (
    <D4Section
      title={limited ? `${noun} · acesso a ${n(selected.length)} de ${n(options.length)}` : `${noun} · ${all}`}
      defaultOpen={limited}
    >
      <p className="d4-meta d4-s1-note">{desc}</p>
      <ul className="d4-s1-opts">
        <PermRow title={limitTitle} text={limitText} checked={limited} onChange={onToggleLimit} disabled={disabled} />
      </ul>
      {options.length === 0 ? (
        <p className="d4-meta d4-s1-note">{empty}</p>
      ) : (
        <div className="d4-s1-chips" role="group" aria-label={noun}>
          {options.map((o) => {
            const on = selected.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                className="d4-s1-chip"
                aria-pressed={on}
                disabled={disabled || !limited}
                onClick={() => onToggle(o.id)}
              >
                {on ? <IconCheck aria-hidden /> : null}
                <span>{o.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </D4Section>
  );
}

export function AgentPermissionsD4({
  agent,
  draft,
  preset,
  presetOptions,
  onPreset,
  onToggle,
  channels,
  departments,
  limitConnections,
  onToggleLimitConnections,
  onToggleConnection,
  limitDepartments,
  onToggleLimitDepartments,
  onToggleDepartment,
  summary,
  dirty,
  saving,
  saveError,
  onDiscard,
  onSave,
}: {
  agent: AgentWithPermissions;
  draft: AgentPermissions;
  preset: string;
  presetOptions: { value: string; label: string }[];
  onPreset: (v: string) => void;
  onToggle: (key: keyof AgentPermissions) => void;
  channels: Option[];
  departments: Option[];
  limitConnections: boolean;
  onToggleLimitConnections: () => void;
  onToggleConnection: (id: string) => void;
  limitDepartments: boolean;
  onToggleLimitDepartments: () => void;
  onToggleDepartment: (id: string) => void;
  summary: React.ReactNode;
  dirty: boolean;
  saving: boolean;
  saveError: string | null;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const isAdmin = agent.role === "ADMIN";
  const perm = (key: keyof AgentPermissions, title: string, text: string, badge?: string) => (
    <PermRow title={title} text={text} badge={badge} checked={Boolean(draft[key])} onChange={() => onToggle(key)} disabled={isAdmin} />
  );
  return (
    <div className="d4-s1-stack">
      <section className="d4-scard">
        <div className="d4-scard-head">
          <D4Avatar name={agent.name} imageUrl={agent.avatarUrl} size="lg" presence={agent.isOnline ? "online" : "offline"} srLabel={false} />
          <div className="d4-scard-t">
            <h2 className="d4-scard-title">{agent.name}</h2>
            <p className="d4-meta">{agent.email}</p>
          </div>
          <div className="d4-scard-acts d4-s1-model">
            <span className="d4-meta" aria-hidden>Modelo</span>
            <D4Select aria-label="Modelo" className="d4-s1-select" options={presetOptions} value={preset} onValueChange={onPreset} disabled={isAdmin} />
          </div>
        </div>
      </section>

      {isAdmin ? (
        <D4Callout tone="info" icon={IconInfoCircle}>
          Permissões não são aplicadas a administradores — eles sempre têm acesso total.
        </D4Callout>
      ) : null}

      <D4SettingsCard icon={IconUsers} title="Visibilidade" meta="Quais conversas esse atendente consegue ver">
        <ul className="d4-s1-opts">
          {perm("canViewOtherAgentsConversations", "Ver conversas de outros atendentes", "Permite visualizar conversas atribuídas a outras pessoas da equipe, não só as próprias.")}
          {perm("disableConversationsWithoutAgent", "Ocultar conversas sem atendente", "Conversas que ainda não têm ninguém responsável ficam fora da fila desse atendente.")}
        </ul>
      </D4SettingsCard>

      <D4SettingsCard icon={IconShieldCheck} title="Ações permitidas" meta="O que o atendente pode fazer dentro de uma conversa">
        <ul className="d4-s1-opts">
          {perm("canTransferConversation", "Transferir conversa", "Pode encaminhar uma conversa para outro atendente ou departamento.")}
          {perm("canCloseConversation", "Fechar / resolver conversa", "Pode marcar uma conversa como resolvida e encerrar o atendimento.")}
          {perm("canDeleteConversation", "Excluir conversa", "Apaga a conversa e seu histórico permanentemente. Não é possível desfazer.", "Irreversível")}
          {perm("canManageQuickMessages", "Gerenciar mensagens rápidas", "Pode criar, editar e excluir os atalhos de mensagens rápidas da equipe.")}
          {perm("canConfigureFieldVisibility", "Configurar visibilidade de campos", "Pode exibir ou ocultar campos personalizados nos painéis de inbox e negócio.")}
        </ul>
        {draft.canDeleteConversation ? (
          <D4Callout tone="warning" icon={IconAlertTriangle}>
            Com essa opção ativa, {agent.name.split(" ")[0]} poderá apagar conversas de forma definitiva. Considere liberar apenas para líderes de equipe.
          </D4Callout>
        ) : null}
      </D4SettingsCard>

      <D4SettingsCard icon={IconArrowsExchange} title="Escopos de acesso" meta="Limite quais conexões e departamentos este atendente enxerga">
        <Scope
          noun="Conexões"
          all="acesso a todas"
          desc="Quais canais (WhatsApp, Instagram, etc.) esse atendente enxerga"
          limitTitle="Limitar acesso por conexões específicas"
          limitText="Quando ativo, o atendente só vê as conexões marcadas abaixo."
          empty="Nenhuma conexão disponível."
          options={channels}
          selected={draft.allowedConnectionIds}
          limited={limitConnections}
          onToggleLimit={onToggleLimitConnections}
          onToggle={onToggleConnection}
          disabled={isAdmin}
        />
        <Scope
          noun="Departamentos"
          all="acesso a todos"
          desc="Quais equipes esse atendente pode atender"
          limitTitle="Limitar acesso por departamentos específicos"
          limitText="Quando ativo, o atendente só atende os departamentos marcados abaixo."
          empty="Nenhum departamento cadastrado."
          options={departments}
          selected={draft.allowedDepartmentIds}
          limited={limitDepartments}
          onToggleLimit={onToggleLimitDepartments}
          onToggle={onToggleDepartment}
          disabled={isAdmin}
        />
      </D4SettingsCard>

      {summary}

      {dirty ? <D4SaveBar saving={saving} error={saveError} onSave={onSave} onDiscard={onDiscard} /> : null}
    </div>
  );
}

export function AgentsD4({
  total,
  online,
  admins,
  noPerms,
  filtered,
  loading,
  error,
  search,
  onSearch,
  view,
  onView,
  selectedId,
  onSelect,
  groups,
  panel,
}: {
  total: number;
  online: number;
  admins: number;
  noPerms: number;
  filtered: AgentWithPermissions[];
  loading: boolean;
  /** Mensagem do erro de carga, quando houver. */
  error: string | null;
  search: string;
  onSearch: (v: string) => void;
  view: "atendentes" | "grupos";
  onView: (v: "atendentes" | "grupos") => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  groups: React.ReactNode;
  panel: React.ReactNode;
}) {
  if (error !== null) {
    return (
      <section className="d4-scard">
        <D4State kind="error" title="Erro ao carregar atendentes" text={error || "Tente novamente."} />
      </section>
    );
  }
  const meta = loading
    ? "Carregando…"
    : [
        `${n(total)} ${total === 1 ? "atendente" : "atendentes"}`,
        `${n(online)} online`,
        `${n(admins)} ${admins === 1 ? "admin" : "admins"}`,
        noPerms ? `${n(noPerms)} sem permissões definidas` : "",
      ]
        .filter(Boolean)
        .join(" · ");
  return (
    <div className="d4-s1-split">
      <D4SettingsCard icon={IconUser} title="Atendentes" meta={meta}>
        <div className="d4-seg d4-s1-seg" role="group" aria-label="Ver atendentes ou grupos">
          {(["atendentes", "grupos"] as const).map((v) => (
            <button key={v} type="button" className="d4-seg-item" aria-pressed={view === v} onClick={() => onView(v)}>
              {v === "atendentes" ? "Atendentes" : "Grupos"}
            </button>
          ))}
        </div>
        {view === "grupos" ? (
          groups
        ) : (
          <>
            <label className="d4-search d4-s1-q">
              <IconSearch aria-hidden />
              <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Buscar atendente…" aria-label="Buscar atendente" />
            </label>
            {loading ? (
              <D4ListSkeleton rows={6} label="Carregando atendentes…" />
            ) : filtered.length === 0 ? (
              <D4State
                kind={search ? "noresults" : "empty"}
                title={search ? "Nenhum atendente encontrado" : "Nenhum atendente cadastrado"}
                headingLevel={3}
                onClear={search ? () => onSearch("") : undefined}
                clearLabel="Limpar busca"
              />
            ) : (
              <ul className="d4-s1-list d4-s1-scroll" aria-label="Atendentes">
                {filtered.map((a) => (
                  <AgentRow key={a.id} agent={a} selected={selectedId === a.id} onClick={() => onSelect(a.id)} />
                ))}
              </ul>
            )}
          </>
        )}
      </D4SettingsCard>
      {panel ?? (
        <section className="d4-scard">
          <D4State icon={IconUser} title="Selecione um atendente" text="Clique em um nome na lista para configurar as permissões." />
        </section>
      )}
    </div>
  );
}
