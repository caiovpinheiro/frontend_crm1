"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDots,
  IconLoader2,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { useModalPortalContainer } from "@/components/ui/modal-portal-context";
import { useSheetOpenMark } from "@/components/crm/d4/d4-sheet-open";
import { useMediaQuery } from "@/hooks/use-media-query";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { cn } from "@/lib/utils";

import {
  useLayerDismiss,
  useLayerPosition,
  type D4LayerAlign,
  type D4LayerAnchor,
  type D4LayerSide,
  FOCUSABLE,
} from "./d4-layer";

export interface D4MenuItem {
  label: string;
  /** Ícone do Tabler. Sem ícone, a linha começa no texto. */
  icon?: TablerIcon;
  /** Ícone já montado (lucide, svg). Vale quando `icon` não vem. */
  iconNode?: React.ReactNode;
  /** Ao escolher: o menu fecha, devolve o foco ao gatilho e só então chama isto. Item com `children` não usa. */
  onSelect?: () => void;
  disabled?: boolean;
  /** Dica nativa (`title`) da linha; serve para explicar item desligado. */
  title?: string;
  /** Linha antes do item (ex.: separa "Excluir"). */
  separated?: boolean;
  /** Opção de liga e desliga: anuncia o estado e mostra ✓ quando ligada. */
  checked?: boolean;
  /** Com `checked`: escolha única (menuitemradio) em vez de liga e desliga. */
  radio?: boolean;
  /** Segunda linha, menor, abaixo do nome. Lida como descrição, não como parte do nome. */
  description?: string;
  /** Item do protótipo que o CRM ainda não faz: selo "Dado pendente" ao lado do nome, com esta explicação na dica. Use com `disabled`. */
  pending?: string;
  /** Texto do atalho (ex.: "⌘K"), à direita. Só informa: o menu não liga a tecla. */
  shortcut?: string;
  /** `danger`: texto e ícone de perigo. O item vai para o fim da lista, depois de um separador. */
  tone?: "danger";
  /** Item principal do menu: texto e ícone na cor da marca, em negrito. Só destaque visual; o leitor de tela não muda. */
  emphasis?: boolean;
  /** Em andamento: mostra o giro no lugar do ícone, avisa o leitor e ignora o clique sem fechar o menu. */
  loading?: boolean;
  /** Rótulo do grupo: itens seguidos com o mesmo `group` ficam sob um título. */
  group?: string;
  /** Submenu. Seta direita abre e esquerda volta; no celular vira uma segunda página da folha. */
  children?: D4MenuItem[];
  /** Valor de `data-tour` (passeio guiado). */
  tourId?: string;
}

/* ───────────── ordem e agrupamento ───────────── */

type Entry = { item: D4MenuItem; sep: boolean };

/** Perigo por último (ordem estável) e separador antes do primeiro perigoso. */
export function arrangeMenuItems(items: D4MenuItem[]): Entry[] {
  const all = [...items.filter((i) => i.tone !== "danger"), ...items.filter((i) => i.tone === "danger")];
  return all.map((item, i) => ({
    item,
    sep: i > 0 && (Boolean(item.separated) || (item.tone === "danger" && all[i - 1].tone !== "danger")),
  }));
}

const ITEM_SELECTOR = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

/** Itens que o teclado alcança neste menu (os do submenu moram em outro elemento). */
function menuItems(menu: HTMLElement | null): HTMLElement[] {
  if (!menu) return [];
  return Array.from(menu.querySelectorAll<HTMLElement>(ITEM_SELECTOR)).filter(
    (el) => !(el as HTMLButtonElement).disabled && el.closest('[role="menu"]') === menu,
  );
}

/* ───────────── camada do menu: posição, folha, teclado ───────────── */

