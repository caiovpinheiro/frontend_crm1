"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  IconArrowsShuffle,
  IconBolt,
  IconBuilding,
  IconBuildingCommunity,
  IconCircleX,
  IconClipboardList,
  IconClock,
  IconKey,
  IconLayoutKanban,
  IconPalette,
  IconPlug,
  IconReceipt,
  IconMessageCircle,
  IconSearch,
  IconShieldCheck,
  IconTemplate,
  IconUserCircle,
  IconWebhook,
  IconX,
} from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";

import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";
import { filterSettingsNav, type Viewer } from "@/lib/nav-visibility";
import { UserRole } from "@/lib/prisma-enum-types";
import { d4Scale } from "@/lib/ui-variant";
import {
  SETTINGS_NAV,
  SETTINGS_PERSONAL,
  type SettingsNavItem,
} from "@/lib/settings-nav";

/** Item do menu D4; `pending` = seção do protótipo que o backend ainda não tem (fica desligada). */
export type SettingsNavItemD4Data = SettingsNavItem & { pending?: string };
export type SettingsNavGroupD4 = { id: string; label: string; items: SettingsNavItemD4Data[] };

const GESTAO: UserRole[] = [UserRole.ADMIN, UserRole.MANAGER];
const SO_ADMIN: UserRole[] = [UserRole.ADMIN];

/**
 * Seções do protótipo que o CRM já tem numa rota própria, mas fora do menu de
 * hoje (chegava-se por aba de outra tela). Na D4 entram no menu, com o mesmo
 * acesso da tela de onde vinham. A clássica não muda.
 */
const D4_EXTRA: Record<string, SettingsNavItemD4Data> = {
  appearance: { id: "appearance", label: "Aparência", icon: IconPalette, href: "/settings/appearance" },
  permissions: {
    id: "permissions",
    label: "Permissões",
    icon: IconKey,
    href: "/settings/permissions",
    allowedRoles: SO_ADMIN,
    requiredPermission: "settings:security",
  },
  unidades: {
    id: "unidades",
    label: "Unidades",
    icon: IconBuildingCommunity,
    href: "/settings/unidades",
    requiredPermission: "org_unit:view",
  },
  schedules: {
    id: "schedules",
    label: "Horário de atendimento",
    icon: IconClock,
    href: "/settings/schedules",
    allowedRoles: GESTAO,
    requiredPermission: "settings:team",
  },
  distribution: {
    id: "distribution",
    label: "Distribuição",
    icon: IconArrowsShuffle,
    href: "/widgets/distribution",
    allowedRoles: GESTAO,
    requiredPermission: "nav:distribution",
  },
  /** Protótipo: "Respostas rápidas" e "Templates do WhatsApp" no lugar do hub "Modelos de mensagem" (mesmo acesso). */
  "quick-replies": { id: "quick-replies", label: "Respostas rápidas", icon: IconBolt, href: "/settings/quick-replies", allowedRoles: GESTAO },
  "whatsapp-templates": {
    id: "whatsapp-templates",
    label: "Templates do WhatsApp",
    icon: IconTemplate,
    href: "/settings/whatsapp-templates",
    allowedRoles: GESTAO,
  },
  pipeline: { id: "pipeline", label: "Funis e etapas", icon: IconLayoutKanban, href: "/settings/pipeline", allowedRoles: GESTAO },
  /** Protótipo #/settings/motivos-de-perda: tela própria em Vendas, com a mesma guarda de Funis e etapas. */
  "loss-reasons": { id: "loss-reasons", label: "Motivos de perda", icon: IconCircleX, href: "/settings/loss-reasons", allowedRoles: GESTAO },
  integrations: { id: "integrations", label: "Integrações", icon: IconPlug, href: "/widgets", requiredPermission: "nav:widgets" },
  api: {
    id: "api",
    label: "API e webhooks",
    icon: IconWebhook,
    href: "/settings/api-tokens",
    allowedRoles: SO_ADMIN,
    requiredPermission: "settings:security",
  },
  logs: {
    id: "logs",
    label: "Logs de auditoria",
    icon: IconClipboardList,
    href: "/logs",
    allowedRoles: GESTAO,
    requiredPermission: "nav:logs",
  },
  /** "Dados da empresa": o CRM só edita esses dados no onboarding (decisão 1 do coordenador). */
  "company-data": {
    id: "company-data",
    label: "Dados da empresa",
    icon: IconBuilding,
    href: null,
    pending: "os dados da empresa ainda não podem ser alterados depois do cadastro.",
  },
  billing: {
    id: "billing",
    label: "Faturamento",
    icon: IconReceipt,
    href: null,
    pending: "o Bwipo ainda não mostra plano, cobrança nem faturas.",
  },
};

