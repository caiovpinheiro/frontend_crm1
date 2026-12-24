"use client";

import { useSyncExternalStore } from "react";
import { IconAlertTriangle, IconLock, IconWifiOff } from "@tabler/icons-react";

import { D4State, type D4StateHeadingLevel } from "@/components/crm/d4/d4-state";
import { ApiError } from "@/lib/api";
import { signOutToLogin } from "@/lib/sign-out-to-login";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Sem conexão (navegador). No servidor conta como conectado, para não divergir na hidratação. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export type D4ErrorKind = "offline" | "session" | "server";

/** Qual dos três erros genéricos é: sem conexão, sessão expirada (401) ou falha do servidor (500 e o resto). */
export function d4ErrorKind(error: unknown, online: boolean): D4ErrorKind {
  if (!online) return "offline";
  if (error instanceof ApiError && error.status === 401) return "session";
  return "server";
}

/**
 * Estado padrão D4 para os erros genéricos (coordenador, lotes H-K regra 6): D4State de erro com
 * "Tentar de novo". Sessão expirada leva ao login ("Entrar de novo"), porque tentar de novo não resolve.
 */
export function D4ErrorState({
  error,
  onRetry,
  headingLevel = 2,
}: {
  error: unknown;
  onRetry: () => void;
  headingLevel?: D4StateHeadingLevel;
}) {
  const online = useOnline();
  const kind = d4ErrorKind(error, online);
  if (kind === "session") {
    return (
      <D4State
        kind="error"
        icon={IconLock}
        title="Sua sessão expirou"
        text="Entre de novo para continuar de onde parou."
        headingLevel={headingLevel}
        actions={
          <button type="button" className="d4-btn d4-btn-primary" onClick={() => signOutToLogin()}>
            Entrar de novo
          </button>
        }
      />
    );
  }
  const offline = kind === "offline";
  return (
    <D4State
      kind="error"
      icon={offline ? IconWifiOff : IconAlertTriangle}
      title={offline ? "Sem conexão com a internet" : "Algo deu errado"}
      text={offline ? "Confira a conexão e tente de novo." : "Não foi possível carregar esta tela. Tente de novo."}
      headingLevel={headingLevel}
      actions={
        <button type="button" className="d4-btn d4-btn-primary" onClick={onRetry}>
          Tentar de novo
        </button>
      }
    />
  );
}