export interface D4MenuLayerProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "onKeyDown" | "children"> {
  anchor: D4LayerAnchor;
  side?: D4LayerSide;
  align?: D4LayerAlign;
  offset?: number;
  /** `refocus`: devolver o foco a quem abriu (Esc, escolha). Clique fora e Tab não devolvem. */
  onClose: (refocus: boolean) => void;
  /** Tab com o foco no menu. Padrão: foca o gatilho e fecha, deixando o Tab seguir dali. */
  onTab?: () => void;
  /** Antes da navegação padrão; `preventDefault()` pula a navegação. */
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  /** Muda quando o conteúdo é outro (página do submenu): o foco volta ao 1º item. */
  focusKey?: unknown;
  /** Foco no 1º item ao abrir. Falso no submenu aberto só com o mouse. Padrão: sim. */
  focusOnOpen?: boolean;
  /** Só desenhe a pele `d4-menu` quando verdadeiro (padrão). Falso: a tela traz a dela. */
  skin?: boolean;
  /** No celular (<=760) vira folha de baixo. Padrão: sim. */
  sheet?: boolean;
  /** Filhos da camada que não são itens do menu (o submenu): dentro da árvore, fora do `role=menu`. */
  after?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Casca de todo menu da D4: portal na frente da janela aberta, posição e Esc/fora
 * pela camada única, folha de baixo no celular, foco no 1º item e setas, Home,
 * End, Tab e digitar a letra. O conteúdo (itens) é de quem usa.
 */
export const D4MenuLayer = React.forwardRef<HTMLDivElement, D4MenuLayerProps>(function D4MenuLayer(
  {
    anchor,
    side = "bottom",
    align = "start",
    offset,
    onClose,
    onTab,
    onKeyDown,
    focusKey,
    focusOnOpen = true,
    skin = true,
    sheet = true,
    after,
    className,
    style,
    children,
    ...props
  },
  forwardedRef,
) {
  const container = useModalPortalContainer();
  const menuRef = React.useRef<HTMLDivElement | null>(null);
  const phone = useMediaQuery("(max-width: 760px)");
  const asSheet = sheet && phone;
  useSheetOpenMark(asSheet);
  const placement = useLayerPosition(!asSheet, anchor, menuRef, { side, align, offset, scaled: "self" });
  const dismiss = useLayerDismiss(true, anchor, menuRef, (reason) => onClose(reason === "esc"));
  const ready = asSheet || placement !== null;

  const setRefs = React.useCallback(
    (node: HTMLDivElement | null) => {
      menuRef.current = node;
      if (typeof forwardedRef === "function") forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    },
    [forwardedRef],
  );

  // Foco no 1º item assim que o menu aparece (invisível não recebe foco).
  React.useEffect(() => {
    const menu = menuRef.current;
    if (!ready || !focusOnOpen || !menu) return;
    const items = menuItems(menu);
    if (items.length) return items[0].focus({ preventScroll: true });
    // Painel de campos (busca, caixas de marcar) no lugar de itens: o `autoFocus` do campo se perde enquanto está invisível.
    if (!menu.contains(document.activeElement)) menu.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focusKey]);

  const typed = React.useRef({ text: "", at: 0 });

  function navigate(e: React.KeyboardEvent<HTMLDivElement>) {
    const menu = e.currentTarget;
    if (e.key === "Tab") {
      const fields = menuItems(menu).length ? [] : [...menu.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (fields.length) {
        // Painel de campos: o Tab anda por dentro e dá a volta, sem fechar.
        const edge = e.shiftKey ? fields[0] : fields[fields.length - 1];
        if (document.activeElement === edge || document.activeElement === menu) {
          e.preventDefault();
          (e.shiftKey ? fields[fields.length - 1] : fields[0]).focus({ preventScroll: true });
        }
      } else if (onTab) onTab();
      else {
        if (!("x" in anchor)) anchor.current?.focus({ preventScroll: true });
        onClose(false);
      }
      return;
    }
    const items = menuItems(menu);
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus({ preventScroll: true });
    };
    if (e.key === "ArrowDown") return go(at + 1);
    if (e.key === "ArrowUp") return go(at < 0 ? -1 : at - 1);
    if (e.key === "Home") return go(0);
    if (e.key === "End") return go(items.length - 1);
    // Digitar a letra: vai ao próximo item que começa com o que foi digitado (janela de 700 ms).
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.trim() !== "") {
      const now = Date.now();
      const text = (now - typed.current.at > 700 ? "" : typed.current.text) + e.key.toLowerCase();
      typed.current = { text, at: now };
      const label = (el: HTMLElement) => (el.dataset.d4Label ?? el.textContent ?? "").trim().toLowerCase();
      const order = [...items.slice(at + 1), ...items.slice(0, at + 1)];
      const target =
        order.find((el) => label(el).startsWith(text)) ??
        (text.length > 1 ? order.find((el) => label(el).startsWith(text[0])) : undefined);
      if (target) {
        e.preventDefault();
        target.focus({ preventScroll: true });
      }
    }
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      // O menu mora no fim do <body>, fora das regiões da página: sem isto o leitor e o axe (`region`) o tratam como conteúdo solto.
      role="region"
      aria-label={props["aria-label"] ?? "Menu"}
      className="d4-menu-layer"
      data-sheet={asSheet || undefined}
      onPointerDownCapture={(e) => {
        // Na folha, o fundo escurecido é "fora".
        if (e.target !== e.currentTarget) dismiss.onPointerDownCapture();
      }}
    >
      <div
        ref={setRefs}
        role="menu"
        data-d4-part="menu"
        tabIndex={-1}
        className={cn(skin && "d4-menu", className)}
        style={
          asSheet
            ? undefined
            : {
                position: "fixed",
                top: placement?.top ?? 0,
                left: placement?.left ?? 0,
                zIndex: "var(--z-popover)",
                maxHeight: placement?.maxHeight,
                visibility: placement ? undefined : "hidden",
                ...style,
              }
        }
        {...props}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (!e.defaultPrevented) navigate(e);
        }}
      >
        {children}
      </div>
      {after}
    </div>,
    container ?? document.body,
  );
});

