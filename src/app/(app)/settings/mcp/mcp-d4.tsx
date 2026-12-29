"use client";

import type { ReactNode } from "react";
import {
  IconActivity,
  IconAlertTriangle,
  IconBuilding,
  IconCopy,
  IconForms,
  IconHistory,
  IconPencil,
  IconPlugConnected,
  IconPlugConnectedX,
  IconPlug,
  IconTrash,
} from "@tabler/icons-react";

import { D4Badge, D4Callout, D4Checkbox, D4Kpi, D4SettingsCard, D4State, D4Switch, type D4Tone } from "@/components/crm/d4";
import { D4S2Menu } from "@/components/crm/d4/d4-config-s2";

/**
 * Assistentes de IA (MCP) na nova interface. Sem par no protótipo: segue a tela
 * irmã "API e webhooks" (d4-s2.js `apiHtml`): um cartão por bloco, tabela que
 * vira cartões no celular. Só apresentação; estado e chamadas em mcp-settings.
 */

type Scope = { id: string; label: string; description: string };

export function McpStatusD4({
  enabled,
  stats,
  lastError,
}: {
  enabled: boolean;
  /** `null` quando o servidor não manda os números. */
  stats: { connections: string; calls: string; errors: string; lastCall: string } | null;
  lastError: string | null;
}) {
  return (
    <>
      <D4SettingsCard
        icon={enabled ? IconPlugConnected : IconPlugConnectedX}
        title={enabled ? "Integração ativa" : "Integração desativada"}
        meta="Acesso somente leitura, limitado às permissões de cada usuário no CRM."
        actions={<D4Badge tone={enabled ? "success" : "neutral"}>{enabled ? "Ativo" : "Desativado"}</D4Badge>}
      >
        {null}
      </D4SettingsCard>
      {stats ? (
        <section className="d4-ag-kpis d4-rp-kpis" aria-label="Indicadores dos assistentes">
          <D4Kpi icon={<IconPlugConnected aria-hidden />} label="Conexões ativas" value={stats.connections} />
          <D4Kpi icon={<IconActivity aria-hidden />} label="Consultas (24h)" value={stats.calls} />
          <D4Kpi icon={<IconAlertTriangle aria-hidden />} label="Erros (24h)" value={stats.errors} />
          <D4Kpi icon={<IconHistory aria-hidden />} label="Última consulta" value={stats.lastCall} text />
        </section>
      ) : null}
      {lastError ? <p className="d4-meta">{lastError}</p> : null}
    </>
  );
}

export function McpConnectD4({
  missingUrl,
  url,
  blockedReason,
  guides,
  guide,
  onGuide,
  onCopy,
}: {
  /** Texto quando o endereço ainda não foi configurado. */
  missingUrl: string | null;
  url: string;
  blockedReason: string | null;
  guides: { id: string; label: string; steps: ReactNode[] }[];
  guide: string;
  onGuide: (id: string) => void;
  onCopy: () => void;
}) {
  const current = guides.find((g) => g.id === guide) ?? guides[0];
  return (
    <D4SettingsCard
      icon={IconPlug}
      title="Como conectar"
      meta="Não é preciso copiar senhas ou chaves: a conexão usa o seu login do CRM."
    >
      {missingUrl ? (
        <D4Callout tone="danger" title="O endereço de conexão ainda não foi configurado.">
          {missingUrl}
        </D4Callout>
      ) : (
        <>
          <div className="d4-fld">
            <label className="d4-fld-label" htmlFor="d4-mcp-url">
              URL de conexão
            </label>
            <div className="d4-s2-copy">
              <input id="d4-mcp-url" className="d4-fld-ctl" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
              <button type="button" className="d4-btn d4-s2-soft" onClick={onCopy}>
                <IconCopy aria-hidden />
                Copiar
              </button>
            </div>
          </div>
          {blockedReason ? <D4Callout tone="info">{blockedReason}</D4Callout> : null}
          <div className="d4-s2-toolbar">
            <div className="d4-seg d4-j2-seg" role="group" aria-label="Assistente">
              {guides.map((g) => (
                <button key={g.id} type="button" className="d4-seg-item" aria-pressed={g.id === current.id} onClick={() => onGuide(g.id)}>
                  {g.label}
                </button>
              ))}
            </div>
          </div>
          <ol className="d4-s2-steps">
            {current.steps.map((s, i) => (
              <li key={`${current.id}-${i}`}>
                <span className="d4-s2-step-n" aria-hidden>
                  {i + 1}
                </span>
                <div>{s}</div>
              </li>
            ))}
          </ol>
        </>
      )}
    </D4SettingsCard>
  );
}

