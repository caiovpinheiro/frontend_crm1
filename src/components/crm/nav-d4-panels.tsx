"use client";

/**
 * Painéis da navegação da nova interface (D4), iguais no computador (painel ao
 * lado da barra) e no celular (folha de baixo): notificações e conta. O "Mais"
 * é só do celular; no computador os destinos ficam nos grupos da barra.
 * Fonte: protótipo d4.html `#dlg-mais`, `#dlg-notificacoes`, `#dlg-perfil`.
 */

import Link from "next/link";
import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  IconApps,
  IconArrowsShuffle,
  IconBuilding,
  IconBulb,
  IconChartBar,
  IconClipboardList,
  IconFolders,
  IconMail,
  IconPhone,
  IconRobot,
  IconSend,
  IconUsersGroup,
  IconBellOff,
  IconChecks,
  IconLogout,
  IconMoon,
  IconRefresh,
  IconSettings,
  IconSparkles,
  IconSun,
  IconUserCircle,
  IconArrowsExchange,
} from "@tabler/icons-react";

import { AGENT_STATUS_META } from "@/components/crm/agent-status";
import { D4Avatar, D4State } from "@/components/crm/d4";
import { D4MenuPopup } from "@/components/crm/d4/d4-menu";
import { openChangelog, useAppUpdates } from "@/components/layout/update-banner";
import type { AgentOnlineStatus } from "@/components/crm/agent-status";
import { inboxPrefetchIntentProps } from "@/lib/inbox-prefetch-intent";

// ─── Mais ──────────────────────────────────────────────────────────────────

export interface NavTile {
  key: string;
  title: string;
  href: string;
  icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  count?: number;
}

/**
 * Glifos do protótipo (kit/data.js e EXTRA_NAV de d4.html) por destino. O
 * catálogo do menu guarda os ícones da interface atual; na D4 vale este mapa e,
 * para destino sem par aqui, o ícone do catálogo.
 */
const PROTO_TILE_ICON: Record<string, NavTile["icon"]> = {
  companies: IconBuilding,
  email: IconMail,
  "bwipo-keeps": IconBulb,
  campaigns: IconSend,
  reports: IconChartBar,
  calls: IconPhone,
  "ai-agents": IconRobot,
  demands: IconFolders,
  distribution: IconArrowsShuffle,
  logs: IconClipboardList,
  "whatsapp-groups": IconUsersGroup,
  widgets: IconApps,
};

const isOn = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Grade de blocos do "Mais" (3 colunas). Configurações fecha a lista, como no protótipo. */
export function NavMoreTiles({
  tiles,
  pathname,
  onNavigate,
}: {
  tiles: readonly NavTile[];
  pathname: string;
  onNavigate: () => void;
}) {
  const all: NavTile[] = [...tiles, { key: "settings", title: "Configurações", href: "/settings", icon: IconSettings }];
  return (
    <nav className="d4-tiles" aria-label="Outras seções">
      {all.map(({ key, title, href, icon, count = 0 }) => {
        const Icon = PROTO_TILE_ICON[key] ?? icon;
        return (
        <Link
          key={key}
          href={href}
          prefetch={false}
          className="d4-tile-link"
          aria-current={isOn(pathname, href) ? "page" : undefined}
          onClick={onNavigate}
          {...inboxPrefetchIntentProps(href)}
        >
          <span className="d4-tile" aria-hidden="true">
            <Icon aria-hidden />
          </span>
          <span>
            {title}
            {count > 0 ? (
              <>
                {" "}
                <span className="d4-count" aria-label={`${count} pendentes`}>
                  {count > 99 ? "99+" : count}
                </span>
              </>
            ) : null}
          </span>
        </Link>
        );
      })}
    </nav>
  );
}

// ─── Notificações ──────────────────────────────────────────────────────────

interface D4Notice {
  id: string;
  icon: ComponentType<{ "aria-hidden"?: boolean }>;
  text: ReactNode;
  meta: string;
  unread: boolean;
  run: () => void;
}

/**
 * Itens do sino. Ainda não há central de notificações no backend (menções, SLA,
 * atribuições): por ora entram os avisos do próprio app — versão nova e
 * novidades da versão (a antiga pílula "Novidades").
 */
