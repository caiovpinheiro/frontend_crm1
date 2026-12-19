import { useSession } from "next-auth/react";

import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";
import { grantsNavPermission } from "@/lib/sidebar-catalog";
import { isPageMockMode } from "@/lib/page-mock-mode";
import { inboxConversationDeepLink } from "@/features/inbox-v2/hooks/use-inbox-url-sync";

export const SMART_DISTRIBUTION_SLUG = "smart_distribution";
export const DIST_SMART_INSTALLED_KEY = "crm:dist-smart-installed";
export const DIST_PENDING_TOTAL_KEY = "crm:dist-pending-total";

export function readSessionFlag(key: string): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (raw === "1") return true;
    if (raw === "0") return false;
  } catch {
    /* sessionStorage indisponível */
  }
  return null;
}

export function writeSessionFlag(key: string, value: boolean) {
  try {
    window.sessionStorage.setItem(key, value ? "1" : "0");
  } catch {
    /* sessionStorage indisponível */
  }
}

export function readSessionInt(key: string): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (raw == null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export function writeSessionInt(key: string, value: number) {
  try {
    window.sessionStorage.setItem(key, String(value));
  } catch {
    /* sessionStorage indisponível */
  }
}

export function inboxConversationHref(
  number: number | null | undefined,
  fallbackId?: string | null,
  tab?: string | null,
) {
  return inboxConversationDeepLink({ number, id: fallbackId, tab });
}

/**
 * Ambiente onde os dados de exemplo (EduIT ilustrativo) PODEM aparecer:
 * localhost, host de DEV (`crm-dev-*`) ou modo mock/preview explícito. Em
 * PRODUÇÃO retorna sempre false — lá a tela mostra dados reais ou o erro real,
 * nunca consultores fictícios. Nunca casa o host de produção.
 */
export function isDevDemoEnv(): boolean {
  if (isPageMockMode()) return true;
  if (typeof window === "undefined") return false;
  const h = window.location.hostname.toLowerCase();
  return (
    h === "localhost" ||
    h.startsWith("127.") ||
    h.includes("crm-dev") ||
    h.includes("-dev.")
  );
}


/** Regras de acesso à tela (movidas da clássica, sem alteração). */
export function useDistributionAccess() {
  const { data: session, status: sessionStatus } = useSession();
  const { ready: roleReady, isManagerUp } = useUserRole();
  const permsQuery = useMyPermissions();
  const canOpen =
    isManagerUp ||
    grantsNavPermission(permsQuery.data?.permissions, "nav:distribution");
  const accessReady = roleReady && (isManagerUp || permsQuery.isFetched);
  const canFetch = sessionStatus !== "unauthenticated";
  const currentUserId = session?.user?.id ?? null;
  const currentUserImage = session?.user?.image ?? null;
  const role = session?.user?.role;
  const canManage = role === "ADMIN" || role === "MANAGER";
  return { canOpen, accessReady, canFetch, currentUserId, currentUserImage, canManage };
}
