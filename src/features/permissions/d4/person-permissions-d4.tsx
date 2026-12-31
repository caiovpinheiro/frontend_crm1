"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  IconBan,
  IconEye,
  IconFilter,
  IconMessagePlus,
  IconPlus,
  IconSearch,
  IconSend,
  IconSettings,
  IconShieldCheck,
  IconUsers,
  IconX,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { friendlyCatalog } from "./catalog-text";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { D4ErrorState } from "@/components/crm/d4/d4-error-state";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4SettingsCard } from "@/components/crm/d4/d4-settings";
import { D4FormSkeleton, D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";
import { roleDisplayName } from "@/lib/access-role-label";

import { RESOURCE_LABELS, groupResourcesByCategory } from "../categories";
import {
  useAddRoleAssignment,
  useEffectivePermissions,
  usePermissionsCatalog,
  useRemoveRoleAssignment,
  useRoles,
  useScopeChannelOptions,
  useScopePipelineOptions,
  useUpdateUserScopeGrants,
  useUserScopeGrants,
  type ScopeEntityOption,
  type UserScopeGrantsDto,
} from "../hooks";
import type { RoleUser } from "../types";
import { normalizeScope } from "../user-permissions-view";
import { FoldD4, OptD4 } from "./role-more-d4";
import { roleErrorText } from "./role-draft";

export const SCOPE_KEYS = [
  "pipelineIds",
  "channelViewIds",
  "channelSendIds",
  "channelInitiateIds",
  "channelManageIds",
  "channelDenyIds",
] as const satisfies readonly (keyof UserScopeGrantsDto)[];

/** Só o que a pessoa mudou no acesso a funis e canais. */
export type ScopeEdits = Partial<UserScopeGrantsDto>;

/** O PUT leva os seis campos (como na clássica); o que não foi tocado vai como veio. */
export function buildScopePayload(data: UserScopeGrantsDto, edits: ScopeEdits): UserScopeGrantsDto {
  return Object.fromEntries(SCOPE_KEYS.map((k) => [k, k in edits ? edits[k] : data[k]])) as UserScopeGrantsDto;
}

const FIRST = 9;

/** Cartão "Pessoas": a aba Pessoas da clássica, depois dos blocos do protótipo. */
export function PeopleCardD4({
  users,
  loading,
  error,
  onRetry,
  userId,
  onSelect,
  edits,
  onEdits,
}: {
  users: RoleUser[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  userId: string | null;
  onSelect: (id: string | null) => void;
  edits: ScopeEdits;
  onEdits: (next: ScopeEdits) => void;
}) {
  const [search, setSearch] = useState("");
  const [all, setAll] = useState(false);
  const q = search.trim().toLowerCase();
  const found = q ? users.filter((u) => u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)) : users;
  const shown = all || q ? found : found.slice(0, FIRST);
  const user = users.find((u) => u.id === userId);
  return (
    <D4SettingsCard
      icon={IconUsers}
      title="Pessoas"
      meta="Papéis, funis e canais de cada pessoa. O que for definido aqui vale só para ela."
    >
      {error ? (
        <D4ErrorState error={error} onRetry={onRetry} headingLevel={3} />
      ) : loading ? (
        <D4ListSkeleton />
      ) : (
        <>
          <label className="d4-search d4-pm-search">
            <IconSearch aria-hidden />
            <input
              type="search"
              value={search}
              placeholder="Buscar por nome ou e-mail"
              aria-label="Buscar pessoa"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {shown.length ? (
            <div className="d4-pm-roles" role="group" aria-label="Pessoas da organização">
              {shown.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="d4-pm-role"
                  aria-current={u.id === userId ? "true" : undefined}
                  onClick={() => onSelect(u.id === userId ? null : u.id)}
                >
                  <D4Avatar name={u.name} imageUrl={u.avatarUrl} size="sm" srLabel={false} />
                  <span className="d4-pm-role-t">
                    <span className="d4-pm-role-n">{u.name}</span>
                    <span className="d4-meta">{u.email}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="d4-meta d4-pm-empty">{q ? "Nenhuma pessoa com esse nome ou e-mail." : "Nenhuma pessoa na organização."}</p>
          )}
          {!q && !all && found.length > FIRST ? (
            <button type="button" className="d4-btn d4-cj-btn-soft d4-pm-addb" onClick={() => setAll(true)}>
              Mostrar todas ({found.length})
            </button>
          ) : null}
          {userId ? (
            <PersonD4 key={userId} userId={userId} userName={user?.name ?? "Pessoa"} edits={edits} onEdits={onEdits} />
          ) : null}
        </>
      )}
    </D4SettingsCard>
  );
}

function PersonD4({
  userId,
  userName,
  edits,
  onEdits,
}: {
  userId: string;
  userName: string;
  edits: ScopeEdits;
  onEdits: (next: ScopeEdits) => void;
}) {
  const { data, isLoading, error, refetch } = useEffectivePermissions(userId);
  const { data: rawCatalog } = usePermissionsCatalog();
  const catalog = rawCatalog ? friendlyCatalog(rawCatalog) : undefined;
  const channels = useScopeChannelOptions();
  if (isLoading) return <D4FormSkeleton />;
  if (error || !data) return <D4ErrorState error={error} onRetry={() => void refetch()} headingLevel={3} />;

  const full = data.permissions.includes("*");
  const actionLabel = new Map<string, string>(
    (catalog?.resources ?? []).flatMap((r) => r.actions.map((a) => [`${r.resource}:${a.action}`, a.label] as const)),
  );
  const byResource = new Map<string, string[]>();
  for (const key of full ? [] : data.permissions) {
    const at = key.indexOf(":");
    if (at < 1) continue;
    const label = key.endsWith(":*") ? "Todas as ações" : (actionLabel.get(key) ?? "Outra ação");
    byResource.set(key.slice(0, at), [...(byResource.get(key.slice(0, at)) ?? []), label]);
  }
  const groups = groupResourcesByCategory([...byResource].map(([resource, labels]) => ({ resource, labels })));
  const resourceLabel = (r: string) => RESOURCE_LABELS[r] ?? catalog?.resources.find((x) => x.resource === r)?.label ?? "Outros";
  const channelName = (id: string) =>
    id === "*" ? "Todos os canais" : (channels.data?.find((c) => c.id === id)?.name ?? "Canal não encontrado");

  return (
    <section className="d4-pm-person" aria-label={`Acesso de ${userName}`}>
      <h3 className="d4-pm-ph">{userName}</h3>
      <PersonRolesD4 userId={userId} current={data.roles} />
      <PersonScopeD4 userId={userId} edits={edits} onEdits={onEdits} />
      <div className="d4-pm-folds">
        {data.channelGrants.length ? (
          <FoldD4 icon={IconSend} title="Canais permitidos" meta={data.channelGrants.length === 1 ? "1 canal" : `${data.channelGrants.length} canais`}>
            <span className="d4-pm-chips">
              {data.channelGrants.map((c) => (
                <D4Badge key={c}>{channelName(c)}</D4Badge>
              ))}
            </span>
          </FoldD4>
        ) : null}
        <FoldD4
          icon={IconShieldCheck}
          title="O que esta pessoa pode fazer"
          meta={
            full
              ? "Acesso total"
              : data.permissions.length === 1
                ? "1 permissão, somando todos os papéis"
                : `${data.permissions.length} permissões, somando todos os papéis`
          }
        >
          {full ? (
            <p className="d4-meta d4-pm-empty">Acesso total: vê e faz tudo na organização.</p>
          ) : groups.length === 0 ? (
            <p className="d4-meta d4-pm-empty">Nenhuma permissão.</p>
          ) : (
            groups.map((g) => (
              <div key={g.id} className="d4-pm-eff">
                <p className="d4-pm-name">{g.label}</p>
                <dl>
                  {g.resources.map((r) => (
                    <div key={r.resource}>
                      <dt>{resourceLabel(r.resource)}</dt>
                      <dd>{r.labels.join(" · ")}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))
          )}
        </FoldD4>
      </div>
    </section>
  );
}

function PersonRolesD4({ userId, current }: { userId: string; current: { id: string; name: string; systemPreset: string | null }[] }) {
  const { data: roles = [], isLoading } = useRoles();
  const add = useAddRoleAssignment();
  const remove = useRemoveRoleAssignment();
  const [pick, setPick] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const free = roles.filter((r) => !current.some((c) => c.id === r.id));

  async function run(fn: () => Promise<unknown>, ok: string, fail: string) {
    setError(null);
    try {
      await fn();
      toast.success(ok);
      return true;
    } catch (e) {
      setError(roleErrorText(e, fail));
      return false;
    }
  }

  return (
    <div className="d4-pm-block" role="group" aria-label="Papéis da pessoa">
      <p className="d4-pm-name">Papéis</p>
      <span className="d4-pm-chips">
        {current.length === 0 ? <span className="d4-meta">Nenhum papel atribuído</span> : null}
        {current.map((r) => (
          <span key={r.id} className="d4-pm-chip">
            {roleDisplayName(r)}
            <D4Tip>
              <button
                type="button"
                className="d4-btn"
                data-variant="icon"
                disabled={remove.isPending}
                aria-label={`Remover o papel ${roleDisplayName(r)}`}
                title={`Remover o papel ${roleDisplayName(r)}`}
                onClick={() =>
                  void run(() => remove.mutateAsync({ roleId: r.id, userId }), "Papel removido.", "Não foi possível remover o papel. Tente de novo.")
                }
              >
                <IconX aria-hidden />
              </button>
            </D4Tip>
          </span>
        ))}
      </span>
      <div className="d4-pm-add">
        <D4Select
          aria-label="Papel para atribuir"
          placeholder={isLoading ? "Carregando papéis…" : free.length ? "Atribuir papel" : "Todos os papéis já atribuídos"}
          value={pick}
          onValueChange={setPick}
          disabled={isLoading || !free.length || add.isPending}
          options={free.map((r) => ({ value: r.id, label: roleDisplayName(r) }))}
        />
        <button
          type="button"
          className="d4-btn d4-cj-btn-soft"
          disabled={!pick || add.isPending}
          onClick={async () => {
            if (!pick) return;
            const ok = await run(
              () => add.mutateAsync({ roleId: pick, userId }),
              "Papel atribuído.",
              "Não foi possível atribuir o papel. Tente de novo.",
            );
            if (ok) setPick(null);
          }}
        >
          <IconPlus aria-hidden />
          Adicionar
        </button>
      </div>
      {error ? (
        <p className="d4-fld-err" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const CAPS: { key: "channelViewIds" | "channelSendIds" | "channelInitiateIds" | "channelManageIds"; title: string; icon: TablerIcon }[] = [
  { key: "channelViewIds", title: "Ver mensagens", icon: IconEye },
  { key: "channelSendIds", title: "Responder mensagens", icon: IconSend },
  { key: "channelInitiateIds", title: "Iniciar nova conversa", icon: IconMessagePlus },
  { key: "channelManageIds", title: "Administrar", icon: IconSettings },
];

function summary(value: string[] | null, total: number, one: string, many: string, all: string, none: string): string {
  if (value === null) return `${all} (${total})`;
  if (!value.length) return none;
  return `${value.length} de ${total} ${total === 1 ? one : many}`;
}

function PersonScopeD4({ userId, edits, onEdits }: { userId: string; edits: ScopeEdits; onEdits: (next: ScopeEdits) => void }) {
  const { data, isLoading, error: loadError, refetch } = useUserScopeGrants(userId);
  const pipelines = useScopePipelineOptions();
  const channels = useScopeChannelOptions();
  const update = useUpdateUserScopeGrants(userId);
  const [error, setError] = useState<string | null>(null);
  const channelList = useMemo(() => channels.data ?? [], [channels.data]);
  const pipelineList = pipelines.data ?? [];

  if (isLoading) return <D4FormSkeleton />;
  if (loadError || !data) return <D4ErrorState error={loadError} onRetry={() => void refetch()} headingLevel={4} />;

  const valueOf = (k: keyof UserScopeGrantsDto) => normalizeScope(k in edits ? edits[k] : data[k]);
  const set = (k: keyof UserScopeGrantsDto, v: string[] | null) => {
    const orig = normalizeScope(data[k]);
    const same = v === null ? orig === null : orig !== null && v.length === orig.length && v.every((x) => orig.includes(x));
    const next = { ...edits };
    if (same) delete next[k];
    else next[k] = v;
    onEdits(next);
  };
  const dirty = Object.keys(edits).length > 0;
  const busy = update.isPending;
  const pipelineIds = valueOf("pipelineIds");
  const denyIds = valueOf("channelDenyIds");

  return (
    <div className="d4-pm-block" role="group" aria-label="Acesso a funis e canais">
      <p className="d4-pm-name">Acesso a funis e canais</p>
      <div className="d4-pm-res">
        <OptD4
          title={
            <span className="d4-pm-lbl">
              <IconFilter aria-hidden /> Todos os funis
            </span>
          }
          name="Dar acesso a todos os funis"
          desc={summary(pipelineIds, pipelineList.length, "funil", "funis", "Todos os funis", "Nenhum funil")}
          checked={pipelineIds === null}
          disabled={busy}
          onChange={(v) => set("pipelineIds", v ? null : [])}
        />
        {pipelineIds !== null ? (
          <PickList label="Funis com acesso" options={pipelineList} loading={pipelines.isLoading} value={pipelineIds} disabled={busy} onChange={(v) => set("pipelineIds", v)} />
        ) : null}
      </div>
      {CAPS.map((c) => (
        <CapacityRow
          key={c.key}
          title={c.title}
          icon={c.icon}
          options={channelList}
          loading={channels.isLoading}
          value={valueOf(c.key)}
          disabled={busy}
          onChange={(v) => set(c.key, v)}
        />
      ))}
      <div className="d4-pm-res">
        <OptD4
          title={
            <span className="d4-pm-lbl">
              <IconBan aria-hidden /> Bloquear canais <D4Badge tone="warning">Sensível</D4Badge>
            </span>
          }
          name="Bloquear canais específicos"
          desc={
            denyIds?.length
              ? `${denyIds.length} de ${channelList.length} ${channelList.length === 1 ? "canal bloqueado" : "canais bloqueados"}`
              : "Bloqueia tudo no canal, exceto para quem o administra"
          }
          checked={denyIds !== null}
          disabled={busy}
          onChange={(v) => set("channelDenyIds", v ? [] : null)}
        />
        {denyIds !== null ? (
          <PickList label="Canais bloqueados" options={channelList} loading={channels.isLoading} value={denyIds} disabled={busy} onChange={(v) => set("channelDenyIds", v)} />
        ) : null}
      </div>
      {error ? (
        <p className="d4-fld-err" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="d4-btn d4-btn-primary d4-pm-savep"
        disabled={!dirty || busy}
        onClick={async () => {
          setError(null);
          try {
            await update.mutateAsync(buildScopePayload(data, edits));
            await refetch();
            onEdits({});
            toast.success("Acesso salvo.");
          } catch (e) {
            setError(roleErrorText(e, "Não foi possível salvar o acesso. Tente de novo."));
          }
        }}
      >
        {busy ? "Salvando…" : "Salvar acesso"}
      </button>
    </div>
  );
}

type Mode = "none" | "some" | "all";
const MODES: { id: Mode; label: string }[] = [
  { id: "none", label: "Nenhum" },
  { id: "some", label: "Selecionados" },
  { id: "all", label: "Todos" },
];

function CapacityRow({
  title,
  icon: Icon,
  options,
  loading,
  value,
  disabled,
  onChange,
}: {
  title: string;
  icon: TablerIcon;
  options: ScopeEntityOption[];
  loading: boolean;
  value: string[] | null;
  disabled: boolean;
  onChange: (v: string[] | null) => void;
}) {
  // "Selecionados" continua aberto com a lista vazia (senão seria igual a "Nenhum").
  const [wants, setWants] = useState(false);
  const mode: Mode = value === null ? "all" : value.length || wants ? "some" : "none";
  return (
    <div className="d4-pm-res">
      <div className="d4-pm-opt">
        <span className="d4-pm-optt">
          <span className="d4-pm-name d4-pm-lbl">
            <Icon aria-hidden /> {title}
          </span>
          <span className="d4-meta">{summary(value, options.length, "canal", "canais", "Todos os canais", "Nenhum canal")}</span>
        </span>
        <div className="d4-seg d4-pm-seg" role="group" aria-label={`Canais para ${title.toLowerCase()}`}>
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className="d4-seg-item"
              aria-pressed={mode === m.id}
              disabled={disabled}
              onClick={() => {
                setWants(m.id === "some");
                onChange(m.id === "all" ? null : m.id === "none" ? [] : (value ?? []));
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {mode === "some" ? (
        <PickList label={`Canais para ${title.toLowerCase()}`} options={options} loading={loading} value={value ?? []} disabled={disabled} onChange={onChange} />
      ) : null}
    </div>
  );
}

function PickList({
  label,
  options,
  loading,
  value,
  disabled,
  onChange,
}: {
  label: string;
  options: ScopeEntityOption[];
  loading: boolean;
  value: string[];
  disabled: boolean;
  onChange: (v: string[]) => void;
}) {
  if (loading) return <p className="d4-meta">Carregando…</p>;
  if (!options.length) return <p className="d4-meta">Nenhum item disponível</p>;
  return (
    <div className="d4-pm-acts" role="group" aria-label={label}>
      {options.map((o) => (
        <label key={o.id} className="d4-pm-act">
          <input
            type="checkbox"
            className="d4-check"
            checked={value.includes(o.id)}
            disabled={disabled}
            onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))}
          />
          <span className="d4-pm-actn">{o.name}</span>
        </label>
      ))}
    </div>
  );
}
