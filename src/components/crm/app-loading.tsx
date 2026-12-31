"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { BWIPO_MARK_LOADER_SRC } from "@/components/bwipo/bwipo-logo";
import { D4LoadingSkeleton, type D4LoadingKind } from "@/components/crm/d4/d4-loading-skeleton";
import { D4State } from "@/components/crm/d4/d4-state";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { isUiD4ToggleEnabled } from "@/lib/ui-variant";
import { cn } from "@/lib/utils";

/**
 * Estado de carregamento ÚNICO do app.
 *
 * Arte: marca 3D estática + anel-cometa (trilha + ponta branca/magenta).
 * Só o cometa gira, sempre horário. O loader não imita o layout de destino.
 *
 * Nova interface (D4): no lugar da marca entra o esqueleto da tela, escolhido
 * pela rota. Os dois ficam no DOM e a classe `ui-d4` do `<html>` decide por CSS
 * qual aparece, para o "B" não piscar na recarga (o servidor não sabe a interface).
 *
 * Segurança: nunca fica girando pra sempre. Passado `timeoutMs` sem o
 * conteúdo assumir, troca para um estado de erro explícito com ação de
 * recarregar.
 */

/** Alinhado ao `STUCK_TIMEOUT_MS` usado nos gates de tela do Flow. */
const DEFAULT_TIMEOUT_MS = 12_000;

export type AppLoadingTone = "solid" | "watermark";

export type AppLoadingProps = {
  /** Só para leitores de tela — nada visível ao lado da marca. */
  label?: string;
  /**
   * `inline` (padrão): bloco no fluxo, marca 32px no centro do container.
   * `screen` / `panel`: overlay fixo no viewport. `panel` é alias de `screen`.
   */
  variant?: "screen" | "panel" | "inline";
  /**
   * `watermark`: marca grande e translúcida (inbox/deal). Sem anel
   * colorido — menos enjoo ao trocar de card.
   */
  tone?: AppLoadingTone;
  /**
   * Marca ~44–56px + anel embaixo. `default` e `sm` só mudam o B.
   */
  size?: "default" | "sm";
  /** 0 desliga a rede de segurança (use só onde há outro guard de timeout). */
  timeoutMs?: number;
  /**
   * Estado terminal explícito (query falhou, nada a esperar): mostra a
   * mensagem + ação em vez do anel, sem esperar o timeout.
   */
  error?: string | null;
  /** Ação do estado de erro. Sem isto, recarrega a página. */
  onRetry?: () => void;
  /** Só na nova interface: desenho do esqueleto. Sem isto, a rota decide. */
  skeleton?: D4LoadingKind;
  /** Só na nova interface: a tela ainda não tem cabeçalho; o esqueleto desenha o lugar dele. */
  skeletonHead?: boolean;
  className?: string;
};

export function BrandMark({
  spinning,
  size = "default",
  tone = "solid",
}: {
  spinning: boolean;
  size?: "default" | "sm";
  tone?: AppLoadingTone;
}) {
  const watermark = tone === "watermark";
  const markPx = watermark ? 52 : size === "default" ? 56 : 44;

  return (
    <span
      className={cn(
        "brand-loader inline-flex flex-col items-center",
        watermark && "app-loading-watermark",
      )}
    >
      <img
        src={BWIPO_MARK_LOADER_SRC}
        alt=""
        width={markPx}
        height={markPx}
        draggable={false}
        decoding="async"
        className="brand-loader-mark relative shrink-0"
        style={{
          width: markPx,
          height: markPx,
          maxWidth: markPx,
          maxHeight: markPx,
        }}
      />
      {!watermark ? (
        <span
          aria-hidden
          className={cn(
            "brand-loader-orbit pointer-events-none",
            spinning && "is-spinning",
          )}
        >
          <span className="brand-loader-track" />
          <span className="brand-loader-comet" />
        </span>
      ) : null}
    </span>
  );
}

