"use client";

import { useState } from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconTrash } from "@tabler/icons-react";

import {
  D4Callout,
  D4Field,
  D4Input,
  D4Select,
  D4Skeleton,
  D4Switch,
  D4Textarea,
} from "@/components/crm/d4";
import { DateInput } from "@/components/ui/date-input";
import { ButtonGlass } from "@/components/crm/button-glass";
import {
  FormDialog,
  formDialogCancelClass,
  formDialogPrimaryClass,
} from "@/components/ui/form-dialog";

import type { EmailOooSettings, EmailRuleAction, EmailRuleField } from "../api/types";

type Option<T extends string> = { value: T; label: string };

export type EmailRuleDraft = {
  name: string;
  conditionField: EmailRuleField;
  conditionValue: string;
  action: EmailRuleAction;
  targetFolderId: string;
  actionTarget: string;
  actionBody: string;
};

export type EmailRulesD4Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: "rules" | "ooo";
  onTab: (tab: "rules" | "ooo") => void;
  accounts: { id: string; email: string }[];
  accountId: string;
  onAccount: (id: string) => void;

  draft: EmailRuleDraft;
  onDraft: (patch: Partial<EmailRuleDraft>) => void;
  fieldOptions: Option<EmailRuleField>[];
  actionOptions: Option<EmailRuleAction>[];
  presets: { id: string; label: string; active: boolean; onSelect: () => void }[];
  folders: { id: string; name: string }[];
  foldersStatus: "ready" | "loading" | "error";
  saving: boolean;
  onCreate: () => void;

  rules: { id: string; name: string; text: string; isActive: boolean }[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onToggleRule: (id: string, on: boolean) => void;
  onRemoveRule: (id: string) => void;

  ooo: EmailOooSettings;
  onOoo: (patch: Partial<EmailOooSettings>) => void;
  toLocal: (iso: string | null | undefined) => string;
  fromLocal: (value: string) => string | null;
  oooSaving: boolean;
  onSaveOoo: () => void;
};

const NO_FOLDER = {
  ready: { placeholder: "Nenhuma pasta", hint: "Esta conta ainda não tem pastas." },
  loading: { placeholder: "Carregando pastas…", hint: undefined },
  error: { placeholder: "Pastas indisponíveis", hint: "Não foi possível carregar as pastas desta conta." },
};

/** As mesmas exigências do envio, ditas no campo em vez de num aviso solto. */
function draftErrors(d: EmailRuleDraft, folders: { id: string }[]) {
  return {
    value: d.conditionField !== "ALWAYS" && !d.conditionValue.trim() ? "Preencha o valor da condição." : undefined,
    folder: d.action === "MOVE" && !folders.some((f) => f.id === d.targetFolderId) ? "Selecione a pasta de destino." : undefined,
    target:
      d.action === "FORWARD" && !/^[^\s@]+@[^\s@]+$/.test(d.actionTarget.trim())
        ? "Informe o e-mail para encaminhar."
        : undefined,
    body: d.action === "REPLY" && !d.actionBody.trim() ? "Escreva o texto da resposta automática." : undefined,
  };
}

/**
 * Janela "Regras e ausência" na nova interface. O protótipo não tem esta janela:
 * campos, rodapé e linhas seguem as janelas de Configurações (d4-s2). Só
 * apresentação: estado e chamadas ficam em `email-rules-modal.tsx`.
 */
