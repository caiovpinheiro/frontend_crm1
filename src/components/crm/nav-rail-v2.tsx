"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  ArrowLeftRight,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  CircleUser,
  Copy,
  House,
  Image as ImageIcon,
  LogOut,
  Moon,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { signOutToLogin } from "@/lib/sign-out-to-login";
import { toast } from "sonner";

import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DockButton, DockProvider } from "@/components/crm/floating-dock";
import { UserAvatar } from "@/components/crm/user-avatar";
import { OrgSwitcherDialog } from "@/components/crm/org-switcher-dialog";
import { watchOrgSwitchInOtherTabs } from "@/lib/org-switch";
import { AgentStatusDot } from "@/components/crm/agent-status-dot";
import {
  AGENT_STATUS_META,
  AgentStatusPopup,
  useAgentStatusAutoPrompt,
} from "@/components/crm/agent-status";
import { useSharedAgentStatus } from "@/components/crm/agent-status-context";
import { useThemeV2 } from "@/hooks/use-theme-v2";
import { useUserRole } from "@/hooks/use-user-role";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { useIsMobile, useMediaQuery } from "@/hooks/use-media-query";
import { useOverdueTaskCount } from "@/features/directory-v2/hooks";
import { useNavInboxCount } from "@/features/inbox-v2/hooks/use-nav-inbox-count";
import { useSettingsDrawer } from "@/features/settings/settings-drawer-context";
import { cn } from "@/lib/utils";
import { isPreviewMode, PREVIEW_USER } from "@/lib/preview-mode";
import {
  filterVisibleNavItems,
  grantsNavPermission,
  toNavItems,
  type SidebarItemPreference,
} from "@/lib/sidebar-catalog";
import { inboxPrefetchIntentProps } from "@/lib/inbox-prefetch-intent";
import { useSidebarPreferences } from "@/features/sidebar/hooks";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import {
  readCachedOrgBrand,
  useOrganization,
  useRemoveOrganizationLogo,
  useUpdateOrganizationLogo,
  type OrgBrandCache,
} from "@/hooks/use-organization";
import { SoftphoneNavIcon } from "@/features/softphone/components/softphone-nav-icon";
import { NavUnreadBadge } from "@/components/crm/nav-unread-badge";
import { D4Avatar } from "@/components/crm/d4";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4NavPop } from "@/components/crm/d4/d4-nav-pop";
import { NavAccountBody, NavAccountCard } from "@/components/crm/nav-d4-panels";
import { NavRailBellD4 } from "@/components/crm/nav-rail-bell-d4";
import { NavRailD4Button, NavRailD4Item } from "@/components/crm/nav-rail-d4-item";
import { NavRailD4List } from "@/components/crm/nav-rail-d4-list";
import { railMenuKeys } from "@/components/crm/nav-rail-menu-keys";
import { NavRailModeMenu } from "@/components/crm/nav-rail-mode-menu";
import { useActiveWidgetSlugs } from "@/features/widgets/hooks";
import { useNavRailMode } from "@/hooks/use-nav-rail-mode";
import {
  activeRailKey,
  allRailLinks,
  buildRailStructure,
  hasOwnSidebarOrder,
  RAIL_EXTRAS,
  visibleRailExtras,
} from "@/lib/nav-rail-structure";
import {
  navAlertForKey,
  useNavMessageAlerts,
} from "@/components/layout/nav-message-alerts";

/**
 * Cache local da preferencia da sidebar. O react-query perde o cache a cada
 * F5, entao sem isso a nav pisca: renderiza a ordem padrao do catalogo e so
 * troca para a ordem do usuario quando o GET volta (latencia de rede visivel).
 * Guardamos a ultima preferencia conhecida no localStorage e aplicamos
 * assim que o componente monta (sincrono), antes da resposta da API.
 */
const SIDEBAR_PREFS_CACHE = "crm:sidebar-prefs-items";
/** Ordem padrão do backend: diz se a lista salva foi mexida (só na D4). */
const SIDEBAR_KEYS_CACHE = "crm:sidebar-available-keys";
const D4_PRESENCE = { ONLINE: "online", AWAY: "away", OFFLINE: "offline" } as const;

/** Menus Conta/Perfil — branco sólido (não glass cinza do `bg-popover`). */
const ACCOUNT_MENU_CONTENT =
  "z-(--z-popover) w-60 rounded-xl border border-black/5 bg-[var(--color-bg-card)] p-1 text-[var(--color-popover-foreground)] shadow-[0_8px_32px_rgba(0,0,0,0.10)] dark:border-white/10";
const ACCOUNT_MENU_ITEM =
  "gap-2 px-2 py-1.5 text-[13px] text-[var(--color-popover-foreground)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] focus:bg-[var(--color-primary-soft)] focus:text-[var(--brand-primary)]";

