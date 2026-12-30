"use client";

/**
 * Card "Trocar senha" + "Outros dispositivos" do perfil.
 *
 * Trocar a senha (e "sair dos outros dispositivos") encerra as OUTRAS
 * sessões do usuário; a deste navegador continua: o backend devolve uma
 * prova de uso único e `runWithSessionRenewal` a troca pelo cookie na
 * versão nova (`lib/session-renewal.ts`). Se a renovação não der certo —
 * ou o backend não oferecer a prova —, vale o caminho antigo: login.
 */

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  IconCheck,
  IconEye,
  IconEyeOff,
  IconKey as Key,
  IconLoader2 as Loader2,
  IconLock as Lock,
  IconLogout as LogOut,
  IconMinus,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4SettingsCard } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { GlassCard } from "@/components/crm/glass-card";
import { InputGlass } from "@/components/crm/input-glass";
import { SwitchGlass } from "@/components/crm/switch-glass";
import { Label } from "@/components/ui/label";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { FormDialog } from "@/components/ui/form-dialog";
import { useConfirm } from "@/hooks/use-confirm";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { apiUrl } from "@/lib/api";
import { runWithSessionRenewal } from "@/lib/session-renewal";
import { signOutToLogin } from "@/lib/sign-out-to-login";

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const body: unknown = await res.json().catch(() => ({}));
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}

function messageOf(body: Record<string, unknown>, fallback: string): string {
  return typeof body.message === "string" && body.message ? body.message : fallback;
}

/** `PUT /api/profile` com a senha; lança `Error` com a mensagem do backend. */
async function putPassword(currentPassword: string, newPassword: string) {
  const res = await fetch(apiUrl("/api/profile"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const body = await readJson(res);
  if (!res.ok) throw new Error(messageOf(body, "Erro ao trocar a senha"));
  return body;
}

/** `POST /api/me/sessions/revoke-all`. */
async function postRevokeAll(keepCurrent: boolean) {
  const res = await fetch(apiUrl("/api/me/sessions/revoke-all"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keepCurrent }),
  });
  const body = await readJson(res);
  if (!res.ok) throw new Error(messageOf(body, "Não foi possível encerrar as sessões"));
  return body;
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor={id}
        className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
      >
        {label}
        <span className="ml-0.5 text-primary">*</span>
      </Label>
      {children}
      {hint ? <p className="text-[11px] text-[var(--color-ink-muted)]">{hint}</p> : null}
    </div>
  );
}

/**
 * "Sair dos outros dispositivos" / "Sair de todos": `POST /api/me/sessions/revoke-all`
 * com a confirmação. Usado no cartão de senha e em Sessões ativas (Segurança, nova interface).
 */
export function useRevokeSessions() {
  const { update } = useSession();
  const confirm = useConfirm();
  const revokeMutation = useMutation({
    mutationFn: async (keep: boolean) => {
      if (!keep) {
        await postRevokeAll(false);
        return "lost" as const;
      }
      const { session } = await runWithSessionRenewal(() => postRevokeAll(true), update);
      // Sem prova, o backend derrubou esta sessão junto com as outras.
      return session === "kept" ? ("kept" as const) : ("lost" as const);
    },
    onSuccess: (session, keep) => {
      if (session === "kept") {
        toast.success(
          "Sessões encerradas nos outros dispositivos. Você continua conectado aqui.",
        );
        return;
      }
      toast.success(
        keep
          ? "Sessões encerradas. Entre novamente para continuar."
          : "Você saiu de todos os dispositivos.",
      );
      void signOutToLogin();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Nova interface: modelo 2 do protótipo (sessAllDialog), com o ícone de sair.
  const d4 = useUiD4Active();
  const [d4Ask, setD4Ask] = React.useState<{ keep: boolean } | null>(null);
  const ask = async (keepCurrent: boolean) => {
    if (revokeMutation.isPending) return;
    if (d4) {
      setD4Ask({ keep: keepCurrent });
      return;
    }
    const ok = await confirm({
      title: keepCurrent ? "Sair dos outros dispositivos?" : "Sair de todos os dispositivos?",
      description: keepCurrent
        ? "As sessões abertas em outros navegadores e aparelhos serão encerradas. Você continua conectado neste."
        : "Todas as sessões serão encerradas, inclusive esta. Você precisará entrar novamente.",
      confirmLabel: "Encerrar sessões",
      destructive: !keepCurrent,
    });
    if (ok) revokeMutation.mutate(keepCurrent);
  };
  const dialog = d4 ? (
    <ConfirmDialogD4
      open={d4Ask !== null}
      model2
      destructive
      icon={<LogOut size={24} stroke={2} />}
      title={d4Ask?.keep === false ? "Sair de todos os dispositivos?" : "Sair dos outros dispositivos?"}
      description={
        d4Ask?.keep === false
          ? "Todas as sessões serão encerradas, inclusive esta."
          : "Você continua conectado neste dispositivo."
      }
      extra={<p className="d4-meta">Nesses dispositivos, será preciso entrar de novo com a senha.</p>}
      confirmLabel="Encerrar sessões"
      onCancel={() => setD4Ask(null)}
      onConfirm={() => {
        const keep = d4Ask?.keep ?? true;
        setD4Ask(null);
        revokeMutation.mutate(keep);
      }}
    />
  ) : null;
  return { ask, pending: revokeMutation.isPending, dialog };
}

/** Campo de senha da nova interface com o olho de mostrar/ocultar (protótipo `pwdField`). */
function D4PwdInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  invalid,
  describedBy,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="d4-cj-pw">
      <InputGlass
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        required
      />
      <button
        type="button"
        className="d4-btn"
        data-variant="icon"
        aria-pressed={visible}
        aria-label={`Mostrar ${label.toLowerCase()}`}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <IconEyeOff aria-hidden /> : <IconEye aria-hidden />}
      </button>
    </div>
  );
}

