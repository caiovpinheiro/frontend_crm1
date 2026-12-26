"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconBuilding, IconSearch, IconX } from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4";

import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useUserRole } from "@/hooks/use-user-role";
import { filterSettingsNav, type Viewer } from "@/lib/nav-visibility";
import {
  SETTINGS_NAV,
  SETTINGS_PERSONAL,
  type SettingsNavItem,
} from "@/lib/settings-nav";

/** Item do menu D4; `pending` = seção do protótipo que o backend ainda não tem (fica desligada). */
export type SettingsNavItemD4Data = SettingsNavItem & { pending?: string };
export type SettingsNavGroupD4 = { id: string; label: string; items: SettingsNavItemD4Data[] };

/**
 * "Dados da empresa" do protótipo (#/settings/dados-da-empresa): o CRM só edita
 * esses dados no onboarding. Aparece no lugar, desligado (decisão 1 do coordenador).
 */
const COMPANY_DATA_PENDING: SettingsNavItemD4Data = {
  id: "company-data",
  label: "Dados da empresa",
  icon: IconBuilding,
  href: null,
  pending: "Dado pendente: o backend ainda não tem a edição dos dados da empresa fora do onboarding.",
};

/** "Conta" primeiro (perfil, notificações, suporte), depois os grupos do workspace. */
export function buildSettingsNavD4(viewer: Viewer): SettingsNavGroupD4[] {
  const workspace = filterSettingsNav(SETTINGS_NAV, viewer).map((g) => ({
    id: g.id,
    label: g.label,
    items: g.id === "equipe-operacao" ? [COMPANY_DATA_PENDING, ...g.items] : g.items,
  }));
  return [{ id: "conta", label: "Conta", items: SETTINGS_PERSONAL }, ...workspace];
}

export function isSettingsRouteActive(pathname: string, href: string | null): boolean {
  if (!href) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Grupo da seção aberta (para a linha "Configurações › Grupo" do cabeçalho). */
export function settingsGroupLabelFor(pathname: string): string | null {
  const all = [{ label: "Conta", items: SETTINGS_PERSONAL }, ...SETTINGS_NAV];
  for (const g of all) {
    if (g.items.some((it) => isSettingsRouteActive(pathname, it.href))) return g.label;
  }
  return null;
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
export function SettingsNavD4({ variant = "rail" }: { variant?: "rail" | "index" } = {}) {
  const pathname = usePathname() ?? "";
  const { role, isSuperAdmin } = useUserRole();
  const { data: myPerms } = useMyPermissions();
  const viewer: Viewer = useMemo(
    () => ({ role: role ?? undefined, isSuperAdmin, permissions: myPerms?.permissions ?? [] }),
    [role, isSuperAdmin, myPerms?.permissions],
  );
  const groups = useMemo(() => buildSettingsNavD4(viewer), [viewer]);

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

  // Seção aberta à vista no menu (no tablet o menu é uma faixa que rola de lado).
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    navRef.current
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  return (
    <nav
      ref={navRef}
      className="d4-setnav"
      data-d4-variant={variant === "index" ? "index" : undefined}
      aria-label="Seções de configurações"
    >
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
              <SettingsNavItemD4 key={it.id} item={it} active={isSettingsRouteActive(pathname, it.href)} />
            ))}
          </div>
        ))
      )}
    </nav>
  );
}

function SettingsNavItemD4({ item, active }: { item: SettingsNavItemD4Data; active: boolean }) {
  const Icon = item.icon;
  const body = (
    <>
      <span className="d4-setnav-ic" aria-hidden>
        <Icon />
      </span>
      <span className="d4-setnav-t">{item.label}</span>
      {item.eyebrow ? <D4Badge tone="info">{item.eyebrow}</D4Badge> : null}
      {item.pending ? <span className="d4-sr">. {item.pending}</span> : null}
    </>
  );
  if (!item.href) {
    return (
      <span className="d4-setnav-a" aria-disabled="true" title={item.pending}>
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
  return (
    <Link className="d4-setnav-a" href={item.href} aria-current={active ? "page" : undefined}>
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
