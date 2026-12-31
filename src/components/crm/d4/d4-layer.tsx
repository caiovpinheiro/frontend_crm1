"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { useModalPortalContainer } from "@/components/ui/modal-portal-context";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { useSheetOpenMark } from "@/components/crm/d4/d4-sheet-open";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { d4Scale } from "@/lib/ui-variant";

/**
 * Camada flutuante da D4: o único motor de posição de menus, calendários e
 * popovers próprios. O Radix instalado só traz menu e dica (não há Popover), e
 * esses dois seguem com a posição deles; aqui fica o resto.
 *
 * Todas as medidas são px da janela. Quem desenha o painel decide a escala:
 * `D4Layer` aplica `--d-scale` por dentro; nos menus o `zoom` é do próprio elemento fixo.
 */
export type D4LayerSide = "top" | "bottom" | "left" | "right";
export type D4LayerAlign = "start" | "center" | "end";
export type D4LayerRect = { top: number; left: number; right: number; bottom: number };
export type D4LayerPlacement = { top: number; left: number; maxHeight: number; side: D4LayerSide };

const OPPOSITE: Record<D4LayerSide, D4LayerSide> = { top: "bottom", bottom: "top", left: "right", right: "left" };
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(min, v), Math.max(min, max));

/** Conta pura: abre no lado pedido, inverte só se o outro tiver mais espaço e nunca sai da margem. */
export function placeLayer({
  anchor,
  size,
  viewport,
  side = "bottom",
  align = "start",
  offset = 6,
  margin = 8,
  flip = true,
}: {
  anchor: D4LayerRect;
  /** Tamanho natural do conteúdo (sem corte de altura). */
  size: { width: number; height: number };
  viewport: { width: number; height: number };
  side?: D4LayerSide;
  align?: D4LayerAlign;
  offset?: number;
  margin?: number;
  flip?: boolean;
}): D4LayerPlacement {
  const room: Record<D4LayerSide, number> = {
    top: anchor.top - offset - margin,
    bottom: viewport.height - anchor.bottom - offset - margin,
    left: anchor.left - offset - margin,
    right: viewport.width - anchor.right - offset - margin,
  };
  const vertical = side === "top" || side === "bottom";
  const needed = vertical ? size.height : size.width;
  const used = flip && needed > room[side] && room[OPPOSITE[side]] > room[side] ? OPPOSITE[side] : side;

  const along = (start: number, end: number, length: number) =>
    align === "end" ? end - length : align === "center" ? (start + end - length) / 2 : start;

  if (vertical) {
    const maxHeight = Math.max(120, room[used]);
    const height = Math.min(size.height, maxHeight);
    return {
      side: used,
      maxHeight,
      top: clamp(
        used === "bottom" ? anchor.bottom + offset : anchor.top - offset - height,
        margin,
        viewport.height - height - margin,
      ),
      left: clamp(along(anchor.left, anchor.right, size.width), margin, viewport.width - size.width - margin),
    };
  }
  const maxHeight = viewport.height - margin * 2;
  return {
    side: used,
    maxHeight,
    top: clamp(
      along(anchor.top, anchor.bottom, Math.min(size.height, maxHeight)),
      margin,
      viewport.height - Math.min(size.height, maxHeight) - margin,
    ),
    left: clamp(
      used === "right" ? anchor.right + offset : anchor.left - offset - size.width,
      margin,
      viewport.width - size.width - margin,
    ),
  };
}

/** Gatilho (ref) ou ponto da janela (menu do botão direito). */
export type D4LayerAnchor = React.RefObject<HTMLElement | null> | { x: number; y: number };

function anchorRect(anchor: D4LayerAnchor): D4LayerRect | null {
  if ("x" in anchor) return { top: anchor.y, bottom: anchor.y, left: anchor.x, right: anchor.x };
  return anchor.current?.getBoundingClientRect() ?? null;
}

