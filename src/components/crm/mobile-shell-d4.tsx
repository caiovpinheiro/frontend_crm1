"use client";

/**
 * Celular da nova interface (D4): barra do topo (empresa e perfil) e barra de
 * baixo fixa do protótipo — Início, Pipeline, "+" (Criar), Inbox e Mais.
 * Fonte: bwipo-d4-prototipo `site/proto/d4.html` (.mtop, .tabbar, #dlg-criar).
 *
 * Decisão do dono (16/12/2026): na nova interface a barra de baixo é fixa como
 * no protótipo; o Layout Builder segue valendo na interface atual. Os demais
 * módulos ficam no "Mais". A lupa e o sininho do protótipo ficam de fora até
 * existirem a busca global e a central de notificações.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import {
  IconApps,
  IconBriefcase,
  IconHome,
  IconLayoutKanban,
  IconListCheck,
  IconMessageCircle,
  IconPlus,
  IconSettings,
  IconUserPlus,
  IconX,
} from "@tabler/icons-react";

import { AgentStatusPopup, useAgentStatusAutoPrompt } from "@/components/crm/agent-status";
import { useSharedAgentStatus } from "@/components/crm/agent-status-context";
import { D4Avatar } from "@/components/crm/d4";
import { MobileMoreSheet } from "@/components/crm/mobile-more-sheet";
import { OrgSwitcherDialog } from "@/components/crm/org-switcher-dialog";
import { navAlertForHref, useNavMessageAlerts } from "@/components/layout/nav-message-alerts";
import { requestCreate, type CreateIntent } from "@/hooks/use-create-intent";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useOrganization } from "@/hooks/use-organization";
import { useUserRole } from "@/hooks/use-user-role";
import { useSidebarPreferences } from "@/features/sidebar/hooks";
import { inboxPrefetchIntentProps } from "@/lib/inbox-prefetch-intent";
import { isPreviewMode, PREVIEW_USER } from "@/lib/preview-mode";
import { filterVisibleNavItems, toNavItems } from "@/lib/sidebar-catalog";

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

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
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
  const email = session?.user?.email ?? (preview ? (PREVIEW_USER.email ?? null) : null);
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
            <strong>{companyName || "Bwipo"}</strong>
          </span>
        </Link>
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

      <MobileMoreSheet
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        onStatusClick={() => setStatusPopupOpen(true)}
        onSwitchOrgClick={() => setOrgSwitcherOpen(true)}
        agentStatus={agentStatus.status}
        displayName={displayName}
        email={email}
        initials={initialsOf(displayName)}
        accountOnly
      />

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

/** Folha de baixo do protótipo (diálogo no celular): alça, título e fechar. */
function D4Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = `d4-sheet-${title.toLowerCase()}`;
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(".d4-tile-link")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="d4-sheet-wrap">
      <button type="button" className="d4-sheet-backdrop" aria-label="Fechar" tabIndex={-1} onClick={onClose} />
      <div ref={ref} className="d4-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="d4-sheet-head">
          <h2 className="d4-sheet-title" id={titleId}>
            {title}
          </h2>
          <button type="button" className="d4-sheet-close" aria-label="Fechar" onClick={onClose}>
            <IconX aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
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
  const items = filterVisibleNavItems(toNavItems(prefs?.sidebar?.items), {
    role,
    isSuperAdmin,
    permissions: myPerms?.permissions,
  }).filter((item) => !PINNED.includes(item.href));

  return (
    <D4Sheet title="Mais" onClose={onClose}>
      <nav className="d4-tiles" aria-label="Outras seções">
        {items.map((item) => {
          const Icon = item.icon;
          const count = navAlertForHref(item.href, navAlerts).count;
          return (
            <Link
              key={item.key}
              href={item.href}
              prefetch={false}
              className="d4-tile-link"
              aria-current={isOn(pathname, item.href) ? "page" : undefined}
              onClick={onClose}
              {...inboxPrefetchIntentProps(item.href)}
            >
              <span className="d4-tile" aria-hidden="true">
                <Icon />
              </span>
              <span>
                {item.title}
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
        <Link
          href="/settings"
          prefetch={false}
          className="d4-tile-link"
          aria-current={isOn(pathname, "/settings") ? "page" : undefined}
          onClick={onClose}
        >
          <span className="d4-tile" aria-hidden="true">
            <IconSettings />
          </span>
          <span>Configurações</span>
        </Link>
      </nav>
    </D4Sheet>
  );
}
