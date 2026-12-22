"use client";

import type { ReactNode } from "react";
import {
  IconKey,
  IconPencil,
  IconSearch,
  IconTrash,
  IconUserPlus,
  IconUsers,
} from "@tabler/icons-react";

import { D4Avatar, D4SettingsCard, D4SortTh, D4State } from "@/components/crm/d4";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";

type SortDir = "asc" | "desc" | null;

export type TeamUserD4 = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
};

/**
 * Equipe › Usuários na nova interface (protótipo d4-b.js `usersHtml`): cartão
 * com a contagem, tabela com usuário (avatar, nome e e-mail), função,
 * telefonia e ações. Não busca nem grava nada: a tela passa os dados, a
 * escolha da função e a chave de telefonia já montadas e os handlers.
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
  renderRole,
  renderTelephony,
  roleLabel,
  onEdit,
  onPassword,
  onDelete,
  error,
  footer,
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
  renderRole: (id: string) => ReactNode;
  renderTelephony: (id: string) => ReactNode;
  roleLabel: (id: string) => string;
  onEdit: (id: string) => void;
  onPassword: (id: string) => void;
  onDelete: (id: string) => void;
  error?: string | null;
  footer?: ReactNode;
}) {
  const meta = `${totalUsers.toLocaleString("pt-BR")} ${totalUsers === 1 ? "usuário" : "usuários"} · ${adminCount.toLocaleString("pt-BR")} ${adminCount === 1 ? "administrador" : "administradores"}`;
  const inviteBtn = isAdmin ? (
    <button type="button" className="d4-btn d4-btn-primary" onClick={onInvite}>
      <IconUserPlus aria-hidden />
      Convidar
    </button>
  ) : undefined;

  return (
    <D4SettingsCard icon={IconUsers} title="Usuários" meta={meta}>
      {isAdmin ? (
        <D4SelectionBar
          count={selected.size}
          onClear={onClearSelection}
          label="Ações em massa nos usuários"
          actions={[{ key: "delete", label: "Excluir", icon: IconTrash, tone: "danger", onSelect: onBulkDelete }]}
        />
      ) : null}

      {error ? (
        <div className="d4-callout" data-d4-tone="danger" role="alert">
          <p className="d4-callout-text">{error}</p>
        </div>
      ) : null}

      {rows.length === 0 ? (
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
          <table className="d4-stbl d4-team" aria-label="Usuários da organização">
            <thead>
              <tr>
                <th scope="col" className="d4-stbl-ck">
                  <input
                    type="checkbox"
                    className="d4-check"
                    checked={allChecked}
                    ref={(el) => {
                      if (el) el.indeterminate = !allChecked && someChecked;
                    }}
                    onChange={onToggleAll}
                    aria-label="Selecionar todos"
                  />
                </th>
                <D4SortTh label="Usuário" dir={dirFor("name")} onSort={() => onSort("name")} />
                <th scope="col">Função</th>
                <th scope="col">Telefonia</th>
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const isSel = selected.has(u.id);
                return (
                  <tr key={u.id} aria-selected={isSel}>
                    <td className="d4-stbl-ck">
                      <input
                        type="checkbox"
                        className="d4-check"
                        checked={isSel}
                        onChange={() => onToggleOne(u.id)}
                        aria-label={`Selecionar ${u.name}`}
                      />
                    </td>
                    <td className="d4-stbl-main">
                      <div className="d4-team-user">
                        <D4Avatar name={u.name} seed={u.id} imageUrl={u.avatarUrl} size="md" srLabel={false} />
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
                    <td className="d4-team-role">
                      {isAdmin ? renderRole(u.id) : <span className="d4-meta">{roleLabel(u.id)}</span>}
                    </td>
                    <td>{isAdmin ? renderTelephony(u.id) : <span className="d4-meta">—</span>}</td>
                    <td className="d4-stbl-act">
                      {isAdmin ? (
                        <>
                          <button type="button" className="d4-btn" onClick={() => onEdit(u.id)}>
                            <IconPencil aria-hidden />
                            Editar<span className="d4-sr"> {u.name}</span>
                          </button>
                          <button
                            type="button"
                            className="d4-btn"
                            data-variant="icon"
                            aria-label={`Trocar senha de ${u.name}`}
                            title="Trocar senha"
                            onClick={() => onPassword(u.id)}
                          >
                            <IconKey aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="d4-btn"
                            data-variant="icon"
                            aria-label={`Excluir ${u.name}`}
                            title="Excluir"
                            onClick={() => onDelete(u.id)}
                          >
                            <IconTrash aria-hidden />
                          </button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {footer}
    </D4SettingsCard>
  );
}
