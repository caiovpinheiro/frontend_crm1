"use client";

/**
 * Celular da nova interface (D4): barra do topo (empresa e perfil) e barra de
 * baixo fixa do protótipo — Início, Pipeline, "+" (Criar), Inbox e Mais.
 * Fonte: bwipo-d4-prototipo `site/proto/d4.html` (.mtop, .tabbar, #dlg-criar).
 *
 * Decisão do dono (16/12/2026): na nova interface a barra de baixo é fixa como
 * no protótipo; o Layout Builder segue valendo na interface atual. Os demais
 * módulos ficam no "Mais". Lote G (24/12): lupa e sino no topo; notificações,
 * perfil e Mais abrem como folhas de baixo, com os mesmos painéis do computador
 * (`nav-d4-panels`). A busca global ainda não existe: a lupa fica desligada.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  IconApps,
  IconBell,
  IconBriefcase,
  IconHome,
  IconLayoutKanban,
  IconListCheck,
  IconMessageCircle,
  IconPlus,
  IconSearch,
  IconUserPlus,
} from "@tabler/icons-react";

import { AgentStatusPopup, useAgentStatusAutoPrompt } from "@/components/crm/agent-status";
import { useSharedAgentStatus } from "@/components/crm/agent-status-context";
import { D4Avatar } from "@/components/crm/d4";
import { D4Sheet } from "@/components/crm/d4/d4-sheet";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import {
  NavAccountBody,
  NavAccountCard,
  NavMoreTiles,
  NavNotificationsHead,
  NavNotificationsList,
  useD4Notifications,
} from "@/components/crm/nav-d4-panels";
import { useThemeV2 } from "@/hooks/use-theme-v2";
import { signOutToLogin } from "@/lib/sign-out-to-login";
import { OrgSwitcherDialog } from "@/components/crm/org-switcher-dialog";
import { navAlertForHref, useNavMessageAlerts } from "@/components/layout/nav-message-alerts";
import { requestCreate, type CreateIntent } from "@/hooks/use-create-intent";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useOrganization } from "@/hooks/use-organization";
import { useUserRole } from "@/hooks/use-user-role";
import { useSidebarPreferences } from "@/features/sidebar/hooks";
import { inboxPrefetchIntentProps } from "@/lib/inbox-prefetch-intent";
import { isPreviewMode, PREVIEW_USER } from "@/lib/preview-mode";
import { filterVisibleNavItems, grantsNavPermission, toNavItems } from "@/lib/sidebar-catalog";
import { RAIL_EXTRAS, sortByRailOrder, visibleRailExtras } from "@/lib/nav-rail-structure";
import { useActiveWidgetSlugs } from "@/features/widgets/hooks";

/** Itens da barra de baixo (o "Mais" lista as demais seções do menu lateral). */
const PINNED = ["/dashboard", "/pipeline", "/inbox"];

const TABS = [
  { href: "/dashboard", label: "Início", icon: IconHome },
  { href: "/pipeline", label: "Pipeline", icon: IconLayoutKanban },
] as const;

const CREATE: ReadonlyArray<{ kind: CreateIntent; path: string; label: string; icon: typeof IconPlus }> = [
  { kind: "negocio", path: "/pipeline", label: "Negócio", icon: IconBriefcase },
  { kind: "contato", path: "/contacts", label: "Contato", icon: IconUserPlus },
  { kind: "tarefa", path: "/activities", label: "Tarefa", icon: IconListCheck },
];