/** Itens do CRM que a D4 troca por seções do protótipo (não caem no último grupo). */
const D4_REPLACED = new Set(["message-models"]);

/** Nomes do protótipo para itens que são a mesma coisa no CRM. */
const D4_LABEL: Record<string, string> = { profile: "Perfil", team: "Usuários e equipes" };

/** Ícones do protótipo (d4-s1.js `SET_IC`) onde o do CRM difere. */
const D4_ICON: Record<string, SettingsNavItem["icon"]> = {
  profile: IconUserCircle,
  security: IconShieldCheck,
  channels: IconMessageCircle,
};

/**
 * Grupos e ordem do protótipo (kit/data.js `settingsNav`). Itens que só o CRM
 * tem entram no grupo mais próximo; item novo do CRM que não esteja aqui cai no
 * último grupo, para nada sumir.
 */
const D4_GROUPS: { id: string; label: string; ids: string[] }[] = [
  { id: "conta", label: "Conta", ids: ["profile", "notifications", "appearance", "security", "help"] },
  { id: "organizacao", label: "Organização", ids: ["company-data", "team", "permissions", "unidades", "billing", "mobile-layout"] },
  {
    id: "atendimento",
    label: "Atendimento",
    ids: [
      "channels",
      "quick-replies",
      "whatsapp-templates",
      "schedules",
      "distribution",
      "coverage",
      "conversations",
      "inbox-alerts",
      "tabulations",
      "email-accounts",
      "proactive-sends",
    ],
  },
  { id: "vendas", label: "Vendas", ids: ["pipeline", "custom-fields", "tags", "products", "loss-reasons"] },
  { id: "plataforma", label: "Plataforma", ids: ["mcp", "integrations", "api", "logs"] },
];

function allCrmItems(): SettingsNavItemD4Data[] {
  return [...SETTINGS_PERSONAL, ...SETTINGS_NAV.flatMap((g) => g.items)];
}

/** Menu D4 completo, sem filtro de acesso (para o cabeçalho achar o grupo da seção). */
function d4Groups(): SettingsNavGroupD4[] {
  const byId = new Map<string, SettingsNavItemD4Data>();
  for (const it of allCrmItems())
    if (!D4_REPLACED.has(it.id)) byId.set(it.id, { ...it, label: D4_LABEL[it.id] ?? it.label, icon: D4_ICON[it.id] ?? it.icon });
  for (const [id, it] of Object.entries(D4_EXTRA)) if (!byId.has(id)) byId.set(id, it);
  const placed = new Set(D4_GROUPS.flatMap((g) => g.ids));
  const rest = [...byId.values()].filter((it) => !placed.has(it.id));
  return D4_GROUPS.map((g, i) => ({
    id: g.id,
    label: g.label,
    items: [
      ...g.ids.map((id) => byId.get(id)).filter((it): it is SettingsNavItemD4Data => Boolean(it)),
      ...(i === D4_GROUPS.length - 1 ? rest : []),
    ],
  }));
}

/**
 * Quem vê "Segurança" no menu (a mesma guarda de hoje, sem regra nova). Usado
 * para mostrar a biometria no Perfil só a quem não abre Segurança.
 */
export function useCanOpenSecurityD4(): boolean {
  const { role, isSuperAdmin } = useUserRole();
  const { data: myPerms } = useMyPermissions();
  return useMemo(
    () =>
      buildSettingsNavD4({ role: role ?? undefined, isSuperAdmin, permissions: myPerms?.permissions ?? [] }).some((g) =>
        g.items.some((it) => it.id === "security"),
      ),
    [role, isSuperAdmin, myPerms?.permissions],
  );
}

