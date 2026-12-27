"use client";

import { useId, useState } from "react";
import { IconEye, IconEyeOff, IconKey, IconPlugConnected, IconTrash } from "@tabler/icons-react";

import { D4Badge, D4Callout, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4S2Menu } from "@/components/crm/d4/d4-config-s2";

/**
 * IA (chave da OpenAI) na nova interface. Sem par no protótipo: segue a tela
 * irmã "API e webhooks" (d4-s2.js `apiHtml` e a chave criada `.s2-tk-out`):
 * um cartão, o estado em aviso, o campo com mostrar/ocultar e as ações do CRM
 * ("Remover chave" no ⋯). Só apresentação; estado e chamadas em ai.tsx.
 */
export function AiSettingsD4({
  loading,
  loadError = null,
  denied = false,
  onRetry,
  configured,
  origin,
  apiKey,
  onApiKey,
  onSave,
  saving,
  saveError,
  onTest,
  testing,
  testResult,
  onRemove,
  removing,
}: {
  loading: boolean;
  /** Falha ao ler o estado: sem ela a tela diria "IA desativada" sem saber. */
  loadError?: string | null;
  denied?: boolean;
  onRetry?: () => void;
  configured: boolean;
  /** Linha com origem, prévia mascarada e data (quando há chave). */
  origin: string;
  apiKey: string;
  onApiKey: (v: string) => void;
  onSave: () => void;
  saving: boolean;
  saveError: string | null;
  onTest: () => void;
  testing: boolean;
  testResult: { ok: true; model: string; reply: string } | { ok: false; message: string } | null;
  /** `null` quando a chave não pode ser removida por aqui. */
  onRemove: (() => void) | null;
  removing: boolean;
}) {
  const [show, setShow] = useState(false);
  const id = useId();
  return (
    <D4SettingsCard
      icon={IconKey}
      title="Chave da OpenAI"
      meta="A chave fica guardada com criptografia e nunca aparece inteira na tela. Ela é usada por todos os agentes e respostas automáticas."
      actions={
        <>
          {loading || loadError ? null : (
            <D4Badge tone={configured ? "success" : "warning"}>{configured ? "Ativa" : "Desativada"}</D4Badge>
          )}
          {onRemove ? (
            <D4S2Menu
              name="Chave da OpenAI"
              items={[
                {
                  label: "Remover chave",
                  description: "Os agentes de IA ficam indisponíveis",
                  icon: IconTrash,
                  tone: "danger",
                  loading: removing,
                  onSelect: onRemove,
                },
              ]}
            />
          ) : null}
        </>
      }
    >
      {loading ? (
        <D4State kind="loading" title="Carregando" headingLevel={3} />
      ) : loadError ? (
        <D4State
          kind={denied ? "denied" : "error"}
          title={denied ? "Sem acesso à chave" : "Não deu para carregar a configuração"}
          text={loadError}
          headingLevel={3}
          actions={
            denied ? undefined : (
              <button type="button" className="d4-btn d4-s2-soft" onClick={onRetry}>
                Tentar de novo
              </button>
            )
          }
        />
      ) : (
        <>
          <D4Callout tone={configured ? "success" : "warning"} title={configured ? "IA ativa" : "IA desativada"}>
            {configured
              ? origin
              : "Nenhuma chave configurada. Os agentes e recursos de IA do CRM ficam indisponíveis até que a chave seja salva abaixo."}
          </D4Callout>
          <form
            className="d4-fld"
            onSubmit={(e) => {
              e.preventDefault();
              if (apiKey.trim() && !saving) onSave();
            }}
          >
            <label className="d4-fld-label" htmlFor={id}>
              {configured ? "Substituir chave" : "Nova chave"}
            </label>
            <div className="d4-s2-copy">
              <input
                id={id}
                className="d4-fld-ctl"
                type={show ? "text" : "password"}
                value={apiKey}
                onChange={(e) => onApiKey(e.target.value)}
                placeholder="sk-..."
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                className="d4-btn"
                data-variant="icon"
                aria-label={show ? "Ocultar chave" : "Mostrar chave"}
                aria-pressed={show}
                onClick={() => setShow((v) => !v)}
              >
                {show ? <IconEyeOff aria-hidden /> : <IconEye aria-hidden />}
              </button>
              <button type="submit" className="d4-btn d4-btn-primary" disabled={!apiKey.trim() || saving}>
                {saving ? "Salvando…" : "Salvar"}
              </button>
            </div>
            <p className="d4-fld-hint">
              Obtenha em{" "}
              <a className="d4-s2-link" href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">
                platform.openai.com/api-keys
              </a>
              . Recomendamos uma chave só para o CRM, com limite de gasto.
            </p>
            {saveError ? (
              <p className="d4-fld-err" role="alert">
                {saveError}
              </p>
            ) : null}
          </form>
          <div className="d4-s2-actions">
            <button type="button" className="d4-btn d4-s2-soft" disabled={!configured || testing} onClick={onTest}>
              <IconPlugConnected aria-hidden />
              {testing ? "Testando…" : "Testar conexão"}
            </button>
          </div>
          {testResult ? (
            testResult.ok ? (
              <D4Callout tone="success" title={`Chave válida: resposta do modelo ${testResult.model}`}>
                “{testResult.reply}”
              </D4Callout>
            ) : (
              <D4Callout tone="danger" title="Falha no teste">
                {testResult.message}
              </D4Callout>
            )
          ) : null}
        </>
      )}
    </D4SettingsCard>
  );
}
