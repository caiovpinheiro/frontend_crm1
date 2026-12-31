"use client";

import Link from "next/link";
import {
  IconArrowsSort,
  IconDots,
  IconMail,
  IconPencil,
  IconPlus,
  IconPlugOff,
  IconRefresh,
  IconSearch,
  IconUser,
  IconUsers,
  IconX,
} from "@tabler/icons-react";

import {
  D4Badge,
  D4Callout,
  D4ListSkeleton,
  D4Menu,
  D4SettingsCard,
  D4SortTh,
  D4State,
} from "@/components/crm/d4";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4ErrorState } from "@/components/crm/d4/d4-error-state";
import type { EmailAccount } from "@/features/email-v2/api/types";

export type EmailSortField = "email" | "imapHost" | "visibility" | "lastSyncedAt";

const COLUMNS: { field: EmailSortField; label: string }[] = [
  { field: "email", label: "E-mail" },
  { field: "imapHost", label: "Servidor" },
  { field: "visibility", label: "Quem vê" },
  { field: "lastSyncedAt", label: "Última sincronização" },
];

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/** Linha de contexto do cartão: os quatro indicadores da tela clássica. */
export function emailAccountsMeta(accounts: EmailAccount[]): string {
  if (!accounts.length) return "Nenhuma conta conectada";
  const shared = accounts.filter((a) => a.visibility === "SHARED").length;
  const personal = accounts.filter((a) => a.visibility === "PERSONAL").length;
  const unread = accounts.filter((a) => (a.unreadCount ?? 0) > 0).length;
  return [
    plural(accounts.length, "conta", "contas"),
    plural(shared, "compartilhada", "compartilhadas"),
    plural(personal, "pessoal", "pessoais"),
    `${unread.toLocaleString("pt-BR")} com não lidos`,
  ].join(" · ");
}

/**
 * Contas de e-mail na nova interface. O protótipo não tem esta tela: segue a
 * moldura das irmãs de Configurações (cartão, busca dentro dele e tabela que
 * vira cartões no celular, como "API e Webhooks" e "Respostas rápidas").
 */