/**
 * Posição de um elemento `fixed` junto do gatilho; acompanha rolagem, tamanho
 * da janela e do conteúdo. `null` até a primeira medida (desenhe invisível).
 * `contentRef` aponta o elemento que rola; `scaled` diz que ele tem o `zoom` da D4.
 * `"self"`: o próprio elemento posicionado tem o `zoom` (menus), então a posição volta em px de layout.
 */
export function useLayerPosition(
  open: boolean,
  anchor: D4LayerAnchor,
  contentRef: React.RefObject<HTMLElement | null>,
  {
    side,
    align,
    offset,
    scaled = false,
  }: { side?: D4LayerSide; align?: D4LayerAlign; offset?: number; scaled?: boolean | "self" } = {},
): D4LayerPlacement | null {
  const [placement, setPlacement] = React.useState<D4LayerPlacement | null>(null);
  // Guarda também o elemento: com `asChild` (dica, menu) o React solta a ref do gatilho no mesmo
  // commit em que a camada sai, e `anchor.current` está nulo bem na hora de devolver o foco.
  const anchorRef = React.useRef(anchor);
  const anchorEl = React.useRef<HTMLElement | null>(null);
  const keepAnchor = () => {
    anchorRef.current = anchor;
    if (!("x" in anchor) && anchor.current) anchorEl.current = anchor.current;
  };
  React.useLayoutEffect(keepAnchor);
  React.useEffect(keepAnchor);

  React.useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = anchorRect(anchorRef.current);
      const content = contentRef.current;
      if (!rect || !content) return;
      const scale = scaled ? d4Scale() : 1;
      // scrollHeight é a altura natural mesmo com o corte de maxHeight aplicado.
      const border = content.offsetHeight - content.clientHeight;
      const placed = placeLayer({
        anchor: rect,
        size: { width: content.offsetWidth * scale, height: (content.scrollHeight + border) * scale },
        viewport: { width: document.documentElement.clientWidth, height: window.innerHeight },
        side,
        align,
        offset,
      });
      const next =
        scaled === "self"
          ? { ...placed, top: placed.top / scale, left: placed.left / scale, maxHeight: placed.maxHeight / scale }
          : placed;
      setPlacement((prev) =>
        prev &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.maxHeight === next.maxHeight &&
        prev.side === next.side
          ? prev
          : next,
      );
    };
    update();
    const raf = requestAnimationFrame(update);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    if (contentRef.current) ro?.observe(contentRef.current);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      setPlacement(null);
    };
  }, [open, side, align, offset, scaled, contentRef]);

  return open ? placement : null;
}

/* Camadas abertas, da mais antiga à mais nova: Esc fecha só a de cima. */
const openLayers: symbol[] = [];

/** Há camada da D4 aberta? A janela usa para o clique fora fechar primeiro a camada. */
export function hasOpenLayer(): boolean {
  return openLayers.length > 0;
}

/** Menu, calendário ou lista do `ui/select` (outra peça) aberto por cima: o Esc e o primeiro clique no fundo são dele. */
function foreignLayerOpen(): boolean {
  return Boolean(
    document.querySelector(
      '[data-date-picker-portal]:not([data-date-picker-portal="d4"]), [data-slot="select-content"], [data-radix-popper-content-wrapper] [data-state="open"]:not([role="tooltip"]):not(:has([role="tooltip"]))',
    ),
  );
}

/** Camada da D4 ou de outra peça (menu Radix, calendário) aberta: a janela deixa o clique no fundo para ela. */
export function anyLayerOpen(): boolean {
  return hasOpenLayer() || foreignLayerOpen();
}

/**
 * O toque no fundo escurecido fecha a folha já no `pointerdown`; o clique do MESMO
 * toque chega depois, quando o fundo sumiu, e cairia no que está atrás. Segura os
 * eventos de mouse desse toque (e só deles).
 */