function Body({
  label,
  message,
  onRetry,
  size = "default",
  tone = "solid",
  skeleton,
  skeletonHead,
}: {
  label: string;
  message: string | null;
  onRetry?: () => void;
  size?: "default" | "sm";
  tone?: AppLoadingTone;
  skeleton?: D4LoadingKind;
  skeletonHead?: boolean;
}) {
  const d4 = useUiD4Active();
  if (message) {
    const retry = onRetry ?? (() => window.location.reload());
    const retryLabel = onRetry ? "Tentar novamente" : "Recarregar";
    if (d4) {
      // O D4State de erro já é o alerta para leitores de tela.
      return (
        <div data-app-loading-state="error">
          <D4State
            kind="error"
            title={message}
            actions={
              <button type="button" className="d4-btn d4-btn-primary" onClick={retry}>
                {retryLabel}
              </button>
            }
          />
        </div>
      );
    }
    return (
      <div
        className="flex flex-col items-center gap-3 text-center"
        role="alert"
        data-app-loading-state="error"
      >
        <BrandMark spinning={false} size={size} />
        <p className="max-w-[260px] text-[13px] font-medium text-muted-foreground">
          {message}
        </p>
        <button
          type="button"
          onClick={retry}
          className="rounded-full bg-primary px-4 py-1.5 text-[12px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {retryLabel}
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn("flex flex-col items-center", isUiD4ToggleEnabled() && "d4-apl-body")}
      role="status"
      aria-live="polite"
      aria-label={label}
      data-app-loading-state="loading"
    >
      <BrandMark spinning size={size} tone={tone} />
      {isUiD4ToggleEnabled() ? <D4LoadingSkeleton kind={skeleton} head={skeletonHead} /> : null}
    </div>
  );
}

export function AppLoading({
  label = "Carregando",
  variant = "inline",
  tone = "solid",
  size,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  error = null,
  onRetry,
  skeleton,
  skeletonHead,
  className,
}: AppLoadingProps) {
  const [timedOut, setTimedOut] = React.useState(false);
  const resolvedSize = size ?? "sm";
  const resolvedTone = error || timedOut ? "solid" : tone;

  React.useEffect(() => {
    if (error || timeoutMs <= 0) return;
    const id = window.setTimeout(() => setTimedOut(true), timeoutMs);
    return () => window.clearTimeout(id);
  }, [error, timeoutMs]);

  const message =
    error ?? (timedOut ? "Não foi possível carregar esta tela." : null);
  const busy = !message;

  const body = (
    <Body
      label={label}
      message={message}
      onRetry={onRetry}
      size={resolvedSize}
      tone={resolvedTone}
      skeleton={skeleton}
      skeletonHead={skeletonHead}
    />
  );

  if (variant === "inline") {
    return (
      <div
        className={cn(
          "flex min-h-[200px] w-full flex-1 flex-col items-center justify-center p-6",
          busy && isUiD4ToggleEnabled() && "d4-apl",
          className,
        )}
        aria-busy={busy}
      >
        {body}
      </div>
    );
  }

  return (
    <ScreenOverlay className={className} busy={busy}>
      {body}
    </ScreenOverlay>
  );
}

const SCREEN_LOADER_ATTR = "data-app-loading-screen";

/**
 * Overlay no `document.body` (fora do `.v2-root { zoom }` e do grid).
 * Se dois overlays existirem, só o primeiro no DOM fica visível.
 */
function ScreenOverlay({
  children,
  className,
  busy,
}: {
  children: React.ReactNode;
  className?: string;
  busy: boolean;
}) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [target, setTarget] = React.useState<HTMLElement | null>(null);
  const [isPrimary, setIsPrimary] = React.useState(true);

  React.useLayoutEffect(() => {
    setTarget(document.body);
  }, []);

  React.useLayoutEffect(() => {
    if (!target) return;
    const el = hostRef.current;
    if (!el) return;

    const sync = () => {
      const nodes = document.querySelectorAll(`[${SCREEN_LOADER_ATTR}]`);
      setIsPrimary(nodes[0] === el);
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(target, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [target]);

  const node = (
    <div
      ref={hostRef}
      data-app-loading-screen=""
      className={cn(
        "fixed inset-0 z-[35] flex items-center justify-center bg-background",
        !isPrimary && "hidden",
        className,
      )}
      aria-busy={busy}
      aria-hidden={!isPrimary}
    >
      {children}
    </div>
  );

  // Só porta depois do mount. Pintar no fluxo no SSR e mover pro
  // `body` no hydrate quebrava o primeiro load (error.tsx; retry
  // remonta só no cliente e funcionava).
  if (!target) return null;
  return createPortal(node, target);
}