export function EmailRulesD4(p: EmailRulesD4Props) {
  const [tried, setTried] = useState(false);
  const errors = draftErrors(p.draft, p.folders);
  const shown: Partial<typeof errors> = tried ? errors : {};
  const busy = p.saving || p.oooSaving;
  const isOoo = p.tab === "ooo";
  const noFolder = p.folders.length === 0 ? NO_FOLDER[p.foldersStatus] : null;

  return (
    <FormDialog
      open={p.open}
      onOpenChange={p.onOpenChange}
      busy={busy}
      size="lg"
      title="Regras e ausência"
      description="As regras agem nas mensagens recebidas na sincronização. A ausência responde sozinha no período."
      footer={
        <>
          <ButtonGlass
            type="button"
            variant="glass"
            className={formDialogCancelClass}
            disabled={busy}
            onClick={() => p.onOpenChange(false)}
          >
            Fechar
          </ButtonGlass>
          {isOoo ? (
            <ButtonGlass
              type="button"
              variant="primary"
              className={formDialogPrimaryClass}
              disabled={p.oooSaving}
              onClick={p.onSaveOoo}
            >
              {p.oooSaving ? "Salvando…" : "Salvar ausência"}
            </ButtonGlass>
          ) : (
            <ButtonGlass
              type="submit"
              form="email-rules-form"
              variant="primary"
              className={formDialogPrimaryClass}
              disabled={p.saving}
            >
              {p.saving ? "Salvando…" : "Adicionar regra"}
            </ButtonGlass>
          )}
        </>
      }
    >
      <div className="d4-er">
        <div className="d4-seg d4-er-seg" role="group" aria-label="O que configurar">
          <button type="button" className="d4-seg-item" aria-pressed={!isOoo} onClick={() => p.onTab("rules")}>
            Regras
          </button>
          <button type="button" className="d4-seg-item" aria-pressed={isOoo} onClick={() => p.onTab("ooo")}>
            Fora do escritório
          </button>
        </div>

        {p.accounts.length > 1 ? (
          <D4Field label="Conta">
            <D4Select
              options={p.accounts.map((a) => ({ value: a.id, label: a.email }))}
              value={p.accountId}
              onValueChange={p.onAccount}
            />
          </D4Field>
        ) : null}

        {isOoo ? <OooFields key={p.accountId} {...p} /> : null}

        {isOoo ? null : (
          <>
            <form
              id="email-rules-form"
              noValidate
              className="d4-er"
              onSubmit={(e) => {
                e.preventDefault();
                const invalid = Object.values(errors).some(Boolean);
                setTried(invalid);
                if (!invalid) p.onCreate();
              }}
            >
              <div className="d4-er-presets" role="group" aria-label="Atalhos de regra">
                {p.presets.map((x) => (
                  <button key={x.id} type="button" className="d4-btn" aria-pressed={x.active} onClick={x.onSelect}>
                    {x.label}
                  </button>
                ))}
              </div>
              <D4Field label="Nome" optional>
                <D4Input
                  value={p.draft.name}
                  placeholder="Ex.: Encaminhar financeiro"
                  onChange={(e) => p.onDraft({ name: e.target.value })}
                />
              </D4Field>
              <div className="d4-er-2">
                <D4Field label="Quando">
                  <D4Select
                    options={p.fieldOptions}
                    value={p.draft.conditionField}
                    onValueChange={(v) => p.onDraft({ conditionField: v as EmailRuleField })}
                  />
                </D4Field>
                {p.draft.conditionField !== "ALWAYS" ? (
                  <D4Field label="Contém" required error={shown.value}>
                    <D4Input
                      value={p.draft.conditionValue}
                      placeholder={p.draft.conditionField === "FROM" ? "fornecedor@empresa.com" : "Texto ou endereço"}
                      onChange={(e) => p.onDraft({ conditionValue: e.target.value })}
                    />
                  </D4Field>
                ) : null}
              </div>
              <div className="d4-er-2">
                <D4Field label="Então">
                  <D4Select
                    options={p.actionOptions}
                    value={p.draft.action}
                    onValueChange={(v) => p.onDraft({ action: v as EmailRuleAction })}
                  />
                </D4Field>
                {p.draft.action === "MOVE" ? (
                  <D4Field
                    label="Pasta"
                    required
                    disabled={!!noFolder}
                    error={shown.folder}
                    hint={noFolder?.hint}
                  >
                    <D4Select
                      options={p.folders.map((f) => ({ value: f.id, label: f.name }))}
                      value={p.draft.targetFolderId}
                      onValueChange={(v) => p.onDraft({ targetFolderId: v })}
                      placeholder={noFolder?.placeholder ?? "Selecione a pasta"}
                      disabled={!!noFolder}
                    />
                  </D4Field>
                ) : null}
                {p.draft.action === "FORWARD" ? (
                  <D4Field label="Encaminhar para" required error={shown.target}>
                    <D4Input
                      type="email"
                      value={p.draft.actionTarget}
                      placeholder="copia@empresa.com"
                      onChange={(e) => p.onDraft({ actionTarget: e.target.value })}
                    />
                  </D4Field>
                ) : null}
              </div>
              {p.draft.action === "REPLY" ? (
                <D4Field label="Texto da resposta" required error={shown.body}>
                  <D4Textarea
                    rows={3}
                    value={p.draft.actionBody}
                    placeholder="Recebemos sua mensagem e retornamos em breve."
                    onChange={(e) => p.onDraft({ actionBody: e.target.value })}
                  />
                </D4Field>
              ) : null}
            </form>
            <RuleList {...p} />
          </>
        )}
      </div>
    </FormDialog>
  );
}

