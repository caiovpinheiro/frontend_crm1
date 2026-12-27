"use client";

import { useId, useState } from "react";
import { IconEye, IconEyeOff, IconServer, IconUser, IconUsers } from "@tabler/icons-react";

import {
  D4Callout,
  D4Field,
  D4Input,
  D4OptionCard,
  D4OptionGroup,
  D4Select,
  D4StepPanel,
  D4Steps,
  D4StepsFooter,
  D4Switch,
} from "@/components/crm/d4";
import { FormDialog } from "@/components/ui/form-dialog";

import type { ConnectEmailInput, EmailEncryption } from "../api/types";
import {
  CUSTOM_EMAIL_PROVIDER_ID,
  emailProviderOptions,
  type EmailProviderPreset,
} from "../providers";

const STEPS = [
  { id: "1", label: "Provedor" },
  { id: "2", label: "Acesso" },
] as const;

const ENCRYPTION: { value: EmailEncryption; label: string }[] = [
  { value: "SSL_TLS", label: "SSL/TLS" },
  { value: "STARTTLS", label: "STARTTLS" },
  { value: "NONE", label: "Nenhuma" },
];

const PASSWORD_HINT: Record<string, string> = {
  gmail:
    "Gmail e Google Workspace exigem uma senha de app, não a senha da conta. Ative a verificação em duas etapas e gere a senha em Conta Google → Senhas de app.",
  outlook:
    "Outlook e Microsoft 365 podem exigir senha de app, ou o administrador pode ter desativado IMAP com autenticação básica.",
  "uol-host":
    "Use o e-mail completo e a senha da caixa (não senha de app). No UOL Host, ative o IMAP em Webmail → Configurar IMAP/POP antes de conectar.",
  yahoo: "Yahoo exige senha de app, não a senha da conta.",
  icloud: "iCloud exige senha de app, não a senha da conta.",
  locaweb: "Use o e-mail completo e a senha da caixa no painel Locaweb. O IMAP precisa estar ativo.",
};

/**
 * Janela "Conectar e-mail" / "Editar conta de e-mail" na nova interface: os dois
 * passos do assistente com os campos da D4. Só apresentação: estado, validação e
 * gravação ficam em `connect-email-modal.tsx`.
 */