function isOn(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const PRESENCE = { ONLINE: "online", AWAY: "away", OFFLINE: "offline" } as const;

export function MobileShellD4() {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { data: session } = useSession();
  const { data: organization } = useOrganization();
  const agentStatus = useSharedAgentStatus();
  const navAlerts = useNavMessageAlerts();

  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [statusPopupOpen, setStatusPopupOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const notices = useD4Notifications();
  const { theme, toggle: toggleTheme } = useThemeV2();
  const { role, isSuperAdmin } = useUserRole();
  const [orgSwitcherOpen, setOrgSwitcherOpen] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const plusRef = useRef<HTMLButtonElement>(null);
  useAgentStatusAutoPrompt(agentStatus, () => setStatusPopupOpen(true));

  // Conversa aberta no celular (tela cheia): sem barras, como no protótipo.
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setImmersive(root.dataset.mobileChatOpen === "1");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-mobile-chat-open"] });
    return () => observer.disconnect();
  }, []);

  const preview = isPreviewMode();
  const displayName = session?.user?.name?.trim() || (preview ? PREVIEW_USER.name : "") || "Usuário";
  const userImage = (session?.user as { image?: string | null } | undefined)?.image ?? null;
  const companyName = organization?.name?.trim() ?? "";
  const companyLogo = organization?.logoUrl ?? null;
  const inboxCount = navAlertForHref("/inbox", navAlerts).count;
  const inMore = !PINNED.some((href) => isOn(pathname, href));

  const closeCreate = useCallback(() => {
    setCreateOpen(false);
    plusRef.current?.focus();
  }, []);

  const create = (kind: CreateIntent, path: string) => {
    setCreateOpen(false);
    if (pathname === path) requestCreate(kind);
    else router.push(`${path}?criar=${kind}`);
  };

  if (immersive) return null;

  return (
    <>
      <header className="d4-mtop">
        <Link href="/dashboard" className="d4-mtop-org">
          <span className="d4-mtop-logo" aria-hidden="true">
            {companyLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo da org vem de URL externa
              <img src={companyLogo} alt="" />
            ) : (
              (companyName[0] ?? "B").toUpperCase()
            )}
          </span>
          <span className="d4-mtop-name">
            {/* linha do plano escondida até o backend mandar (o cartão do avatar segue com "dado pendente") */}
            <strong>{companyName || "Bwipo"}</strong>
          </span>
        </Link>
        <D4Tip label="Busca global: ainda não disponível na nova interface" side="bottom" hold>
          <button
            type="button"
            className="d4-mtop-btn"
            disabled
            aria-label="Buscar ou ir para"
          >
            <IconSearch aria-hidden="true" />
          </button>
        </D4Tip>
        <button
          type="button"
          className="d4-mtop-btn"
          aria-haspopup="dialog"
          aria-expanded={bellOpen}
          aria-label={notices.unread > 0 ? `Notificações, ${notices.unread} não ${notices.unread === 1 ? "lida" : "lidas"}` : "Notificações"}
          onClick={() => setBellOpen(true)}
        >
          <IconBell aria-hidden="true" />
          {notices.unread > 0 ? (
            <span className="d4-count" aria-hidden="true">
              {notices.unread > 99 ? "99+" : notices.unread}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          className="d4-mtop-me"
          aria-haspopup="dialog"
          aria-expanded={profileOpen}
          onClick={() => setProfileOpen(true)}
        >
          <D4Avatar
            name={displayName}
            size="sm"
            srLabel={false}
            presence={PRESENCE[agentStatus.status]}
          />
          <span className="d4-sr">Perfil de {displayName}</span>
        </button>
      </header>

      <nav className="d4-tabbar" aria-label="Navegação principal">
        {TABS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className="d4-tb-item"
            aria-current={isOn(pathname, href) ? "page" : undefined}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
        <button
          ref={plusRef}
          type="button"
          className="d4-tb-plus"
          aria-label="Criar"
          aria-haspopup="dialog"
          aria-expanded={createOpen}
          onClick={() => setCreateOpen(true)}
        >
          <IconPlus aria-hidden="true" />
        </button>
        <Link
          href="/inbox"
          prefetch={false}
          className="d4-tb-item"
          aria-current={isOn(pathname, "/inbox") ? "page" : undefined}
          {...inboxPrefetchIntentProps("/inbox")}
        >
          <IconMessageCircle aria-hidden="true" />
          <span>
            Inbox
            {inboxCount > 0 ? <span className="d4-sr">, {inboxCount} pendentes</span> : null}
          </span>
          {inboxCount > 0 ? (
            <span className="d4-count" aria-hidden="true">
              {inboxCount > 99 ? "99+" : inboxCount}
            </span>
          ) : null}
        </Link>
        <button
          type="button"
          className="d4-tb-item"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-current={inMore ? "true" : undefined}
          onClick={() => setMoreOpen(true)}
        >
          <IconApps aria-hidden="true" />
          <span>Mais</span>
        </button>
      </nav>

      {createOpen ? <CreateSheet onClose={closeCreate} onPick={create} /> : null}
      {moreOpen ? <MoreSheet pathname={pathname} onClose={() => setMoreOpen(false)} /> : null}

      {bellOpen ? (
        <D4Sheet
          title="Notificações"
          onClose={() => setBellOpen(false)}
          head={({ titleId, close }) => <NavNotificationsHead state={notices} titleId={titleId} close={close} />}
        >
          <NavNotificationsList state={notices} onClose={() => setBellOpen(false)} />
        </D4Sheet>
      ) : null}

      {profileOpen ? (
        <D4Sheet
          title="Perfil"
          onClose={() => setProfileOpen(false)}
          head={({ titleId }) => (
            <NavAccountCard
              titleId={titleId}
              displayName={displayName}
              imageUrl={userImage}
              role={role}
              status={agentStatus.status}
              onStatus={(st) => agentStatus.setStatus(st)}
            />
          )}
        >
          <NavAccountBody
            orgName={companyName}
            canSwitchOrg={!isSuperAdmin}
            onSwitchOrg={() => {
              setProfileOpen(false);
              setOrgSwitcherOpen(true);
            }}
            theme={theme === "light" ? "light" : "dark"}
            onToggleTheme={toggleTheme}
            onNavigate={(href) => {
              setProfileOpen(false);
              router.push(href);
            }}
            onLogout={() => void signOutToLogin()}
          />
        </D4Sheet>
      ) : null}

      <AgentStatusPopup
        open={statusPopupOpen}
        current={agentStatus.status}
        onClose={() => setStatusPopupOpen(false)}
        onSelect={(s) => agentStatus.setStatus(s)}
      />

      <OrgSwitcherDialog open={orgSwitcherOpen} onOpenChange={setOrgSwitcherOpen} />
    </>
  );
}

/** "Criar" (protótipo #dlg-criar): Negócio, Contato e Tarefa. */
function CreateSheet({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (kind: CreateIntent, path: string) => void;
}) {
  return (
    <D4Sheet title="Criar" onClose={onClose}>
      <div className="d4-tiles">
        {CREATE.map(({ kind, path, label, icon: Icon }) => (
          <button key={kind} type="button" className="d4-tile-link" onClick={() => onPick(kind, path)}>
            <span className="d4-tile" aria-hidden="true">
              <Icon />
            </span>
            <span>{label}</span>
          </button>
        ))}
      </div>
    </D4Sheet>
  );
}

/** "Mais" (protótipo #dlg-mais): as seções do menu lateral que não estão na barra, em blocos. */
function MoreSheet({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const { role, isSuperAdmin } = useUserRole();
  const { data: prefs } = useSidebarPreferences();
  const { data: myPerms } = useMyPermissions();
  const navAlerts = useNavMessageAlerts();
  // Mesmos destinos do trilho do computador (catálogo + Campanhas e Agentes de IA), na ordem do protótipo.
  const mayNeedWidgets = Boolean(myPerms) && RAIL_EXTRAS.some((e) => e.requiredWidgetSlug && (isSuperAdmin || grantsNavPermission(myPerms?.permissions, e.requiredPermission)));
  const { data: widgetSlugs } = useActiveWidgetSlugs(mayNeedWidgets, 5 * 60_000);
  const extras = myPerms || isSuperAdmin
    ? visibleRailExtras({ isSuperAdmin, role, permissions: myPerms?.permissions, activeWidgetSlugs: widgetSlugs?.activeSlugs, prefs: prefs?.sidebar?.items })
    : [];
  const items = sortByRailOrder([
    ...filterVisibleNavItems(toNavItems(prefs?.sidebar?.items), {
      role,
      isSuperAdmin,
      permissions: myPerms?.permissions,
    }),
    ...extras,
  ]).filter((item) => !PINNED.includes(item.href));

  return (
    <D4Sheet title="Mais" onClose={onClose}>
      <NavMoreTiles
        pathname={pathname}
        onNavigate={onClose}
        tiles={items.map((item) => ({
          key: item.key,
          title: item.title,
          href: item.href,
          icon: item.icon,
          count: navAlertForHref(item.href, navAlerts).count,
        }))}
      />
    </D4Sheet>
  );
}
