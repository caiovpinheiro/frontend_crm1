"use client";

import { apiUrl } from "@/lib/api";
/**
 * Perfil do usuário logado.
 *
 * Layout inspirado na referência "Umbler Conta" (duas colunas num
 * fundo claro, cards brancos em `rounded-[var(--radius-xl)]` com `shadow-[var(--glass-shadow)]`)
 * adaptado ao **EduIT Premium Core**:
 *
 *  - ESQUERDA "Dados do seu perfil": avatar editável (upload), nome,
 *    assinatura, telefone, toggle de mensagem de finalização + textarea.
 *  - DIREITA "Trocar senha": senha atual + nova + confirmação, e "Outros
 *    dispositivos" — em `components/profile/password-card.tsx`. (Os Tokens
 *    de Acesso foram movidos para Segurança › API — fonte única.)
 *
 * O upload de avatar faz POST em `/api/profile/avatar` e apenas atualiza
 * o estado local com a URL retornada — a persistência efetiva em
 * `User.avatarUrl` só acontece ao clicar em "Salvar" (evita deixar o
 * registro em estado inconsistente caso o operador cancele o fluxo).
 */

import * as React from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { IconAlertTriangle as AlertTriangle, IconCamera as Camera, IconCheck as Check, IconDeviceMobile, IconFingerprint as Fingerprint, IconId, IconInfoCircle as Info, IconLoader2 as Loader2, IconLanguage, IconLock, IconMail, IconMessage2, IconTrash, IconRefresh as RefreshCw, IconSparkles as Sparkles, IconUpload, IconUserCircle } from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { GlassCard } from "@/components/crm/glass-card";
import { InputGlass } from "@/components/crm/input-glass";
import { Label } from "@/components/ui/label";
import { SwitchGlass } from "@/components/crm/switch-glass";
import { Textarea } from "@/components/ui/textarea";
import { D4Badge, D4Select, D4SettingsCard, D4State, D4Textarea } from "@/components/crm/d4";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useCanOpenSecurityD4 } from "@/app/(app)/settings/_components/settings-nav-d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { TooltipHost } from "@/components/ui/tooltip";
import type { ChatThemeKey } from "@/lib/chat-theme";
import {
  CHAT_THEME_OPTIONS,
  DEFAULT_CHAT_THEME,
  isChatThemeKey,
} from "@/lib/chat-theme";
import { cn } from "@/lib/utils";
import { AvatarCropDialog } from "@/components/profile/avatar-crop-dialog";
import { PasswordCard } from "@/components/profile/password-card";
import { useLeaveGuard } from "@/features/settings/use-leave-guard";
import { UserAvatar } from "@/components/crm/user-avatar";

/**
 * Avatares preset (estilo Kommo) — assets estáticos em
 * `public/avatars/presets/`. Selecionar um preset só troca o `avatarUrl`
 * (preview); a persistência acontece no "Salvar", igual ao upload de foto.
 */
const PRESET_AVATARS = Array.from(
  { length: 25 },
  (_, i) => `/avatars/presets/preset-${String(i + 1).padStart(2, "0")}.png`,
);
import { isNativePlatform } from "@/lib/native/capacitor";
import {
  isBiometricAvailable,
  isBiometricLockEnabled,
  setBiometricLockEnabled,
  verifyBiometric,
} from "@/lib/native/biometric";

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string | null;
  phone: string | null;
  signature: string | null;
  closingMessage: string | null;
  /** Ausente em builds antigos sem migration `add_user_chat_theme`. */
  chatTheme?: string | null;
};

/**
 * Toggle "Desbloquear com biometria" — só renderiza dentro do APK
 * (`isNativePlatform()`); em web/desktop este bloco nem monta.
 *
 * Ligar exige uma verificação biométrica bem-sucedida antes de gravar a
 * flag (evita ligar o cadeado sem confirmar que a biometria funciona no
 * aparelho). Desligar não exige nada (ver AGENT.md § Biometria no APK).
 */
const BIO_LOCK_PENDENTE = "Dado pendente: o tempo para bloquear o app ainda não pode ser escolhido.";