function readCachedList<T>(key: string): T[] | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * NavRail dedicado ao segmento REAL `/*`.
 * O avatar redireciona diretamente para /settings/profile.
 *
 * Os itens operacionais sao montados a partir do catalogo
 * (`@/lib/sidebar-catalog`) mesclado com a preferencia pessoal do usuario
 * (GET /api/profile/preferences). Antes da preferencia carregar, renderiza
 * a ordem padrao do catalogo (mesmo resultado no SSR e no 1o render client,
 * evitando hydration mismatch).
 */

/**
 * Decide quais hrefs do conjunto devem ficar HIGHLIGHTED dado um
 * pathname. Match básico é `pathname === href || pathname.startsWith(href + "/")`,
 * mas quando dois itens casam (ex.: `/widgets` E `/widgets/calls` ambos
 * casam pra `/widgets/calls`), só o MAIS ESPECÍFICO (href mais longo)
 * fica ativo — evita "dois ícones acesos" visualmente confusos.
 *
 * Implementação: pra cada href candidato, ele só vence se NENHUM outro
 * candidato tiver href estritamente mais longo que também seja prefixo
 * válido (`pathname` casa com os dois, mas o mais específico ganha).
 */
function computeActiveHrefs(pathname: string, hrefs: readonly string[]): Set<string> {
  const candidates = hrefs.filter(
    (h) => pathname === h || pathname.startsWith(`${h}/`),
  );
  const winners = candidates.filter(
    (h) =>
      !candidates.some(
        (other) =>
          other !== h &&
          other.length > h.length &&
          // O candidato mais longo precisa estender o mais curto (ex.:
          // `/widgets/calls` estende `/widgets`). Sem essa checagem, dois
          // hrefs irmãos não-aninhados poderiam se "cancelar".
          other.startsWith(h.endsWith("/") ? h : `${h}/`),
      ),
  );
  return new Set(winners);
}