/* ───────────── menu feito de uma lista de itens ───────────── */

export interface D4MenuPopupProps {
  anchor: D4LayerAnchor;
  items: D4MenuItem[];
  /** Nome do menu para leitor de tela. */
  label?: string;
  labelledBy?: string;
  align?: D4LayerAlign;
  side?: D4LayerSide;
  offset?: number;
  className?: string;
  /** Linha de contexto no topo do menu (protótipo: "22 eventos dos últimos 7 dias"); não é item. */
  header?: React.ReactNode;
  onClose: (refocus: boolean) => void;
}

/** Quem pediu o submenu e se o foco deve ir para dentro dele (teclado) ou ficar (mouse). */
type OpenSub = { label: string; focus: boolean };

/**
 * Menu pronto com a lista de itens (`D4MenuItem[]`). O gatilho é de quem usa:
 * `anchor` é o botão (ou um ponto `{x, y}`) e `onClose(true)` pede para devolver o foco a ele.
 */
export function D4MenuPopup(props: D4MenuPopupProps) {
  return <MenuPopupInner {...props} depth={0} onCloseAll={props.onClose} rootAnchor={props.anchor} />;
}

function MenuPopupInner({
  anchor,
  items,
  label,
  labelledBy,
  align,
  side,
  offset,
  className,
  header,
  onClose,
  depth,
  onCloseAll,
  rootAnchor,
  focusOnOpen,
}: D4MenuPopupProps & {
  depth: number;
  onCloseAll: (refocus: boolean) => void;
  rootAnchor: D4LayerAnchor;
  focusOnOpen?: boolean;
}) {
  const uid = React.useId();
  const phone = useMediaQuery("(max-width: 760px)");
  const [sub, setSub] = React.useState<OpenSub | null>(null);
  const subAnchor = React.useRef<HTMLElement | null>(null);
  // Pelo rótulo: quem usa devolve uma lista nova a cada render.
  const itemRefs = React.useRef(new Map<string, HTMLElement>());
  const subItem = sub ? items.find((i) => i.label === sub.label) : undefined;
  // No celular o submenu é uma 2ª página da mesma folha.
  const page = phone ? subItem ?? null : null;
  const entries = React.useMemo(() => arrangeMenuItems(page?.children ?? items), [page, items]);

  function openSub(item: D4MenuItem, focus: boolean) {
    const el = itemRefs.current.get(item.label);
    if (!el) return;
    subAnchor.current = el;
    setSub({ label: item.label, focus });
  }
  function closeSub(refocus: boolean) {
    const parent = sub?.label;
    setSub(null);
    if (!refocus || !parent) return;
    // Volta ao item que abriu o submenu; na folha, a lista principal acabou de voltar.
    requestAnimationFrame(() => itemRefs.current.get(parent)?.focus({ preventScroll: true }));
  }

  function choose(item: D4MenuItem) {
    if (item.loading) return;
    if (item.children?.length) return openSub(item, true);
    onCloseAll(true);
    item.onSelect?.();
  }

  const groups: Array<{ id: string; title?: string; entries: Entry[] }> = [];
  for (const entry of entries) {
    const last = groups[groups.length - 1];
    if (last && last.title === entry.item.group) last.entries.push(entry);
    else groups.push({ id: `${uid}-g${groups.length}`, title: entry.item.group, entries: [entry] });
  }
  let n = 0;

  const row = ({ item, sep }: Entry) => {
    const i = n++;
    const Icon = item.icon;
    const hasSub = Boolean(item.children?.length);
    const role = item.checked === undefined ? "menuitem" : item.radio ? "menuitemradio" : "menuitemcheckbox";
    const labelId = `${uid}-l${i}`;
    const descId = `${uid}-d${i}`;
    const shown = sub?.label === item.label && !phone;
    return (
      <React.Fragment key={`${item.label}-${i}`}>
        {sep ? <div className="d4-menu-sep" role="separator" /> : null}
        <button
          ref={(el) => {
            if (el) itemRefs.current.set(item.label, el);
            else itemRefs.current.delete(item.label);
          }}
          type="button"
          role={role}
          aria-checked={item.checked === undefined ? undefined : item.checked}
          aria-haspopup={hasSub ? "menu" : undefined}
          aria-expanded={hasSub ? shown : undefined}
          aria-disabled={item.loading || undefined}
          aria-busy={item.loading || undefined}
          aria-labelledby={item.description || item.pending ? labelId : undefined}
          aria-describedby={item.description || item.pending ? descId : undefined}
          aria-keyshortcuts={item.shortcut}
          className="d4-menu-item"
          data-tone={item.tone}
          data-emphasis={item.emphasis ? "true" : undefined}
          data-d4-label={item.label}
          data-tour={item.tourId}
          disabled={item.disabled}
          title={item.title ?? item.pending}
          onClick={() => choose(item)}
          onPointerEnter={(e) => {
            if (e.pointerType !== "mouse" || phone || item.disabled) return;
            if (hasSub) openSub(item, false);
            else if (sub) setSub(null);
          }}
        >
          {item.loading ? (
            <IconLoader2 className="d4-menu-spin animate-spin motion-reduce:animate-none" aria-hidden />
          ) : Icon ? (
            <Icon aria-hidden />
          ) : item.iconNode ? (
            <span className="d4-menu-ic" aria-hidden>
              {item.iconNode}
            </span>
          ) : null}
          {item.description ? (
            <span className="d4-menu-t">
              <span id={labelId} className="d4-menu-l">
                {item.label}
              </span>
              <span id={descId} className="d4-menu-d">
                {item.description}
              </span>
            </span>
          ) : (
            <span id={item.pending ? labelId : undefined} className="d4-menu-l">
              {item.label}
            </span>
          )}
          {item.pending ? (
            <span id={descId}>
              <D4PendingBadge title={item.pending} />
            </span>
          ) : null}
          {item.shortcut ? <kbd className="d4-menu-kb">{item.shortcut}</kbd> : null}
          {item.checked ? <IconCheck className="d4-menu-ck" aria-hidden /> : null}
          {hasSub ? <IconChevronRight className="d4-menu-chev" aria-hidden /> : null}
        </button>
      </React.Fragment>
    );
  };

  return (
    <D4MenuLayer
      anchor={anchor}
      side={side}
      align={align}
      offset={offset}
      className={className}
      aria-label={label}
      aria-labelledby={labelledBy}
      focusKey={page}
      focusOnOpen={focusOnOpen}
      onClose={(refocus) => {
        // Esc num submenu volta ao item; fora ou Esc no menu principal fecham tudo.
        if (depth === 0) onCloseAll(refocus);
        else onClose(refocus);
      }}
      onTab={
        depth === 0
          ? undefined
          : () => {
              if (!("x" in rootAnchor)) rootAnchor.current?.focus({ preventScroll: true });
              onCloseAll(false);
            }
      }
      onKeyDown={(e) => {
        const at = e.target instanceof HTMLElement ? e.target : null;
        const current = entries.find((en) => en.item.label === at?.dataset.d4Label)?.item;
        if (e.key === "ArrowRight" && current?.children?.length && !current.disabled) {
          e.preventDefault();
          openSub(current, true);
        } else if (e.key === "ArrowLeft") {
          if (page) {
            e.preventDefault();
            closeSub(true);
          } else if (depth > 0) {
            e.preventDefault();
            onClose(true);
          }
        }
      }}
      after={
        sub && !phone && subItem?.children ? (
          <MenuPopupInner
            key={subItem.label}
            anchor={subAnchor}
            items={subItem.children}
            label={subItem.label}
            side="right"
            align="start"
            offset={4}
            depth={depth + 1}
            focusOnOpen={sub.focus}
            rootAnchor={rootAnchor}
            onCloseAll={onCloseAll}
            onClose={closeSub}
          />
        ) : null
      }
    >
      {header && !page ? (
        <div className="d4-menu-label" role="presentation">
          {header}
        </div>
      ) : null}
      {page ? (
        <button
          type="button"
          role="menuitem"
          className="d4-menu-item d4-menu-back"
          data-d4-label={page.label}
          onClick={() => closeSub(true)}
        >
          <IconChevronLeft aria-hidden />
          <span className="d4-menu-l">{page.label}</span>
        </button>
      ) : null}
      {groups.map((g) =>
        g.title ? (
          <div key={g.id} role="group" className="d4-menu-group" aria-labelledby={g.id}>
            <div id={g.id} className="d4-menu-label">
              {g.title}
            </div>
            {g.entries.map(row)}
          </div>
        ) : (
          <React.Fragment key={g.id}>{g.entries.map(row)}</React.Fragment>
        ),
      )}
    </D4MenuLayer>
  );
}

