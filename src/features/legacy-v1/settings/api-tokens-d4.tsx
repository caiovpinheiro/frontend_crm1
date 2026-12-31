"use client";

import * as React from "react";
import {
  IconAlertCircle,
  IconCopy,
  IconKey,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconWebhook,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { DateInput } from "@/components/ui/date-input";
import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Badge, D4Callout, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { FormDialog, FormDialogIcon } from "@/components/ui/form-dialog";

export type ApiTokenRowD4 = {
  id: string;
  name: string;
  tokenPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

function dt(d: string | null): string {
  if (!d) return "—";
  // Protótipo: "14/10/2026 09:12", sem a vírgula do pt-BR.
  return new Date(d)
    .toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
    .replace(",", "");
}

const expired = (t: ApiTokenRowD4) => Boolean(t.expiresAt && new Date(t.expiresAt) < new Date());

/**
 * API e webhooks na nova interface (protótipo d4-s2.js `apiHtml`): cartão
 * "Tokens ativos" com Atualizar e "Criar nova chave", e a tabela com a chave
 * num quadrado, o prefixo, as datas e o "Expira em" num selo. Mesmas chamadas
 * da tela atual (lista, criar e revogar ficam no componente que usa este).
 */
export function ApiTokensListD4({
  tokens,
  loading,
  error,
  refreshing,
  onRefresh,
  onCreate,
  onRevoke,
}: {
  tokens: ApiTokenRowD4[];
  loading: boolean;
  error: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onCreate: () => void;
  onRevoke: (t: ApiTokenRowD4) => void;
}) {
  const createBtn = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={onCreate}>
      <IconPlus aria-hidden />
      Criar nova chave
    </button>
  );
  return (
    <D4SettingsCard
      className="d4-cj-apicard"
      icon={IconWebhook}
      title="Tokens ativos"
      meta={
        <>
          Cada token permite acesso à API via header{" "}
          <code className="d4-cj-code">Authorization: Bearer &lt;token&gt;</code>. Limite: 400 requisições/minuto.
        </>
      }
      actions={
        <>
          <D4Tip>
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              aria-label="Atualizar tokens ativos"
              title="Atualizar"
              onClick={onRefresh}
              disabled={refreshing}
            >
              <IconRefresh aria-hidden />
            </button>
          </D4Tip>
          {createBtn}
        </>
      }
    >
      {loading ? (
        <D4State kind="loading" title="Carregando tokens…" headingLevel={3} />
      ) : error ? (
        <D4State
          kind="error"
          icon={IconAlertCircle}
          title="Não deu para carregar os tokens"
          text="Confira a conexão e tente de novo."
          headingLevel={3}
          actions={
            <button type="button" className="d4-btn" onClick={onRefresh}>
              <IconRefresh aria-hidden />
              Tentar de novo
            </button>
          }
        />
      ) : tokens.length === 0 ? (
        <D4State
          icon={IconKey}
          title="Nenhuma chave de API criada ainda."
          text="Crie uma chave para conectar um sistema externo, como um ERP ou o Zapier, à API do Bwipo."
          headingLevel={3}
          actions={createBtn}
        />
      ) : (
        <div className="d4-stbl-wrap">
          <table className="d4-stbl d4-cj-tbl d4-cj-tk" aria-label="Tokens ativos">
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Chave</th>
                <th scope="col">Criada em</th>
                <th scope="col">Último uso</th>
                <th scope="col">Expira em</th>
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tokens.map((t) => {
                const off = expired(t);
                return (
                  <tr key={t.id} data-d4-off={off ? "" : undefined}>
                    <td className="d4-stbl-main" data-label="Nome">
                      <span className="d4-scell">
                        <span className="d4-scard-ic" aria-hidden>
                          <IconKey />
                        </span>
                        <span className="d4-scell-t">
                          <span className="d4-scell-name">{t.name}</span>
                        </span>
                      </span>
                    </td>
                    <td data-label="Chave">
                      <code className="d4-cj-mono">{t.tokenPrefix}...</code>
                    </td>
                    <td className="d4-num" data-label="Criada em">
                      {dt(t.createdAt)}
                    </td>
                    <td className="d4-num" data-label="Último uso">
                      {dt(t.lastUsedAt)}
                    </td>
                    <td data-label="Expira em">
                      {t.expiresAt ? (
                        off ? (
                          <D4Badge tone="danger" icon={<IconAlertCircle aria-hidden />}>
                            Expirada
                          </D4Badge>
                        ) : (
                          <D4Badge>{dt(t.expiresAt)}</D4Badge>
                        )
                      ) : (
                        <D4Badge>Sem expiração</D4Badge>
                      )}
                    </td>
                    <td className="d4-stbl-act">
                      <D4Tip>
                        <button
                          type="button"
                          className="d4-btn"
                          data-variant="icon"
                          aria-label={`Revogar ${t.name}`}
                          title="Revogar"
                          onClick={() => onRevoke(t)}
                        >
                          <IconTrash aria-hidden />
                        </button>
                      </D4Tip>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </D4SettingsCard>
  );
}

/** A chave recém-criada: só leitura e já selecionada, pronta para copiar (protótipo `tokCreated`). */
function CreatedKeyInput({ value }: { value: string }) {
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, [value]);
  return <D4Input ref={ref} readOnly value={value} className="d4-cj-mono" />;
}

/**
 * "Criar nova chave de API" (protótipo `dlg-s2-token`, janela "sm"): Nome e
 * Expira em; depois de criar, a chave com Copiar e o aviso de guardar.
 */
export function ApiTokenCreateDialogD4({
  open,
  busy,
  name,
  expiry,
  createdToken,
  copied,
  errorText,
  onName,
  onExpiry,
  onSubmit,
  onCopy,
  onClose,
}: {
  open: boolean;
  busy: boolean;
  name: string;
  expiry: string;
  createdToken: string | null;
  copied: boolean;
  errorText: string | null;
  onName: (v: string) => void;
  onExpiry: (v: string) => void;
  onSubmit: () => void;
  onCopy: () => void;
  onClose: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      busy={busy}
      size="sm"
      icon={
        <FormDialogIcon>
          <IconKey aria-hidden />
        </FormDialogIcon>
      }
      title={createdToken ? "Chave criada com sucesso" : "Criar nova chave de API"}
      description={
        createdToken
          ? "Copie a chave agora. Ela não será exibida novamente."
          : "Defina um nome e, opcionalmente, uma data de expiração."
      }
      footer={
        createdToken ? (
          <ButtonGlass className="d4-btn-p" type="button" variant="primary" size="sm" onClick={onClose}>
            Fechar
          </ButtonGlass>
        ) : (
          <>
            <ButtonGlass className="d4-btn-p" type="button" variant="glass" size="sm" onClick={onClose} disabled={busy}>
              Cancelar
            </ButtonGlass>
            <ButtonGlass
              className="d4-btn-p"
              type="button"
              variant="primary"
              size="sm"
              disabled={!name.trim() || busy}
              onClick={onSubmit}
            >
              {busy ? "Criando..." : "Criar chave"}
            </ButtonGlass>
          </>
        )
      }
    >
      {createdToken ? (
        <div className="d4-cj-form">
          <D4Field label="Chave de API">
            <div className="d4-cj-copy">
              <CreatedKeyInput value={createdToken} />
              <D4Tip>
                <button
                  type="button"
                  className="d4-btn"
                  data-variant="icon"
                  aria-label="Copiar chave de API"
                  title="Copiar"
                  onClick={onCopy}
                >
                  <IconCopy aria-hidden />
                </button>
              </D4Tip>
            </div>
          </D4Field>
          <p className="d4-meta" role="status">
            {copied ? "Copiado!" : ""}
          </p>
          <D4Callout tone="warning" role="note">
            Guarde esta chave em um local seguro. Ela será usada como token de autenticação nas requisições
            (Bearer Token).
          </D4Callout>
        </div>
      ) : (
        <form
          className="d4-cj-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() && !busy) onSubmit();
          }}
        >
          <D4Field label="Nome" error={errorText}>
            <D4Input
              value={name}
              onChange={(e) => onName(e.target.value)}
              placeholder="Ex.: Integração ERP"
              maxLength={80}
              autoComplete="off"
              aria-required="true"
              autoFocus
            />
          </D4Field>
          <D4Field label="Expira em" optional>
            <DateInput type="date" min={today} value={expiry} onChange={(e) => onExpiry(e.target.value)} />
          </D4Field>
        </form>
      )}
    </FormDialog>
  );
}