export function NavRailV2({ className }: { className?: string }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { theme, toggle } = useThemeV2();
  const { data: session } = useSession();
  const { role, isSuperAdmin, isManagerUp } = useUserRole();
  const { data: prefs } = useSidebarPreferences();
  const { data: myPerms } = useMyPermissions();
  const navAlerts = useNavMessageAlerts();
  // Nova interface (D4): recolhida, cada item mostra o rótulo sob o ícone e o
  // contador na pílula (protótipo d4.html .rail-item, variação "a").
  const d4 = useUiD4Active();
  const { data: organization } = useOrganization();
  const {
    onGearEnter,
    onGearLeave,
  } = useSettingsDrawer();
  /** Só em /settings a engrenagem controla a gaveta do menu (hover). */
  const onSettingsRoute = pathname.startsWith("/settings");
  const settingsHoverProps = onSettingsRoute
    ? { onMouseEnter: onGearEnter, onMouseLeave: onGearLeave }
    : undefined;

  // Identidade da empresa (avatar do topo). A logo NÃO usa o B da Bwipo
  // como placeholder — no F5 isso era o fantasma. Slot vazio 48px até o
  // cache (localStorage) ou o GET; cache aplicado no layout effect para
  // pintar antes do frame.
  const orgId =
    organization?.id ??
    (session?.user as { organizationId?: string | null } | undefined)
      ?.organizationId ??
    "";
  const [cachedBrand, setCachedBrand] = useState<OrgBrandCache | null>(null);
  useLayoutEffect(() => {
    setCachedBrand(readCachedOrgBrand(orgId || undefined));
  }, [orgId]);
  const companyName = organization?.name?.trim() ?? cachedBrand?.name ?? "";
  const companyLogo = organization
    ? organization.logoUrl
    : (cachedBrand?.logoUrl ?? null);
  const accountId = orgId;
  async function copyAccountId() {
    if (!accountId) return;
    try {
      await navigator.clipboard.writeText(accountId);
      toast.success("ID da conta copiado");
    } catch {
      toast.error("Não foi possível copiar o ID");
    }
  }

  // Ícone da empresa: upload/remoção da logo da org. Só ADMIN/MANAGER
  // veem os itens no popover; o backend também valida (requireManager).
  const logoInputRef = useRef<HTMLInputElement>(null);
  const updateLogo = useUpdateOrganizationLogo();
  const removeLogo = useRemoveOrganizationLogo();
  function onPickLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite re-selecionar o mesmo arquivo
    if (!file) return;
    updateLogo.mutate(file, {
      onSuccess: () => toast.success("Ícone da empresa atualizado"),
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : "Erro ao enviar o ícone"),
    });
  }
  function onRemoveLogo() {
    removeLogo.mutate(undefined, {
      onSuccess: () => toast.success("Ícone da empresa removido"),
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : "Erro ao remover o ícone"),
    });
  }

  // Trocar de organização: seletor + aviso entre abas (o NavRailV2 vive uma
  // vez no layout `(app)`, inclusive no mobile, onde só fica oculto).
  const [orgSwitcherOpen, setOrgSwitcherOpen] = useState(false);
  const sessionOrgId =
    (session?.user as { organizationId?: string | null } | undefined)?.organizationId ?? null;
  const sessionOrgIdRef = useRef<string | null>(sessionOrgId);
  useEffect(() => {
    sessionOrgIdRef.current = sessionOrgId;
  }, [sessionOrgId]);
  useEffect(() => watchOrgSwitchInOtherTabs(() => sessionOrgIdRef.current), []);

  const agentStatus = useSharedAgentStatus();
  const [statusPopupOpen, setStatusPopupOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  useAgentStatusAutoPrompt(agentStatus, () => setStatusPopupOpen(true));
  const statusMeta = AGENT_STATUS_META[agentStatus.status];
  const StatusIcon = statusMeta.icon;

  // Cache lido uma unica vez (lazy). So e USADO apos o mount, entao o 1o
  // render (SSR e client) continua usando a ordem padrao do catalogo —
  // preservando a hidratacao sem mismatch.
  const [cachedItems] = useState(() => readCachedList<SidebarItemPreference>(SIDEBAR_PREFS_CACHE));
  const [cachedKeys] = useState(() => readCachedList<string>(SIDEBAR_KEYS_CACHE));

  // Iniciais resolvidas apenas no client para evitar hydration mismatch —
  // isPreviewMode() depende de NEXT_PUBLIC_PREVIEW_MODE que pode diferir entre SSR e client.
  // Prioridade: usuário autenticado (NextAuth) > usuário de preview > genérico.
  const [displayName, setDisplayName] = useState("Usuário");
  const [email, setEmail] = useState<string | null>(null);
  // `mounted` evita hydration mismatch do DropdownMenu (Radix). Quando este
  // componente é instanciado em uma Server Page e passado como prop JSX,
  // os IDs gerados por `useId()` do Radix divergem entre SSR e client porque
  // a posição na árvore difere. Renderizamos um botão estático no SSR e
  // trocamos pelo DropdownMenu real só após mount — comportamento idêntico
  // do ponto de vista do usuário (o dropdown só abre via clique, que naturalmente
  // ocorre depois do mount).
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Expand/collapse: quando expandido, o rail cresce (via `w-*` interno) e
  // mostra a legenda ao lado de cada icone. Preferencia persiste em
  // localStorage entre sessoes.
  //
  // Estratégia de layout: as páginas usam `grid-cols-[var(--nav-rail-w,72px)_...]`.
  // Aqui publicamos `--nav-rail-w` em `document.documentElement` (220px quando
  // expandido, 72px quando recolhido). Isso faz o GRID PARENT expandir a
  // coluna do trilho automaticamente — sem `position: fixed` (que quebrava
  // o layout, deixando o main "flutuando" fora da viewport) e sem precisar
  // tocar em cada page shell.
  // D4 abaixo de 1100px: sempre recolhida e sem a seta, como no protótipo. A
  // preferência salva não muda e volta a valer a partir de 1100px.
  const narrow = useMediaQuery("(max-width: 1099px)");
  const railLocked = d4 && narrow;
  const { mode, expanded, setMode, toggleExpanded } = useNavRailMode(!railLocked);
  // Antes da pintura, para a largura salva não piscar ao recarregar.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.navExpanded = expanded ? "true" : "false";
    if (d4) root.dataset.navMode = mode;
    return () => {
      // Ao desmontar (ex.: signout / mudança de layout), remove o flag
      // pra o próximo layout que não usa NavRail voltar ao default 72px.
      delete root.dataset.navExpanded;
      delete root.dataset.navMode;
    };
  }, [expanded, d4, mode]);

  // Quantos destinos a barra mostra (D4): muda quando permissões e widgets chegam.
  const [railLinkCount, setRailLinkCount] = useState(0);
  // Scroll indicator: quando ha itens abaixo/acima do miolo rolavel, mostramos
  // um chevron piscante como pista visual de que existe mais conteudo.
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState<{ top: boolean; bottom: boolean }>({
    top: false,
    bottom: false,
  });
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    function update() {
      if (!el) return;
      const canScrollUp = el.scrollTop > 4;
      const canScrollDown = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
      setScrollState({ top: canScrollUp, bottom: canScrollDown });
    }
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [mounted, mode, d4, railLinkCount]);

  // Persiste a preferencia assim que a API responde, para o proximo F5 ja
  // abrir com a ordem certa sem esperar a rede.
  useEffect(() => {
    const items = prefs?.sidebar?.items;
    if (!items) return;
    try {
      window.localStorage.setItem(SIDEBAR_PREFS_CACHE, JSON.stringify(items));
      if (d4 && prefs?.availableKeys) window.localStorage.setItem(SIDEBAR_KEYS_CACHE, JSON.stringify(prefs.availableKeys));
    } catch {
      /* localStorage indisponivel — ignora */
    }
  }, [prefs, d4]);

  // Fonte dos itens: 1o render usa o padrao (mounted=false). Apos montar,
  // aplica a preferencia da API; se ainda nao chegou, usa o cache local —
  // eliminando o flash de "itens diferentes" ao recarregar.
  const effectiveItems =
    prefs?.sidebar?.items ?? (mounted ? cachedItems : undefined);
  // IMPORTANTE: os filtros por role/permission dependem da sessão. Mesmo com
  // session prop hidratada via SessionProvider, a leitura do cookie pelo
  // auth.js no servidor pode resolver `role` em um tick diferente do client
  // (ex.: refresh do JWT no /api/auth/session em background) — qualquer
  // divergência muda a CONTAGEM de DockButtons e dispara hydration mismatch
  // ("div extra/faltando" no FloatingDock). Por isso só aplicamos os
  // filtros após mount, igual já fazemos com `cachedItems`. Trade-off: por
  // 1 frame um non-admin vê itens restritos; aceito (mesmo trade do prefs).
  const baseNavItems = toNavItems(effectiveItems);
  const computedNavItems = mounted
    ? filterVisibleNavItems(baseNavItems, {
        role,
        isSuperAdmin,
        permissions: myPerms?.permissions,
      })
    : baseNavItems;
  const lastNavItemsRef = useRef(computedNavItems);
  if (computedNavItems.length > 0) lastNavItemsRef.current = computedNavItems;
  const navItems =
    computedNavItems.length > 0 ? computedNavItems : lastNavItemsRef.current;
  // Contadores com consulta própria: só na D4, com a barra na tela e o item na
  // lista do usuário. Espera as permissões: sem elas o filtro deixa tudo passar.
  const isMobile = useIsMobile();
  const canCount = d4 && mounted && !isMobile && Boolean(session?.user) && (isSuperAdmin || Boolean(myPerms));
  const overdueTasks = useOverdueTaskCount(
    canCount && computedNavItems.some((i) => i.key === "activities"),
  );
  const inboxWaiting = useNavInboxCount(
    canCount && computedNavItems.some((i) => i.key === "inbox"),
    pathname === "/inbox" || pathname.startsWith("/inbox/"),
  );
  // D4: zonas da barra (operação diária + grupos). Os destinos fora do catálogo
  // esperam as permissões; widgets só são consultados por quem pode ver a IA.
  const extrasViewer = { isSuperAdmin, role, permissions: myPerms?.permissions };
  const mayNeedWidgets =
    canCount &&
    RAIL_EXTRAS.some(
      (e) => e.requiredWidgetSlug && (isSuperAdmin || grantsNavPermission(myPerms?.permissions, e.requiredPermission)),
    );
  const { data: widgetSlugs } = useActiveWidgetSlugs(mayNeedWidgets, 5 * 60_000);
  const railStructure = d4
    ? buildRailStructure(
        navItems,
        mounted
          ? visibleRailExtras({ ...extrasViewer, activeWidgetSlugs: widgetSlugs?.activeSlugs, prefs: effectiveItems })
          : [],
        hasOwnSidebarOrder(effectiveItems, prefs?.availableKeys ?? (mounted ? cachedKeys : undefined)),
      )
    : null;
  const railLinks = railStructure ? allRailLinks(railStructure) : [];
  const railActiveKey = activeRailKey(pathname, railLinks);
  useEffect(() => setRailLinkCount(railLinks.length), [railLinks.length]);
  // Só na D4: o item aceso fica sempre à vista quando a lista rola.
  useEffect(() => {
    if (!d4) return;
    scrollRef.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [d4, mode, railActiveKey, railLinks.length]);
  useEffect(() => {
    const preview = isPreviewMode();
    const sessUser = session?.user;
    const name =
      sessUser?.name?.trim() || (preview ? PREVIEW_USER.name : "Usuário");
    const mail =
      sessUser?.email ?? (preview ? (PREVIEW_USER.email ?? null) : null);
    setDisplayName(name);
    setEmail(mail);
  }, [session]);

  const isProfileActive = pathname.startsWith("/settings/profile");

  // Foto do perfil (User.avatarUrl espelhado em session.user.image). Quando
  // presente, sobrepõe as iniciais — "quem manda é o perfil".
  const userImage =
    (session?.user as { image?: string | null } | undefined)?.image ?? null;

  // Classes reutilizadas: item da lista quando expandido — icone + label lado a lado.
  const expandedItemBase =
    "group flex h-11 w-full shrink-0 items-center gap-3 rounded-2xl px-3 text-[13px] font-medium transition-colors";
    const expandedItemIdle =
    "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
    const expandedItemActive =
    "bg-sidebar-primary text-sidebar-primary-foreground shadow-lg shadow-sidebar-primary/30";

  const companyMarkClass = cn(
    "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl outline-none",
    companyLogo && d4 && "rounded-full",
    companyLogo && !d4 && "rounded-full font-display text-base font-bold text-accent-foreground ring-1 ring-sidebar-primary/40",
  );
  // D4: marca de 36px como no protótipo (.rail-logo); interface clássica, 48px.
  const markPx = d4 ? 36 : 48;
  const brandMark = (
    <span
      className="flex size-12 shrink-0 items-center justify-center overflow-hidden"
      style={{ width: markPx, height: markPx }}
    >
      {companyLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={companyLogo}
          alt={companyName || "Empresa"}
          width={markPx}
          height={markPx}
          draggable={false}
          className={cn("size-full object-cover", d4 && "d4-rail-logo")}
        />
      ) : d4 && (organization || companyName) ? (
        // D4 sem logo: inicial da empresa, como no topo do celular (mobile-shell-d4).
        <span className="d4-rail-mark">{(companyName[0] ?? "B").toUpperCase()}</span>
      ) : null}
    </span>
  );

  return (
    <DockProvider
      aria-label="Navegação principal"
      calm={d4}
      className={cn(
        // NavRail dedicada: fundo slate-900 translúcido (--nav-bg)
        // para devolver a âncora vertical escura que foi perdida
        // quando o trilho virou glass sobre mesh lavanda. Não usa
        // tokens --glass-* — a rail é intencionalmente mais opaca
        // e escura que qualquer superfície de conteúdo.
        // Sempre `relative w-full h-full` — a largura da coluna do grid
        // parent é controlada por `--nav-rail-w` (72px/220px) publicado
        // no `<html>` pelo effect acima. Assim o layout continua no fluxo
        // e o main renderiza normalmente (evita o bug do `fixed` que
        // deixava o miolo aparentemente "sumido").
        "relative flex h-full w-full flex-col items-center gap-1.5 rounded-r-[32px] bg-sidebar py-5 text-sidebar-foreground shadow-xl shadow-sidebar/20 transition-[width] duration-200",
        // Mobile: rail lateral some — navegação vai para MobileBottomNav.
        "max-md:hidden",
        expanded ? "items-stretch px-2" : "items-center",
        d4 && "d4-rail",
        d4 && expanded && "d4-rail-open",
        d4 && mode === "compact" && "d4-rail-compact",
        className,
      )}
    >
      {/* Brand mark + chevron de expandir colado no logo (HANDOFF). */}
      <div className={cn("relative mb-3", expanded && !d4 && "self-center")} data-d4-rail-brand={d4 ? "" : undefined}>
      {!mounted ? (
        <Link
          href="/dashboard"
          prefetch={false}
          title="Início"
          aria-label="Início"
          className={cn(companyMarkClass, "rounded-xl transition-opacity hover:opacity-80")}
          style={{ width: markPx, height: markPx }}
        >
          {brandMark}
        </Link>
      ) : (
        <DropdownMenu>
          <D4Tip label={companyName || "Conta da empresa"} side="right">
          <DropdownMenuTrigger
            title={d4 ? undefined : companyName || "Conta da empresa"}
            aria-label="Conta da empresa"
            className={cn(
              companyMarkClass,
              "transition-shadow hover:ring-2 hover:ring-sidebar-primary/40 focus-visible:ring-2 focus-visible:ring-sidebar-primary/50",
            )}
            style={{ width: markPx, height: markPx }}
          >
            {brandMark}
          </DropdownMenuTrigger>
          </D4Tip>

          <DropdownMenuContent align="start" className={ACCOUNT_MENU_CONTENT} {...(d4 ? railMenuKeys : undefined)}>
            <div className="flex items-center gap-3 px-2 py-2">
              <div
                className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl"
                style={{ width: 40, height: 40 }}
              >
                {companyLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={companyLogo}
                    alt={companyName || "Empresa"}
                    width={40}
                    height={40}
                    draggable={false}
                    className={cn("size-full object-cover", d4 && "d4-rail-logo")}
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-[13px] font-bold text-[var(--color-popover-foreground)]">
                  {companyName || "Minha empresa"}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {accountId || "Conta"}
                </p>
              </div>
            </div>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              className={ACCOUNT_MENU_ITEM}
              onClick={() => void copyAccountId()}
              disabled={!accountId}
            >
              <Copy size={16} className="shrink-0" />
              <span className="font-medium">Copiar ID da conta</span>
            </DropdownMenuItem>

            {isManagerUp && (
              <>
                <DropdownMenuItem
                  className={ACCOUNT_MENU_ITEM}
                  onClick={(e) => {
                    e.preventDefault();
                    logoInputRef.current?.click();
                  }}
                  disabled={updateLogo.isPending}
                >
                  <ImageIcon size={16} className="shrink-0" />
                  <span className="font-medium">
                    {updateLogo.isPending
                      ? "Enviando…"
                      : companyLogo
                        ? "Alterar ícone"
                        : "Adicionar ícone"}
                  </span>
                </DropdownMenuItem>

                {companyLogo && (
                  <DropdownMenuItem
                    className={ACCOUNT_MENU_ITEM}
                    onClick={() => onRemoveLogo()}
                    disabled={removeLogo.isPending}
                  >
                    <Trash2 size={16} className="shrink-0" />
                    <span className="font-medium">
                      {removeLogo.isPending ? "Removendo…" : "Remover ícone"}
                    </span>
                  </DropdownMenuItem>
                )}
              </>
            )}

            <DropdownMenuItem
              className={ACCOUNT_MENU_ITEM}
              onClick={() => router.push("/dashboard")}
            >
              <House size={16} className="shrink-0" />
              <span className="font-medium">Início</span>
            </DropdownMenuItem>
          </DropdownMenuContent>

          {/* input escondido acionado pelo item "Alterar/Adicionar ícone" */}
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={onPickLogo}
          />
        </DropdownMenu>
      )}
        {d4 && expanded && companyName ? (
          <span className="d4-rail-org" title={companyName}>
            {companyName}
          </span>
        ) : null}
        {!railLocked && <D4Tip label={expanded ? "Recolher navegação" : "Expandir menu"} side="right"><button
          type="button"
          onClick={toggleExpanded}
          data-d4-rail-toggle={d4 ? "" : undefined}
          title={d4 ? undefined : expanded ? "Recolher navegação" : "Expandir menu"}
          aria-label={expanded ? "Recolher navegação" : "Expandir menu"}
          className="absolute -right-1.5 -bottom-0.5 z-10 flex size-6 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground ring-4 ring-sidebar"
        >
          {expanded ? (
            <ChevronsLeft className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronsRight className="size-3.5" aria-hidden="true" />
          )}
        </button></D4Tip>}
      </div>

      {/* Miolo rolavel — quando ha overflow, chevrons piscantes indicam scroll.
          `overflow-x-clip` permite scroll vertical sem forçar scroll horizontal. */}
      <div className="relative flex w-full min-h-0 flex-1 flex-col">
        {/* Chevron superior — aparece so quando ha conteudo acima.
            Na D4 a lista esmaece na borda (data-more-*), sem piscar. */}
        {scrollState.top && !d4 && (
          <div className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex justify-center pb-1 pt-0.5">
            <ChevronDown size={12} className="rotate-180 animate-pulse text-[var(--nav-text-muted)]" />
          </div>
        )}
        <div
          ref={scrollRef}
          className={cn(
            // `py-3` cria uma "zona segura" vertical: como o container é um
            // scroll container (overflow-y-auto), ele CORTA no padding-box.
            // A lupa (scale 1.55) cresce ~12px pra cada lado; o padding dá
            // espaço para o 1º/último ícone ampliarem sem serem cortados.
            // (overflow-clip-margin não resolve — o Chromium o ignora em
            // scroll containers.)
            "flex w-full min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overflow-x-clip py-1 [scrollbar-width:none] [scrollbar-gutter:stable_both-edges] [&::-webkit-scrollbar]:hidden",
            expanded ? "items-stretch" : "items-center",
          )}
          data-d4-rail-list={d4 ? "" : undefined}
          data-more-top={d4 && scrollState.top ? "" : undefined}
          data-more-bottom={d4 && scrollState.bottom ? "" : undefined}
        >
        {railStructure ? (
          <NavRailD4List
            structure={railStructure}
            mode={mode}
            pathname={pathname}
            alertOf={({ key }) =>
              key === "activities"
                ? { count: overdueTasks, pulse: false, noun: ["atrasada", "atrasadas"] }
                : key === "inbox"
                  ? { count: inboxWaiting, pulse: false, noun: ["cliente respondeu", "clientes responderam"] }
                  : { ...navAlertForKey(key, navAlerts), noun: ["não lida", "não lidas"] }
            }
          />
        ) : (() => {
          const activeHrefs = computeActiveHrefs(
            pathname,
            navItems.map((i) => i.href),
          );
          return navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeHrefs.has(item.href);
            const alert = navAlertForKey(item.key, navAlerts);
            const alertTitle =
              alert.count > 0
                ? `${item.title} (${alert.count} ${alert.count === 1 ? "não lida" : "não lidas"})`
                : item.title;
            // Hover/foco/toque no Inbox aquece a lista (FE-23).
            const intentProps = inboxPrefetchIntentProps(item.href);
            if (expanded) {
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  prefetch={false}
                  aria-label={alertTitle}
                  {...intentProps}
                  className={cn(expandedItemBase, isActive ? expandedItemActive : expandedItemIdle)}
                >
                  <Icon size={20} className="shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  <NavUnreadBadge count={alert.count} pulse={alert.pulse} contrast={isActive} />
                </Link>
              );
            }
            return (
              <div key={item.key} className="relative" {...intentProps}>
                <DockButton
                  href={item.href}
                  title={alertTitle}
                  active={isActive}
                  disablePop
                >
                  <Icon size={20} />
                </DockButton>
                <NavUnreadBadge
                  count={alert.count}
                  pulse={alert.pulse}
                  contrast={isActive}
                  className="pointer-events-none absolute right-0 top-0 z-20"
                />
              </div>
            );
          });
        })()}
        </div>
        {/* Chevron inferior — pista visual de que ha mais itens abaixo */}
        {scrollState.bottom && !d4 && (
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 flex justify-center pb-0.5 pt-1">
            <ChevronDown size={12} className="animate-pulse text-[var(--nav-text-muted)]" />
          </div>
        )}
      </div>

      {/* Ícones inferiores: status do agente | telefonia + settings + avatar.
          Sem badge/ping no softphone — o idle fica só no ícone sólido da rail. */}
      <div
        className={cn("flex w-full shrink-0 flex-col gap-2 px-3", expanded ? "items-stretch" : "items-center")}
        data-d4-rail-foot={d4 ? "" : undefined}
      >
      {/* Status do agente + telefonia (wifi | phone sólido) — sem badge de status */}
      {d4 ? (
        // A telefonia conecta o ramal aqui (some sem softphone).
        <>
          <div className="d4-rail-status">
            <NavRailD4Button
              title={`Status: ${statusMeta.label}`}
              icon={StatusIcon}
              iconColor={statusMeta.color}
              layout={expanded ? "row" : "icon"}
              onClick={() => setStatusPopupOpen(true)}
            />
            <SoftphoneNavIcon expanded={expanded} />
          </div>
          {expanded ? null : <NavRailBellD4 />}
        </>
      ) : expanded ? (
        <div className={cn(expandedItemBase, expandedItemIdle, "cursor-default hover:bg-transparent")}>
          <button
            type="button"
            onClick={() => setStatusPopupOpen(true)}
            aria-label={`Status: ${statusMeta.label}`}
            className="inline-flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <StatusIcon size={20} className="shrink-0" style={{ color: statusMeta.color }} />
            <span className="truncate">Status: {statusMeta.label}</span>
          </button>
          <SoftphoneNavIcon expanded withPipe className="ml-1" />
        </div>
      ) : (
        // Colapsada (72px): empilha wifi + phone — lado a lado + pipe
        // estoura a largura (DockButton 44px + pipe + phone).
        <div className="flex flex-col items-center gap-1">
          <DockButton
            title={`Status: ${statusMeta.label}`}
            onClick={() => setStatusPopupOpen(true)}
            disablePop
          >
            <StatusIcon size={20} style={{ color: statusMeta.color }} />
          </DockButton>
          <SoftphoneNavIcon />
        </div>
      )}

      {/* Configurações — em /settings, hover abre a gaveta do menu. */}
      {d4 ? (
        <div className="d4-rail-cfg">
          <NavRailD4Item
            href="/settings/profile"
            title="Configurações"
            icon={Settings}
            active={onSettingsRoute}
            alert={{ count: 0, pulse: false, noun: ["", ""] }}
            layout={expanded ? "row" : "icon"}
          />
          {expanded ? <NavRailBellD4 /> : null}
        </div>
      ) : expanded ? (
        <Link
          href="/settings/profile"
          prefetch={false}
          aria-label="Configurações"
          {...settingsHoverProps}
          className={cn(
            expandedItemBase,
            pathname.startsWith("/settings") && !isProfileActive ? expandedItemActive : expandedItemIdle,
          )}
        >
          <Settings size={20} className="shrink-0" />
          <span className="truncate">Configurações</span>
        </Link>
      ) : (
        <span {...settingsHoverProps} className="inline-flex">
          <DockButton
            href="/settings/profile"
            title="Configurações"
            active={pathname.startsWith("/settings") && !isProfileActive}
            disablePop
          >
            <Settings size={20} />
          </DockButton>
        </span>
      )}

      {/* Avatar — abre menu da conta (Meu perfil / Sair).
          No SSR/primeiro render renderizamos um botão estático equivalente
          para evitar hydration mismatch (ver comentário em `mounted` acima). */}
      {d4 ? (
        <>
          <D4Tip label="Minha conta" side="right">
          <button
            type="button"
            aria-label={`Conta de ${displayName}`}
            aria-haspopup="dialog"
            aria-expanded={accountOpen}
            data-d4-rail-me=""
            onClick={() => setAccountOpen((v) => !v)}
          >
            <D4Avatar
              name={displayName}
              imageUrl={userImage}
              size="sm"
              srLabel={false}
              presence={D4_PRESENCE[agentStatus.status]}
            />
            {expanded ? (
              <span className="d4-rail-me-txt">
                <strong>{displayName}</strong>
                {email ? <span>{email}</span> : null}
              </span>
            ) : null}
          </button>
          </D4Tip>
          {accountOpen ? (
            <D4NavPop
              kind="me"
              title={displayName}
              onClose={() => setAccountOpen(false)}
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
                  setAccountOpen(false);
                  setOrgSwitcherOpen(true);
                }}
                theme={theme === "light" ? "light" : "dark"}
                onToggleTheme={toggle}
                modeRow={<NavRailModeMenu mode={mode} canExpand={!railLocked} onChange={setMode} />}
                onNavigate={(href) => {
                  setAccountOpen(false);
                  router.push(href);
                }}
                onLogout={() => void signOutToLogin()}
              />
            </D4NavPop>
          ) : null}
        </>
      ) : !mounted ? (
        <button
          type="button"
          title="Minha conta"
          aria-label="Abrir menu da conta"
          data-d4-rail-me={d4 ? "" : undefined}
          className={cn(
            "relative rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--brand-primary)]/25",
            expanded ? "flex w-full items-center gap-3 rounded-2xl px-2 py-1 hover:bg-sidebar-accent" : "block",
          )}
        >
          <span className="relative isolate shrink-0">
            <UserAvatar
              name={displayName}
              imageUrl={userImage}
              size={d4 ? 36 : 44}
              variant="sidebar"
            />
            <AgentStatusDot
              status={agentStatus.status}
              size={12}
              borderWidth={2}
              borderColor="var(--color-sidebar)"
              className="right-0 bottom-0"
            />
          </span>
          {expanded && (
            <span className="min-w-0 flex-1 truncate text-left text-[13px] font-semibold text-[var(--nav-text-hover)]">
              {displayName}
            </span>
          )}
        </button>
      ) : (
      <DropdownMenu>
        <DropdownMenuTrigger
          title="Minha conta"
          aria-label="Abrir menu da conta"
          data-d4-rail-me={d4 ? "" : undefined}
          className={cn(
            "relative rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--brand-primary)]/25",
            expanded ? "flex w-full items-center gap-3 rounded-2xl px-2 py-1 text-left hover:bg-sidebar-accent" : "block",
          )}
        >
          <span className="relative isolate shrink-0">
            <UserAvatar
              name={displayName}
              imageUrl={userImage}
              size={d4 ? 36 : 44}
              variant="sidebar"
            />
            <AgentStatusDot
              status={agentStatus.status}
              size={12}
              borderWidth={2}
              borderColor="var(--color-sidebar)"
              className="right-0 bottom-0"
            />
          </span>
          {expanded && (
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="truncate text-[13px] font-semibold text-[var(--nav-text-hover)]">{displayName}</p>
              {email && (
                <p className="truncate text-[10.5px] text-[var(--nav-text-muted)]">{email}</p>
              )}
            </div>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" className={ACCOUNT_MENU_CONTENT} {...(d4 ? railMenuKeys : undefined)}>
          <div className="flex items-center gap-3 px-2 py-2">
            <UserAvatar name={displayName} imageUrl={userImage} size={36} />
            <div className="min-w-0">
              <p className="truncate font-display text-[13px] font-bold text-[var(--color-popover-foreground)]">
                {displayName}
              </p>
              {email && (
                <p className="truncate text-[11px] text-muted-foreground">{email}</p>
              )}
            </div>
          </div>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            className={ACCOUNT_MENU_ITEM}
            onClick={() => setStatusPopupOpen(true)}
          >
            <span
              className="inline-flex h-4 w-4 items-center justify-center"
              aria-hidden
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: statusMeta.color }}
              />
            </span>
            <span className="font-medium">Status: {statusMeta.label}</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            className={ACCOUNT_MENU_ITEM}
            onClick={() => router.push("/settings/profile")}
          >
            <CircleUser size={16} className="shrink-0" />
            <span className="font-medium">Meu perfil</span>
          </DropdownMenuItem>

          {/* Toggle de tema migrado do trilho pro dropdown de perfil —
              reduz a quantidade de icones visíveis na NavRail sem esconder
              a funcionalidade. */}
          <DropdownMenuItem className={ACCOUNT_MENU_ITEM} onClick={toggle}>
            {theme === "light" ? (
              <Moon size={16} className="shrink-0" />
            ) : (
              <Sun size={16} className="shrink-0" />
            )}
            <span className="font-medium">
              {theme === "light" ? "Modo escuro" : "Modo claro"}
            </span>
          </DropdownMenuItem>

          {d4 && <NavRailModeMenu mode={mode} canExpand={!railLocked} onChange={setMode} />}

          <DropdownMenuSeparator />

          {!isSuperAdmin && (
            <DropdownMenuItem
              className={ACCOUNT_MENU_ITEM}
              onClick={() => setOrgSwitcherOpen(true)}
            >
              <ArrowLeftRight size={16} className="shrink-0" />
              <span className="font-medium">Trocar de organização</span>
            </DropdownMenuItem>
          )}

          <DropdownMenuItem
            onClick={() => void signOutToLogin()}
            className={cn(
              ACCOUNT_MENU_ITEM,
              "text-destructive hover:bg-destructive/10 hover:text-destructive focus:bg-destructive/10 focus:text-destructive",
            )}
          >
            <LogOut size={16} className="shrink-0" />
            <span className="font-medium">Sair</span>
          </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      </div>

      <AgentStatusPopup
        open={statusPopupOpen}
        current={agentStatus.status}
        onClose={() => setStatusPopupOpen(false)}
        onSelect={(s) => agentStatus.setStatus(s)}
      />

      <OrgSwitcherDialog open={orgSwitcherOpen} onOpenChange={setOrgSwitcherOpen} />
    </DockProvider>
  );
}