/* ───────────── botão ⋯ com menu e menu do botão direito ───────────── */

/** Botão "⋯" com menu (protótipo `card-menu`): setas, Home, End, letra, Esc e foco de volta no botão. */
export function D4Menu({
  label,
  menuLabel,
  items,
  className,
  icon: TriggerIcon = IconDots,
  align = "start",
  onOpenChange,
  tip = false,
}: {
  /** Nome do botão para leitor de tela. */
  label: string;
  menuLabel: string;
  items: D4MenuItem[];
  className?: string;
  /** Três pontos deitados (padrão). Em pé só onde o protótipo usa: ver a lista em `d4-controles.guard.test.ts`. */
  icon?: TablerIcon;
  /** Lado do botão em que o menu se alinha. Padrão: começo. */
  align?: "start" | "end";
  /** Mostra o nome do botão na dica. Nos ⋯ de linha de lista fica sem dica. */
  tip?: boolean;
  /** Avisa quando abre e quando fecha (ex.: buscar só com o menu aberto o que um item precisa saber). */
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpenState] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };

  const trigger = (
    <button
      ref={triggerRef}
      type="button"
      className={cn("d4-btn", className)}
      data-variant="icon"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={label}
      onClick={() => setOpen(!open)}
    >
      <TriggerIcon aria-hidden />
    </button>
  );

  return (
    <>
      {tip ? <D4Tip label={label}>{trigger}</D4Tip> : trigger}
      {open ? (
        <D4MenuPopup
          anchor={triggerRef}
          align={align}
          label={menuLabel}
          items={items}
          onClose={(refocus) => {
            setOpen(false);
            if (refocus) triggerRef.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}

/** Menu aberto com o botão direito num ponto da tela. Quem usa devolve o foco em `onClose(true)`. */
export function D4ContextMenu({
  x,
  y,
  label,
  items,
  onClose,
}: {
  x: number;
  y: number;
  label: string;
  items: D4MenuItem[];
  onClose: (refocus: boolean) => void;
}) {
  const anchor = React.useMemo(() => ({ x, y }), [x, y]);
  return <D4MenuPopup anchor={anchor} offset={0} label={label} items={items} onClose={onClose} />;
}