/** Menu D4 com o filtro por papel e permissão de hoje. */
export function buildSettingsNavD4(viewer: Viewer): SettingsNavGroupD4[] {
  return filterSettingsNav(
    d4Groups().map((g) => ({ ...g, icon: IconBuilding })),
    viewer,
  ).map(({ id, label, items }) => ({ id, label, items }));
}

export function isSettingsRouteActive(pathname: string, href: string | null): boolean {
  if (!href || href.includes("#")) return false;
  const path = href.split("?")[0];
  // O editor de Flow é subtela de Templates do WhatsApp (abre pela lista de Flows).
  if (path === "/settings/whatsapp-templates" && pathname.startsWith("/settings/message-models/flows/")) return true;
  // Catálogos e Cotas são subtelas de Produtos (abrem pelo ⋯ do cartão).
  if (path === "/settings/products" && /^\/settings\/(catalogs|cotas)(\/|$)/.test(pathname)) return true;
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Item aceso no menu. Item com âncora (ex.: "Alertas do inbox", um cartão de Notificações)
 * acende quando caminho e âncora batem, e aí a tela que o contém não acende junto.
 */
export function activeSettingsItemId(groups: SettingsNavGroupD4[], pathname: string, hash: string): string | null {
  const items = groups.flatMap((g) => g.items);
  const byHash = hash.length > 1 ? items.find((it) => it.href === `${pathname}${hash}`) : undefined;
  return (byHash ?? items.find((it) => isSettingsRouteActive(pathname, it.href)))?.id ?? null;
}

/** Âncora do endereço. O Next troca a âncora sem avisar (`hashchange` só vem do navegador), então o clique no menu também conta. */
function useLocationHash(pathname: string): [string, (href: string) => void] {
  const [hash, setHash] = useState("");
  useEffect(() => {
    const read = () => setHash(window.location.hash);
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("hashchange", read);
      window.removeEventListener("popstate", read);
    };
  }, [pathname]);
  const follow = useCallback((href: string) => setHash(href.includes("#") ? href.slice(href.indexOf("#")) : ""), []);
  return [hash, follow];
}

/** Grupo e nome da seção aberta (linha "Org · Grupo › Seção" do cabeçalho). */
export function settingsSectionFor(pathname: string): { group: string; label: string } | null {
  for (const g of d4Groups()) {
    const it = g.items.find((x) => isSettingsRouteActive(pathname, x.href));
    if (it) return { group: g.label, label: it.label };
  }
  return null;
}

/** Grupo da seção aberta. */
export function settingsGroupLabelFor(pathname: string): string | null {
  return settingsSectionFor(pathname)?.group ?? null;
}