export function EmailAccountsD4({
  accounts,
  rows,
  loading,
  error,
  search,
  onSearch,
  syncingId,
  dirFor,
  onSort,
  formatDate,
  onRefresh,
  onConnect,
  onEdit,
  onSync,
  onDisconnect,
}: {
  accounts: EmailAccount[];
  /** Contas depois da busca e da ordenação. */
  rows: EmailAccount[];
  loading: boolean;
  error: string | null;
  search: string;
  onSearch: (value: string) => void;
  syncingId: string | null;
  dirFor: (field: EmailSortField) => "asc" | "desc" | null;
  onSort: (field: EmailSortField) => void;
  formatDate: (iso: string | null | undefined) => string;
  onRefresh: () => void;
  onConnect: () => void;
  onEdit: (account: EmailAccount) => void;
  onSync: (account: EmailAccount) => void;
  onDisconnect: (account: EmailAccount) => void;
}) {
  const empty = accounts.length === 0;
  const connectButton = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={onConnect}>
      <IconPlus aria-hidden />
      Conectar e-mail
    </button>
  );

  return (
    <div className="d4-o1-page">
      <D4SettingsCard
        icon={IconMail}
        title="Contas de e-mail"
        meta={empty && loading ? "Carregando…" : empty && error ? "Caixas ligadas ao CRM" : emailAccountsMeta(accounts)}
        actions={
          <>
            <D4Tip>
              <button
                type="button"
                className="d4-btn d4-o1-refresh"
                data-variant="icon"
                aria-label="Atualizar contas"
                title="Atualizar"
                aria-busy={loading || undefined}
                disabled={loading}
                onClick={onRefresh}
              >
                <IconRefresh aria-hidden />
              </button>
            </D4Tip>
            {connectButton}
          </>
        }
        foot={
          <p className="d4-meta">
            As mensagens, as regras e a resposta de ausência ficam na tela{" "}
            <Link className="d4-link" href="/email">
              E-mail
            </Link>
            .
          </p>
        }
      >
        {empty && loading ? (
          <D4ListSkeleton rows={3} />
        ) : empty && error ? (
          <D4ErrorState error={new Error(error)} onRetry={onRefresh} headingLevel={3} />
        ) : empty ? (
          <D4State
            icon={IconMail}
            title="Nenhuma conta de e-mail conectada"
            text="Conecte Gmail, Outlook, UOL ou outro provedor para ler e enviar e-mails pelo CRM."
            headingLevel={3}
            actions={connectButton}
          />
        ) : (
          <>
            {error ? (
              <D4Callout
                tone="danger"
                title="Não foi possível atualizar as contas"
                actions={
                  <button type="button" className="d4-btn" onClick={onRefresh}>
                    Tentar de novo
                  </button>
                }
              >
                {error}
              </D4Callout>
            ) : null}
            <div className="d4-o1-tools">
              <label className="d4-search">
                <IconSearch aria-hidden />
                <input
                  type="search"
                  value={search}
                  placeholder="Buscar por e-mail ou servidor"
                  aria-label="Buscar contas de e-mail"
                  autoComplete="off"
                  onChange={(e) => onSearch(e.target.value)}
                />
                {search ? (
                  <button
                    type="button"
                    className="d4-search-clear"
                    aria-label="Limpar busca"
                    onClick={() => onSearch("")}
                  >
                    <IconX aria-hidden />
                  </button>
                ) : null}
              </label>
              {/* No celular a tabela vira cartões e perde o cabeçalho: a ordem vai para o menu. */}
              <D4Menu
                className="d4-o1-sort"
                icon={IconArrowsSort}
                label="Ordenar contas"
                menuLabel="Ordenar por"
                align="end"
                items={COLUMNS.map((c) => {
                  const dir = dirFor(c.field);
                  return {
                    label: c.label,
                    checked: dir !== null,
                    radio: true,
                    description: dir ? (dir === "asc" ? "Crescente" : "Decrescente") : undefined,
                    onSelect: () => onSort(c.field),
                  };
                })}
              />
            </div>
            {rows.length === 0 ? (
              <D4State
                kind="noresults"
                title={`Nada encontrado para “${search.trim()}”`}
                text="Confira a grafia ou limpe a busca para ver todas as contas."
                headingLevel={3}
                onClear={() => onSearch("")}
                clearLabel="Limpar busca"
              />
            ) : (
              <div className="d4-stbl-wrap">
                <table className="d4-stbl d4-o1-tbl" aria-label="Contas de e-mail">
                  <thead>
                    <tr>
                      {COLUMNS.map((c) => (
                        <D4SortTh key={c.field} label={c.label} dir={dirFor(c.field)} onSort={() => onSort(c.field)} />
                      ))}
                      <th scope="col">
                        <span className="d4-sr">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((a) => {
                      const busy = syncingId === a.id;
                      const unread = a.unreadCount ?? 0;
                      const shared = a.visibility === "SHARED";
                      return (
                        <tr key={a.id}>
                          <td className="d4-stbl-main" data-l="E-mail">
                            <div className="d4-scell">
                              <span className="d4-scard-ic" aria-hidden>
                                <IconMail />
                              </span>
                              <div className="d4-scell-t">
                                <span className="d4-scell-name" title={a.email}>
                                  {a.email}
                                </span>
                                <span className="d4-meta">
                                  {unread ? plural(unread, "não lido", "não lidos") : "Nenhum não lido"}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td data-l="Servidor">
                            <span className="d4-o1-host">{a.imapHost}</span>
                          </td>
                          <td data-l="Quem vê">
                            <D4Badge tone={shared ? "info" : "neutral"} icon={shared ? <IconUsers aria-hidden /> : <IconUser aria-hidden />}>
                              {shared ? "Compartilhada" : "Pessoal"}
                            </D4Badge>
                          </td>
                          <td data-l="Última sincronização">
                            <span className="d4-num" role={busy ? "status" : undefined}>
                              {busy ? "Sincronizando…" : formatDate(a.lastSyncedAt)}
                            </span>
                          </td>
                          <td className="d4-stbl-act">
                            <button type="button" className="d4-btn" aria-label={`Editar ${a.email}`} onClick={() => onEdit(a)}>
                              <IconPencil aria-hidden />
                              Editar
                            </button>
                            <D4Tip>
                              <button
                                type="button"
                                className="d4-btn d4-o1-refresh"
                                data-variant="icon"
                                aria-label={`Sincronizar ${a.email}`}
                                title="Sincronizar agora"
                                aria-busy={busy || undefined}
                                disabled={syncingId !== null}
                                onClick={() => onSync(a)}
                              >
                                <IconRefresh aria-hidden />
                              </button>
                            </D4Tip>
                            <D4Menu
                              icon={IconDots}
                              label={`Mais ações de ${a.email}`}
                              menuLabel={a.email}
                              align="end"
                              items={[
                                {
                                  label: "Desconectar",
                                  icon: IconPlugOff,
                                  tone: "danger",
                                  onSelect: () => onDisconnect(a),
                                },
                              ]}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </D4SettingsCard>
    </div>
  );
}