function RuleList(p: EmailRulesD4Props) {
  return (
    <section className="d4-er-list" aria-labelledby="email-rules-active">
      <h3 id="email-rules-active" className="d4-flabel">
        Regras desta conta
      </h3>
      {p.loading ? (
        <div role="status" aria-label="Carregando regras" className="d4-er-items">
          <D4Skeleton height={64} radius={16} />
          <D4Skeleton height={64} radius={16} />
        </div>
      ) : p.error ? (
        <D4Callout
          tone="danger"
          title="Não foi possível carregar as regras"
          actions={
            <button type="button" className="d4-btn" onClick={p.onRetry}>
              Tentar de novo
            </button>
          }
        >
          {p.error}
        </D4Callout>
      ) : p.rules.length === 0 ? (
        <p className="d4-er-note">Nenhuma regra ainda. Use um atalho acima ou monte a condição.</p>
      ) : (
        <ul className="d4-er-items">
          {p.rules.map((r) => (
            <li key={r.id} className="d4-er-item">
              <div className="d4-er-item-t">
                <span className="d4-er-name">{r.name}</span>
                <span className="d4-meta">{r.text}</span>
              </div>
              <D4Switch
                checked={r.isActive}
                onCheckedChange={(on) => p.onToggleRule(r.id, on)}
                aria-label={`Ativar regra ${r.name}`}
              />
              <D4Tip>
                <button
                  type="button"
                  className="d4-btn"
                  data-variant="icon"
                  aria-label={`Remover regra ${r.name}`}
                  title="Remover"
                  onClick={() => p.onRemoveRule(r.id)}
                >
                  <IconTrash aria-hidden />
                </button>
              </D4Tip>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OooFields(p: EmailRulesD4Props) {
  return (
    <>
      <D4Switch
        className="d4-er-row"
        checked={p.ooo.oooEnabled}
        onCheckedChange={(on) => p.onOoo({ oooEnabled: on })}
        label="Ativar resposta de ausência"
        description="Quem escrever para esta conta recebe a mensagem abaixo."
      />
      <D4Field label="Mensagem">
        <D4Textarea
          rows={4}
          value={p.ooo.oooMessage ?? ""}
          placeholder="Estou fora do escritório e retorno em breve."
          onChange={(e) => p.onOoo({ oooMessage: e.target.value })}
        />
      </D4Field>
      <div className="d4-er-2">
        <D4Field label="Início" optional>
          <DateInput
            type="datetime-local"
            value={p.toLocal(p.ooo.oooStartsAt)}
            onChange={(e) => p.onOoo({ oooStartsAt: p.fromLocal(e.target.value) })}
          />
        </D4Field>
        <D4Field label="Fim" optional>
          <DateInput
            type="datetime-local"
            value={p.toLocal(p.ooo.oooEndsAt)}
            onChange={(e) => p.onOoo({ oooEndsAt: p.fromLocal(e.target.value) })}
          />
        </D4Field>
      </div>
      <p className="d4-fld-hint">
        Sem datas, a ausência vale enquanto estiver ligada. Não responde e-mails automáticos nem a própria conta.
      </p>
    </>
  );
}
