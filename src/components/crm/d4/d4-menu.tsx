"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconDotsVertical, type Icon as TablerIcon } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

const MENU_W = 248;

export interface D4MenuItem {
  label: string;
  icon: TablerIcon;
  onSelect: () => void;
  disabled?: boolean;
  /** Linha antes do item (ex.: separa "Excluir"). */
  separated?: boolean;
  /** Opção de liga e desliga: anuncia o estado e mostra ✓ quando ligada. */
  checked?: boolean;
}

const menuHeight = (items: D4MenuItem[]) => items.length * 44 + items.filter((i) => i.separated).length * 12 + 16;

/** Menu fixo na tela: setas, Home, End, Esc; fecha ao clicar fora ou mudar o tamanho da janela. */
function MenuPopup({
  pos,
  label,
  items,
  anchorRef,
  onClose,
}: {
  pos: { top: number; left: number };
  label: string;
  items: D4MenuItem[];
  /** Botão que abriu: clicar nele não conta como "fora". */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** `refocus`: devolver o foco a quem abriu. */
  onClose: (refocus: boolean) => void;
}) {
  const menuRef = React.useRef<HTMLDivElement>(null);
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  React.useEffect(() => {
    menuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!anchorRef?.current?.contains(t) && !menuRef.current?.contains(t)) onCloseRef.current(false);
    };
    const onResize = () => onCloseRef.current(false);
    // Na captura: o canvas do fluxo não deixa o clique chegar ao documento.
    document.addEventListener("mousedown", onDown, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      window.removeEventListener("resize", onResize);
    };
  }, [anchorRef]);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose(true);
      return;
    }
    if (e.key === "Tab") return onClose(false);
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? buttons.length - 1
          : (at + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={label}
      className="d4-menu"
      style={{ position: "fixed", top: pos.top, left: pos.left, width: MENU_W, zIndex: "var(--z-popover)" }}
      onKeyDown={onKeyDown}
    >
      {items.map(({ label: text, icon: Icon, onSelect, disabled, separated, checked }) => (
        <React.Fragment key={text}>
          {separated ? <div className="d4-menu-sep" role="separator" /> : null}
          <button
            type="button"
            role={checked === undefined ? "menuitem" : "menuitemcheckbox"}
            aria-checked={checked}
            className="d4-menu-item"
            disabled={disabled}
            onClick={() => {
              onClose(true);
              onSelect();
            }}
          >
            <Icon aria-hidden />
            <span>{text}</span>
            {checked ? <IconCheck className="d4-menu-ck" aria-hidden /> : null}
          </button>
        </React.Fragment>
      ))}
    </div>,
    document.body,
  );
}

/** Botão "⋯" com menu (protótipo `card-menu`): setas, Home, End, Esc e foco de volta no botão. */
export function D4Menu({
  label,
  menuLabel,
  items,
  className,
  icon: TriggerIcon = IconDotsVertical,
}: {
  /** Nome do botão para leitor de tela. */
  label: string;
  menuLabel: string;
  items: D4MenuItem[];
  className?: string;
  icon?: TablerIcon;
}) {
  const [pos, setPos] = React.useState<{ top: number; left: number } | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  // O menu não acompanha a rolagem: some quando o botão sai do lugar.
  React.useEffect(() => {
    if (!pos) return;
    const start = triggerRef.current?.getBoundingClientRect();
    const onScroll = () => {
      const now = triggerRef.current?.getBoundingClientRect();
      if (!start || !now || Math.abs(now.top - start.top) + Math.abs(now.left - start.left) > 1) setPos(null);
    };
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [pos]);

  function toggle() {
    const r = triggerRef.current?.getBoundingClientRect();
    if (pos || !r) return setPos(null);
    const height = menuHeight(items);
    setPos({
      top: r.bottom + 6 + height > window.innerHeight ? Math.max(8, r.top - 6 - height) : r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - MENU_W - 8)),
    });
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={cn("d4-btn", className)}
        data-variant="icon"
        aria-haspopup="menu"
        aria-expanded={Boolean(pos)}
        aria-label={label}
        onClick={toggle}
      >
        <TriggerIcon aria-hidden />
      </button>
      {pos ? (
        <MenuPopup
          pos={pos}
          label={menuLabel}
          items={items}
          anchorRef={triggerRef}
          onClose={(refocus) => {
            setPos(null);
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
  const height = menuHeight(items);
  return (
    <MenuPopup
      pos={{
        top: y + height > window.innerHeight - 8 ? Math.max(8, y - height) : y,
        left: Math.max(8, x + MENU_W > window.innerWidth - 8 ? x - MENU_W : x),
      }}
      label={label}
      items={items}
      onClose={onClose}
    />
  );
}
