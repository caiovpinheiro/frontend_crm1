"use client";

import type { ReactNode } from "react";

import {
  IconAlertTriangle,
  IconBell as Bell,
  IconBellOff as BellOff,
  IconBrandAndroid,
  IconBrandApple,
  IconCheck as Check,
  IconCircleCheck,
  IconDeviceDesktop,
  IconLoader2 as Loader2,
  IconDeviceMobile as Smartphone,
  IconX as X,
} from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4SettingsCard } from "@/components/crm/d4";
import { GlassCard } from "@/components/crm/glass-card";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { usePushSubscription } from "@/hooks/use-push-subscription";
import { cn } from "@/lib/utils";

/**
 * /settings/notifications — pagina central de preferencias de
 * push notifications.
 *
 * Mostra:
 *  - Estado atual (suportado, permissao, subscrito).
 *  - Botao toggle ativar/desativar.
 *  - Estado do dispositivo (browser, standalone, etc).
 *  - Avisos quando algo nao esta disponivel (browser antigo,
 *    permissao bloqueada, etc).
 */
export default function NotificationsSettingsPage({
  d4Blocks,
}: {
  /** Nova interface: blocos do protótipo, logo depois do aviso de push. */
  d4Blocks?: ReactNode;
} = {}) {
  const {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    error,
    subscribe,
    unsubscribe,
  } = usePushSubscription();

  const isBlocked = permission === "denied";
  const canToggle = isSupported && !isBlocked && !isLoading;

  const handleToggle = async () => {
    if (isSubscribed) {
      await unsubscribe();
    } else {
      await subscribe();
    }
  };

  const d4 = useUiD4Active();
  if (d4) {
    // Nova interface (protótipo d4-s1 Notificações): aviso do push no topo,
    // a chave do dispositivo numa linha de opção e o "Como instalar" em linhas.
    return (
      <div className="d4-snotif">
        {!isSupported ? (
          <div className="d4-callout" data-d4-tone="warning" role="status">
            <IconAlertTriangle aria-hidden />
            <div>
              <p className="d4-callout-title">Navegador sem suporte</p>
              <p className="d4-callout-text">
                Este navegador não tem Web Push. Use Chrome, Edge, Firefox, Brave ou Safari atualizado para receber notificações.
              </p>
            </div>
          </div>
        ) : isBlocked ? (
          <div className="d4-callout" data-d4-tone="warning" role="status">
            <IconAlertTriangle aria-hidden />
            <div>
              <p className="d4-callout-title">Permissão bloqueada</p>
              <p className="d4-callout-text">
                Você ou o sistema bloquearam notificações. Abra as configurações do navegador (cadeado na barra de endereço) e permita notificações para o Bwipo.
              </p>
            </div>
          </div>
        ) : isSubscribed ? (
          <div className="d4-callout" data-d4-tone="success" role="status">
            <IconCircleCheck aria-hidden />
            <div>
              <p className="d4-callout-title">Push ativo neste dispositivo</p>
              <p className="d4-callout-text">
                Você recebe um aviso aqui sempre que um cliente responder, mesmo com o app fechado.
              </p>
            </div>
          </div>
        ) : (
          <div className="d4-callout d4-callout-wrap" data-d4-tone="warning" role="status">
            <Bell aria-hidden />
            <div>
              <p className="d4-callout-title">Push desligado neste dispositivo</p>
              <p className="d4-callout-text">
                Ative para receber novos contatos em tempo real, sem precisar abrir o Bwipo.
              </p>
            </div>
            <div className="d4-callout-actions">
              {/* A mesma ação da chave "Avisar neste dispositivo" abaixo. */}
              <button
                type="button"
                className="d4-btn d4-cj-pushbtn"
                disabled={!canToggle}
                onClick={() => void subscribe()}
              >
                Permitir avisos
              </button>
            </div>
          </div>
        )}
        {error ? (
          <div className="d4-callout" data-d4-tone="danger" role="alert">
            <IconAlertTriangle aria-hidden />
            <div>
              <p className="d4-callout-title">Algo deu errado</p>
              <p className="d4-callout-text">Detalhe técnico: {error}. Tente recarregar a página.</p>
            </div>
          </div>
        ) : null}

        {d4Blocks}

        <D4SettingsCard icon={Bell} title="Notificações push" meta="Valem só para este dispositivo">
          <div className="d4-sopt">
            <div className="d4-sopt-t">
              <span className="d4-sopt-title" id="d4-push-l">
                Avisar neste dispositivo
              </span>
              <span className="d4-meta">
                Um aviso do navegador quando um cliente responder, mesmo com o Bwipo fechado.
              </span>
            </div>
            <div className="d4-sopt-c">
              {isLoading ? <Loader2 className="d4-snotif-spin animate-spin" aria-hidden /> : null}
              <button
                type="button"
                role="switch"
                className="d4-sw"
                aria-checked={isSubscribed}
                aria-labelledby="d4-push-l"
                aria-busy={isLoading || undefined}
                disabled={!canToggle}
                onClick={() => void handleToggle()}
              />
            </div>
          </div>
        </D4SettingsCard>

        <D4SettingsCard
          icon={Smartphone}
          title="Instalar o aplicativo"
          meta="Para receber notificações no celular como um app nativo"
        >
          <ul className="d4-snotif-steps" aria-label="Como instalar">
            <li className="d4-sopt">
              <IconBrandAndroid className="d4-snotif-ic" aria-hidden />
              <div className="d4-sopt-t">
                <span className="d4-sopt-title">Android (Chrome / Edge)</span>
                <span className="d4-meta">
                  Toque em ⋮ → &quot;Instalar app&quot; ou aceite o aviso de instalação que aparece no rodapé.
                </span>
              </div>
            </li>
            <li className="d4-sopt">
              <IconBrandApple className="d4-snotif-ic" aria-hidden />
              <div className="d4-sopt-t">
                <span className="d4-sopt-title">iPhone (Safari)</span>
                <span className="d4-meta">Toque em Compartilhar → &quot;Adicionar à Tela de Início&quot;.</span>
              </div>
            </li>
            <li className="d4-sopt">
              <IconDeviceDesktop className="d4-snotif-ic" aria-hidden />
              <div className="d4-sopt-t">
                <span className="d4-sopt-title">Computador</span>
                <span className="d4-meta">
                  Ícone de instalação (⊕) na barra de endereço, ao lado do cadeado.
                </span>
              </div>
            </li>
          </ul>
        </D4SettingsCard>
      </div>
    );
  }

  return (
    <div className="min-w-0 w-full max-w-full space-y-3 sm:space-y-4">
      <GlassCard variant="overlay" className="min-w-0 overflow-hidden p-3.5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div
            className={cn(
              "flex size-12 shrink-0 items-center justify-center rounded-2xl text-white",
              isSubscribed
                ? "bg-[var(--color-success)] shadow-green-glow"
                : "bg-cyan-500 shadow-[var(--shadow-lavender-glow)]",
            )}
          >
            {isSubscribed ? (
              <Bell className="size-5" strokeWidth={2.4} />
            ) : (
              <BellOff className="size-5" strokeWidth={2.4} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-pretty font-display text-base font-extrabold tracking-tight text-[var(--text-primary)] sm:text-lg">
              Notificações push neste dispositivo
            </h2>
            <p className="mt-1 text-pretty break-words text-sm text-[var(--text-muted)]">
              {isSubscribed
                ? "Você receberá um aviso instantâneo aqui sempre que um cliente responder, mesmo com o app fechado."
                : "Ative para receber novos contatos em tempo real, sem precisar abrir o Bwipo."}
            </p>

            {!isSupported && (
              <Alert
                kind="warn"
                title="Navegador sem suporte"
                description="Este navegador não tem Web Push. Use Chrome, Edge, Firefox, Brave ou Safari atualizado para receber notificações."
              />
            )}

            {isSupported && isBlocked && (
              <Alert
                kind="warn"
                title="Permissão bloqueada"
                description="Você ou o sistema bloquearam notificações. Abra as configurações do navegador (cadeado na barra de endereço) e permita notificações para o Bwipo."
              />
            )}

            {error && (
              <Alert
                kind="error"
                title="Algo deu errado"
                description={`Detalhe técnico: ${error}. Tente recarregar a página.`}
              />
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2 sm:gap-3">
              <ButtonGlass
                type="button"
                onClick={handleToggle}
                disabled={!canToggle}
                variant={isSubscribed ? "glass" : "primary"}
                className="h-11 w-full px-5 text-sm font-bold sm:w-auto"
              >
                {isLoading ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2.4} />
                ) : isSubscribed ? (
                  <BellOff className="size-4" strokeWidth={2.4} />
                ) : (
                  <Bell className="size-4" strokeWidth={2.4} />
                )}
                {isLoading
                  ? "Aguarde…"
                  : isSubscribed
                    ? "Desativar notificações"
                    : "Ativar notificações"}
              </ButtonGlass>

              <StatusChip
                label={isSubscribed ? "Ativo" : "Inativo"}
                ok={isSubscribed}
              />
            </div>
          </div>
        </div>
      </GlassCard>

      <GlassCard variant="overlay" className="min-w-0 overflow-hidden p-3.5 sm:p-6">
        <h2 className="text-pretty font-display text-base font-extrabold tracking-tight text-[var(--text-primary)] sm:text-lg">
          Sobre o aplicativo
        </h2>
        <p className="mt-1 text-pretty break-words text-sm text-[var(--text-muted)]">
          Para receber notificações no celular como um app nativo,
          instale o Bwipo na tela inicial.
        </p>

        <div className="mt-5 flex min-w-0 items-start gap-3 rounded-2xl bg-[var(--glass-bg-subtle)] p-4">
          <Smartphone className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="min-w-0 text-sm text-[var(--text-muted)]">
            <p className="font-bold text-[var(--text-secondary)]">Como instalar</p>
            <ul className="mt-2 min-w-0 space-y-1.5 text-[13px]">
              <li className="min-w-0 text-pretty break-words">
                <span className="font-semibold text-[var(--text-primary)]">
                  Android (Chrome / Edge):
                </span>{" "}
                toque em ⋮ → &quot;Instalar app&quot; ou aceite o banner de
                instalação que aparece no rodapé.
              </li>
              <li className="min-w-0 text-pretty break-words">
                <span className="font-semibold text-[var(--text-primary)]">
                  iPhone (Safari):
                </span>{" "}
                toque em Compartilhar → &quot;Adicionar à Tela de Início&quot;.
              </li>
              <li className="min-w-0 text-pretty break-words">
                <span className="font-semibold text-[var(--text-primary)]">Desktop:</span>{" "}
                ícone de instalação (⊕) na barra de endereço, ao lado do cadeado.
              </li>
            </ul>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}

function Alert({
  kind,
  title,
  description,
}: {
  kind: "warn" | "error" | "info";
  title: string;
  description: string;
}) {
  const styles = {
    warn: {
      bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border-[var(--color-warning)]/30",
      text: "text-[var(--color-warning)]",
      title: "text-[var(--color-warning)]",
    },
    error: {
      bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border-[var(--color-danger)]/30",
      text: "text-[var(--color-danger)]",
      title: "text-[var(--color-danger)]",
    },
    info: {
      bg: "bg-[color-mix(in_srgb,var(--color-info)_10%,transparent)] border-[var(--color-info)]/30",
      text: "text-[var(--color-info)]",
      title: "text-[var(--color-info)]",
    },
  }[kind];

  return (
    <div
      className={cn(
        "mt-4 flex min-w-0 items-start gap-2.5 rounded-xl border p-3",
        styles.bg,
      )}
    >
      <div className="min-w-0">
        <p className={cn("text-[13px] font-bold", styles.title)}>{title}</p>
        <p className={cn("mt-0.5 text-pretty break-words text-[12px] font-medium", styles.text)}>
          {description}
        </p>
      </div>
    </div>
  );
}

function StatusChip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-full px-2.5",
        "text-[11px] font-semibold uppercase tracking-[0.14em]",
        ok
          ? "bg-[var(--color-success)]/10 text-[var(--color-success)]"
          : "bg-[var(--glass-bg-strong)] text-[var(--text-muted)]",
      )}
    >
      {ok ? (
        <Check className="size-3" strokeWidth={3} />
      ) : (
        <X className="size-3" strokeWidth={3} />
      )}
      {label}
    </span>
  );
}
