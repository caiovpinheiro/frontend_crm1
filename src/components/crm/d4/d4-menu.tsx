"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { IconDotsVertical, type Icon as TablerIcon } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

const MENU_W = 248;

export interface D4MenuItem {
  label: string;
  icon: TablerIcon;
  onSelect: () => void;
  disabled?: boolean;
  /** Linha antes do item (ex.: separa "Excluir"). */
  separated?: boolean;
}

/** Botão "⋯" com menu (protótipo `card-menu`): setas, Home, End, Esc e foco de volta no botão. */
export function D4Menu({
  label,
  menuLabel,
  items,
  className,
}: {
  /** Nome do botão para leitor de tela. */
  label: string;
  menuLabel: string;
  items: D4MenuItem[];
  className?: string;
}) {
  const [pos, setPos] = React.useState<{ top: number; left: number } | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!pos) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !menuRef.current?.contains(t)) setPos(null);
    };
    // Menu fixo na tela: some quando a tela muda de tamanho ou o botão sai do lugar ao rolar.
    const close = () => setPos(null);
    const start = triggerRef.current?.getBoundingClientRect();
    const onScroll = () => {
      const now = triggerRef.current?.getBoundingClientRect();
      if (!start || !now || Math.abs(now.top - start.top) + Math.abs(now.left - start.left) > 1) setPos(null);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [pos]);

  function toggle() {
    const r = triggerRef.current?.getBoundingClientRect();
    if (pos || !r) return setPos(null);
    const height = items.length * 44 + items.filter((i) => i.separated).length * 12 + 16;
    setPos({
      top: r.bottom + 6 + height > window.innerHeight ? Math.max(8, r.top - 6 - height) : r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - MENU_W - 8)),
    });
  }

  function run(action: () => void) {
    setPos(null);
    triggerRef.current?.focus();
    action();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      setPos(null);
      triggerRef.current?.focus();
      return;
    }
    if (e.key === "Tab") return setPos(null);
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
        <IconDotsVertical aria-hidden />
      </button>
      {pos
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={menuLabel}
              className="d4-menu"
              style={{ position: "fixed", top: pos.top, left: pos.left, width: MENU_W, zIndex: "var(--z-popover)" }}
              onKeyDown={onKeyDown}
            >
              {items.map(({ label: text, icon: Icon, onSelect, disabled, separated }) => (
                <React.Fragment key={text}>
                  {separated ? <div className="d4-menu-sep" role="separator" /> : null}
                  <button type="button" role="menuitem" className="d4-menu-item" disabled={disabled} onClick={() => run(onSelect)}>
                    <Icon aria-hidden />
                    <span>{text}</span>
                  </button>
                </React.Fragment>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