export function useD4Notifications() {
  const u = useAppUpdates();
  const [reloadRead, setReloadRead] = useState(false);
  const items: D4Notice[] = [];
  if (u.sessionStatus === "authenticated" && u.needsHardReload) {
    items.push({
      id: "reload",
      icon: IconRefresh,
      text: (
        <>
          <strong>Nova versão</strong>
          {u.staleFromChangelog && u.serverVersion ? ` (v${u.serverVersion})` : ""} disponível. Atualize para usar.
        </>
      ),
      meta: u.reloading ? "Atualizando…" : "Atualizar agora",
      unread: !reloadRead,
      run: u.hardReload,
    });
  }
  const news = u.newReleases.length > 0 && !u.needsHardReload ? u.newReleases : u.currentReleases;
  if (u.sessionStatus === "authenticated" && u.appVersion && news.length > 0) {
    const changes = news.reduce((n, r) => n + Object.values(r.sections).reduce((a, l) => a + l.length, 0), 0);
    items.push({
      id: "news",
      icon: IconSparkles,
      text: (
        <>
          Novidades na versão <strong>{u.appVersion}</strong>
        </>
      ),
      meta: changes === 1 ? "1 mudança" : `${changes} mudanças`,
      unread: u.newsUnread && !u.needsHardReload,
      run: () => {
        u.markSeen();
        openChangelog();
      },
    });
  }
  const unread = items.filter((i) => i.unread).length;
  const markAll = () => {
    u.markSeen();
    setReloadRead(true);
  };
  return { items, unread, markAll };
}

export type D4NotificationsState = ReturnType<typeof useD4Notifications>;

/** Linha de resumo + "Marcar todas como lidas" (cabeçalho do painel). */
export function NavNotificationsHead({
  state,
  titleId,
  close,
}: {
  state: D4NotificationsState;
  titleId: string;
  close?: ReactNode;
}) {
  return (
    <div className="d4-nt-head">
      <div className="d4-nt-hl">
        <h2 className="d4-navpop-title" id={titleId}>
          Notificações
        </h2>
        {state.items.length > 0 ? (
          <p className="d4-nt-sub" aria-live="polite">
            {state.unread === 0 ? "Tudo lido" : state.unread === 1 ? "1 não lida" : `${state.unread} não lidas`}
          </p>
        ) : null}
      </div>
      <button type="button" className="d4-nt-all" disabled={state.unread === 0} onClick={state.markAll}>
        <IconChecks aria-hidden />
        {/* abaixo de 400px o rótulo inteiro não cabe na linha do título; o nome acessível é o mesmo */}
        <span className="d4-nt-all-long">Marcar todas como lidas</span>
        <span className="d4-nt-all-short" aria-hidden="true">
          Marcar todas
        </span>
      </button>
      {close}
    </div>
  );
}