function normalize(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Menu de Configurações na nova interface (D4). Protótipo `settingsPage`
 * (d4-b.js, `.b-setnav`): sempre visível no computador, em grupos, cada item
 * com o ícone num quadrado e o item aberto no realce da NavRail.
 *
 * Do menu atual ficam a busca e o filtro por papel e permissão. A ordem é a
 * dos grupos (sem reordenar arrastando), decisão do dono em 17/12/2026.
 */
export function SettingsNavD4({ variant = "rail" }: { variant?: "rail" | "index" | "pills" } = {}) {
  const pathname = usePathname() ?? "";
  const { role, isSuperAdmin } = useUserRole();
  const { data: myPerms } = useMyPermissions();
  const viewer: Viewer = useMemo(
    () => ({ role: role ?? undefined, isSuperAdmin, permissions: myPerms?.permissions ?? [] }),
    [role, isSuperAdmin, myPerms?.permissions],
  );
  const groups = useMemo(() => buildSettingsNavD4(viewer), [viewer]);
  const [hash, followHash] = useLocationHash(pathname);
  const activeId = activeSettingsItemId(groups, pathname, hash);

  const [search, setSearch] = useState("");
  const q = normalize(search.trim());
  const shown = useMemo(() => {
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter((it) =>
          [it.label, it.description, it.eyebrow, g.label].some((p) => p && normalize(p).includes(q)),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, q]);

  // A seção aberta é rolada para a vista: de lado na faixa de pílulas (celular e
  // tablet); no menu em coluna, só quando o item aceso está fora da parte visível.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const cur = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!cur) return;
    const a = nav.getBoundingClientRect();
    const b = cur.getBoundingClientRect();
    if (getComputedStyle(nav).flexDirection === "row") {
      nav.scrollLeft += (b.left - a.left - (a.width - b.width) / 2) / d4Scale();
    } else if (b.top < a.top || b.bottom > a.bottom) {
      nav.scrollTop += (b.top - a.top - (a.height - b.height) / 2) / d4Scale();
    }
  }, [pathname, groups, activeId]);

  return (
    <nav
      ref={navRef}
      className="d4-setnav"
      data-d4-variant={variant === "rail" ? undefined : variant}
      aria-label="Seções de configurações"
    >
      {variant === "pills" ? null : (
      <label className="d4-search d4-setnav-search">
        <IconSearch aria-hidden />
        <span className="d4-sr">Buscar em configurações</span>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar configuração"
          autoComplete="off"
        />
        {search ? (
          <button
            type="button"
            className="d4-search-clear"
            aria-label="Limpar busca"
            onClick={() => setSearch("")}
          >
            <IconX aria-hidden />
          </button>
        ) : null}
      </label>
      )}
      {shown.length === 0 ? (
        <p className="d4-setnav-none" role="status">
          Nenhuma configuração encontrada.
        </p>
      ) : (
        shown.map((g) => (
          <div key={g.id} className="d4-setnav-g" role="group" aria-labelledby={`d4-setnav-${g.id}`}>
            <h2 className="d4-setnav-h" id={`d4-setnav-${g.id}`}>
              {g.label}
            </h2>
            {g.items.map((it) => (
              <SettingsNavItemD4 key={it.id} item={it} active={it.id === activeId} onFollow={followHash} />
            ))}
          </div>
        ))
      )}
    </nav>
  );
}

function SettingsNavItemD4({
  item,
  active,
  onFollow,
}: {
  item: SettingsNavItemD4Data;
  active: boolean;
  onFollow: (href: string) => void;
}) {
  const Icon = item.icon;
  const body = (
    <>
      <span className="d4-setnav-ic" aria-hidden>
        <Icon />
      </span>
      <span className="d4-setnav-t">{item.label}</span>
      {item.eyebrow ? <D4Badge tone="info">{item.eyebrow}</D4Badge> : null}
      {item.pending ? (
        <>
          <D4PendingBadge
            className="d4-cj-navpend"
            title={`Dado pendente: ${item.pending}`}
            text={
              <>
                <span className="d4-cj-navpend-l">Dado pendente</span>
                <span className="d4-cj-navpend-s">Pendente</span>
              </>
            }
          />
          <span className="d4-sr">: {item.pending}</span>
        </>
      ) : null}
    </>
  );
  if (!item.href) {
    return (
      <span className="d4-setnav-a" aria-disabled="true" title={`Dado pendente: ${item.pending}`}>
        {body}
      </span>
    );
  }
  if (item.href.startsWith("http") || item.href.startsWith("mailto:")) {
    return (
      <a className="d4-setnav-a" href={item.href} target="_blank" rel="noreferrer">
        {body}
      </a>
    );
  }
  const href = item.href;
  return (
    <Link
      className="d4-setnav-a"
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={(e) => {
        // Abrir em outra aba não muda esta página.
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey) onFollow(href);
      }}
    >
      {body}
    </Link>
  );
}

/**
 * Índice de Configurações no celular (nova interface): título "Configurações",
 * a linha da organização e o menu D4 em lista, com a busca. Cada item abre a
 * seção; a seção volta para cá pelo "Voltar".
 */
export function SettingsIndexD4() {
  return (
    <div className="d4-setidx">
      <header className="d4-setidx-head">
        <h1 className="d4-setidx-title">Configurações</h1>
        <p className="d4-meta">Escolha uma seção</p>
      </header>
      <SettingsNavD4 variant="index" />
    </div>
  );
}
