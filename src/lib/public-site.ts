import { getTenantBaseDomain, getTenantProtocol } from "@/lib/tenant-url";

/**
 * Site público (marketing) do Bwipo. Só o apex (`{base}` e `www.{base}`) é
 * indexável; subdomínios de tenant (`{slug}.{base}`), DEV, preview e
 * localhost respondem `noindex` / `Disallow: /`.
 */
export function publicSiteOrigin(): string {
  return `${getTenantProtocol()}://${getTenantBaseDomain()}`;
}

/** `host` cru do request (pode vir com porta). */
export function isPublicSiteHost(host: string | null | undefined): boolean {
  const h = (host ?? "").toLowerCase().split(":")[0]?.trim() ?? "";
  if (!h) return false;
  const base = getTenantBaseDomain();
  return h === base || h === `www.${base}`;
}

/** Caminhos públicos e indexáveis do apex. */
export const PUBLIC_SITE_PATHS = ["/", "/politica-de-privacidade"] as const;