export function ConnectEmailD4({
  open,
  onOpenChange,
  onClose,
  isEdit,
  step,
  onStep,
  form,
  setField,
  providerId,
  onProvider,
  preset,
  errors,
  loading,
  dirty,
  onContinue,
  onFinish,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClose: () => void;
  isEdit: boolean;
  step: 1 | 2;
  onStep: (step: 1 | 2) => void;
  form: ConnectEmailInput;
  setField: <K extends keyof ConnectEmailInput>(key: K, value: ConnectEmailInput[K]) => void;
  providerId: string;
  onProvider: (id: string) => void;
  /** Servidores do provedor escolhido; sem ele, preenchimento manual. */
  preset: EmailProviderPreset | undefined;
  errors: Record<string, string>;
  loading: boolean;
  dirty: boolean;
  onContinue: () => void;
  onFinish: () => void;
}) {
  const formId = useId();
  const [showPassword, setShowPassword] = useState(false);
  const formError = errors.form ?? (step === 2 ? errors.email : undefined);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      busy={loading}
      dirty={dirty}
      size="md"
      title={isEdit ? "Editar conta de e-mail" : "Conectar e-mail"}
      description={
        isEdit
          ? "Servidores e senha são testados antes de salvar."
          : step === 1
            ? "Escolha o provedor e o endereço. Os servidores são preenchidos automaticamente."
            : "As mensagens enviadas deste endereço ficam ligadas ao contato correspondente."
      }
      footer={
        <D4StepsFooter
          index={step - 1}
          count={2}
          form={formId}
          busy={loading}
          onCancel={onClose}
          onBack={() => onStep(1)}
          labels={{
            finish: isEdit ? "Salvar" : "Conectar",
            busy: isEdit ? "Salvando…" : "Conectando…",
          }}
        />
      }
    >
      <form
        id={formId}
        noValidate
        className="d4-o1-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (loading) return;
          if (step === 1) onContinue();
          else onFinish();
        }}
      >
        <D4Steps
          steps={STEPS}
          current={String(step)}
          busy={loading}
          onSelect={(id) => onStep(id === "1" ? 1 : 2)}
          aria-label="Passos para conectar o e-mail"
        />

        <D4StepPanel step="1" current={String(step)} title="Provedor" titleHidden className="d4-o1-form">
          <D4Field label="Provedor" required error={errors.provider}>
            <D4Select
              options={emailProviderOptions()}
              value={providerId}
              onValueChange={onProvider}
              placeholder="Selecione o provedor"
              searchable
              searchPlaceholder="Buscar provedor"
              wrapLabels
            />
          </D4Field>
          <D4Field
            label="Endereço de e-mail"
            required={!isEdit}
            error={errors.email}
            hint={isEdit ? "O endereço não muda. Para usar outro, conecte uma conta nova." : undefined}
          >
            <D4Input
              type="email"
              autoComplete="email"
              placeholder="voce@empresa.com"
              value={form.email}
              readOnly={isEdit}
              onChange={(e) => setField("email", e.target.value)}
            />
          </D4Field>
        </D4StepPanel>

        <D4StepPanel step="2" current={String(step)} title="Acesso" titleHidden className="d4-o1-form">
          <p className="d4-o1-who">
            <span className="d4-meta">Conta</span>
            <strong>{form.email}</strong>
          </p>
          <D4Field
            label="Senha do e-mail"
            required={!isEdit}
            error={errors.password}
            hint={PASSWORD_HINT[providerId]}
          >
            <div className="d4-o1-pass">
              <D4Input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder={isEdit ? "Em branco mantém a senha atual" : undefined}
                value={form.password}
                onChange={(e) => setField("password", e.target.value)}
              />
              <button
                type="button"
                className="d4-btn"
                data-variant="icon"
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <IconEyeOff aria-hidden /> : <IconEye aria-hidden />}
              </button>
            </div>
          </D4Field>

          {preset ? (
            <div className="d4-o1-server">
              <span className="d4-scard-ic" aria-hidden>
                <IconServer />
              </span>
              <div className="d4-o1-server-t">
                <span className="d4-flabel">{preset.label}</span>
                <span className="d4-meta">
                  Recebe (IMAP): {preset.imapHost}:{preset.imapPort}
                </span>
                <span className="d4-meta">
                  Envia (SMTP): {preset.smtpHost}:{preset.smtpPort}
                </span>
                <button type="button" className="d4-link" onClick={() => onProvider(CUSTOM_EMAIL_PROVIDER_ID)}>
                  Configurar servidores manualmente
                </button>
              </div>
            </div>
          ) : (
            <>
              <ServerFields
                kind="IMAP"
                verb="Recebimento"
                host={form.imapHost}
                port={form.imapPort}
                encryption={form.imapEncryption}
                hostPlaceholder="imap.empresa.com.br"
                hostError={errors.imap_host}
                portError={errors.imap_port}
                onHost={(v) => setField("imapHost", v)}
                onPort={(v) => setField("imapPort", v)}
                onEncryption={(v) => setField("imapEncryption", v)}
              />
              <ServerFields
                kind="SMTP"
                verb="Envio"
                host={form.smtpHost}
                port={form.smtpPort}
                encryption={form.smtpEncryption}
                hostPlaceholder="smtp.empresa.com.br"
                hostError={errors.smtp_host}
                portError={errors.smtp_port}
                onHost={(v) => setField("smtpHost", v)}
                onPort={(v) => setField("smtpPort", v)}
                onEncryption={(v) => setField("smtpEncryption", v)}
              />
              <p className="d4-fld-hint">
                HostGator: e-mail Titan usa o provedor “HostGator (Titan)”; só o cPanel usa
                mail.seudominio.com.br, porta 465, SSL/TLS.
              </p>
            </>
          )}

          <D4OptionGroup legend="Quem vê esta conta">
            <D4OptionCard
              name={`${formId}-vis`}
              value="SHARED"
              title="Compartilhada"
              description="Quem tem acesso às caixas compartilhadas"
              icon={<IconUsers />}
              checked={form.visibility === "SHARED"}
              onChange={() => setField("visibility", "SHARED")}
            />
            <D4OptionCard
              name={`${formId}-vis`}
              value="PERSONAL"
              title="Pessoal"
              description="Só você vê esta caixa"
              icon={<IconUser />}
              checked={form.visibility === "PERSONAL"}
              onChange={() => setField("visibility", "PERSONAL")}
            />
          </D4OptionGroup>

          <D4Switch
            label="Agrupar mensagens em conversas"
            description="Respostas do mesmo assunto ficam juntas."
            checked={form.groupInThreads}
            onCheckedChange={(v) => setField("groupInThreads", v)}
          />
          <D4Switch
            label="Criar contatos ao responder"
            description="Cria um contato para cada endereço que você respondeu."
            checked={form.createContactsForReplies}
            onCheckedChange={(v) => setField("createContactsForReplies", v)}
          />

          {formError ? (
            <D4Callout tone="danger" title={isEdit ? "Não foi possível salvar" : "Não foi possível conectar"}>
              {formError}
            </D4Callout>
          ) : null}
        </D4StepPanel>
      </form>
    </FormDialog>
  );
}

function ServerFields({
  kind,
  verb,
  host,
  port,
  encryption,
  hostPlaceholder,
  hostError,
  portError,
  onHost,
  onPort,
  onEncryption,
}: {
  kind: "IMAP" | "SMTP";
  verb: string;
  host: string;
  port: number;
  encryption: EmailEncryption;
  hostPlaceholder: string;
  hostError?: string;
  portError?: string;
  onHost: (v: string) => void;
  onPort: (v: number) => void;
  onEncryption: (v: EmailEncryption) => void;
}) {
  return (
    <div className="d4-o1-srv" role="group" aria-label={`${verb} (${kind})`}>
      <D4Field label={`Servidor ${kind}`} error={hostError} required>
        <D4Input
          value={host}
          placeholder={hostPlaceholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onHost(e.target.value)}
        />
      </D4Field>
      <D4Field label="Porta" error={portError} required>
        <D4Input type="number" inputMode="numeric" value={port} onChange={(e) => onPort(Number(e.target.value))} />
      </D4Field>
      <D4Field label="Criptografia">
        <D4Select options={ENCRYPTION} value={encryption} onValueChange={(v) => onEncryption(v as EmailEncryption)} />
      </D4Field>
    </div>
  );
}