/** Seleção múltipla como no protótipo (`.s2-check`): caixa à esquerda, título e descrição, sem borda. */
function CheckSet({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="d4-fld d4-fld-set d4-s2-fs">
      <legend className="d4-fld-label">{legend}</legend>
      {hint ? <p className="d4-meta">{hint}</p> : null}
      {children}
    </fieldset>
  );
}

export function McpScopesD4({
  legend,
  scopes,
  value,
  onChange,
  disabled,
}: {
  legend: string;
  scopes: Scope[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  return (
    <CheckSet legend={legend}>
      <div className="d4-s2-checks d4-j2-checks">
        {scopes.map((s) => {
          const checked = value.includes(s.id);
          return (
            <D4Checkbox
              key={s.id}
              label={s.label}
              description={s.description}
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(checked ? value.filter((v) => v !== s.id) : [...value, s.id])}
            />
          );
        })}
      </div>
    </CheckSet>
  );
}

export function McpAdminD4({
  cfg,
  saving,
  scopes,
  fields,
  entityLabel,
  onSave,
}: {
  cfg: { enabled: boolean; allowedScopes: string[]; allowAllUsers: boolean; exposeContactPii: boolean; customFieldIds?: string[] };
  saving: boolean;
  scopes: Scope[];
  fields: { id: string; name: string; label: string; entity: string }[];
  entityLabel: Record<string, string>;
  onSave: (patch: {
    enabled?: boolean;
    allowAllUsers?: boolean;
    exposeContactPii?: boolean;
    allowedScopes?: string[];
    customFieldIds?: string[];
  }) => void;
}) {
  const selected = cfg.customFieldIds ?? [];
  const scopeOn = cfg.allowedScopes.includes("custom_fields:read");
  return (
    <D4SettingsCard
      icon={IconBuilding}
      title="Configuração da organização"
      meta="Somente administradores. As mudanças valem na próxima consulta de cada assistente."
    >
      <D4Switch
        label="Permitir assistentes de IA (MCP)"
        description="Desligar bloqueia imediatamente todas as conexões da organização."
        checked={cfg.enabled}
        disabled={saving}
        onCheckedChange={(v) => onSave({ enabled: v })}
      />
      <D4Switch
        label="Todos os usuários podem conectar"
        description="Desligado: só quem tem a permissão “Conectar assistentes de IA” (Permissões e funções). Operadores acessam apenas os negócios em que são responsáveis e as conversas deles; gestores e administradores, o que já veem no CRM."
        checked={cfg.allowAllUsers}
        disabled={saving}
        onCheckedChange={(v) => onSave({ allowAllUsers: v })}
      />
      <D4Switch
        label="Mostrar telefone e e-mail completos"
        description="Desligado (recomendado): os assistentes recebem esses dados mascarados."
        checked={cfg.exposeContactPii}
        disabled={saving}
        onCheckedChange={(v) => onSave({ exposeContactPii: v })}
      />
      <McpScopesD4
        legend="Dados que podem ser consultados"
        scopes={scopes}
        value={cfg.allowedScopes}
        disabled={saving}
        onChange={(next) => onSave({ allowedScopes: next })}
      />
      <CheckSet
        legend="Campos personalizados liberados"
        hint={
          scopeOn
            ? "Só os campos marcados aparecem nos leads consultados pelos assistentes. Nenhum marcado = nenhum campo sai."
            : "Ligue “Campos personalizados” acima para os assistentes lerem os campos marcados aqui."
        }
      >
        {fields.length === 0 ? (
          <D4State icon={IconForms} title="Nenhum campo personalizado" text="A organização ainda não tem campos personalizados." headingLevel={3} />
        ) : (
          <div className="d4-s2-checks d4-j2-checks">
            {fields.map((f) => {
              const checked = selected.includes(f.id);
              return (
                <D4Checkbox
                  key={f.id}
                  label={f.label || f.name}
                  description={entityLabel[f.entity] ?? f.entity}
                  checked={checked}
                  disabled={saving}
                  onChange={() => onSave({ customFieldIds: checked ? selected.filter((v) => v !== f.id) : [...selected, f.id] })}
                />
              );
            })}
          </div>
        )}
      </CheckSet>
    </D4SettingsCard>
  );
}

function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="d4-btn d4-s2-soft" onClick={onClick}>
      Tentar de novo
    </button>
  );
}

function AllOrgSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return <D4Switch label="Todas da organização" checked={checked} onCheckedChange={onChange} />;
}

export type McpConnectionRowD4 = {
  id: string;
  name: string;
  host: string | null;
  user: string | null;
  recentError: boolean;
  scopes: string[];
  createdAt: string;
  lastUsedAt: string;
};

export function McpConnectionsD4({
  rows,
  loading,
  error,
  denied = false,
  onRetry,
  canManage,
  showAll,
  onShowAll,
  onEdit,
  onRevoke,
}: {
  rows: McpConnectionRowD4[];
  loading: boolean;
  error: string | null;
  denied?: boolean;
  onRetry: () => void;
  canManage: boolean;
  showAll: boolean;
  onShowAll: (v: boolean) => void;
  onEdit: (id: string) => void;
  onRevoke: (id: string) => void;
}) {
  return (
    <D4SettingsCard
      icon={IconPlugConnected}
      title="Conexões autorizadas"
      meta="Assistentes com acesso ao CRM. Revogue o que não reconhecer."
      actions={canManage ? <AllOrgSwitch checked={showAll} onChange={onShowAll} /> : undefined}
    >
      {loading ? (
        <D4State kind="loading" title="Carregando conexões" headingLevel={3} />
      ) : denied ? (
        <D4State kind="denied" title="Sem acesso às conexões" text={error} headingLevel={3} />
      ) : error ? (
        <D4State
          kind="error"
          title="Não deu para carregar as conexões"
          text={error}
          headingLevel={3}
          actions={<RetryButton onClick={onRetry} />}
        />
      ) : rows.length === 0 ? (
        <D4State
          icon={IconPlugConnectedX}
          title="Nenhuma conexão"
          text="Quando você conectar o ChatGPT, o Claude ou outro assistente, ele aparece aqui."
          headingLevel={3}
        />
      ) : (
        <div className="d4-stbl-wrap">
          <table className="d4-stbl d4-s2-tbl" data-d4-wide aria-label="Conexões autorizadas">
            <thead>
              <tr>
                <th scope="col">Assistente</th>
                <th scope="col">Pode consultar</th>
                <th scope="col">Autorizada em</th>
                <th scope="col">Último acesso</th>
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="d4-stbl-main">
                    <span className="d4-scell">
                      <span className="d4-scard-ic" aria-hidden>
                        <IconPlugConnected />
                      </span>
                      <span className="d4-scell-t">
                        <strong className="d4-scell-name">{c.name}</strong>
                        {c.host ? <span className="d4-meta">{c.host}</span> : null}
                        {c.user ? <span className="d4-meta">Usuário: {c.user}</span> : null}
                        {c.recentError ? <D4Badge tone="warning">Erro recente</D4Badge> : null}
                      </span>
                    </span>
                  </td>
                  <td data-l="Pode consultar">
                    <span className="d4-stag">
                      {c.scopes.map((s) => (
                        <D4Badge key={s}>{s}</D4Badge>
                      ))}
                    </span>
                  </td>
                  <td data-l="Autorizada em" className="d4-num">
                    {c.createdAt}
                  </td>
                  <td data-l="Último acesso" className="d4-num">
                    {c.lastUsedAt}
                  </td>
                  <td className="d4-stbl-act">
                    <button type="button" className="d4-btn d4-s2-soft" onClick={() => onEdit(c.id)}>
                      <IconPencil aria-hidden />
                      Permissões<span className="d4-sr"> de {c.name}</span>
                    </button>
                    <D4S2Menu
                      name={c.name}
                      items={[
                        {
                          label: "Revogar",
                          description: "O assistente perde o acesso",
                          icon: IconTrash,
                          tone: "danger",
                          onSelect: () => onRevoke(c.id),
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </D4SettingsCard>
  );
}

export type McpAuditRowD4 = {
  id: string;
  when: string;
  tool: string;
  who: string;
  result: string;
  status: { label: string; tone: D4Tone };
  errorCode: string | null;
};

export function McpHistoryD4({
  rows,
  loading,
  error,
  denied = false,
  onRetry,
  canManage,
  showAll,
  onShowAll,
  hasMore,
  loadingMore,
  onMore,
}: {
  rows: McpAuditRowD4[];
  loading: boolean;
  error: string | null;
  denied?: boolean;
  onRetry: () => void;
  canManage: boolean;
  showAll: boolean;
  onShowAll: (v: boolean) => void;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
}) {
  return (
    <D4SettingsCard
      icon={IconHistory}
      title="Histórico de consultas"
      meta="O que os assistentes consultaram. O conteúdo retornado não é armazenado."
      actions={canManage ? <AllOrgSwitch checked={showAll} onChange={onShowAll} /> : undefined}
    >
      {loading ? (
        <D4State kind="loading" title="Carregando histórico" headingLevel={3} />
      ) : error && rows.length === 0 ? (
        <D4State
          kind={denied ? "denied" : "error"}
          title={denied ? "Sem acesso ao histórico" : "Não deu para carregar o histórico"}
          text={error}
          headingLevel={3}
          actions={denied ? undefined : <RetryButton onClick={onRetry} />}
        />
      ) : rows.length === 0 ? (
        <D4State
          icon={IconHistory}
          title="Nenhuma consulta ainda"
          text="As consultas feitas pelos assistentes aparecem aqui."
          headingLevel={3}
        />
      ) : (
        <>
          <div className="d4-stbl-wrap">
            <table className="d4-stbl d4-s2-tbl" data-d4-wide aria-label="Histórico de consultas">
              <thead>
                <tr>
                  <th scope="col">Consulta</th>
                  <th scope="col">Quando</th>
                  <th scope="col">Retorno</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="d4-stbl-main">
                      <span className="d4-scell-t">
                        <strong className="d4-scell-name">{r.tool}</strong>
                        {r.who ? <span className="d4-meta">{r.who}</span> : null}
                      </span>
                    </td>
                    <td data-l="Quando" className="d4-num">
                      {r.when}
                    </td>
                    <td data-l="Retorno" className="d4-num">
                      {r.result || "—"}
                    </td>
                    <td data-l="Situação">
                      <D4Badge tone={r.status.tone}>{r.status.label}</D4Badge>
                      {r.errorCode === "timeout" ? (
                        <span className="d4-meta"> Tempo esgotado</span>
                      ) : r.errorCode ? (
                        // Sem tradução do código: aparece em letra menor (no celular não há dica).
                        <span className="d4-meta d4-s2-errcode"> {r.errorCode}</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasMore ? (
            <div className="d4-s2-more">
              <button type="button" className="d4-btn d4-s2-soft" disabled={loadingMore} onClick={onMore}>
                {loadingMore ? "Carregando…" : "Carregar mais"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </D4SettingsCard>
  );
}

export function McpLoadErrorD4({ message, denied = false, onRetry }: { message: string; denied?: boolean; onRetry: () => void }) {
  return (
    <D4SettingsCard icon={IconPlugConnected} title="Assistentes de IA (MCP)">
      <D4State
        kind={denied ? "denied" : "error"}
        title={denied ? "Sem acesso à integração" : "Não deu para carregar a integração"}
        text={message}
        headingLevel={3}
        actions={denied ? undefined : <RetryButton onClick={onRetry} />}
      />
    </D4SettingsCard>
  );
}

export function McpLoadingD4() {
  return (
    <D4SettingsCard icon={IconPlugConnected} title="Assistentes de IA (MCP)">
      <D4State kind="loading" title="Carregando a integração" headingLevel={3} />
    </D4SettingsCard>
  );
}
