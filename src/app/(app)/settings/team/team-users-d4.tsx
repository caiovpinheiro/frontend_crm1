"use client";

import type { ReactNode } from "react";
import {
  IconCheck,
  IconCalendarTime,
  IconDots,
  IconKey,
  IconMail,
  IconPencil,
  IconRefresh,
  IconSearch,
  IconTrash,
  IconSitemap,
  IconUserPlus,
  IconUsers,
} from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4Callout, D4Menu, D4SettingsCard, D4SortTh, D4State } from "@/components/crm/d4";
import { D4LoadError, type D4LoadFailure } from "@/components/crm/d4/d4-error-state";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4SeeIn } from "@/components/crm/d4/d4-see-in";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";
import { D4SelectHint, useD4SelectMode } from "../_components/d4-select-mode";

type SortDir = "asc" | "desc" | null;

export type TeamUserD4 = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  /** Presença de uso do CRM (lista de usuários). */
  systemOnline?: boolean;
  lastSeenAt?: string | null;
};

const PENDING_LAST = "a lista de usuários ainda não traz o último acesso.";
const PENDING_INVITES = "ainda não dá para ver nem reenviar os convites por aqui.";
/** `null` quando a API não manda presença nem último acesso (selo no cabeçalho); "—" para quem nunca entrou. */
function lastAccess(u: TeamUserD4): string | null {
  if (u.systemOnline) return "Online agora";
  if (u.lastSeenAt === undefined) return null;
  const d = u.lastSeenAt ? new Date(u.lastSeenAt) : null;
  if (!d || Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/**
 * Usuários e equipes na nova interface (protótipo d4-b.js `usersHtml`): a
 * tabela Usuário (com presença) · Função · Equipe · Status · Último acesso · ⋯,
 * a linha dos convites pendentes (só administrador) e o rodapé. Trocar função e telefonia fica na
 * janela de editar; senha e excluir, no ⋯. O que a API não traz aparece como
 * "Dado pendente". Não busca nem grava nada: a tela passa os dados e os handlers.
 */
export function TeamUsersD4({
  rows,
  totalUsers,
  adminCount,
  isAdmin,
  hasFilters,
  onClearFilters,
  onInvite,
  selected,
  allChecked,
  someChecked,
  onToggleAll,
  onToggleOne,
  onClearSelection,
  onBulkDelete,
  dirFor,
  onSort,
  roleLabel,
  isAdminUser,
  onEdit,
  onPassword,
  onDelete,
  failure,
  footer,
  toolbar,
  onOpenSchedules,
  onOpenDepartments,
}: {
  rows: TeamUserD4[];
  totalUsers: number;
  adminCount: number;
  isAdmin: boolean;
  hasFilters: boolean;
  onClearFilters: () => void;
  onInvite: () => void;
  selected: Set<string>;
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  onClearSelection: () => void;
  onBulkDelete: () => void;
  dirFor: (field: "name" | "email") => SortDir;
  onSort: (field: "name" | "email") => void;
  /** Nome da função da pessoa (Administrador, Gestor, Operador ou personalizada). */
  roleLabel: (id: string) => string;
  /** Administrador (etiqueta azul, como o "Gerente" do protótipo). */
  isAdminUser: (id: string) => boolean;
  onEdit: (id: string) => void;
  onPassword: (id: string) => void;
  onDelete: (id: string) => void;
  /** A consulta de usuários falhou. Sem ninguém carregado, toma o lugar da lista; com a lista, vira aviso. */
  failure?: D4LoadFailure | null;
  footer?: ReactNode;
  /** Busca e Filtrar, dentro do cartão. */
  toolbar?: ReactNode;
  /** Expediente e Departamentos: no ⋯ do cartão. */
  onOpenSchedules: () => void;
  onOpenDepartments?: () => void;
}) {
  const { selecting, stop: stopSelecting, menuItem: selectItem, allRef } = useD4SelectMode(onClearSelection);
  const showChecks = isAdmin && selecting && rows.length > 0;
  const noAccess = rows.some((u) => lastAccess(u) === null);
  const meta = (
    <>
      {`${totalUsers.toLocaleString("pt-BR")} ${totalUsers === 1 ? "usuário" : "usuários"}`}
      <span className="d4-cj-meta-adm">{` · ${adminCount.toLocaleString("pt-BR")} ${adminCount === 1 ? "administrador" : "administradores"}`}</span>
    </>
  );
  const inviteBtn = isAdmin ? (
    <button type="button" className="d4-btn d4-btn-primary" onClick={onInvite}>
      <IconUserPlus aria-hidden />
      Convidar
    </button>
  ) : undefined;

  const cardMenu = (
    <D4Menu
      icon={IconDots}
      label="Mais ações de usuários e equipes"
      tip
      menuLabel="Usuários e equipes"
      align="end"
      items={[
        { label: "Expediente", icon: IconCalendarTime, onSelect: onOpenSchedules },
        ...(onOpenDepartments ? [{ label: "Departamentos", icon: IconSitemap, onSelect: onOpenDepartments }] : []),
        ...(isAdmin ? [{ ...selectItem, separated: true }] : []),
      ]}
    />
  );

  return (
    <D4SettingsCard
      className="d4-cj-userscard"
      icon={IconUsers}
      title="Usuários e equipes"
      meta={failure && totalUsers === 0 ? undefined : meta}
      actions={
        <>
          {inviteBtn}
          {cardMenu}
        </>
      }
      foot={
        <>
          <p className="d4-meta">Só administradores convidam e alteram papéis.</p>
          {footer ? <div className="d4-cj-pager">{footer}</div> : null}
        </>
      }
    >
      {toolbar ? <div className="d4-cj-cardbar">{toolbar}</div> : null}
      {showChecks ? (
        <D4SelectHint text="Marque os usuários para agir em massa." onCancel={stopSelecting} />
      ) : null}

      {failure && totalUsers > 0 ? (
        <D4Callout
          tone="danger"
          title="Não foi possível atualizar"
          actions={
            <button type="button" className="d4-btn" onClick={failure.onRetry}>
              <IconRefresh aria-hidden />
              Tentar de novo
            </button>
          }
        >
          Você está vendo a última lista carregada.
        </D4Callout>
      ) : null}

      {failure && totalUsers === 0 ? (
        <D4LoadError {...failure} />
      ) : rows.length === 0 ? (
        hasFilters ? (
          <D4State
            icon={IconSearch}
            title="Nenhum usuário encontrado"
            text="Confira a busca ou limpe os filtros para ver toda a equipe."
            headingLevel={3}
            actions={
              <button type="button" className="d4-btn" onClick={onClearFilters}>
                Ver todos
              </button>
            }
          />
        ) : (
          <D4State
            icon={IconUsers}
            title="Nenhum usuário ainda"
            text="Convide a equipe para atender conversas e cuidar dos negócios."
            headingLevel={3}
            actions={inviteBtn}
          />
        )
      ) : (
        <div className="d4-stbl-wrap">
          <table className="d4-stbl d4-team d4-cj-tbl d4-cj-users" aria-label="Usuários da organização">
            <thead>
              <tr>
                {showChecks ? (
                  <th scope="col" className="d4-stbl-ck">
                    <input
                      type="checkbox"
                      className="d4-check"
                      checked={allChecked}
                      ref={(el) => {
                        allRef.current = el;
                        if (el) el.indeterminate = !allChecked && someChecked;
                      }}
                      onChange={onToggleAll}
                      aria-label="Selecionar todos"
                    />
                  </th>
                ) : null}
                <D4SortTh label="Usuário" dir={dirFor("name")} onSort={() => onSort("name")} />
                <th scope="col">Função</th>
                <th scope="col" className="d4-cj-hide-sm">
                  Equipe <span className="d4-cj-thn"><D4SeeIn screen="Departamentos" onSelect={onOpenDepartments} /></span>
                </th>
                <th scope="col">Status</th>
                <th scope="col" className="d4-cj-hide-md">
                  Último acesso{noAccess ? <> <span className="d4-cj-thn"><D4PendingBadge title={`Dado pendente: ${PENDING_LAST}`} /></span></> : null}
                </th>
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const isSel = selected.has(u.id);
                return (
                  <tr key={u.id} aria-selected={showChecks ? isSel : undefined}>
                    {showChecks ? (
                      <td className="d4-stbl-ck">
                        <input
                          type="checkbox"
                          className="d4-check"
                          checked={isSel}
                          onChange={() => onToggleOne(u.id)}
                          aria-label={`Selecionar ${u.name}`}
                        />
                      </td>
                    ) : null}
                    <td className="d4-stbl-main">
                      <div className="d4-team-user">
                        <D4Avatar
                          name={u.name}
                          imageUrl={u.avatarUrl}
                          size="md"
                          srLabel={false}
                          presence={u.systemOnline === undefined ? null : u.systemOnline ? "online" : "offline"}
                        />
                        <div className="d4-team-who">
                          {isAdmin ? (
                            <button type="button" className="d4-team-name" onClick={() => onEdit(u.id)}>
                              {u.name}
                            </button>
                          ) : (
                            <span className="d4-team-name">{u.name}</span>
                          )}
                          <span className="d4-meta d4-team-mail">{u.email}</span>
                        </div>
                      </div>
                    </td>
                    <td data-label="Função">
                      <D4Badge tone={isAdminUser(u.id) ? "info" : "neutral"}>{roleLabel(u.id)}</D4Badge>
                    </td>
                    <td className="d4-cj-hide-sm" data-label="Equipe" data-d4-void="">
                      <span className="d4-meta">—</span>
                    </td>
                    <td data-label="Status">
                      <D4Badge tone="success" icon={<IconCheck aria-hidden />}>
                        Ativo
                      </D4Badge>
                    </td>
                    <td className="d4-cj-hide-md" data-label="Último acesso" data-d4-void={lastAccess(u) ? undefined : ""}>
                      <span className="d4-meta d4-num">{lastAccess(u) ?? "—"}</span>
                    </td>
                    <td className="d4-stbl-act">
                      {isAdmin ? (
                        <D4Menu
                          icon={IconDots}
                          label={`Ações de ${u.name}`}
                          menuLabel={`Ações de ${u.name}`}
                          align="end"
                          items={[
                            { label: "Editar, função e telefonia", icon: IconPencil, onSelect: () => onEdit(u.id) },
                            { label: "Trocar senha", icon: IconKey, onSelect: () => onPassword(u.id) },
                            {
                              label: "Excluir usuário",
                              icon: IconTrash,
                              tone: "danger",
                              separated: true,
                              onSelect: () => onDelete(u.id),
                            },
                          ]}
                        />
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {isAdmin && !hasFilters ? (
                <tr className="d4-cj-invite">
                  {showChecks ? <td className="d4-stbl-ck" /> : null}
                  <td className="d4-stbl-main">
                    <div className="d4-team-user">
                      <span className="d4-cj-tile" aria-hidden>
                        <IconMail />
                      </span>
                      <div className="d4-team-who">
                        <span className="d4-team-name">Convites pendentes</span>
                        <span className="d4-meta">Quem ainda não aceitou o convite aparece aqui.</span>
                      </div>
                    </div>
                  </td>
                  <td data-label="Função" data-d4-void="">
                    <span className="d4-meta">—</span>
                  </td>
                  <td className="d4-cj-hide-sm" data-label="Equipe" data-d4-void="">
                    <span className="d4-meta">—</span>
                  </td>
                  <td data-label="Status">
                    <D4PendingBadge title={`Dado pendente: ${PENDING_INVITES}`} />
                  </td>
                  <td className="d4-cj-hide-md" data-label="Último acesso" data-d4-void="">
                    <span className="d4-meta">—</span>
                  </td>
                  <td className="d4-stbl-act">
                    <button
                      type="button"
                      className="d4-btn"
                      data-d4-pending=""
                      aria-disabled="true"
                      title={`Dado pendente: ${PENDING_INVITES}`}
                      onClick={(e) => e.preventDefault()}
                    >
                      Reenviar
                    </button>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}

      <D4SelectionBar
        count={showChecks ? selected.size : 0}
        onClear={stopSelecting}
        label="Ações em massa nos usuários"
        actions={[{ key: "delete", label: "Excluir", icon: IconTrash, tone: "danger", onSelect: onBulkDelete }]}
      />
    </D4SettingsCard>
  );
}
