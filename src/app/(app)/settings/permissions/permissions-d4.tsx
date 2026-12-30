"use client";

import { useMemo, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { IconKey, IconShieldCheck } from "@tabler/icons-react";

import { isDeniedError } from "@/lib/load-error";
import { pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { D4ErrorState } from "@/components/crm/d4/d4-error-state";
import { D4CardSkeleton, D4FormSkeleton } from "@/components/crm/d4/d4-skeleton";
import { D4State } from "@/components/crm/d4/d4-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { PeopleCardD4, type ScopeEdits } from "@/features/permissions/d4/person-permissions-d4";
import { PendingBadgeD4 } from "@/features/permissions/d4/pending-badge-d4";
import { RoleCardsD4 } from "@/features/permissions/d4/role-cards-d4";
import { DeleteRoleDialogD4, RoleDialogD4, type RoleDialogState } from "@/features/permissions/d4/role-dialogs-d4";
import {
  buildCreate,
  catalogKeysOf,
  isDirty,
  reachOf,
  roleErrorText,
  visibilityPresetOf,
  type OrgVisibility,
  type RoleEdits,
  type RoleReach,
} from "@/features/permissions/d4/role-draft";
import { RoleEditorD4 } from "@/features/permissions/d4/role-editor-d4";
import { friendlyCatalog } from "@/features/permissions/d4/catalog-text";
import { useCreateRole, useDeleteRole, usePermissionsCatalog, useRole, useRoles, useUpdateRole } from "@/features/permissions/hooks";
import type { RoleSummary, RoleUser } from "@/features/permissions/types";
import { useLeaveGuard } from "@/features/settings/use-leave-guard";
import { useTeamUsersQuery } from "@/features/shared/queries/team-users";
import { ACCESS_ROLE_LABEL } from "@/lib/access-role-label";
import { apiUrl } from "@/lib/api";

import { SETTINGS_HUB_BACK, SettingsV2Shell } from "../_v2-shell";

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(apiUrl(path));
  if (!res.ok) throw new Error(`Erro ${res.status}`);
  return res.json() as Promise<T>;
}

type TeamUser = RoleUser & { role?: string | null; systemOnline?: boolean };

/** Permissões na nova interface (protótipo #/settings/permissoes). A guarda é a da página. */
export function PermissionsD4({ denied, accessRole }: { denied: boolean; accessRole: string | null }) {
  return (
    <SettingsV2Shell back={SETTINGS_HUB_BACK} title="Permissões" description="Papéis e pessoas" icon={<IconShieldCheck size={22} />}>
      <div className="d4-pm">{denied ? <DeniedD4 accessRole={accessRole} /> : <PermissionsBody accessRole={accessRole} />}</div>
    </SettingsV2Shell>
  );
}

const ASK_PENDING = "O CRM ainda não envia pedidos de acesso. Fale com um administrador.";

function DeniedD4({ accessRole }: { accessRole: string | null }) {
  const { data: users = [] } = useTeamUsersQuery<TeamUser>();
  const admins = users.filter((u) => u.role === "ADMIN").map((u) => u.name);
  const label = accessRole ? ACCESS_ROLE_LABEL[accessRole] : undefined;
  return (
    <section className="d4-scard d4-pm-denied">
      <D4State
        kind="denied"
        title="Você não tem acesso a Permissões"
        text={`Seu papel${label ? ` (${label})` : ""} não vê nem altera os papéis da organização. Quem pode liberar: ${
          admins.length ? admins.slice(0, 3).join(", ") : "um administrador da organização"
        }.`}
        actions={
          <>
            <span className="d4-pm-ask">
              <button
                type="button"
                className="d4-btn"
                disabled
                title={pendingTitle(ASK_PENDING)}
                aria-describedby="perm-ask-why"
              >
                <IconKey aria-hidden />
                Pedir acesso
              </button>
              <PendingBadgeD4 why={ASK_PENDING} id="perm-ask-why" />
            </span>
            <Link className="d4-btn" data-variant="ghost" href="/settings/profile">
              Ir para o meu perfil
            </Link>
          </>
        }
      />
    </section>
  );
}

function PermissionsBody({ accessRole }: { accessRole: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const roleParam = params.get("role");
  const userId = params.get("user");

  const rolesQ = useRoles();
  const catalogQ = usePermissionsCatalog();
  const catalog = useMemo(() => (catalogQ.data ? friendlyCatalog(catalogQ.data) : null), [catalogQ.data]);
  const usersQ = useTeamUsersQuery<TeamUser>();
  const roles = rolesQ.data ?? [];

  // Só o detalhe do papel traz as pessoas (avatares dos cartões).
  const details = useQueries({
    queries: roles
      .filter((r) => (r._count?.assignments ?? 0) > 0)
      .map((r) => ({ queryKey: ["roles", r.id], queryFn: () => getJson<RoleSummary>(`/api/roles/${r.id}`), staleTime: 30_000 })),
  });
  const people = new Map<string, RoleUser[]>();
  for (const d of details) if (d.data) people.set(d.data.id, (d.data.assignments ?? []).map((a) => a.user));

  const [lastId, setLastId] = useState<string | null>(null);
  const firstId = (roles.find((r) => r.systemPreset !== "ADMIN") ?? roles[0])?.id ?? null;
  const roleId = roleParam && roleParam !== "new" ? roleParam : (lastId ?? firstId);
  const roleQ = useRole(roleId);
  const role = roleQ.data;

  const orgQ = useQuery<OrgVisibility>({
    queryKey: ["settings-permissions", "visibility"],
    queryFn: () => getJson<OrgVisibility>("/api/settings/permissions"),
    staleTime: 60_000,
    enabled: roles.some((r) => visibilityPresetOf(r)),
  });

  const createRole = useCreateRole();
  const updateRole = useUpdateRole();
  const deleteRole = useDeleteRole();

  const [edits, setEdits] = useState<RoleEdits>({});
  const [scopeEdits, setScopeEdits] = useState<ScopeEdits>({});
  const [dialog, setDialog] = useState<RoleDialogState | null>(null);
  const [deleting, setDeleting] = useState<RoleSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { confirm, dialog: confirmDialog } = useConfirm();

  const roleDirty = isDirty(edits);
  const scopeDirty = Object.keys(scopeEdits).length > 0;
  const leaveDialog = useLeaveGuard(roleDirty || scopeDirty, "Permissões");

  const go = (next: { role?: string | null; user?: string | null }) => {
    const sp = new URLSearchParams();
    const r = next.role === undefined ? (roleParam === "new" ? null : roleParam) : next.role;
    const u = next.user === undefined ? userId : next.user;
    if (r) sp.set("role", r);
    if (u) sp.set("user", u);
    const qs = sp.toString();
    router.replace(qs ? `/settings/permissions?${qs}` : "/settings/permissions", { scroll: false });
  };

  /** Troca com alteração por salvar pergunta antes (mesmo texto de sair da página). */
  const leaving = async (dirty: boolean) =>
    !dirty ||
    (await confirm({
      title: "Sair sem salvar?",
      description:
        "As alterações em Permissões ainda não foram salvas e serão perdidas. Você pode voltar e tocar em Salvar.",
      confirmLabel: "Descartar e sair",
      cancelLabel: "Continuar editando",
      destructive: true,
    }));

  async function selectRole(id: string) {
    if (id === roleId || !(await leaving(roleDirty))) return;
    setEdits({});
    setLastId(id);
    go({ role: id });
  }
  async function selectUser(id: string | null) {
    if (!(await leaving(scopeDirty))) return;
    setScopeEdits({});
    go({ user: id });
  }
  async function openDialog(state: RoleDialogState) {
    if (!(await leaving(roleDirty))) return;
    setEdits({});
    setDialog(state);
  }
  const closeDialog = () => {
    setDialog(null);
    if (roleParam === "new") go({ role: null });
  };

  // O link antigo `?role=new` abre a janela "Novo papel".
  const openState: RoleDialogState | null = dialog ?? (roleParam === "new" ? { kind: "new" } : null);

  async function submitDialog(data: { name: string; description: string; baseId: string | null }) {
    if (openState?.kind === "edit") {
      await updateRole.mutateAsync({ id: openState.role.id, name: data.name, description: data.description });
      toast.success("Nome do papel salvo.");
      closeDialog();
      return;
    }
    let base: RoleSummary | null = null;
    let reach: RoleReach | null = null;
    if (data.baseId) {
      // Cópia do que está salvo agora no servidor, não do que ficou guardado na tela.
      const from = await qc.fetchQuery({
        queryKey: ["roles", data.baseId],
        queryFn: () => getJson<RoleSummary>(`/api/roles/${data.baseId}`),
        staleTime: 0,
      });
      const org = visibilityPresetOf(from)
        ? await qc.fetchQuery({
            queryKey: ["settings-permissions", "visibility"],
            queryFn: () => getJson<OrgVisibility>("/api/settings/permissions"),
            staleTime: 0,
          })
        : undefined;
      base = from;
      reach = reachOf(from, org);
    }
    const created = await createRole.mutateAsync(
      buildCreate(data.name, data.description, base, reach, catalogKeysOf(catalogQ.data)),
    );
    qc.setQueryData(["roles", created.id], created);
    toast.success("Papel criado.");
    setDialog(null);
    setLastId(created.id);
    go({ role: created.id });
  }

  const loadError = rolesQ.error ?? catalogQ.error;
  // 403 dos papéis ou do catálogo, sem nada carregado: o mesmo "sem acesso" de quem não é administrador.
  if ((rolesQ.isLoadingError && isDeniedError(rolesQ.error)) || (catalogQ.isLoadingError && isDeniedError(catalogQ.error)))
    return <DeniedD4 accessRole={accessRole} />;
  if (loadError)
    return (
      <section className="d4-scard">
        <D4ErrorState
          error={loadError}
          onRetry={() => {
            if (rolesQ.isError) void rolesQ.refetch();
            if (catalogQ.isError) void catalogQ.refetch();
          }}
        />
      </section>
    );
  if (rolesQ.isLoading || catalogQ.isLoading || !catalog)
    return (
      <section className="d4-scard" aria-busy="true">
        <D4CardSkeleton />
        <D4FormSkeleton />
      </section>
    );

  return (
    <>
      <RoleCardsD4
        roles={roles}
        people={people}
        currentId={roleId}
        onSelect={(id) => void selectRole(id)}
        onNew={() => void openDialog({ kind: "new" })}
      />

      {role ? (
        <RoleEditorD4
          key={role.id}
          role={role}
          catalog={catalog}
          org={orgQ.data}
          onlineIds={new Set((usersQ.data ?? []).filter((u) => u.systemOnline).map((u) => u.id))}
          edits={edits}
          onEdits={setEdits}
          onDuplicate={() => void openDialog({ kind: "dup", base: role })}
          onRename={() => setDialog({ kind: "edit", role })}
          onDelete={() => {
            setDeleteError(null);
            setDeleting(role);
          }}
        />
      ) : roleQ.isError ? (
        <section className="d4-scard">
          <D4ErrorState error={roleQ.error} onRetry={() => void roleQ.refetch()} />
        </section>
      ) : roleId ? (
        <section className="d4-scard" aria-busy="true">
          <D4FormSkeleton />
        </section>
      ) : null}

      <PeopleCardD4
        users={usersQ.data ?? []}
        loading={usersQ.isLoading}
        error={usersQ.error}
        onRetry={() => void usersQ.refetch()}
        userId={userId}
        onSelect={(id) => void selectUser(id)}
        edits={scopeEdits}
        onEdits={setScopeEdits}
      />
      {roleDirty ? <div className="d4-selbar-gap" aria-hidden /> : null}

      <RoleDialogD4 state={openState} roles={roles} onClose={closeDialog} onSubmit={submitDialog} />
      <DeleteRoleDialogD4
        role={deleting}
        pending={deleteRole.isPending}
        error={deleteError}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          setDeleteError(null);
          try {
            await deleteRole.mutateAsync(deleting.id);
            setDeleting(null);
            setEdits({});
            setLastId(null);
            go({ role: null });
            toast.success("Papel excluído.");
          } catch (e) {
            setDeleteError(roleErrorText(e, "Não foi possível excluir o papel. Tente de novo."));
          }
        }}
      />
      {confirmDialog}
      {leaveDialog}
    </>
  );
}