const PWD_FORCA = ["Muito fraca", "Fraca", "Razoável", "Boa", "Forte"];

/**
 * Medidor e requisitos (protótipo `pwdMeter`). Só "8 caracteres ou mais" é
 * obrigatório (a regra que o cliente já tinha); os outros são recomendação e
 * não bloqueiam o envio.
 */
function D4PwdMeter({ value }: { value: string }) {
  const rules: [boolean, string][] = [
    [value.length >= 8, "8 caracteres ou mais"],
    [/[a-z]/.test(value) && /[A-Z]/.test(value), "Letras maiúsculas e minúsculas"],
    [/\d/.test(value), "Pelo menos um número"],
    [/[^A-Za-z0-9]/.test(value), "Um símbolo, como ! ou #"],
  ];
  const score = rules.filter(([ok]) => ok).length;
  const tone = score < 2 ? "danger" : score < 3 ? "warning" : "success";
  return (
    <div className="d4-cj-pwmeter" aria-live="polite">
      <div className="d4-cj-meter" data-tone={tone}>
        <span className="d4-progress" aria-hidden>
          <span style={{ width: `${value ? Math.max(10, score * 25) : 0}%` }} />
        </span>
        <span className="d4-meta">{value ? `Força: ${PWD_FORCA[score]}` : "Digite a senha nova para ver a força"}</span>
      </div>
      <ul className="d4-cj-rules" aria-label="Requisitos da senha">
        {rules.map(([ok, t], i) => (
          <li key={t} data-ok={ok}>
            {ok ? <IconCheck aria-hidden /> : <IconMinus aria-hidden />}
            <span>
              {t}
              {i === 0 ? <span className="sr-only"> (obrigatório)</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PasswordCard({ d4Layout }: { d4Layout?: "security" } = {}) {
  const { update } = useSession();
  const d4 = useUiD4Active();
  const revoke = useRevokeSessions();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [keepCurrent, setKeepCurrent] = React.useState(true);

  const passwordMutation = useMutation({
    mutationFn: () =>
      runWithSessionRenewal(() => putPassword(currentPassword, newPassword), update),
    onSuccess: ({ session }) => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setDialogOpen(false);
      if (session === "kept") {
        toast.success("Senha alterada. As outras sessões foram encerradas.");
      } else if (session === "lost") {
        // A senha mudou, mas esta sessão não pôde ser mantida.
        toast.success("Senha alterada. Entre novamente com a nova senha.");
        void signOutToLogin();
      } else {
        toast.success("Senha atualizada");
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const tooShort = newPassword.length > 0 && newPassword.length < 8;
  const busy = passwordMutation.isPending || revoke.pending;
  const canSubmit =
    currentPassword.length > 0 &&
    newPassword.length >= 8 &&
    newPassword === confirmPassword &&
    !busy;

  const handleRevoke = async () => {
    if (busy) return;
    await revoke.ask(keepCurrent);
  };

  if (d4 && d4Layout === "security") {
    // Segurança da nova interface (protótipo d4-s1 `MAIN.seguranca`): cartão "Senha" com
    // "Trocar senha", que abre a janela com o formulário. Sair dos outros dispositivos fica
    // em Sessões ativas.
    return (
      <D4SettingsCard
        className="d4-cj-pwdcard"
        icon={Lock}
        title="Senha"
        meta={
          <>
            Última troca{" "}
            <D4PendingBadge
              title="Dado pendente: a data da última troca de senha ainda não está disponível."
              className="d4-o2-pend"
            />{" "}
            —
          </>
        }
        actions={
          <button type="button" className="d4-btn d4-cj-btn-soft" onClick={() => setDialogOpen(true)}>
            <Key aria-hidden />
            <span>Trocar senha</span>
          </button>
        }
      >
        <p className="d4-cj-muted">
          Use uma senha só do Bwipo, com 8 caracteres ou mais. Ao trocar, as sessões nos outros dispositivos são
          encerradas; esta continua.
        </p>
        <FormDialog
          open={dialogOpen}
          onOpenChange={(o) => {
            if (!passwordMutation.isPending) setDialogOpen(o);
          }}
          busy={passwordMutation.isPending}
          size="md"
          title="Trocar senha"
          description="Você continua conectado neste dispositivo."
          footer={
            <>
              <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setDialogOpen(false)}>
                Cancelar
              </button>
              <button type="submit" form="d4-password-form" className="d4-btn d4-btn-primary" disabled={!canSubmit}>
                {passwordMutation.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Trocar senha
              </button>
            </>
          }
        >
          <form
            id="d4-password-form"
            className="d4-sform"
            onSubmit={(e) => {
              e.preventDefault();
              if (canSubmit) passwordMutation.mutate();
            }}
          >
            <div className="d4-sfld">
              <label htmlFor="current-password">Senha atual</label>
              <D4PwdInput
                id="current-password"
                label="Senha atual"
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
              />
            </div>
            <div className="d4-sfld">
              <label htmlFor="new-password">Senha nova</label>
              <D4PwdInput
                id="new-password"
                label="Senha nova"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
                invalid={tooShort}
              />
              <D4PwdMeter value={newPassword} />
            </div>
            <div className="d4-sfld">
              <label htmlFor="confirm-password">Repita a senha nova</label>
              <D4PwdInput
                id="confirm-password"
                label="Repita a senha nova"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
                invalid={mismatch}
                describedBy={mismatch ? "confirm-password-h" : undefined}
              />
              {mismatch ? (
                <p className="d4-shint" id="confirm-password-h" data-tone="danger">
                  As senhas não coincidem.
                </p>
              ) : null}
            </div>
            {/* PUT /api/profile sempre encerra as outras sessões ao trocar a senha
                (backend src/app/api/profile/route.ts, SV-1, linhas 205–208): marcada e travada. */}
            <label className="d4-cj-checkline" title="O Bwipo sempre encerra as outras sessões">
              <input type="checkbox" className="d4-check" checked disabled readOnly aria-describedby="d4-pw-out-h" />
              <span>Sair dos outros dispositivos depois de trocar</span>
            </label>
            <p className="d4-shint" id="d4-pw-out-h">
              O Bwipo sempre encerra as outras sessões.
            </p>
          </form>
        </FormDialog>
      </D4SettingsCard>
    );
  }

  if (d4) {
    return (
      <D4SettingsCard
        icon={Key}
        title="Senha e acesso"
        meta="Ao trocar a senha, as sessões em outros dispositivos são encerradas; esta continua."
      >
        <form
          className="d4-sform"
          aria-label="Trocar senha"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) passwordMutation.mutate();
          }}
        >
          <div className="d4-sfld">
            <label htmlFor="current-password">Senha atual</label>
            <InputGlass
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <div className="d4-sform-2">
            <div className="d4-sfld">
              <label htmlFor="new-password">Nova senha</label>
              <InputGlass
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                aria-invalid={tooShort || undefined}
                aria-describedby="new-password-h"
                required
              />
              <p className="d4-shint" id="new-password-h" data-tone={tooShort ? "danger" : undefined}>
                Use pelo menos 8 caracteres.
              </p>
            </div>
            <div className="d4-sfld">
              <label htmlFor="confirm-password">Confirmar nova senha</label>
              <InputGlass
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                aria-invalid={mismatch || undefined}
                aria-describedby={mismatch ? "confirm-password-h" : undefined}
                required
              />
              {mismatch ? (
                <p className="d4-shint" id="confirm-password-h" data-tone="danger">
                  As senhas não coincidem.
                </p>
              ) : null}
            </div>
          </div>
          <div className="d4-sacts">
            <button type="submit" className="d4-btn d4-btn-primary" disabled={!canSubmit}>
              {passwordMutation.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Key aria-hidden />}
              <span>Atualizar senha</span>
            </button>
          </div>
        </form>

        <div className="d4-sopt" data-d4-wrap="">
          <div className="d4-sopt-t">
            <span className="d4-sopt-title">Outros dispositivos</span>
            <span className="d4-meta">
              Encerre as sessões abertas em outros navegadores e aparelhos, por exemplo num computador compartilhado.
            </span>
            <label className="d4-swl">
              <button
                type="button"
                role="switch"
                className="d4-sw"
                aria-checked={keepCurrent}
                disabled={busy}
                onClick={() => setKeepCurrent((v) => !v)}
              />
              <span>Manter este dispositivo conectado</span>
            </label>
          </div>
          <div className="d4-sopt-c">
            <button
              type="button"
              className="d4-btn"
              data-tone={keepCurrent ? undefined : "danger"}
              disabled={busy}
              onClick={() => void handleRevoke()}
            >
              {revoke.pending ? <Loader2 className="animate-spin" aria-hidden /> : <LogOut aria-hidden />}
              <span>{keepCurrent ? "Sair dos outros dispositivos" : "Sair de todos os dispositivos"}</span>
            </button>
          </div>
        </div>
        {revoke.dialog}
      </D4SettingsCard>
    );
  }

  return (
    <GlassCard variant="overlay" className="min-w-0 p-5 sm:p-8">
      <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
        Trocar senha
      </h2>
      <p className="mt-1 max-w-md text-sm leading-snug text-[var(--text-muted)]">
        Informe sua senha atual e escolha uma nova com pelo menos 8 caracteres. As
        sessões abertas em outros dispositivos serão encerradas; esta continua.
      </p>

      <form
        className="mt-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) passwordMutation.mutate();
        }}
      >
        <Field id="current-password" label="Senha atual">
          <InputGlass
            id="current-password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </Field>

        <Field
          id="new-password"
          label="Nova senha"
          hint={tooShort ? "Use pelo menos 8 caracteres." : undefined}
        >
          <InputGlass
            id="new-password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </Field>

        <Field
          id="confirm-password"
          label="Confirmar nova senha"
          hint={mismatch ? "As senhas não coincidem." : undefined}
        >
          <InputGlass
            id="confirm-password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </Field>

        <ButtonGlass
          type="submit"
          variant="primary"
          disabled={!canSubmit}
          className="mt-2 h-11 w-full text-sm disabled:opacity-60"
        >
          {passwordMutation.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Key className="size-4" />
          )}
          Atualizar senha
        </ButtonGlass>
      </form>

      <div className="mt-8 border-t border-[var(--glass-border)] pt-6">
        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
          Outros dispositivos
        </h3>
        <p className="mt-1 max-w-md text-sm leading-snug text-[var(--text-muted)]">
          Encerre as sessões abertas em outros navegadores e aparelhos — por exemplo,
          se você esqueceu a conta aberta em um computador compartilhado.
        </p>

        <label className="mt-4 flex cursor-pointer items-center gap-3">
          <SwitchGlass
            checked={keepCurrent}
            onChange={setKeepCurrent}
            disabled={busy}
            aria-label="Manter este dispositivo conectado"
          />
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Manter este dispositivo conectado
          </span>
        </label>

        <ButtonGlass
          type="button"
          variant={keepCurrent ? "glass" : "danger"}
          disabled={busy}
          onClick={() => void handleRevoke()}
          className="mt-4 h-11 w-full text-sm disabled:opacity-60"
        >
          {revoke.pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <LogOut className="size-4" />
          )}
          {keepCurrent ? "Sair dos outros dispositivos" : "Sair de todos os dispositivos"}
        </ButtonGlass>
      </div>
    </GlassCard>
  );
}