export function NavNotificationsList({ state, onClose }: { state: D4NotificationsState; onClose: () => void }) {
  if (state.items.length === 0) {
    return (
      <div className="d4-nt-empty">
        <D4State kind="empty" icon={IconBellOff} title="Nenhuma notificação" text="Avisos do Bwipo aparecem aqui." headingLevel={3} />
      </div>
    );
  }
  return (
    <ul className="d4-nt-list">
      {state.items.map(({ id, icon: Icon, text, meta, unread, run }) => (
        <li key={id}>
          <button
            type="button"
            className="d4-nt-item"
            data-unread={unread ? "" : undefined}
            onClick={() => {
              onClose();
              run();
            }}
          >
            <span className="d4-tile d4-nt-tile" aria-hidden="true">
              <Icon aria-hidden />
            </span>
            <span className="d4-nt-body">
              <span className="d4-nt-text">{text}</span>
              <span className="d4-nt-meta">{meta}</span>
            </span>
            {unread ? (
              <span className="d4-nt-dot">
                <span className="d4-sr">Não lida</span>
              </span>
            ) : (
              <span aria-hidden="true" />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

// ─── Conta (menu do avatar) ────────────────────────────────────────────────

const PRESENCE = { ONLINE: "online", AWAY: "away", OFFLINE: "offline" } as const;
const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "Super-admin",
  ADMIN: "Administrador",
  MANAGER: "Gestor",
  MEMBER: "Membro",
};

export interface NavAccountProps {
  displayName: string;
  imageUrl?: string | null;
  role?: string | null;
  status: AgentOnlineStatus;
  onStatus: (s: AgentOnlineStatus) => void;
  orgName: string;
  canSwitchOrg: boolean;
  onSwitchOrg: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  /** Linha "Barra lateral" (só no computador). */
  modeRow?: ReactNode;
  onNavigate: (href: string) => void;
  onLogout: () => void;
}

/**
 * Cartão de quem está logado (protótipo `.me-card`). Clicar abre as opções de
 * presença num menu D4 (decisão do coordenador: o status fica editável aqui).
 */
export function NavAccountCard({
  titleId,
  displayName,
  imageUrl,
  role,
  status,
  onStatus,
}: Pick<NavAccountProps, "displayName" | "imageUrl" | "role" | "status" | "onStatus"> & { titleId: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const roleText = role ? (ROLE_LABEL[role] ?? role) : null;
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="d4-me-card"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-labelledby={titleId}
        aria-describedby={`${titleId}-s`}
        onClick={() => setOpen((v) => !v)}
      >
        <D4Avatar name={displayName} imageUrl={imageUrl} size="lg" srLabel={false} presence={PRESENCE[status]} />
        <span className="d4-me-txt">
          <strong id={titleId}>{displayName}</strong>
          <span id={`${titleId}-s`}>
            {roleText ? `${roleText} · ` : ""}
            {AGENT_STATUS_META[status].label}
            <span className="d4-sr">. Alterar status</span>
          </span>
        </span>
      </button>
      {open ? (
        <D4MenuPopup
          anchor={ref}
          label="Status"
          side="bottom"
          align="start"
          items={(Object.keys(AGENT_STATUS_META) as AgentOnlineStatus[]).map((s) => ({
            label: AGENT_STATUS_META[s].label,
            description: AGENT_STATUS_META[s].description,
            iconNode: <span className="d4-me-dot" data-presence={PRESENCE[s]} aria-hidden="true" />,
            checked: s === status,
            radio: true,
            onSelect: () => onStatus(s),
          }))}
          onClose={(refocus) => {
            setOpen(false);
            if (refocus) ref.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}

/** Conta atual, tema, barra lateral, Configurações e Sair (protótipo `#dlg-perfil`). */
export function NavAccountBody({
  orgName,
  canSwitchOrg,
  onSwitchOrg,
  theme,
  onToggleTheme,
  modeRow,
  onNavigate,
  onLogout,
}: Omit<NavAccountProps, "displayName" | "imageUrl" | "role" | "status" | "onStatus">) {
  return (
    <>
      <div className="d4-me-org">
        {/* só para quem pode trocar de conta, como no protótipo (d4-sw.js curLabel) */}
        {canSwitchOrg ? <span className="d4-me-org-k">Conta atual</span> : null}
        <strong>{orgName || "Minha empresa"}</strong>
        <span>Plano e usuários: dado pendente</span>
      </div>
      <div className="d4-me-menu">
        <button type="button" className="d4-me-item" onClick={onToggleTheme}>
          {theme === "light" ? <IconMoon aria-hidden /> : <IconSun aria-hidden />}
          <span>
            <strong>{theme === "light" ? "Usar tema escuro" : "Usar tema claro"}</strong>
            <span>Vale para todas as telas</span>
          </span>
        </button>
        {modeRow}
        <button type="button" className="d4-me-item" onClick={() => onNavigate("/settings")}>
          <IconSettings aria-hidden />
          <span>
            <strong>Configurações</strong>
            <span>Usuários, funis e canais</span>
          </span>
        </button>
        <button type="button" className="d4-me-item" onClick={() => onNavigate("/settings/profile")}>
          <IconUserCircle aria-hidden />
          <span>
            <strong>Meu perfil</strong>
            <span>Foto, nome e senha</span>
          </span>
        </button>
        {canSwitchOrg ? (
          <button type="button" className="d4-me-item" onClick={onSwitchOrg}>
            <IconArrowsExchange aria-hidden />
            <span>
              <strong>Trocar de conta</strong>
              <span>Outra empresa em que você tem acesso</span>
            </span>
          </button>
        ) : null}
        <hr className="d4-me-sep" />
        <button type="button" className="d4-me-item" data-size="short" onClick={onLogout}>
          <IconLogout aria-hidden />
          <span>
            <strong>Sair</strong>
          </span>
        </button>
      </div>
    </>
  );
}
