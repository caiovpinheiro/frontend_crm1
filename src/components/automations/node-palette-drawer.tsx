"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { IconLayoutGridAdd } from "@tabler/icons-react";

import { useMediaQuery } from "@/hooks/use-media-query";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { UI_D4_CLASS } from "@/lib/ui-variant";
import { cn } from "@/lib/utils";

import type { ActionStepType } from "@/lib/automation-workflow";
import { NodePalette } from "./node-palette";

const PIN_KEY = "automations.blocksDrawer.pinned";

function readPinned(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PIN_KEY) === "1";
  } catch {
    return false;
  }
}

function writePinned(next: boolean) {
  try {
    window.localStorage.setItem(PIN_KEY, next ? "1" : "0");
  } catch {
    /* private mode / quota */
  }
}

/**
 * Gaveta esquerda de Blocos: pinada (dock, ocupa largura) ou solta
 * (overlay; fecha no clique fora / Escape / após arrastar). Default
 * unpinned+fechada — o canvas fica largo; a aba "Blocos" reabre.
 */
export function NodePaletteDrawer({
  onAdd,
}: {
  onAdd?: (type: ActionStepType, presetConfig?: Record<string, unknown>) => void;
}) {
  const d4 = useUiD4Active();
  const phone = useMediaQuery("(max-width: 760px)");
  const [pinnedPref, setPinned] = useState(false);
  // D4 no celular: a gaveta cobre o canvas, então não há o que fixar.
  const pinned = pinnedPref && !(d4 && phone);
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const isPinned = readPinned();
    setPinned(isPinned);
    // `open` acompanha o fixado para que desafixar não feche a gaveta. Só no
    // celular D4 a gaveta cobre o canvas e deve começar fechada; na clássica
    // o comportamento é o de sempre, em qualquer largura.
    const d4Phone =
      document.documentElement.classList.contains(UI_D4_CLASS) &&
      Boolean(window.matchMedia?.("(max-width: 760px)").matches);
    if (isPinned && !d4Phone) setOpen(true);
  }, []);

  const togglePinned = useCallback(() => {
    setPinned((prev) => {
      const next = !prev;
      writePinned(next);
      if (next) setOpen(true);
      return next;
    });
  }, []);

  const visible = pinned || open;

  // Fechada pelo teclado ou pelo "×" (D4): o foco volta para a aba "Blocos".
  const backToTabRef = useRef(false);
  useEffect(() => {
    if (!visible && backToTabRef.current) tabRef.current?.focus();
    backToTabRef.current = false;
  }, [visible]);

  useEffect(() => {
    if (pinned || !open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (drawerRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [pinned, open]);

  useEffect(() => {
    if (pinned || !open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      if (drawerRef.current?.contains(document.activeElement)) backToTabRef.current = true;
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pinned, open]);

  const add = onAdd
    ? (type: ActionStepType, presetConfig?: Record<string, unknown>) => {
        onAdd(type, presetConfig);
        if (!pinned) {
          // O botão clicado é desmontado com a gaveta: devolve o foco à aba
          // "Blocos" em vez de deixá-lo cair no body (adição pelo teclado).
          if (drawerRef.current?.contains(document.activeElement)) backToTabRef.current = true;
          setOpen(false);
        }
      }
    : undefined;

  if (d4) {
    return visible ? (
      <div
        id="automations-blocks-drawer"
        ref={drawerRef}
        role="region"
        aria-label="Blocos"
        className="d4-fx-pal"
        data-pinned={pinned || undefined}
        onDragEnd={() => {
          if (!pinned) setOpen(false);
        }}
      >
        <NodePalette
          variant="d4"
          pinned={pinned}
          onTogglePin={phone ? undefined : togglePinned}
          onClose={() => {
            backToTabRef.current = true;
            setOpen(false);
          }}
          onAdd={add}
        />
      </div>
    ) : (
      <button ref={tabRef} type="button" className="d4-fx-pal-tab" aria-expanded={false} onClick={() => setOpen(true)}>
        <IconLayoutGridAdd aria-hidden />
        <span>Blocos</span>
      </button>
    );
  }

  return (
    <>
      {!visible ? (
        <button
          type="button"
          aria-label="Blocos"
          aria-expanded={false}
          aria-controls="automations-blocks-drawer"
          onClick={() => setOpen(true)}
          className={cn(
            "absolute top-1/2 left-0 z-20 hidden -translate-y-1/2 md:flex",
            "h-28 w-8 items-center justify-center rounded-r-xl",
            "border border-l-0 border-[var(--glass-border)]",
            "bg-[var(--glass-bg-base)] text-[var(--text-primary)]",
            "shadow-[var(--glass-shadow-sm)] backdrop-blur-xl",
            "transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--brand-primary)]"
          )}
        >
          <span className="text-[11px] font-bold tracking-wide [writing-mode:vertical-lr] rotate-180">
            Blocos
          </span>
        </button>
      ) : null}

      <div
        id="automations-blocks-drawer"
        ref={drawerRef}
        aria-hidden={!visible}
        onDragEnd={() => {
          if (!pinned) setOpen(false);
        }}
        className={cn(
          "hidden min-h-0 md:flex",
          pinned
            ? "relative w-[240px] shrink-0"
            : cn(
                "absolute inset-y-0 left-0 z-30 w-[240px] shadow-[var(--glass-shadow-sm)]",
                "transition-transform motion-reduce:transition-none",
                open
                  ? "translate-x-0 duration-[var(--drawer-duration)] ease-[var(--ease-drawer-open)]"
                  : "-translate-x-full pointer-events-none duration-[var(--drawer-duration-close)] ease-[var(--ease-drawer-close)]"
              )
        )}
      >
        <NodePalette
          className="h-full w-full"
          pinned={pinned}
          onTogglePin={togglePinned}
          onAdd={add}
        />
      </div>
    </>
  );
}