export function BiometricLockField({ d4 = false, layout }: { d4?: boolean; layout?: "security" }) {
  const [native, setNative] = React.useState(false);
  const [enabled, setEnabled] = React.useState(false);
  const [available, setAvailable] = React.useState(true);
  const [checking, setChecking] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    const isNative = isNativePlatform();
    setNative(isNative);
    if (!isNative) {
      setChecking(false);
      return;
    }
    setEnabled(isBiometricLockEnabled());
    void isBiometricAvailable().then((res) => {
      setAvailable(res.isAvailable);
      setChecking(false);
    });
  }, []);

  // Segurança da nova interface (protótipo d4-s1 "Biometria no app"): o cartão aparece também
  // no navegador, com a chave desligada e a explicação de que se liga pelo app no celular.
  if (!native && layout !== "security") return null;

  async function handleToggle(next: boolean) {
    if (!next) {
      setBiometricLockEnabled(false);
      setEnabled(false);
      return;
    }

    setBusy(true);
    try {
      const ok = await verifyBiometric("Confirme sua identidade para ativar o bloqueio");
      if (ok) {
        setBiometricLockEnabled(true);
        setEnabled(true);
        toast.success("Bloqueio por biometria ativado");
      } else {
        toast.error("Não foi possível confirmar sua identidade. Tente novamente.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (d4 && layout === "security") {
    const off = !native || checking || busy || !available;
    return (
      <D4SettingsCard
        icon={IconId}
        title="Biometria no app"
        meta={native ? "Vale para o app do Bwipo neste celular" : "Vale para o app do Bwipo no celular"}
      >
        <div className="d4-sopt">
          <div className="d4-sopt-t">
            <span className="d4-sopt-title" id="d4-bio-l">
              Pedir biometria ao abrir o app
            </span>
            <span className="d4-meta" id="d4-bio-d">
              {native
                ? "Rosto ou digital no lugar da senha, a cada vez que o app volta para a tela"
                : "Liga pelo app do Bwipo no celular."}
            </span>
          </div>
          <div className="d4-sopt-c">
            <span title={native ? undefined : "Liga pelo app do Bwipo no celular"}>
              <button
                type="button"
                role="switch"
                className="d4-sw"
                aria-checked={native ? enabled : false}
                aria-labelledby="d4-bio-l"
                aria-describedby="d4-bio-d"
                disabled={off}
                onClick={() => void handleToggle(!enabled)}
              />
            </span>
          </div>
        </div>
        <div className="d4-sform-2">
          <div className="d4-sfld">
            <label htmlFor="d4-bio-lock">
              Bloquear o app depois de{" "}
              <span className="d4-cj-pendbadge" title={BIO_LOCK_PENDENTE}>
                <D4Badge tone="warning" className="d4-pend">Dado pendente</D4Badge>
                <span className="sr-only">: {BIO_LOCK_PENDENTE.replace(/^Dado pendente: /, "")}</span>
              </span>
            </label>
            <D4Select
              id="d4-bio-lock"
              value=""
              onValueChange={() => {}}
              disabled
              placeholder="—"
              options={[]}
            />
            <p className="d4-shint">A biometria fica no celular: o Bwipo não guarda seu rosto nem sua digital.</p>
          </div>
        </div>
        {native && !checking && !available ? (
          <div className="d4-callout" data-d4-tone="warning">
            <Info aria-hidden />
            <p className="d4-callout-text">
              Cadastre digital ou reconhecimento facial no aparelho para usar este recurso.
            </p>
          </div>
        ) : null}
      </D4SettingsCard>
    );
  }

  if (d4) {
    return (
      <D4SettingsCard icon={IconDeviceMobile} title="Este aparelho">
        <div className="d4-sopt">
          <div className="d4-sopt-t">
            <span className="d4-sopt-title" id="d4-bio-l">
              <Fingerprint aria-hidden />
              Desbloquear com biometria
            </span>
            <span className="d4-meta">Use a digital ou o Face Unlock do aparelho para abrir o app.</span>
          </div>
          <div className="d4-sopt-c">
            <button
              type="button"
              role="switch"
              className="d4-sw"
              aria-checked={enabled}
              aria-labelledby="d4-bio-l"
              disabled={checking || busy || !available}
              onClick={() => void handleToggle(!enabled)}
            />
          </div>
        </div>
        {!checking && !available ? (
          <div className="d4-callout" data-d4-tone="warning">
            <Info aria-hidden />
            <p className="d4-callout-text">
              Cadastre digital ou reconhecimento facial no aparelho para usar este recurso.
            </p>
          </div>
        ) : null}
      </D4SettingsCard>
    );
  }

  return (
    <div className="space-y-2 rounded-2xl">
      <label className="flex cursor-pointer items-center gap-3">
        <SwitchGlass
          checked={enabled}
          onChange={(next) => void handleToggle(next)}
          disabled={checking || busy || !available}
          aria-label="Desbloquear com biometria"
        />
        <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
          <Fingerprint className="size-4 text-[var(--text-muted)]" aria-hidden />
          Desbloquear com biometria
        </span>
      </label>
      <p className="pl-[52px] text-[11px] leading-snug text-[var(--color-ink-muted)]">
        Use a digital ou o Face Unlock do aparelho para abrir o app.
      </p>
      {!checking && !available ? (
        <div className="flex items-start gap-2 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] px-3 py-2 text-[12px] leading-snug text-[var(--color-warning)]">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>Cadastre digital ou reconhecimento facial no aparelho para usar este recurso.</span>
        </div>
      ) : null}
    </div>
  );
}

function ChatThemeField({
  profile,
  queryClient,
  d4 = false,
}: {
  profile: Profile;
  queryClient: ReturnType<typeof useQueryClient>;
  d4?: boolean;
}) {
  const current: ChatThemeKey = isChatThemeKey(profile.chatTheme)
    ? profile.chatTheme
    : DEFAULT_CHAT_THEME;

  const themeMutation = useMutation({
    mutationFn: async (key: ChatThemeKey) => {
      const r = await fetch(apiUrl("/api/profile"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatTheme: key }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (
          r.status === 503 &&
          j &&
          typeof j === "object" &&
          "code" in j &&
          (j as { code?: unknown }).code === "CHAT_THEME_COLUMN_MISSING"
        ) {
          // Degradação graciosa: builds/dev sem migration aplicada não devem
          // quebrar o Settings. Mantém tema atual e informa o operador.
          return {
            ...profile,
            chatTheme: current,
            _chatThemeBlockedMessage:
              typeof (j as { message?: unknown }).message === "string"
                ? (j as { message: string }).message
                : "Tema indisponível até aplicar migrations.",
          } as Profile & { _chatThemeBlockedMessage: string };
        }

        throw new Error(
          typeof (j as { message?: string }).message === "string"
            ? (j as { message: string }).message
            : "Erro ao salvar tema",
        );
      }
      return j as Profile;
    },
    onSuccess: (data) => {
      const blockedMsg =
        data && typeof data === "object" && "_chatThemeBlockedMessage" in data
          ? String((data as unknown as { _chatThemeBlockedMessage?: unknown })._chatThemeBlockedMessage ?? "")
          : "";
      if (blockedMsg) {
        toast.warning(blockedMsg);
        queryClient.setQueryData(["profile"], profile);
        return;
      }
      toast.success("Tema do chat atualizado");
      queryClient.setQueryData(["profile"], data);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (d4) {
    return (
      <div className="d4-sfld">
        <span className="d4-sphoto-title" id="d4-theme-l">Tema das bolhas na Inbox</span>
        <p className="d4-shint">
          Cor das mensagens enviadas e do fundo do histórico. Muda na hora, sem precisar salvar.
        </p>
        <ul className="d4-sthemes" aria-labelledby="d4-theme-l">
          {CHAT_THEME_OPTIONS.map((theme) => (
            <li key={theme.key}>
              <button
                type="button"
                className="d4-stheme"
                disabled={themeMutation.isPending}
                onClick={() => themeMutation.mutate(theme.key)}
                aria-pressed={current === theme.key}
              >
                <span className="d4-stheme-sw" style={{ background: theme.preview.chatBg }} aria-hidden>
                  <span
                    className="d4-stheme-out"
                    style={{ background: theme.preview.bubbleBg, color: theme.preview.bubbleText }}
                  >
                    Oi!
                  </span>
                  <span className="d4-stheme-in">Olá!</span>
                </span>
                {theme.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Tema das bolhas (inbox)
        </p>
        <p className="mt-1 text-[11px] leading-snug text-[var(--color-ink-muted)]">
          Cor das mensagens enviadas e do fundo do histórico. Recebidas permanecem brancas; notas internas em cinza.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        {CHAT_THEME_OPTIONS.map((theme) => {
          const selected = current === theme.key;
          return (
            <button
              key={theme.key}
              type="button"
              disabled={themeMutation.isPending}
              onClick={() => themeMutation.mutate(theme.key)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-xl border-2 p-3 lumen-transition touch-target",
                selected
                  ? "border-primary bg-[var(--color-primary-soft)] shadow-[var(--shadow-sm)]"
                  : "border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] hover:border-primary/30 hover:shadow-[var(--shadow-sm)]",
              )}
              aria-pressed={selected}
              aria-label={`Tema ${theme.label}`}
            >
              <div
                className="h-14 w-20 overflow-hidden rounded-lg border border-[var(--glass-border)] shadow-[var(--shadow-sm)]"
                style={{ background: theme.preview.chatBg }}
              >
                <div className="flex justify-end p-1.5">
                  <div
                    className="rounded-md rounded-br-[1px] px-2 py-1"
                    style={{ background: theme.preview.bubbleBg }}
                  >
                    <p
                      className="text-[8px] font-medium"
                      style={{ color: theme.preview.bubbleText }}
                    >
                      Oi!
                    </p>
                  </div>
                </div>
                <div className="flex justify-start p-1.5">
                  <div className="rounded-md rounded-bl-[1px] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-2 py-1 shadow-[var(--shadow-sm)]">
                    <p className="text-[8px] font-medium text-[color:var(--chat-bubble-received-text)]">
                      Olá!
                    </p>
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {theme.label}
              </span>
              {selected ? (
                <Check className="size-3.5 shrink-0 text-primary" aria-hidden />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { update } = useSession();
  const queryClient = useQueryClient();
  const d4 = useUiD4Active();

  const { data: profile, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const r = await fetch(apiUrl("/api/profile"));
      const text = await r.text();
      let json: unknown;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        throw new Error(`Resposta inválida (${r.status}): ${text.slice(0, 120)}`);
      }
      if (!r.ok) {
        const msg =
          json && typeof json === "object" && "message" in json && typeof (json as { message?: unknown }).message === "string"
            ? (json as { message: string }).message
            : `Erro ao carregar perfil (HTTP ${r.status}).`;
        throw new Error(msg);
      }
      return json as Profile;
    },
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="flex justify-center p-16">
        <Loader2 className="size-8 animate-spin text-[var(--color-ink-muted)]" aria-hidden />
      </div>
    );
  }

  if (isError || !profile) {
    const msg =
      error instanceof Error ? error.message : "Não foi possível carregar o perfil.";
    if (d4) {
      return (
        <D4State
          kind="error"
          icon={AlertTriangle}
          title="Não foi possível carregar seu perfil"
          text={msg}
          actions={
            <button type="button" className="d4-btn" onClick={() => void refetch()} disabled={isFetching}>
              {isFetching ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
              <span>Tentar novamente</span>
            </button>
          }
        />
      );
    }
    return (
      <div className="w-full rounded-[var(--radius-xl)] border border-[var(--color-danger)]/30 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] p-8 text-center shadow-[var(--glass-shadow)]">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-danger)_18%,transparent)] text-[var(--color-danger)]">
          <AlertTriangle className="size-6" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
          Não foi possível carregar seu perfil
        </h2>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{msg}</p>
        <p className="mt-1 text-[11px] text-[var(--color-ink-muted)]">
          Se o erro mencionar coluna inexistente, a migration{" "}
          <code className="rounded bg-[var(--glass-bg-overlay)] px-1.5 py-0.5">add_user_profile_fields</code>{" "}
          ainda não foi aplicada no servidor (ex.:{" "}
          <code className="rounded bg-[var(--glass-bg-overlay)] px-1.5 py-0.5">add_user_chat_theme</code>).
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-indigo-glow)] transition-colors hover:bg-[var(--color-primary-dark)] disabled:opacity-60"
        >
          {isFetching ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          Tentar novamente
        </button>
      </div>
    );
  }

  if (d4) {
    // Na D4 os cartões entram direto na pilha da página (client-page).
    return (
      <>
        <ProfileCard profile={profile} queryClient={queryClient} update={update} d4 />
        <PasswordCard />
      </>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-2">
        <ProfileCard profile={profile} queryClient={queryClient} update={update} />
        {/* Tokens de Acesso foram movidos para Segurança › API (fonte única).
            Aqui, no lugar, fica a troca de senha. */}
        <PasswordCard />
      </div>
    </div>
  );
}

/* ── Nova interface: o que o protótipo tem e o backend ainda não (aparece desligado) ── */
const PENDING_ROLE = "o CRM ainda não guarda o cargo de cada pessoa.";
const PENDING_EMAIL_SIG = "o CRM ainda não guarda assinatura de e-mail por pessoa.";
const PENDING_LOCALE = "o CRM ainda não guarda idioma, fuso horário e formato de data por pessoa.";

function PendingBadge({ why }: { why: string }) {
  return (
    <span className="d4-badge d4-pend" data-d4-tone="warning" title={`Dado pendente: ${why}`}>
      <span>Dado pendente</span>
    </span>
  );
}

function PendingSelect({ id, label, why }: { id: string; label: string; why: string }) {
  return (
    <div className="d4-sfld">
      <label htmlFor={id}>{label}</label>
      <D4Tip label={`Dado pendente: ${why}`} hold>
        <D4Select id={id} disabled options={[]} value={null} placeholder="Sem valor" />
      </D4Tip>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   CARD ESQUERDO — Dados do seu perfil
   ──────────────────────────────────────────────────────────── */

function ProfileCard({
  profile,
  queryClient,
  update,
  d4 = false,
}: {
  profile: Profile;
  queryClient: ReturnType<typeof useQueryClient>;
  update: ReturnType<typeof useSession>["update"];
  d4?: boolean;
}) {
  const canOpenSecurity = useCanOpenSecurityD4();
  const [name, setName] = React.useState(profile.name);
  const [signature, setSignature] = React.useState(profile.signature ?? "");
  const [phone, setPhone] = React.useState(profile.phone ?? "");
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(profile.avatarUrl);
  const [closingEnabled, setClosingEnabled] = React.useState(
    Boolean(profile.closingMessage),
  );
  const [closingMessage, setClosingMessage] = React.useState(profile.closingMessage ?? "");

  const resetFromProfile = React.useCallback(() => {
    setName(profile.name);
    setSignature(profile.signature ?? "");
    setPhone(profile.phone ?? "");
    setAvatarUrl(profile.avatarUrl);
    setClosingEnabled(Boolean(profile.closingMessage));
    setClosingMessage(profile.closingMessage ?? "");
  }, [profile]);

  // Sincroniza quando a query de perfil se atualiza (ex.: depois de salvar)
  React.useEffect(() => {
    resetFromProfile();
  }, [resetFromProfile]);

  // Algo a salvar? (barra "Alterações não salvas" da D4)
  const dirty =
    name !== profile.name ||
    signature !== (profile.signature ?? "") ||
    phone !== (profile.phone ?? "") ||
    avatarUrl !== profile.avatarUrl ||
    closingEnabled !== Boolean(profile.closingMessage) ||
    (closingEnabled && closingMessage !== (profile.closingMessage ?? ""));

  // Nova interface: "Sair sem salvar?" ao sair com alterações (protótipo dlg-s1-leave).
  const leaveDialog = useLeaveGuard(d4 && dirty, "Perfil");

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [showPresets, setShowPresets] = React.useState(false);

  // Arquivo aguardando crop. Quando o operador seleciona uma imagem,
  // ela vai pra esse estado em vez de subir direto — o
  // <AvatarCropDialog> abre automaticamente quando esse estado é
  // não-nulo, e só faz o upload depois que o operador enquadrou.
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);

  const uploadAvatar = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const r = await fetch(apiUrl("/api/profile/avatar"), {
        method: "POST",
        body: formData,
      });
      const j = (await r.json().catch(() => ({}))) as {
        url?: string;
        message?: string;
      };
      if (!r.ok || !j.url) {
        throw new Error(j.message ?? "Erro ao enviar imagem.");
      }
      setAvatarUrl(j.url);
      setPendingFile(null);
      toast.success("Foto atualizada — clique em Salvar para aplicar.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro no upload");
    } finally {
      setUploading(false);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body = {
        name: name.trim(),
        avatarUrl: avatarUrl ?? "",
        phone: phone.trim(),
        signature: signature.trim(),
        closingMessage: closingEnabled ? closingMessage.trim() : "",
      };
      const r = await fetch(apiUrl("/api/profile"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(
          typeof (j as { message?: string }).message === "string"
            ? (j as { message: string }).message
            : "Erro ao salvar",
        );
      }
      return j as Profile;
    },
    onSuccess: async (data) => {
      toast.success("Perfil atualizado");
      queryClient.setQueryData(["profile"], data);
      await update({ name: data.name });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cropDialog = (
    <AvatarCropDialog
      file={pendingFile}
      isApplying={uploading}
      onCancel={() => setPendingFile(null)}
      onApply={(cropped) => uploadAvatar(cropped)}
    />
  );

  if (d4) {
    return (
      <form
        className="d4-sprof-form"
        aria-label="Perfil"
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
      >
        {/* ── Cartões do protótipo (d4-s1 Perfil) ── */}
        <D4SettingsCard
          icon={IconUserCircle}
          title="Seus dados"
          meta="Como você aparece para a equipe e para os clientes"
        >
          <div className="d4-sphoto">
            <UserAvatar size={88} name={name} imageUrl={avatarUrl} className="d4-sphoto-av" />
            <div className="d4-sphoto-t">
              <span className="d4-sphoto-title">Foto do perfil</span>
              <span className="d4-meta">
                PNG, JPG ou WebP. Aparece na Inbox e no chat interno.
              </span>
              <div className="d4-sphoto-acts">
                <button
                  type="button"
                  className="d4-btn d4-cj-btn-soft"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <IconUpload aria-hidden />}
                  <span>Trocar foto</span>
                </button>
                {avatarUrl ? (
                  <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setAvatarUrl(null)}>
                    <IconTrash aria-hidden />
                    <span>Remover</span>
                  </button>
                ) : null}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                tabIndex={-1}
                aria-label="Escolher foto do perfil"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setPendingFile(f);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
          <div className="d4-sform">
            <div className="d4-sform-2">
              <div className="d4-sfld">
                <label htmlFor="name">Nome completo</label>
                <InputGlass
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                />
              </div>
              <div className="d4-sfld">
                <span className="d4-cj-pendlabel">
                  <label htmlFor="profile-role">Cargo</label>
                  <PendingBadge why={PENDING_ROLE} />
                </span>
                <InputGlass
                  id="profile-role"
                  value=""
                  disabled
                  title={`Dado pendente: ${PENDING_ROLE}`}
                  aria-describedby="profile-role-h"
                />
                <p className="d4-shint" id="profile-role-h">
                  Aparece abaixo do seu nome, como em “Comercial”.
                </p>
              </div>
            </div>
            <div className="d4-sform-2">
              <div className="d4-sfld">
                <label htmlFor="profile-email">E-mail de acesso</label>
                <InputGlass
                  id="profile-email"
                  type="email"
                  value={profile.email}
                  readOnly
                  disabled
                  aria-describedby="profile-email-h"
                />
                <p className="d4-shint" id="profile-email-h">
                  <IconLock aria-hidden />O e-mail de acesso não muda por aqui.
                </p>
              </div>
              <div className="d4-sfld">
                <label htmlFor="phone">Telefone</label>
                <InputGlass
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(11) 99999-0000"
                  autoComplete="tel"
                />
              </div>
            </div>
          </div>
        </D4SettingsCard>

        <D4SettingsCard
          icon={IconMail}
          title="Assinatura de e-mail"
          meta="Vai no fim dos e-mails que você envia pelo Bwipo"
        >
          <div className="d4-sopt">
            <div className="d4-sopt-t">
              <span className="d4-cj-pendlabel">
                <span className="d4-sopt-title" id="d4-esig-l">
                  Incluir assinatura nos meus e-mails
                </span>
                <PendingBadge why={PENDING_EMAIL_SIG} />
              </span>
              <span className="d4-meta">Vale para e-mails novos e respostas</span>
            </div>
            <div className="d4-sopt-c">
              <button
                type="button"
                role="switch"
                className="d4-sw"
                aria-checked={false}
                aria-labelledby="d4-esig-l"
                disabled
                title={`Dado pendente: ${PENDING_EMAIL_SIG}`}
              />
            </div>
          </div>
          <div className="d4-cj-sig">
            <div className="d4-sfld">
              <span className="d4-cj-pendlabel">
                <label htmlFor="d4-esig">Texto da assinatura</label>
                <PendingBadge why={PENDING_EMAIL_SIG} />
              </span>
              <D4Textarea
                id="d4-esig"
                rows={4}
                value=""
                disabled
                title={`Dado pendente: ${PENDING_EMAIL_SIG}`}
                aria-describedby="d4-esig-h"
              />
              <p className="d4-shint" id="d4-esig-h">
                Até 400 caracteres. Uma informação por linha fica mais fácil de ler.
              </p>
            </div>
            <div className="d4-cj-sig-prev" aria-label="Prévia da assinatura">
              <span className="d4-meta">Prévia</span>
              <p className="d4-cj-pending">A assinatura de e-mail ainda não existe no CRM: seus e-mails saem sem ela.</p>
            </div>
          </div>
        </D4SettingsCard>

        <D4SettingsCard
          icon={IconLanguage}
          title="Idioma e fuso"
          meta="Valem só para você, em todos os seus dispositivos"
          actions={<PendingBadge why={PENDING_LOCALE} />}
        >
          <div className="d4-sform">
            <div className="d4-sform-2">
              <PendingSelect id="d4-lang" label="Idioma" why={PENDING_LOCALE} />
              <PendingSelect id="d4-tz" label="Fuso horário" why={PENDING_LOCALE} />
            </div>
            <div className="d4-sform-2">
              <PendingSelect id="d4-datefmt" label="Formato de data e hora" why={PENDING_LOCALE} />
              <PendingSelect id="d4-week" label="Primeiro dia da semana" why={PENDING_LOCALE} />
            </div>
          </div>
        </D4SettingsCard>

        {/* ── O que só o CRM tem, depois dos cartões do protótipo ── */}
        <D4SettingsCard
          icon={IconMessage2}
          title="Mensagens"
          meta="Assinatura nas conversas, encerramento e cor das suas conversas"
        >
          <div className="d4-sform">
            <div className="d4-sfld">
              <label htmlFor="signature">Assinatura nas conversas</label>
              <InputGlass
                id="signature"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder="Ex.: Marcelo · Bwipo"
                aria-describedby="signature-h"
              />
              <p className="d4-shint" id="signature-h">
                Aparece no final das suas mensagens da Inbox. Se ficar vazia, vai o seu nome.
              </p>
            </div>
            <div className="d4-sopt">
              <div className="d4-sopt-t">
                <span className="d4-sopt-title" id="d4-closing-l">
                  Mensagem de finalização de conversa
                </span>
                <span className="d4-meta">
                  Se definida, tem precedência sobre a mensagem de finalização da organização.
                </span>
              </div>
              <div className="d4-sopt-c">
                <button
                  type="button"
                  role="switch"
                  className="d4-sw"
                  aria-checked={closingEnabled}
                  aria-labelledby="d4-closing-l"
                  onClick={() => setClosingEnabled((v) => !v)}
                />
              </div>
            </div>
            {closingEnabled ? (
              <div className="d4-sfld">
                <label htmlFor="closing-message">Sua mensagem de encerramento</label>
                <Textarea
                  id="closing-message"
                  value={closingMessage}
                  onChange={(e) => setClosingMessage(e.target.value)}
                  rows={4}
                  className="resize-y"
                />
              </div>
            ) : null}
            <ChatThemeField profile={profile} queryClient={queryClient} d4 />
          </div>
        </D4SettingsCard>

        <D4SettingsCard
          icon={Sparkles}
          title="Avatar pronto"
          meta="Use um avatar no lugar da foto. A troca vale depois de salvar."
          actions={
            <button
              type="button"
              className="d4-btn"
              aria-expanded={showPresets}
              aria-controls="d4-presets"
              onClick={() => setShowPresets((v) => !v)}
            >
              <span>{showPresets ? "Ocultar avatares" : "Escolher um avatar"}</span>
            </button>
          }
        >
          {showPresets ? (
            <ul className="d4-spresets" id="d4-presets" aria-label="Avatares prontos">
              {PRESET_AVATARS.map((url, i) => (
                <li key={url}>
                  <button
                    type="button"
                    className="d4-spreset"
                    aria-label={`Avatar ${i + 1}`}
                    aria-pressed={avatarUrl === url}
                    onClick={() => setAvatarUrl(url)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </D4SettingsCard>

        {dirty ? (
          <div className="d4-ssavebar" role="region" aria-label="Alterações não salvas">
            <AlertTriangle aria-hidden />
            <span className="d4-ssavebar-t">Alterações não salvas</span>
            <button
              type="button"
              className="d4-btn"
              data-variant="ghost"
              onClick={resetFromProfile}
              disabled={saveMutation.isPending}
            >
              <span>Descartar</span>
            </button>
            <button type="submit" className="d4-btn d4-btn-primary" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
              <span>Salvar</span>
            </button>
          </div>
        ) : null}

        {/* Quem abre Segurança vê a biometria lá; quem não abre continua com ela aqui. */}
        {canOpenSecurity ? null : <BiometricLockField d4 />}
        {cropDialog}
        {leaveDialog}
      </form>
    );
  }

  return (
    <GlassCard variant="overlay" className="min-w-0 p-5 sm:p-8">
      <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
        Dados do seu perfil
      </h2>

      {/* ── Avatar + banner ── */}
      <div className="mt-6 flex min-w-0 items-start gap-5">
        {/*
          Avatar editável: clique no botão de camera dispara o <input type="file">
          escondido. Preview imediato via `avatarUrl` local — persistência
          real só ao clicar em "Salvar" abaixo (evita registro inconsistente).
        */}
        <div className="relative shrink-0">
          <UserAvatar
            size={96}
            name={name}
            imageUrl={avatarUrl}
            className="ring-4 ring-[var(--glass-bg-modal)] shadow-[var(--shadow-sm)]"
          />
          <TooltipHost
            label="Alterar foto"
            side="right"
            className="absolute -bottom-1 -right-1"
          >
            <ButtonGlass
              variant="icon"
              size="icon"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className={cn(
                "size-8 rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-muted)] shadow-md hover:bg-[var(--glass-bg-subtle)] hover:text-[var(--text-primary)]",
                uploading && "cursor-wait opacity-80",
              )}
              aria-label="Alterar foto de perfil"
            >
              {uploading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Camera className="size-3.5" />
              )}
            </ButtonGlass>
          </TooltipHost>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              // Em vez de subir direto, joga pro <AvatarCropDialog>
              // pro operador escolher o enquadramento. O upload
              // efetivo acontece em `onApply` lá embaixo.
              if (f) setPendingFile(f);
              e.target.value = "";
            }}
          />
        </div>

        <div className="min-w-0 flex-1 text-right">
          <p className="truncate font-display text-sm font-bold text-[var(--text-primary)]">
            {name || profile.name}
          </p>
          <p className="text-xs text-[var(--text-muted)]">Português (Brasil)</p>
          <p className="mt-1.5 text-[11px] leading-snug text-[var(--color-ink-muted)]">
            Use a câmera para enviar sua foto ou escolha um avatar pronto abaixo.
          </p>
        </div>
      </div>

      {/*
        Galeria de avatares preset (estilo Kommo). Clicar aplica só no
        preview (`avatarUrl`); persiste ao Salvar — mesma regra do upload.
      */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setShowPresets((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand-primary)]/40 hover:text-[var(--text-primary)]"
        >
          <Sparkles className="size-3.5" />
          {showPresets ? "Ocultar avatares" : "Escolher um avatar"}
        </button>

        {showPresets && (
          <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-8">
            {PRESET_AVATARS.map((url) => {
              const selected = avatarUrl === url;
              return (
                <button
                  key={url}
                  type="button"
                  aria-label="Selecionar avatar"
                  aria-pressed={selected}
                  onClick={() => {
                    setAvatarUrl(url);
                    toast.success("Avatar selecionado — clique em Salvar para aplicar.");
                  }}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-full ring-2 transition-all hover:scale-105",
                    selected
                      ? "ring-[var(--brand-primary)]"
                      : "ring-transparent hover:ring-[var(--glass-border)]",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="size-full object-cover" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Formulário ── */}
      <form
        className="mt-8 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
      >
        <Field id="name" label="Nome" required>
          <InputGlass
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoComplete="name"
          />
        </Field>

        <Field
          id="signature"
          label="Assinatura"
          hint="Aparece no final das suas mensagens. Vazio = usa seu nome."
        >
          <InputGlass
            id="signature"
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            placeholder="Ex.: Marcelo · Bwipo"
          />
        </Field>

        <Field id="phone" label="Telefone">
          <div className="flex h-11 items-center gap-2 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 focus-within:ring-2 focus-within:ring-[var(--color-primary)]/30">
            <span
              className="inline-flex items-center gap-1 rounded-md bg-[var(--glass-bg-subtle)] px-2 py-1 text-xs font-bold text-[var(--text-muted)]"
              aria-hidden
            >
              <span className="text-sm leading-none">🇧🇷</span>
            </span>
            <InputGlass
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(11) 99999-0000"
              autoComplete="tel"
              className="h-full flex-1 border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
            />
          </div>
        </Field>

        <ChatThemeField profile={profile} queryClient={queryClient} />

        {/* ── Toggle de mensagem de finalização ── */}
        <div className="space-y-3 rounded-2xl">
          <label className="flex cursor-pointer items-center gap-3">
            <SwitchGlass
              checked={closingEnabled}
              onChange={setClosingEnabled}
              aria-label="Mensagem de finalização de conversa"
            />
            <span className="text-sm font-medium text-[var(--text-primary)]">
              Mensagem de finalização de conversa
            </span>
          </label>

          {closingEnabled && (
            <>
              <div className="flex items-start gap-2 rounded-xl bg-[var(--color-primary-soft)] px-3 py-2.5 text-[12px] leading-snug text-[var(--color-primary-dark)]">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Se definida, tem precedência sobre a mensagem de finalização
                  configurada na organização.
                </span>
              </div>

              <Field
                id="closing-message"
                label="Sua mensagem de encerramento"
              >
                <Textarea
                  id="closing-message"
                  value={closingMessage}
                  onChange={(e) => setClosingMessage(e.target.value)}
                  placeholder="Sua mensagem de encerramento"
                  rows={4}
                  className="w-full resize-y rounded-xl text-sm placeholder:text-[var(--color-ink-muted)]"
                />
              </Field>
            </>
          )}
        </div>

        <BiometricLockField />

        <ButtonGlass
          type="submit"
          variant="primary"
          disabled={saveMutation.isPending}
          className="mt-4 h-11 w-full text-sm disabled:opacity-60"
        >
          {saveMutation.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Check className="size-4" />
          )}
          Salvar
        </ButtonGlass>
      </form>

      {/*
        Modal de enquadramento — abre automaticamente quando uma
        imagem é selecionada (`pendingFile != null`). O upload real
        só acontece em `onApply`, recebendo o JPEG já recortado.
      */}
      {cropDialog}
    </GlassCard>
  );
}

function Field({
  id,
  label,
  hint,
  required,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor={id}
        className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
      >
        {label}
        {required ? <span className="ml-0.5 text-primary">*</span> : null}
      </Label>
      {children}
      {hint ? <p className="text-[11px] text-[var(--color-ink-muted)]">{hint}</p> : null}
    </div>
  );
}
