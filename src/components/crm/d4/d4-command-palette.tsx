"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import {
  IconBriefcase,
  IconListCheck,
  IconLoader2,
  IconMoon,
  IconSearch,
  IconSettings,
  IconX,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4State } from "@/components/crm/d4/d4-state";
import { foldText } from "@/components/crm/d4/d4-option-list";
import { formatBrlD4 } from "@/components/crm/d4/format";
import { useContactsOmnisearch } from "@/features/directory-v2/use-directory-omnisearch";
import { usePipelineOmnisearch } from "@/features/pipeline-v2/use-pipeline-omnisearch";
import { useSidebarPreferences } from "@/features/sidebar/hooks";
import { useActiveWidgetSlugs } from "@/features/widgets/hooks";
import { requestCreate, type CreateIntent } from "@/hooks/use-create-intent";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useThemeV2 } from "@/hooks/use-theme-v2";
import { useUserRole } from "@/hooks/use-user-role";
import { RAIL_EXTRAS, sortByFlatOrder, visibleRailExtras, type RailLink } from "@/lib/nav-rail-structure";
import { SEARCH_MIN_CHARS } from "@/lib/search-query";
import { filterVisibleNavItems, grantsNavPermission, toNavItems } from "@/lib/sidebar-catalog";

/**
 * Paleta "Buscar ou ir para" da nova interface (protótipo `#dlg-palette`, d4.html).
 * Aberta pelo `D4Cmdk` (caixa do cabeçalho ou ⌘K/Ctrl+K). Só usa o que o CRM já tem:
 *  - "Ir para": as telas do menu, com o mesmo filtro de permissão da barra lateral;
 *  - Contatos e Negócios: as mesmas buscas das telas (Contatos e Lista do Pipeline), a partir de 3 letras;
 *  - Novo negócio / Nova tarefa: o mesmo pedido de criação do "+" do celular;
 *  - tema claro/escuro: o mesmo do menu.
 * Fica de fora o que a API não dá: "resultados ocultos pelas suas permissões" (sem contagem no backend).
 */

const PER_GROUP = 5;
/** Sugestões sem busca, na ordem do protótipo (Contatos antes de Inbox). */
const SUGGESTED_KEYS = ["dashboard", "pipeline", "contacts", "inbox", "activities"];

type Group = "Contatos" | "Negócios" | "Ações" | "Ir para";

interface PaletteItem {
  key: string;
  group: Group;
  title: string;
  sub: string;
  icon?: TablerIcon | RailLink["icon"];
  avatar?: { name: string; seed: string; imageUrl: string | null };
  run: () => void;
}

const SETTINGS_LINK = { key: "settings", title: "Configurações", href: "/settings", description: "" };

/** Telas que esta pessoa pode abrir, na ordem do "Mais" (mesmo filtro do `nav-rail-v2`). */
function useDestinations(): Array<Pick<RailLink, "key" | "title" | "href" | "description"> & { icon: TablerIcon | RailLink["icon"] }> {
  const { role, isSuperAdmin } = useUserRole();
  const { data: prefs } = useSidebarPreferences();
  const { data: myPerms } = useMyPermissions();
  const permissions = myPerms?.permissions;
  const items = filterVisibleNavItems(toNavItems(prefs?.sidebar?.items), { role, isSuperAdmin, permissions });
  const mayNeedWidgets =
    Boolean(isSuperAdmin || myPerms) &&
    RAIL_EXTRAS.some((e) => e.requiredWidgetSlug && (isSuperAdmin || grantsNavPermission(permissions, e.requiredPermission)));
  const { data: widgetSlugs } = useActiveWidgetSlugs(mayNeedWidgets, 5 * 60_000);
  const extras =
    isSuperAdmin || myPerms
      ? visibleRailExtras({ isSuperAdmin, permissions, activeWidgetSlugs: widgetSlugs?.activeSlugs, prefs: prefs?.sidebar?.items })
      : [];
  return [...sortByFlatOrder<RailLink>([...items, ...extras]), { ...SETTINGS_LINK, icon: IconSettings }];
}