function swallowTap() {
  const types = ["mousedown", "mouseup", "click"] as const;
  let timer = 0;
  const end = () => {
    window.clearTimeout(timer);
    for (const t of types) window.removeEventListener(t, swallow, true);
    window.removeEventListener("pointerdown", end, true);
    window.removeEventListener("pointercancel", end, true);
    window.removeEventListener("pointerup", late, true);
  };
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === "click") end();
  };
  // Toque longo ou arrastado não gera clique: não sobra trava para o próximo.
  const late = () => {
    timer = window.setTimeout(end, 500);
  };
  for (const t of types) window.addEventListener(t, swallow, true);
  window.addEventListener("pointerdown", end, true);
  window.addEventListener("pointercancel", end, true);
  window.addEventListener("pointerup", late, true);
}

/** O alvo é o fundo da folha (e não algo dentro dela)? */
const isBackdrop = (t: EventTarget | null) => t instanceof Element && t.matches(".d4-layer[data-sheet], .d4-menu-layer[data-sheet]");

export type D4LayerCloseReason = "esc" | "outside";

/**
 * Esc e clique fora. Devolve `onPointerDownCapture` para pôr no elemento da
 * camada: ele recebe também os cliques dos portais filhos (calendário, seleção
 * dentro do popover), que por isso não contam como "fora".
 */
export function useLayerDismiss(
  open: boolean,
  anchor: D4LayerAnchor,
  contentRef: React.RefObject<HTMLElement | null>,
  onClose: (reason: D4LayerCloseReason) => void,
): { onPointerDownCapture: () => void } {
  const inside = React.useRef(false);
  const latest = React.useRef({ anchor, onClose });
  React.useLayoutEffect(() => {
    latest.current = { anchor, onClose };
  });

  React.useEffect(() => {
    if (!open) return;
    const id = Symbol("d4-layer");
    openLayers.push(id);
    let timer = 0;
    const isTop = () => openLayers[openLayers.length - 1] === id;
    // Captura: canvas e janelas param a propagação. O veredito espera o React
    // marcar `inside`, que só acontece depois deste ouvinte.
    const onDown = (e: PointerEvent) => {
      const a = latest.current.anchor;
      if (!("x" in a) && a.current?.contains(e.target as Node)) return;
      inside.current = false;
      if (isBackdrop(e.target) && isTop()) swallowTap();
      timer = window.setTimeout(() => {
        if (!inside.current) latest.current.onClose("outside");
      }, 0);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || !isTop() || foreignLayerOpen()) return;
      // Janela aberta por cima da camada: o Esc é da janela.
      const dialog = e.target instanceof Element ? e.target.closest("dialog[open]") : null;
      if (dialog && !dialog.contains(contentRef.current)) return;
      // preventDefault segura o Esc nativo do <dialog>: a janela de trás fica.
      e.preventDefault();
      e.stopPropagation();
      latest.current.onClose("esc");
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      window.clearTimeout(timer);
      openLayers.splice(openLayers.indexOf(id), 1);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, contentRef]);

  return {
    onPointerDownCapture: React.useCallback(() => {
      inside.current = true;
    }, []),
  };
}

/** Controles que o Tab alcança dentro de uma camada. */
export const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export interface D4LayerProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "onPointerDownCapture" | "children"> {
  open: boolean;
  onClose: (reason: D4LayerCloseReason) => void;
  anchor: D4LayerAnchor;
  side?: D4LayerSide;
  align?: D4LayerAlign;
  offset?: number;
  /** No celular (<=760) vira folha de baixo com fundo escurecido. Padrão: sim. */
  sheet?: boolean;
  /** Foco ao abrir: o controle com `data-d4-autofocus` ou o 1º (no toque, o painel), ou nada. */
  autoFocus?: boolean;
  /** Ao fechar, devolver o foco ao gatilho se ele ainda estava aqui. */
  restoreFocus?: boolean;
  children: React.ReactNode;
}

