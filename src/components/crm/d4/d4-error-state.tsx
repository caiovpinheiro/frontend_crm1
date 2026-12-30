"use client";

import { useSyncExternalStore } from "react";
import { IconAlertTriangle, IconLock, IconRefresh, IconWifiOff } from "@tabler/icons-react";

import { D4State, type D4StateHeadingLevel } from "@/components/crm/d4/d4-state";
import { errorStatus } from "@/lib/load-error";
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

export type D4ErrorKind = "offline" | "session" | "denied" | "server";

/** Qual dos erros genéricos é: sem conexão, sessão expirada (401), sem acesso (403) ou falha do servidor (500 e o resto). */
export function d4ErrorKind(error: unknown, online: boolean): D4ErrorKind {
  if (!online) return "offline";
  const status = errorStatus(error);
  if (status === 401) return "session";
  if (status === 403) return "denied";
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

/** O que uma lista da D4 recebe quando a consulta falhou e não há nenhum dado para mostrar. */
export type D4LoadFailure = { error: unknown; onRetry: () => void };

/**
 * No lugar do "vazio" quando a consulta falhou sem nenhum dado carregado: "Não foi possível
 * atualizar" + "Tentar de novo" (protótipo d4-s2.js `errCallout`). `onRetry` é a nova busca que a
 * tela já tem. Com lista na tela, não usar: a lista fica.
 */
export function D4LoadError({ error, onRetry, headingLevel = 3 }: D4LoadFailure & { headingLevel?: D4StateHeadingLevel }) {
  const online = useOnline();
  const kind = d4ErrorKind(error, online);
  if (kind === "session") return <D4ErrorState error={error} onRetry={onRetry} headingLevel={headingLevel} />;
  const offline = kind === "offline";
  return (
    <D4State
      kind="error"
      icon={offline ? IconWifiOff : undefined}
      title="Não foi possível atualizar"
      text={offline ? "Você está sem conexão com a internet. Confira e tente de novo." : "Os dados não chegaram agora. Nada foi perdido."}
      headingLevel={headingLevel}
      actions={
        <button type="button" className="d4-btn" onClick={onRetry}>
          <IconRefresh aria-hidden />
          Tentar de novo
        </button>
      }
    />
  );
}