export function D4CommandPalette({
  onClose,
  returnFocusTo,
}: {
  onClose: () => void;
  /** Quem recebe o foco ao fechar (a caixa do cabeçalho). */
  returnFocusTo?: React.RefObject<HTMLElement | null>;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { toggle: toggleTheme } = useThemeV2();
  const destinations = useDestinations();
  const baseId = React.useId();
  const listId = `${baseId}-list`;
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [text, setText] = React.useState("");
  const [index, setIndex] = React.useState(0);

  const q = text.trim();
  const canContacts = destinations.some((d) => d.key === "contacts");
  const canDeals = destinations.some((d) => d.key === "pipeline");
  const contacts = useContactsOmnisearch(text, canContacts && q.length >= SEARCH_MIN_CHARS);
  const deals = usePipelineOmnisearch(text, canDeals && q.length >= SEARCH_MIN_CHARS);

  // Abre como modal (foco preso, fundo inerte) e põe o foco no campo; ao sair, devolve o foco à caixa.
  React.useEffect(() => {
    const node = dialogRef.current;
    if (node && !node.open) {
      try {
        node.showModal();
      } catch {
        /* jsdom ou já aberto */
      }
    }
    inputRef.current?.focus({ preventScroll: true });
    const back = returnFocusTo?.current ?? null;
    return () => {
      requestAnimationFrame(() => {
        const at = document.activeElement;
        if ((!at || at === document.body) && back?.isConnected) back.focus({ preventScroll: true });
      });
    };
  }, [returnFocusTo]);

  const go = (href: string) => () => router.push(href);
  const create = (kind: CreateIntent, path: string) => () => {
    if (pathname === path) requestCreate(kind);
    else router.push(`${path}?criar=${kind}`);
  };

  const tiles = [
    canDeals && { key: "new-deal", title: "Novo negócio", sub: "Abrir o formulário", icon: IconBriefcase, run: create("negocio", "/pipeline") },
    destinations.some((d) => d.key === "activities") && {
      key: "new-task",
      title: "Nova tarefa",
      sub: "Agendar follow-up",
      icon: IconListCheck,
      run: create("tarefa", "/activities"),
    },
  ].filter(Boolean) as Array<{ key: string; title: string; sub: string; icon: TablerIcon; run: () => void }>;

  const actions: PaletteItem[] = [
    { key: "theme", group: "Ações", title: "Alternar tema claro e escuro", sub: "Aparência", icon: IconMoon, run: toggleTheme },
  ];
  const navItems: PaletteItem[] = destinations.map((d) => ({
    key: `nav-${d.key}`,
    group: "Ir para",
    title: `Ir para ${d.title}`,
    sub: d.description,
    icon: d.icon,
    run: go(d.href),
  }));

  let list: PaletteItem[];
  if (!q) {
    const suggested = SUGGESTED_KEYS.flatMap((k) => navItems.filter((n) => n.key === `nav-${k}`));
    list = [...actions, ...suggested];
  } else {
    const needle = foldText(q);
    const local = (items: PaletteItem[]) => items.filter((x) => foldText(`${x.title} ${x.sub}`).includes(needle)).slice(0, PER_GROUP);
    const contactItems: PaletteItem[] = contacts.items.slice(0, PER_GROUP).map((c) => ({
      key: `c-${c.id}`,
      group: "Contatos",
      title: c.name,
      sub: [c.company?.name, c.phone || c.email].filter(Boolean).join(" · "),
      avatar: { name: c.name, seed: c.id, imageUrl: c.avatarUrl },
      run: go(`/contacts/${encodeURIComponent(c.id)}`),
    }));
    const dealItems: PaletteItem[] = deals.items.slice(0, PER_GROUP).map((d) => ({
      key: `d-${d.id}`,
      group: "Negócios",
      title: d.title,
      sub: [formatBrlD4(Number(d.value) || 0), d.stage?.name].filter(Boolean).join(" · "),
      icon: IconBriefcase,
      run: go(`/pipeline?deal=${encodeURIComponent(d.id)}`),
    }));
    list = [...contactItems, ...dealItems, ...local(actions), ...local(navItems)];
  }

  const searching =
    q.length >= SEARCH_MIN_CHARS &&
    ((canContacts && (contacts.waitingDebounce || contacts.isLoading)) || (canDeals && (deals.waitingDebounce || deals.isLoading)));
  const active = list.length ? Math.min(index, list.length - 1) : -1;
  const optionId = (i: number) => `${baseId}-o-${i}`;

  React.useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${baseId}-o-${active}`)?.scrollIntoView?.({ block: "nearest" });
  }, [active, baseId]);

  const run = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!list.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setIndex((active + step + list.length) % list.length);
    } else if (e.key === "Tab") {
      // Foco preso na janela: do último volta ao campo (e ao contrário), sem passar pela barra do navegador.
      const box = dialogRef.current;
      const all = box ? [...box.querySelectorAll<HTMLElement>('input, button:not(:disabled), [tabindex="0"]')] : [];
      const [first, last] = [all[0], all[all.length - 1]];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    } else if (e.key === "Enter" && e.target === inputRef.current) {
      e.preventDefault();
      run(list[active]);
    }
  };

  // Grupos na ordem da lista; sem busca, os rótulos do protótipo ("Ações rápidas" e "Sugestões").
  const groups: Array<{ group: Group; items: Array<{ item: PaletteItem; i: number }> }> = [];
  list.forEach((item, i) => {
    const last = groups[groups.length - 1];
    if (last?.group === item.group) last.items.push({ item, i });
    else groups.push({ group: item.group, items: [{ item, i }] });
  });
  const groupLabel = (g: Group) => (q ? g : g === "Ações" ? "Ações rápidas" : "Sugestões");

  return createPortal(
    <dialog
      ref={dialogRef}
      className="d4-pal"
      aria-label="Buscar ou ir para"
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="d4-pal-search">
        <IconSearch aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          aria-label="Buscar contatos, negócios ou ações"
          placeholder="Buscar contatos, negócios ou ações…"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setIndex(0);
          }}
        />
        <button type="button" className="d4-pal-close" aria-label="Fechar busca" onClick={onClose}>
          <IconX aria-hidden="true" />
        </button>
      </div>
      {tiles.length ? (
        <div className="d4-pal-tiles">
          {tiles.map((t) => (
            <button
              key={t.key}
              type="button"
              className="d4-pal-tile"
              onClick={() => {
                onClose();
                t.run();
              }}
            >
              <span className="d4-pal-tile-ic" aria-hidden="true">
                <t.icon />
              </span>
              <span>
                {t.title}
                <br />
                <span className="d4-meta">{t.sub}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {/* Rolável pelo teclado também (as opções seguem pelo aria-activedescendant do campo). */}
      <div className="d4-pal-list" tabIndex={0}>
        {searching ? (
          <p className="d4-pal-busy" role="status">
            <IconLoader2 aria-hidden="true" />
            Buscando contatos e negócios…
          </p>
        ) : null}
        <div id={listId} role="listbox" aria-label="Resultados">
          {groups.map(({ group, items }, g) => (
            <div key={group} role="group" aria-labelledby={`${baseId}-g${g}`}>
              <div className="d4-pal-group" id={`${baseId}-g${g}`} role="presentation">
                {groupLabel(group)}
              </div>
              {items.map(({ item, i }) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.key}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    className="d4-pal-opt"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => run(item)}
                  >
                    {item.avatar ? (
                      <D4Avatar name={item.avatar.name} seed={item.avatar.seed} imageUrl={item.avatar.imageUrl} size="xs" srLabel={false} />
                    ) : Icon ? (
                      <Icon aria-hidden="true" />
                    ) : null}
                    <span>{item.title}</span>
                    {item.sub ? <span className="d4-meta">{item.sub}</span> : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {q && !list.length && !searching ? (
          <D4State
            kind="noresults"
            icon={IconSearch}
            title={`Nada encontrado para “${q}”`}
            text={
              q.length < SEARCH_MIN_CHARS
                ? "Contatos e negócios aparecem a partir de 3 letras. Ou busque uma tela, como Pipeline ou Inbox."
                : "Confira a grafia ou busque pelo nome do contato, título do negócio ou uma tela."
            }
          />
        ) : null}
      </div>
      <div className="d4-pal-foot">
        <span className="d4-pal-keys d4-meta" aria-hidden="true">
          <kbd className="d4-pal-kbd">↑</kbd>
          <kbd className="d4-pal-kbd">↓</kbd> navegar <kbd className="d4-pal-kbd">Enter</kbd> abrir{" "}
          <kbd className="d4-pal-kbd">Esc</kbd> fechar
        </span>
      </div>
    </dialog>,
    document.body,
  );
}
