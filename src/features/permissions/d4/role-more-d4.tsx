"use client";

import { useId, useState, type ReactNode } from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useQuery } from "@tanstack/react-query";
import {
  IconAdjustments,
  IconChevronDown,
  IconColumns,
  IconFilter,
  IconKey,
  IconLayoutSidebar,
  IconMail,
  IconPlus,
  IconTrash,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4SettingsCard } from "@/components/crm/d4/d4-settings";
import { SidebarItemsEditor, type SidebarEditorItem } from "@/features/sidebar/sidebar-customization";
import { apiUrl } from "@/lib/api";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";

import { groupResourcesByCategory } from "../categories";
import { LEVELS, actionTier, applyLevel, levelOf, resourceKeys } from "../level-matrix";
import type { FieldGrantEntry, ResourceDef } from "../types";
import { TABLE_KEYS, hasKey, type FunnelDraft, type FunnelPipeline } from "./role-draft";

/** Linha que abre e fecha uma parte do cartão. */
export function FoldD4({
  icon: Icon,
  title,
  meta,
  defaultOpen = false,
  children,
}: {
  icon: TablerIcon;
  title: string;
  meta?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="d4-pm-fold">
      <button type="button" className="d4-pm-foldb" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)}>
        <span className="d4-pm-tile" aria-hidden>
          <Icon />
        </span>
        <span className="d4-pm-foldt">
          <span className="d4-pm-name">{title}</span>
          {meta ? <span className="d4-meta">{meta}</span> : null}
        </span>
        <IconChevronDown aria-hidden className="d4-pm-chev" />
      </button>
      {open ? (
        <div id={id} className="d4-pm-foldc">
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** Interruptor com título e texto. */
export function OptD4({
  title,
  desc,
  checked,
  disabled,
  onChange,
  name,
}: {
  title: ReactNode;
  desc?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
  /** Nome para leitor de tela quando o título sozinho não diz tudo. */
  name?: string;
}) {
  const id = useId();
  return (
    <div className="d4-pm-opt">
      <span className="d4-pm-optt">
        <span className="d4-pm-name" id={id}>
          {title}
        </span>
        {desc ? <span className="d4-meta">{desc}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        className="d4-sw"
        aria-checked={checked}
        aria-label={name}
        aria-labelledby={name ? undefined : id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

/* ───────── Mais permissões ───────── */

/** O que a interface clássica controla e a tabela do protótipo não tem. */
export function MorePermissionsD4({
  resources,
  permissions,
  disabled,
  onSet,
}: {
  resources: ResourceDef[];
  permissions: readonly string[];
  disabled: boolean;
  onSet: (changes: Record<string, boolean>) => void;
}) {
  // Como na clássica: configurações e atalhos do menu não são editados aqui.
  const groups = groupResourcesByCategory(resources.filter((r) => r.resource !== "settings" && r.resource !== "nav"));
  const isOn = (k: string) => hasKey(permissions, k);
  const total = resources
    .filter((r) => r.resource !== "nav")
    .flatMap(resourceKeys)
    .filter(isOn).length;
  return (
    <D4SettingsCard
      icon={IconKey}
      title="Mais permissões"
      meta={`Ações que não estão na tabela, por assunto · ${total === 1 ? "1 permissão ativa" : `${total} permissões ativas`} no papel`}
    >
      <div className="d4-pm-folds">
        {groups.map((g) => {
          const extra = g.resources.flatMap(resourceKeys).filter((k) => !TABLE_KEYS.has(k));
          const on = extra.filter(isOn).length;
          return (
            <FoldD4
              key={g.id}
              icon={IconAdjustments}
              title={g.label}
              meta={extra.length ? `${on} de ${extra.length} ${extra.length === 1 ? "ligada" : "ligadas"}` : "Tudo está na tabela"}
            >
              {g.resources.map((r) => (
                <ResourceD4 key={r.resource} resource={r} isOn={isOn} disabled={disabled} onSet={onSet} />
              ))}
            </FoldD4>
          );
        })}
      </div>
    </D4SettingsCard>
  );
}

function ResourceD4({
  resource,
  isOn,
  disabled,
  onSet,
}: {
  resource: ResourceDef;
  isOn: (k: string) => boolean;
  disabled: boolean;
  onSet: (changes: Record<string, boolean>) => void;
}) {
  const keys = resourceKeys(resource);
  const checked = new Set(keys.filter(isOn));
  const level = levelOf(resource, checked);
  const extra = resource.actions.filter((a) => !TABLE_KEYS.has(`${resource.resource}:${a.action}`));
  return (
    <div className="d4-pm-res" role="group" aria-label={resource.label}>
      <div className="d4-pm-resh">
        <span className="d4-pm-optt">
          <span className="d4-pm-name">{resource.label}</span>
          {resource.description ? <span className="d4-meta">{resource.description}</span> : null}
        </span>
        <D4Select
          className="d4-pm-level"
          aria-label={`Nível de ${resource.label}`}
          title={`Nível de ${resource.label}`}
          placeholder="Personalizado"
          value={level === null ? null : String(level)}
          disabled={disabled}
          options={LEVELS.map((l) => ({ value: String(l.id), label: l.label, description: l.hint }))}
          onValueChange={(v) => {
            const next = applyLevel(resource, Number(v) as 0 | 1 | 2 | 3, checked);
            onSet(Object.fromEntries(keys.map((k) => [k, next.has(k)])));
          }}
        />
      </div>
      {extra.length ? (
        <div className="d4-pm-acts">
          {extra.map((a) => {
            const key = `${resource.resource}:${a.action}`;
            return (
              <label key={key} className="d4-pm-act">
                <input
                  type="checkbox"
                  className="d4-check"
                  checked={isOn(key)}
                  disabled={disabled}
                  onChange={(e) => onSet({ [key]: e.target.checked })}
                />
                <span className="d4-pm-optt">
                  <span className="d4-pm-lbl">
                    <span className="d4-pm-actn">{a.label}</span>
                    {actionTier(a) === 3 ? <D4Badge tone="warning">Sensível</D4Badge> : null}
                  </span>
                  {a.description ? <span className="d4-meta">{a.description}</span> : null}
                </span>
              </label>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/* ───────── Mais opções ───────── */

const ENTITIES = ["deal", "contact", "company", "product"] as const;
type Entity = (typeof ENTITIES)[number];
const ENTITY_LABEL: Record<string, string> = { deal: "Negócio", contact: "Contato", company: "Empresa", product: "Produto" };

type CustomFieldDef = { id: string; name: string; label: string };

function useEntityFields(entity: string, enabled = true) {
  // Mesma consulta e mesma chave da interface clássica.
  return useQuery<CustomFieldDef[]>({
    queryKey: ["custom-fields", entity],
    queryFn: async () => {
      const res = await fetch(apiUrl(`/api/custom-fields?entity=${entity}`));
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      return res.json() as Promise<CustomFieldDef[]>;
    },
    staleTime: 60_000,
    enabled,
  });
}

export function MoreOptionsD4({
  isAdmin,
  disabled,
  funnel,
  pipelines,
  pipelinesError,
  onRetryPipelines,
  onFunnel,
  fieldGrants,
  onFieldGrants,
  unassigned,
  onUnassigned,
  sharedInbox,
  onSharedInbox,
  mediaAccess,
  onMediaAccess,
  sidebar,
  onSidebar,
}: {
  isAdmin: boolean;
  disabled: boolean;
  /** `null` = funis ainda carregando. */
  funnel: FunnelDraft | null;
  pipelines: readonly FunnelPipeline[];
  pipelinesError: boolean;
  onRetryPipelines: () => void;
  onFunnel: (next: FunnelDraft) => void;
  fieldGrants: FieldGrantEntry[];
  onFieldGrants: (next: FieldGrantEntry[]) => void;
  unassigned: boolean | null;
  onUnassigned: (v: boolean) => void;
  sharedInbox: boolean;
  onSharedInbox: (v: boolean) => void;
  mediaAccess: boolean;
  onMediaAccess: (v: boolean) => void;
  sidebar: { override: boolean; items: SidebarEditorItem[] };
  onSidebar: (next: { override: boolean; items: SidebarEditorItem[] }) => void;
}) {
  const blocks = funnel ? funnel.pipelineHidden.length + funnel.stageHidden.length : 0;
  const restricted = fieldGrants.filter((f) => !f.canView || !f.canEdit).length;
  return (
    <D4SettingsCard icon={IconAdjustments} title="Mais opções" meta="Funis, campos, acessos extras e menu lateral deste papel">
      <div className="d4-pm-folds">
        <FoldD4
          icon={IconFilter}
          title="Funis e etapas"
          meta={
            isAdmin
              ? "O Administrador vê todos os funis e etapas"
              : blocks === 0
                ? "Vê todos os funis e etapas"
                : blocks === 1
                  ? "1 bloqueio"
                  : `${blocks} bloqueios`
          }
        >
          <FunnelsD4
            funnel={funnel}
            pipelines={pipelines}
            error={pipelinesError}
            onRetry={onRetryPipelines}
            disabled={disabled || isAdmin}
            onChange={onFunnel}
          />
        </FoldD4>

        <FoldD4
          icon={IconColumns}
          title="Permissões por campo"
          meta={restricted === 0 ? "Vê e edita todos os campos" : restricted === 1 ? "1 campo com restrição" : `${restricted} campos com restrição`}
        >
          <FieldsD4 grants={fieldGrants} disabled={disabled} onChange={onFieldGrants} />
        </FoldD4>

        <FoldD4 icon={IconMail} title="Acessos extras" meta="Itens sem responsável, caixa compartilhada e mídia">
          {isAdmin ? null : (
            <OptD4
              title="Ver conversas e negócios sem responsável"
              desc="Combina com o Alcance da tabela. Ligado: vê também o que ainda não tem dono, respeitando filas, canais e departamento."
              checked={unassigned === true}
              disabled={disabled || unassigned === null}
              onChange={onUnassigned}
            />
          )}
          <OptD4
            title="Caixa de entrada compartilhada"
            desc="Para gestores: lê conversas não atribuídas ligadas aos seus contatos. Para atendentes, use “Filas da Inbox” em Mais permissões."
            checked={sharedInbox}
            disabled={disabled}
            onChange={onSharedInbox}
          />
          <OptD4
            title="Acesso à mídia"
            desc="Baixar e ver arquivos, imagens e áudios das conversas e negócios."
            checked={mediaAccess}
            disabled={disabled}
            onChange={onMediaAccess}
          />
        </FoldD4>

        <FoldD4 icon={IconLayoutSidebar} title="Menu lateral" meta={sidebar.override ? "Personalizado para este papel" : "Menu padrão do CRM"}>
          <OptD4
            title="Personalizar o menu deste papel"
            desc="Escolha quais atalhos aparecem e a ordem. Vale para todas as pessoas com este papel."
            checked={sidebar.override}
            disabled={disabled}
            onChange={(v) => onSidebar({ ...sidebar, override: v })}
          />
          {sidebar.override ? (
            <SidebarItemsEditor d4 items={sidebar.items} disabled={disabled} onChange={(items) => onSidebar({ ...sidebar, items })} />
          ) : null}
        </FoldD4>
      </div>
    </D4SettingsCard>
  );
}

const toggled = (list: string[], id: string, inList: boolean) => (inList ? [...list, id] : list.filter((x) => x !== id));

function FunnelsD4({
  funnel,
  pipelines,
  error,
  onRetry,
  disabled,
  onChange,
}: {
  funnel: FunnelDraft | null;
  pipelines: readonly FunnelPipeline[];
  error: boolean;
  onRetry: () => void;
  disabled: boolean;
  onChange: (next: FunnelDraft) => void;
}) {
  if (error)
    return (
      <p className="d4-meta d4-pm-empty" role="alert">
        Não foi possível carregar os funis.{" "}
        <button type="button" className="d4-pm-link" onClick={onRetry}>
          Tentar de novo
        </button>
      </p>
    );
  if (!funnel) return <D4ListSkeleton rows={2} label="Carregando funis…" />;
  if (!pipelines.length)
    return <p className="d4-meta d4-pm-empty">Nenhum funil encontrado. Sem bloqueios, o papel vê todos os funis e etapas.</p>;
  return pipelines.map((p) => {
    const shown = !funnel.pipelineHidden.includes(p.id);
    return (
      <div key={p.id} className="d4-pm-res" role="group" aria-label={`Funil ${p.name}`}>
        <OptD4
          title={p.name}
          desc={shown ? "O papel vê este funil" : "Funil bloqueado: some do Pipeline, da Inbox e das buscas"}
          name={`Ver o funil ${p.name}`}
          checked={shown}
          disabled={disabled}
          onChange={(v) => onChange({ ...funnel, pipelineHidden: toggled(funnel.pipelineHidden, p.id, !v) })}
        />
        <div className="d4-pm-stages">
          {p.stages.map((s) => (
            <OptD4
              key={s.id}
              title={s.name}
              name={`Ver a etapa ${s.name} do funil ${p.name}`}
              checked={shown && !funnel.stageHidden.includes(s.id)}
              disabled={disabled || !shown}
              onChange={(v) => onChange({ ...funnel, stageHidden: toggled(funnel.stageHidden, s.id, !v) })}
            />
          ))}
        </div>
      </div>
    );
  });
}

function FieldsD4({
  grants,
  disabled,
  onChange,
}: {
  grants: FieldGrantEntry[];
  disabled: boolean;
  onChange: (next: FieldGrantEntry[]) => void;
}) {
  const [entity, setEntity] = useState<Entity | null>(null);
  const { data: fields, isLoading, isError, refetch } = useEntityFields(entity ?? "deal", !!entity);
  const free = (fields ?? []).filter((f) => !grants.some((g) => g.entity === entity && g.fieldKey === f.name));
  const patch = (i: number, p: Partial<FieldGrantEntry>) => onChange(grants.map((g, j) => (j === i ? { ...g, ...p } : g)));
  return (
    <>
      {grants.length === 0 ? (
        <p className="d4-meta d4-pm-empty">Nenhuma restrição. O papel vê e edita todos os campos permitidos.</p>
      ) : (
        <ul className="d4-pm-fields" aria-label="Campos com regra própria">
          {grants.map((g, i) => (
            <li key={`${g.entity}.${g.fieldKey}`} className="d4-pm-field">
              <FieldName entity={g.entity} fieldKey={g.fieldKey} />
              <label className="d4-pm-act">
                <input type="checkbox" className="d4-check" checked={g.canView} disabled={disabled} onChange={(e) => patch(i, { canView: e.target.checked })} />
                <span className="d4-pm-actn">Ver</span>
              </label>
              <label className="d4-pm-act">
                <input type="checkbox" className="d4-check" checked={g.canEdit} disabled={disabled} onChange={(e) => patch(i, { canEdit: e.target.checked })} />
                <span className="d4-pm-actn">Editar</span>
              </label>
              <D4Tip>
                <button
                  type="button"
                  className="d4-btn"
                  data-variant="icon"
                  disabled={disabled}
                  aria-label="Remover regra deste campo"
                  title="Remover regra"
                  onClick={() => onChange(grants.filter((_, j) => j !== i))}
                >
                  <IconTrash aria-hidden />
                </button>
              </D4Tip>
            </li>
          ))}
        </ul>
      )}
      {entity ? (
        <div className="d4-pm-add">
          <D4Select
            aria-label="Tipo do campo"
            value={entity}
            onValueChange={(v) => setEntity(v as Entity)}
            options={ENTITIES.map((e) => ({ value: e, label: ENTITY_LABEL[e] ?? e }))}
          />
          <D4Select
            aria-label="Campo"
            placeholder={isLoading ? "Carregando campos…" : "Escolha o campo"}
            searchable
            loading={isLoading}
            error={isError ? "Não foi possível carregar os campos." : undefined}
            onRetry={() => void refetch()}
            emptyText={`Nenhum campo personalizado disponível em ${ENTITY_LABEL[entity]}.`}
            value={null}
            options={free.map((f) => ({ value: f.name, label: f.label }))}
            onValueChange={(v) => {
              onChange([...grants, { entity, fieldKey: v, canView: true, canEdit: true }]);
              setEntity(null);
            }}
          />
          <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setEntity(null)}>
            Cancelar
          </button>
        </div>
      ) : (
        <button type="button" className="d4-btn d4-cj-btn-soft d4-pm-addb" disabled={disabled} onClick={() => setEntity("deal")}>
          <IconPlus aria-hidden />
          Definir regra para outro campo
        </button>
      )}
    </>
  );
}

/** Nome do campo como a organização escreveu; sem ele, o nome guardado na regra. */
function FieldName({ entity, fieldKey }: { entity: string; fieldKey: string }) {
  const { data } = useEntityFields(entity);
  const label = data?.find((f) => f.name === fieldKey)?.label ?? fieldKey;
  return (
    <span className="d4-pm-optt">
      <span className="d4-pm-name">{label}</span>
      <span className="d4-meta">{ENTITY_LABEL[entity] ?? "Outro"}</span>
    </span>
  );
}