/** Popover pronto: portal (dentro da janela aberta), posição, Esc, fora, foco e folha no celular. */
export function D4Layer({ open, ...props }: D4LayerProps) {
  const container = useModalPortalContainer();
  if (!open || typeof document === "undefined") return null;
  return createPortal(<LayerPanel {...props} />, container ?? document.body);
}

function LayerPanel({
  onClose,
  anchor,
  side,
  align,
  offset = 8,
  sheet = true,
  autoFocus = true,
  restoreFocus = true,
  className,
  children,
  onKeyDown,
  ...props
}: Omit<D4LayerProps, "open">) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const phone = useMediaQuery("(max-width: 760px)");
  const asSheet = sheet && phone;
  useSheetOpenMark(asSheet);
  const placement = useLayerPosition(!asSheet, anchor, panelRef, { side, align, offset, scaled: true });
  const dismiss = useLayerDismiss(true, anchor, panelRef, onClose);
  useKeyboardInset(rootRef, asSheet);
  const ready = asSheet || placement !== null;

  React.useEffect(() => {
    if (!ready || !autoFocus) return;
    const panel = panelRef.current;
    const touch = window.matchMedia?.("(pointer: coarse)").matches;
    const target = touch
      ? panel
      : (panel?.querySelector<HTMLElement>("[data-d4-autofocus]") ?? panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel);
    target?.focus({ preventScroll: true });
  }, [ready, autoFocus]);

  // O gatilho pode trocar enquanto a camada está aberta: vale o último.
  // Guarda também o elemento: com `asChild` (dica, menu) o React solta a ref do gatilho no mesmo
  // commit em que a camada sai, e `anchor.current` está nulo bem na hora de devolver o foco.
  const anchorRef = React.useRef(anchor);
  const anchorEl = React.useRef<HTMLElement | null>(null);
  const keepAnchor = () => {
    anchorRef.current = anchor;
    if (!("x" in anchor) && anchor.current) anchorEl.current = anchor.current;
  };
  React.useLayoutEffect(keepAnchor);
  React.useEffect(keepAnchor);
  React.useLayoutEffect(() => {
    const panel = panelRef.current;
    return () => {
      const a = anchorRef.current;
      const at = document.activeElement;
      // O foco já foi para outro campo: não roubar.
      if (!restoreFocus || "x" in a || (at && at !== document.body && !panel?.contains(at))) return;
      const el = a.current ?? anchorEl.current;
      // Âncora invisível (o painel saiu de um item de menu): o foco vai para o botão que abriu o menu.
      const back = el?.matches("[data-d4-anchor]") ? el.parentElement?.querySelector<HTMLElement>("button:not(:disabled)") : el;
      back?.focus({ preventScroll: true });
    };
  }, [restoreFocus]);

  return (
    <div
      ref={rootRef}
      className="d4-layer"
      data-sheet={asSheet || undefined}
      data-side={placement?.side}
      style={
        asSheet
          ? undefined
          : ({
              top: placement?.top ?? 0,
              left: placement?.left ?? 0,
              visibility: placement ? undefined : "hidden",
              "--d4-layer-h": placement ? `${placement.maxHeight}px` : undefined,
            } as React.CSSProperties)
      }
      onPointerDownCapture={(e) => {
        // Na folha, o próprio fundo é "fora".
        if (e.target !== e.currentTarget) dismiss.onPointerDownCapture();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={cn("d4-layer-panel", className)}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.key !== "Tab" || e.defaultPrevented) return;
          // Tab dá a volta na camada: a página atrás não é o próximo passo natural.
          const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
          const edge = e.shiftKey ? items[0] : items[items.length - 1];
          if (items.length && (document.activeElement === edge || document.activeElement === e.currentTarget)) {
            if (document.activeElement === e.currentTarget && !e.shiftKey) return;
            e.preventDefault();
            (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
          }
        }}
        {...props}
      >
        {children}
      </div>
    </div>
  );
}
