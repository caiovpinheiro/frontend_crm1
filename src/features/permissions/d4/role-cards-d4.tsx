"use client";

import { IconKey, IconPlus, IconShieldCheck, IconUsers } from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { D4SettingsCard } from "@/components/crm/d4/d4-settings";
import { roleDisplayName } from "@/lib/access-role-label";

import type { RoleSummary, RoleUser } from "../types";
import { peopleCount } from "./role-draft";

/** Cartão "Papéis" (protótipo d4-s1.js `rolesCard`): um cartão por papel e "Novo papel". */
export function RoleCardsD4({
  roles,
  people,
  currentId,
  onSelect,
  onNew,
}: {
  roles: RoleSummary[];
  /** Pessoas por papel; ausente = ainda carregando. */
  people: ReadonlyMap<string, RoleUser[]>;
  currentId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
}) {
  const custom = roles.some((r) => !r.isSystem);
  return (
    <D4SettingsCard
      icon={IconUsers}
      title="Papéis"
      meta={roles.length === 1 ? "1 papel na organização" : `${roles.length} papéis na organização`}
    >
      <div className="d4-pm-rolesbody">
        <div className="d4-pm-roles" role="group" aria-label="Papéis da organização">
          {roles.map((r) => {
            const Icon = r.systemPreset === "ADMIN" ? IconShieldCheck : r.isSystem ? IconUsers : IconKey;
            const list = people.get(r.id) ?? [];
            const count = r._count?.assignments ?? list.length;
            return (
              <button
                key={r.id}
                type="button"
                className="d4-pm-role"
                aria-current={r.id === currentId ? "true" : undefined}
                onClick={() => onSelect(r.id)}
              >
                <span className="d4-scard-ic" aria-hidden>
                  <Icon />
                </span>
                <span className="d4-pm-role-t">
                  <span className="d4-pm-role-n">{roleDisplayName(r)}</span>
                  <span className="d4-meta">{peopleCount(count)}</span>
                </span>
                <span className="d4-pm-role-end">
                  {list.length ? (
                    <span className="d4-pm-avs" title={list.map((u) => u.name).join(", ")}>
                      {list.slice(0, 3).map((u) => (
                        <D4Avatar key={u.id} name={u.name} imageUrl={u.avatarUrl} size="xs" srLabel={false} />
                      ))}
                    </span>
                  ) : null}
                  <D4Badge tone={r.isSystem ? "neutral" : "info"}>{r.isSystem ? "Padrão" : "Personalizado"}</D4Badge>
                </span>
              </button>
            );
          })}
        </div>
        {custom ? null : (
          <div className="d4-pm-none">
            <p className="d4-pm-none-t">Nenhum papel personalizado</p>
            <p className="d4-meta">Crie um papel quando os três padrões não servirem, como “Financeiro” ou “Parceiro”.</p>
          </div>
        )}
        <button type="button" className="d4-btn d4-pm-new" onClick={onNew}>
          <IconPlus aria-hidden />
          Novo papel
        </button>
      </div>
    </D4SettingsCard>
  );
}
