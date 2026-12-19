import { BrainCircuit, Grip, Megaphone, Network, Zap, type LucideIcon } from "lucide-react";

import {
  grantsNavPermission,
  SIDEBAR_CATALOG,
  type ResolvedSidebarItem,
  type SidebarItemPreference,
} from "@/lib/sidebar-catalog";

/**
 * Estrutura da barra lateral na nova interface (D4): quem fica à vista com
 * rótulo, quem entra em qual grupo e que item acende em cada rota.
 *
 * Nome, rota, ícone e permissão continuam em `sidebar-catalog.ts`; aqui só há
 * posição. Item do catálogo sem lugar definido cai em "Aplicativos" — nunca some.
 */

/** O mínimo para desenhar um destino da barra. */
export interface RailLink {
  key: string;
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

/**
 * Destinos que já existem no CRM mas não estão no catálogo do menu (a pessoa
 * não os reordena nem oculta em Perfil › Menu lateral).
 */
interface RailExtra extends RailLink {
  /** A mesma permissão que o backend exige na API da tela. */
  requiredPermission: string;
  /** Widget que precisa estar ativo na empresa. */
  requiredWidgetSlug?: string;
}

export const RAIL_EXTRAS: readonly RailExtra[] = [
  {
    key: "campaigns",
    title: "Campanhas",
    href: "/campaigns",
    icon: Megaphone,
    description: "Disparos em massa e segmentos.",
    requiredPermission: "campaign:view",
  },
  {
    key: "ai-agents",
    title: "Agentes de IA",
    href: "/ai-agents-v2",
    icon: BrainCircuit,
    description: "Agentes que atendem e qualificam.",
    requiredPermission: "settings:ai",
    requiredWidgetSlug: "ai_agents",
  },
];

/** Operação diária: sempre à vista, com rótulo. */
export const RAIL_PRIMARY_KEYS: readonly string[] = ["dashboard", "pipeline", "inbox", "contacts", "activities"];

export interface RailGroupDef {
  id: string;
  title: string;
  icon: LucideIcon;
  keys: readonly string[];
}

export const RAIL_GROUPS: readonly RailGroupDef[] = [
  { id: "automation", title: "Automação", icon: Zap, keys: ["automations", "campaigns", "distribution"] },
  { id: "ai", title: "Inteligência Artificial", icon: BrainCircuit, keys: ["ai-agents"] },
  { id: "organization", title: "Organização", icon: Network, keys: ["companies", "demands", "logs"] },
  {
    id: "apps",
    title: "Aplicativos",
    icon: Grip,
    keys: ["team-chat", "email", "bwipo-keeps", "whatsapp-groups", "widgets"],
  },
];
const FALLBACK_GROUP_ID = "apps";

export interface RailGroup extends Omit<RailGroupDef, "keys"> {
  links: RailLink[];
}

export interface RailStructure {
  primary: RailLink[];
  groups: RailGroup[];
}

/** Destinos extras que esta pessoa pode abrir. Sem as permissões carregadas, nenhum. */
export function visibleRailExtras(viewer: {
  isSuperAdmin?: boolean;
  permissions?: readonly string[];
  activeWidgetSlugs?: readonly string[];
  prefs?: readonly SidebarItemPreference[] | null;
}): RailLink[] {
  return RAIL_EXTRAS.filter((extra) => {
    if (extra.requiredWidgetSlug && !viewer.activeWidgetSlugs?.includes(extra.requiredWidgetSlug)) return false;
    // O backend conhece "campaigns" no menu do papel: se lá estiver desligado, vale.
    if (viewer.prefs?.some((p) => p.key === extra.key && p.enabled === false)) return false;
    return Boolean(viewer.isSuperAdmin) || grantsNavPermission(viewer.permissions, extra.requiredPermission);
  });
}

const catalogIndex = new Map(SIDEBAR_CATALOG.map((item, i) => [item.key, i] as const));

/**
 * Ordem dentro de uma zona: a que a pessoa salvou; quem nunca mexeu (mesma
 * ordem relativa do catálogo) recebe a ordem da estrutura. Os extras não estão
 * na preferência e ficam no lugar da estrutura.
 */
function orderZone(links: RailLink[], keys: readonly string[]): RailLink[] {
  const rank = (l: RailLink) => {
    const at = keys.indexOf(l.key);
    return at < 0 ? keys.length : at;
  };
  const structural = [...links].sort((a, b) => rank(a) - rank(b));
  const own = links.filter((l) => catalogIndex.has(l.key));
  const customized = own.some((l, i) => i > 0 && catalogIndex.get(own[i - 1].key)! > catalogIndex.get(l.key)!);
  if (!customized) return structural;
  const queue = [...own];
  return structural.map((l) => (catalogIndex.has(l.key) ? queue.shift()! : l));
}

/** Distribui os itens já filtrados (preferência + permissão) pelas zonas da barra. */
export function buildRailStructure(items: readonly ResolvedSidebarItem[], extras: readonly RailLink[] = []): RailStructure {
  const groupOf = (key: string) =>
    RAIL_GROUPS.find((g) => g.keys.includes(key))?.id ?? FALLBACK_GROUP_ID;
  const all: RailLink[] = [...items, ...extras];
  const secondary = all.filter((l) => !RAIL_PRIMARY_KEYS.includes(l.key));
  return {
    primary: orderZone(all.filter((l) => RAIL_PRIMARY_KEYS.includes(l.key)), RAIL_PRIMARY_KEYS),
    groups: RAIL_GROUPS.map(({ keys, ...group }) => ({
      ...group,
      links: orderZone(secondary.filter((l) => groupOf(l.key) === group.id), keys),
    })).filter((g) => g.links.length > 0),
  };
}

/**
 * Telas que não ficam sob a rota do item a que pertencem: acende o primeiro da
 * lista que a pessoa vê.
 */
const ROUTE_OWNERS: readonly { prefix: string; keys: readonly string[] }[] = [
  { prefix: "/campaigns", keys: ["campaigns", "automations"] },
  { prefix: "/ai-agents-v2", keys: ["ai-agents", "widgets"] },
];

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** O item aceso na rota atual (um só), inclusive em subrotas; vence a rota mais específica. */
export function activeRailKey(pathname: string, links: readonly RailLink[]): string | null {
  for (const owner of ROUTE_OWNERS) {
    if (!under(pathname, owner.prefix)) continue;
    const key = owner.keys.find((k) => links.some((l) => l.key === k));
    if (key) return key;
  }
  let best: RailLink | null = null;
  for (const link of links) {
    if (under(pathname, link.href) && link.href.length > (best?.href.length ?? 0)) best = link;
  }
  return best?.key ?? null;
}
