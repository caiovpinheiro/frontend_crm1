"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { IconAlertCircle, IconAlertTriangle, IconCopy, IconInfoCircle, IconKey, IconLoader2, IconLock, IconPencil, IconShieldCheck, IconTrash } from "@tabler/icons-react";

import { D4Callout } from "@/components/crm/d4/d4-callout";
import { D4SettingsCard } from "@/components/crm/d4/d4-settings";
import { usePipelinesQuery } from "@/features/shared/queries/pipelines";
import { toEditorItems } from "@/features/sidebar/sidebar-customization";
import { roleDisplayName } from "@/lib/access-role-label";
import { apiUrl } from "@/lib/api";

import { useUpdateRole } from "../hooks";
import type { PermissionsCatalog, RoleSummary } from "../types";
import { RemoveAccessDialogD4 } from "./role-dialogs-d4";
import {
  buildUpdate,
  buildVisibility,
  catalogKeysOf,
  funnelOf,
  funnelStuck,
  isDirty,
  lossesOf,
  lossLine,
  menuGaps,
  peopleCount,
  peopleNames,
  reachOf,
  roleErrorText,
  sameFunnel,
  samePermissions,
  setKeys,
  withEdit,
  type FunnelPipeline,
  type OrgVisibility,
  type RoleEdits,
} from "./role-draft";
import { MoreOptionsD4, MorePermissionsD4 } from "./role-more-d4";
import { RoleTableD4 } from "./role-table-d4";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Editor do papel (protótipo d4-s1.js `.s1-perm`) e, embaixo, o que só o CRM tem. */
export function RoleEditorD4({
  role,
  catalog,
  org,
  onlineIds,
  edits,
  onEdits,
  onDuplicate,
  onRename,
  onDelete,
}: {
  role: RoleSummary;
  catalog: PermissionsCatalog;
  org: OrgVisibility | undefined;
  onlineIds: ReadonlySet<string>;
  edits: RoleEdits;
  onEdits: (next: RoleEdits) => void;
  onDuplicate: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const qc = useQueryClient();
  const update = useUpdateRole();
  const pipes = usePipelinesQuery<FunnelPipeline>();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = roleDisplayName(role);
  const isAdmin = role.systemPreset === "ADMIN";
  const allKeys = catalogKeysOf(catalog);
  const catalogSet = new Set(allKeys);
  const permissions = edits.permissions ?? role.permissions;
  const reach = reachOf(role, org);
  const baseFunnel = funnelOf(role, pipes.data);
  const people = (role.assignments ?? []).map((a) => a.user);
  const count = role._count?.assignments ?? people.length;
  const names = peopleNames(people.map((u) => u.name));
  const dirty = isDirty(edits);
  const losses = count > 0 ? lossesOf({ role, edits, reach, catalog, pipelines: pipes.data }) : [];
  const gaps = isAdmin ? {} : menuGaps(role.permissions, permissions, allKeys);
  const gapKeys = Object.keys(gaps);
  const navLabel = (k: string) =>
    catalog.resources.find((r) => r.resource === "nav")?.actions.find((a) => `nav:${a.action}` === k)?.label ?? "atalho";

  const baseSidebar = {
    override: (role.sidebarItems?.length ?? 0) > 0,
    items: toEditorItems(role.sidebarItems?.length ? role.sidebarItems : null),
  };

  const edit = <K extends keyof RoleEdits>(key: K, value: RoleEdits[K], isOriginal: boolean) => {
    setError(null);
    onEdits(withEdit(edits, key, value, isOriginal));
  };
  const setPerms = (changes: Record<string, boolean>) => {
    const next = setKeys(permissions, changes, allKeys);
    edit("permissions", next, samePermissions(role.permissions, next, allKeys));
  };

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const saved = await update.mutateAsync(buildUpdate(role, edits));
      if (edits.funnel && !isAdmin && !funnelStuck(saved, edits.funnel)) {
        setError("O bloqueio de funil ou etapa não foi gravado. Salve de novo.");
        setAsking(false);
        return;
      }
      const visibility = buildVisibility(role, edits, reach);
      if (visibility) {
        const res = await fetch(apiUrl("/api/settings/permissions"), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(visibility),
        });
        if (!res.ok) {
          // O papel já foi gravado: só o alcance continua por salvar.
          onEdits({
            ...(edits.all === undefined ? {} : { all: edits.all }),
            ...(edits.unassigned === undefined ? {} : { unassigned: edits.unassigned }),
          });
          setError("As permissões foram salvas, mas o alcance não. Salve de novo.");
          setAsking(false);
          return;
        }
        await qc.invalidateQueries({ queryKey: ["settings-permissions"] });
      }
      onEdits({});
      setAsking(false);
      toast.success("Alterações salvas.");
    } catch (e) {
      setError(roleErrorText(e, "Não foi possível salvar o papel. Tente de novo."));
    } finally {
      setBusy(false);
    }
  }

  const sidebar = edits.sidebar ?? baseSidebar;

  return (
    <>
      <D4SettingsCard
        className="d4-pm-editor"
        icon={isAdmin ? IconShieldCheck : IconKey}
        title={name}
        meta={role.description?.trim() || (role.isSystem ? "Papel padrão do sistema" : "Papel personalizado")}
        actions={
          <>
            <button type="button" className="d4-btn d4-cj-btn-soft" onClick={onDuplicate} disabled={busy}>
              <IconCopy aria-hidden />
              Duplicar papel
            </button>
            {role.isSystem ? null : (
              <>
                <button type="button" className="d4-btn" data-variant="ghost" onClick={onRename} disabled={busy}>
                  <IconPencil aria-hidden />
                  Renomear
                </button>
                <button type="button" className="d4-btn" data-variant="ghost" onClick={onDelete} disabled={busy}>
                  <IconTrash aria-hidden />
                  Excluir
                </button>
              </>
            )}
          </>
        }
        foot={
          <p>
            {names ? `Usam este papel: ${names}. ` : ""}Para trocar o papel de alguém, vá em{" "}
            <Link className="d4-pm-link" href="/settings/team">
              Usuários e equipes
            </Link>
            .
          </p>
        }
      >
        {isAdmin ? (
          <D4Callout tone="info" icon={IconLock} title={`O papel ${name} tem acesso total e as permissões dele não podem ser alteradas`}>
            Assim a organização nunca fica sem alguém que consiga mexer em usuários e faturamento. Para alguém com menos
            acesso, duplique este papel.
          </D4Callout>
        ) : role.isSystem ? (
          <p className="d4-meta d4-pm-hint">
            <IconInfoCircle aria-hidden />
            Papel padrão: dá para ajustar as permissões, mas não excluir nem renomear.
          </p>
        ) : null}
        {error && !asking ? (
          <D4Callout tone="danger" title="Não foi salvo por completo">
            {error}
          </D4Callout>
        ) : null}
        {losses.length ? (
          <div className="d4-callout" data-d4-tone="warning" role="status">
            <IconAlertTriangle aria-hidden />
            <div>
              <p className="d4-callout-title">
                {count === 1 ? "1 pessoa usa este papel e perde acesso ao salvar" : `${peopleCount(count)} usam este papel e perdem acesso ao salvar`}
              </p>
              <ul className="d4-pm-losses">
                {losses.map((l, i) => (
                  <li key={i}>{lossLine(l, people.map((u) => u.name))}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
        {gapKeys.length ? (
          <D4Callout
            tone="info"
            title="O menu lateral ainda não acompanha esta mudança"
            actions={
              <button type="button" className="d4-btn" disabled={busy} onClick={() => setPerms(gaps)}>
                Ajustar o menu
              </button>
            }
          >
            {[
              ["Falta mostrar", gapKeys.filter((k) => gaps[k])],
              ["Falta esconder", gapKeys.filter((k) => !gaps[k])],
            ]
              .filter(([, ks]) => ks.length)
              .map(([t, ks]) => `${t as string}: ${(ks as string[]).map(navLabel).join(", ")}.`)
              .join(" ")}
          </D4Callout>
        ) : null}
        <RoleTableD4
          roleName={name}
          permissions={permissions}
          catalogKeys={catalogSet}
          reachAll={edits.all ?? reach.all}
          disabled={busy}
          locked={isAdmin}
          onSet={setPerms}
          onReach={(v) => edit("all", v, v === reach.all)}
        />
      </D4SettingsCard>

      <MorePermissionsD4 resources={catalog.resources} permissions={permissions} disabled={busy || isAdmin} onSet={setPerms} />

      <MoreOptionsD4
        isAdmin={isAdmin}
        disabled={busy}
        funnel={edits.funnel ?? baseFunnel}
        pipelines={pipes.data ?? []}
        pipelinesError={pipes.isError}
        onRetryPipelines={() => void pipes.refetch()}
        onFunnel={(v) => edit("funnel", v, !!baseFunnel && sameFunnel(v, baseFunnel))}
        fieldGrants={edits.fieldGrants ?? role.fieldGrants ?? []}
        onFieldGrants={(v) => edit("fieldGrants", v, same(v, role.fieldGrants ?? []))}
        unassigned={edits.unassigned ?? reach.unassigned}
        onUnassigned={(v) => edit("unassigned", v, v === reach.unassigned)}
        sharedInbox={edits.sharedInbox ?? role.sharedInbox ?? true}
        onSharedInbox={(v) => edit("sharedInbox", v, v === (role.sharedInbox ?? true))}
        mediaAccess={edits.mediaAccess ?? role.mediaAccess ?? true}
        onMediaAccess={(v) => edit("mediaAccess", v, v === (role.mediaAccess ?? true))}
        sidebar={sidebar}
        onSidebar={(v) =>
          edit("sidebar", v, v.override === baseSidebar.override && (!v.override || same(v.items, baseSidebar.items)))
        }
      />

      {dirty ? (
        <div className="d4-selbar d4-j2-savebar" data-placement="fixed" role="region" aria-label="Alterações não salvas">
          <IconAlertCircle aria-hidden className="d4-j2-savebar-ic" />
          <span className="d4-j2-savebar-t">Alterações não salvas</span>
          <button
            type="button"
            className="d4-btn"
            data-variant="ghost"
            disabled={busy}
            onClick={() => {
              setError(null);
              onEdits({});
            }}
          >
            Descartar
          </button>
          <button
            type="button"
            className="d4-btn d4-btn-primary"
            disabled={busy}
            onClick={() => {
              if (losses.length) {
                setError(null);
                setAsking(true);
              } else void save();
            }}
          >
            {busy ? <IconLoader2 aria-hidden className="animate-spin" /> : null}
            {busy ? "Salvando…" : "Salvar"}
          </button>
        </div>
      ) : null}

      <RemoveAccessDialogD4
        open={asking}
        roleName={name}
        losses={losses}
        people={people}
        count={count}
        onlineIds={onlineIds}
        pending={busy}
        error={error}
        onCancel={() => {
          setAsking(false);
          setError(null);
        }}
        onConfirm={() => void save()}
      />
    </>
  );
}
