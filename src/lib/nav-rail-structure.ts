import { BarChart3, BrainCircuit, Grip, Megaphone, Phone, type LucideIcon } from "lucide-react";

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
 * posição. Item do catálogo sem lugar definido cai no fim do "Mais" — nunca some.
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
  /** Tela sem permissão própria no app: só administradores (decisão do coordenador, 24/12). */
  adminOnly?: boolean;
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
    key: "reports",
    title: "Relatórios",
    href: "/reports",
    icon: BarChart3,
    description: "Vendas, atendimento e custos de mensagens.",
    requiredPermission: "*",
    adminOnly: true,
  },
  {
    key: "calls",
    title: "Ligações",
    href: "/widgets/calls",
    icon: Phone,
    description: "Histórico de ligações.",
    requiredPermission: "nav:widgets",
    requiredWidgetSlug: "calls_history",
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

/**
 * Trilho do protótipo (variação A, decisão do coordenador de 24/12): os sete
 * destinos do dia a dia sempre à vista, com rótulo; o resto vai para "Mais".
 */
export const RAIL_PRIMARY_KEYS: readonly string[] = [
  "dashboard",
  "pipeline",
  "inbox",
  "contacts",
  "activities",
  "team-chat",
  "automations",
];

export interface RailGroupDef {
  id: string;
  title: string;
  icon: LucideIcon;
  keys: readonly string[];
}

/** "Mais": blocos na ordem do protótipo (#dlg-mais). Item sem lugar vai para o fim, nunca some. */
export const RAIL_GROUPS: readonly RailGroupDef[] = [
  {
    id: "more",
    title: "Mais",
    icon: Grip,
    keys: [
      "companies",
      "email",
      "bwipo-keeps",
      "campaigns",
      "reports",
      "calls",
      "ai-agents",
      "demands",
      "distribution",
      "logs",
      "whatsapp-groups",
      "widgets",
    ],
  },
];
const FALLBACK_GROUP_ID = "more";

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
  role?: string | null;
  permissions?: readonly string[];
  activeWidgetSlugs?: readonly string[];
  prefs?: readonly SidebarItemPreference[] | null;
}): RailLink[] {
  return RAIL_EXTRAS.filter((extra) => {
    if (extra.requiredWidgetSlug && !viewer.activeWidgetSlugs?.includes(extra.requiredWidgetSlug)) return false;
    // O backend conhece "campaigns" no menu do papel: se lá estiver desligado, vale.
    if (viewer.prefs?.some((p) => p.key === extra.key && p.enabled === false)) return false;
    if (extra.adminOnly) return Boolean(viewer.isSuperAdmin) || viewer.role === "ADMIN";
    return Boolean(viewer.isSuperAdmin) || grantsNavPermission(viewer.permissions, extra.requiredPermission);
  });
}

const CATALOG_ORDER = SIDEBAR_CATALOG.map((i) => i.key);
const catalogKeys = new Set(CATALOG_ORDER);

/**
 * A pessoa (ou o papel dela) escolheu uma ordem? O backend sempre devolve a
 * lista inteira, então "nunca mexeu" aparece como a ordem de um dos catálogos:
 * o dele (`availableKeys`) ou o daqui.
 */
export function hasOwnSidebarOrder(
  prefs: readonly SidebarItemPreference[] | null | undefined,
  availableKeys?: readonly string[] | null,
): boolean {
  const saved = [...(prefs ?? [])]
    .filter((p) => catalogKeys.has(p.key))
    .sort((a, b) => a.order - b.order)
    .map((p) => p.key);
  const follows = (reference: readonly string[]) => {
    const at = saved.map((k) => reference.indexOf(k)).filter((i) => i >= 0);
    return at.every((v, i) => i === 0 || at[i - 1] < v);
  };
  return !follows(CATALOG_ORDER) && !(availableKeys?.length && follows(availableKeys));
}

/** A lista do menu na ordem em que a barra a mostra para quem nunca mexeu. */
export function sortByRailOrder<T extends { key: string }>(items: readonly T[]): T[] {
  const order = [...RAIL_PRIMARY_KEYS, ...RAIL_GROUPS.flatMap((g) => g.keys)];
  const rank = (key: string) => {
    const at = order.indexOf(key);
    return at < 0 ? order.length : at;
  };
  return [...items].sort((a, b) => rank(a.key) - rank(b.key));
}

/**
 * Ordem dentro de uma zona: a da estrutura, ou a salva quando a pessoa escolheu
 * uma. Os extras não estão na preferência e ficam no lugar da estrutura.
 */
function orderZone(links: RailLink[], keys: readonly string[], ownOrder: boolean): RailLink[] {
  const rank = (l: RailLink) => {
    const at = keys.indexOf(l.key);
    return at < 0 ? keys.length : at;
  };
  const structural = [...links].sort((a, b) => rank(a) - rank(b));
  if (!ownOrder) return structural;
  const queue = links.filter((l) => catalogKeys.has(l.key));
  return structural.map((l) => (catalogKeys.has(l.key) ? queue.shift()! : l));
}

/** Distribui os itens já filtrados (preferência + permissão) pelas zonas da barra. */
export function buildRailStructure(
  items: readonly ResolvedSidebarItem[],
  extras: readonly RailLink[] = [],
  ownOrder = false,
): RailStructure {
  const groupOf = (key: string) =>
    RAIL_GROUPS.find((g) => g.keys.includes(key))?.id ?? FALLBACK_GROUP_ID;
  const all: RailLink[] = [...items, ...extras];
  const secondary = all.filter((l) => !RAIL_PRIMARY_KEYS.includes(l.key));
  return {
    primary: orderZone(all.filter((l) => RAIL_PRIMARY_KEYS.includes(l.key)), RAIL_PRIMARY_KEYS, ownOrder),
    groups: RAIL_GROUPS.map(({ keys, ...group }) => ({
      ...group,
      links: orderZone(secondary.filter((l) => groupOf(l.key) === group.id), keys, ownOrder),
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

export const allRailLinks = ({ primary, groups }: RailStructure): RailLink[] => [
  ...primary,
  ...groups.flatMap((g) => g.links),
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
