"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { anyLayerOpen } from "@/components/crm/d4/d4-layer";
import {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DialogContext } from "@/components/ui/dialog-context";
import {
  escapeKeyHandler,
  useDialogLabels,
  useNativeCloseAsRequest,
  useOpenerFocusReturn,
  useShowModal,
} from "@/components/ui/dialog-d4-shared";
import { ModalPortalContext } from "@/components/ui/modal-portal-context";
import { registerTopDialog } from "@/components/ui/top-dialog";
import { useCloseGuard } from "@/components/ui/use-close-guard";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { useMediaQuery } from "@/hooks/use-media-query";
import { d4Scale } from "@/lib/ui-variant";
import { cn } from "@/lib/utils";

/**
 * Painel lateral da D4 (protótipo `.aside`, `dialog.sheet`, `d4-rs`). Três formas:
 *  - `column` (>= 1280 px): coluna na própria tela, NÃO modal, redimensionável (alça `role="separator"`).
 *  - `drawer`: gaveta modal à direita (`<dialog>`), cabeçalho e rodapé fixos, corpo rola. 380/420/540 px.
 *  - celular (<= 760 px): o `drawer` vira folha de baixo (alça, botões de 48 px, sobe com o teclado). Só CSS.
 * Abaixo de 1280 px, `variant="column"` cai para `drawer`.
 *
 * Aceita `busy` (X, Esc, fundo e Cancelar não fecham) e `dirty` ("Descartar alterações?"), pelo mesmo
 * `useCloseGuard` da janela. Dentro dele valem `DialogClose` e `useDialogRequestClose` (do `ui/dialog`).
 * Não busca nem grava dados e não conhece permissão.
 */

export type D4PanelSize = "sm" | "md" | "lg";
export type D4PanelVariant = "column" | "drawer";
export type D4PanelSide = "right" | "left";

/** Larguras do `drawer`, antes da escala `--d-scale`. */
/** Montado no cliente (no servidor, falso): sem setState em efeito. */
const noopSubscribe = () => () => {};

const WIDTH_CLASS: Record<D4PanelSize, string> = {
  sm: "w-[380px]",
  md: "w-[420px]",
  lg: "w-[540px]",
};

/* ───────────────────────── Gaveta (modal) ───────────────────────── */

export interface D4PanelDrawerProps
  extends Omit<React.HTMLAttributes<HTMLDialogElement>, "children" | "onChange"> {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Ação em andamento: X, Esc, fundo e Cancelar não fecham. */
  busy?: boolean;
  /** Alteração não salva: fechar pergunta "Descartar alterações?". */
  dirty?: boolean;
  /** `false` = clicar no fundo não fecha. Padrão: fecha. */
  dismissOnOutside?: boolean;
  /** Fechado, continua no DOM (a tela mantém o estado interno do conteúdo). Padrão: sai do DOM. */
  keepMounted?: boolean;
  side?: D4PanelSide;
  size?: D4PanelSize;
  /** Classes do painel (largura, altura, layout). Vencem as do padrão. */
  panelClassName?: string;
  children: React.ReactNode;
}

/**
 * Só a casca modal: `<dialog>`, painel, foco, Esc, fundo, trava de fechamento e contexto do `ui/dialog`.
 * O conteúdo é de quem chama (`ui/sheet`) ou de `D4Panel`.
 */
export const D4PanelDrawer = React.forwardRef<HTMLDialogElement, D4PanelDrawerProps>(function D4PanelDrawer(
  {
    open,
    onOpenChange,
    busy = false,
    dirty = false,
    dismissOnOutside = true,
    keepMounted = false,
    side = "right",
    size = "md",
    panelClassName,
    className,
    children,
    onKeyDown,
    onClick,
    onPointerDown,
    ...props
  },
  ref,
) {
  const { canDismiss, setOpen, requestClose, prompt } = useCloseGuard({ open, busy, dirty, onOpenChange });
  const value = React.useMemo(
    () => ({ open, onOpenChange: setOpen, canDismiss, requestClose, busy, dismissOnOutside }),
    [open, setOpen, canDismiss, requestClose, busy, dismissOnOutside],
  );

  const titleId = React.useId();
  const descId = React.useId();
  const nodeRef = React.useRef<HTMLDialogElement | null>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [node, setNode] = React.useState<HTMLDialogElement | null>(null);
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false);

  const leaving = React.useRef(false);
  const setRefs = React.useCallback(
    (el: HTMLDialogElement | null) => {
      if (!el && nodeRef.current?.open) {
        leaving.current = true;
        try {
          nodeRef.current.close();
        } finally {
          leaving.current = false;
        }
      }
      nodeRef.current = el;
      setNode(el);
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  useKeyboardInset(nodeRef, node !== null && open);
  const opener = useOpenerFocusReturn(open);
  useShowModal(node, open, panelRef, opener, leaving);
  useNativeCloseAsRequest(node, open, leaving, requestClose);
  React.useEffect(() => (node && open ? registerTopDialog(node) : undefined), [node, open]);
  useDialogLabels(node, titleId, descId);

  // Só fecha pelo fundo se o clique também começou nele e não havia menu/calendário aberto por cima.
  const pressedOutside = React.useRef(false);

  if (!mounted || (!open && !keepMounted)) return null;

  return (
    <DialogContext.Provider value={value}>
      {createPortal(
        <dialog
          ref={setRefs}
          data-d4-part="dlg"
          data-d4-drawer=""
          data-d4-side={side}
          className={cn(
            "fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0",
            "open:flex open:items-stretch",
            side === "left" ? "open:justify-start" : "open:justify-end",
            className,
          )}
          {...props}
          onPointerDown={(e) => {
            onPointerDown?.(e);
            pressedOutside.current = e.target === nodeRef.current && !anyLayerOpen();
          }}
          onClick={(e) => {
            onClick?.(e);
            if (e.defaultPrevented || !dismissOnOutside) return;
            if (e.target === nodeRef.current && pressedOutside.current) requestClose("outside");
          }}
          onKeyDown={(e) => escapeKeyHandler(() => nodeRef.current, requestClose, onKeyDown)(e)}
          onCancel={(e) => {
            // `cancel` de <input type="file"> borbulha até aqui.
            if (e.target !== nodeRef.current) return;
            e.preventDefault();
            requestClose("esc");
          }}
        >
          <div
            ref={panelRef}
            role="document"
            tabIndex={-1}
            data-d4-part="dlg-panel"
            data-d4-panel="drawer"
            className={cn(
              "relative z-50 flex h-[calc((100dvh-24px)/var(--d-scale,1))] max-w-[calc((100vw-24px)/var(--d-scale,1))] flex-col overflow-hidden",
              WIDTH_CLASS[size],
              panelClassName,
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <ModalPortalContext.Provider value={node}>{children}</ModalPortalContext.Provider>
          </div>
        </dialog>,
        document.body,
      )}
      {prompt}
    </DialogContext.Provider>
  );
});

/* ───────────────────────── Largura da coluna ───────────────────────── */

const STORE_PREFIX = "d4:rs:";
const storeListeners = new Set<() => void>();

function subscribeStore(cb: () => void) {
  storeListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    storeListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readStored(key: string): number | null {
  try {
    const n = parseInt(window.localStorage.getItem(STORE_PREFIX + key) ?? "", 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
function writeStored(key: string, n: number | null) {
  try {
    if (n == null) window.localStorage.removeItem(STORE_PREFIX + key);
    else window.localStorage.setItem(STORE_PREFIX + key, String(Math.round(n)));
  } catch {
    /* armazenamento indisponível */
  }
  storeListeners.forEach((l) => l());
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Largura da coluna. Lembrada (em `localStorage` `d4:rs:<chave>`, como o `d4-rs`) só se a tela passar `resizeKey`. */
function useColumnWidth(resizeKey: string | undefined, def: number, min: number, max: number) {
  const stored = React.useSyncExternalStore(
    subscribeStore,
    () => (resizeKey ? readStored(resizeKey) : null),
    () => null,
  );
  const [mem, setMem] = React.useState<number | null>(null);
  const [live, setLive] = React.useState<number | null>(null);
  const saved = resizeKey ? stored : mem;
  const width = live ?? clamp(saved ?? def, min, max);

  const commit = React.useCallback(
    (n: number | null) => {
      setLive(null);
      const next = n == null ? null : clamp(Math.round(n), min, max);
      if (resizeKey) writeStored(resizeKey, next);
      else setMem(next);
    },
    [resizeKey, min, max],
  );
  return { width, commit, setLive };
}

const STEP = 16;
const BIG = 32;

/** Alça `role="separator"`: arrastar, setas (±16, Shift ±32), Home/End, Enter ou duplo clique restauram. */
function ResizeHandle({
  width,
  min,
  max,
  side,
  label,
  controls,
  onLive,
  onCommit,
}: {
  width: number;
  min: number;
  max: number;
  side: D4PanelSide;
  label: string;
  controls: string;
  onLive: (n: number) => void;
  onCommit: (n: number | null) => void;
}) {
  const drag = React.useRef<{ x0: number; w0: number; w: number } | null>(null);
  const [dragging, setDragging] = React.useState(false);
  // Painel à direita: a alça está na borda esquerda; arrastar para a esquerda alarga.
  const sign = side === "right" ? -1 : 1;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ponteiro já solto */
    }
    drag.current = { x0: e.clientX, w0: width, w: width };
    setDragging(true);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    d.w = clamp(d.w0 + (sign * (e.clientX - d.x0)) / d4Scale(), min, max);
    onLive(d.w);
  };
  const end = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (d) onCommit(Math.round(d.w) === Math.round(d.w0) ? null : d.w);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter") {
      e.preventDefault();
      onCommit(null);
      return;
    }
    const d = e.shiftKey ? BIG : STEP;
    let w: number | null = null;
    // A seta move a alça para o lado dela: na coluna da direita, "←" alarga.
    if (e.key === "ArrowLeft") w = width + (side === "right" ? d : -d);
    else if (e.key === "ArrowRight") w = width + (side === "right" ? -d : d);
    else if (e.key === "Home") w = min;
    else if (e.key === "End") w = max;
    if (w == null) return;
    e.preventDefault();
    onCommit(clamp(w, min, max));
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      tabIndex={0}
      aria-label={label}
      aria-controls={controls}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(width)}
      aria-valuetext={`${Math.round(width)} px`}
      title="Arraste para ajustar a largura. Duplo clique restaura o padrão."
      data-d4-part="panel-rs"
      data-drag={dragging ? "" : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={(e) => {
        e.preventDefault();
        onCommit(null);
      }}
      onKeyDown={onKeyDown}
    />
  );
}

/* ───────────────────────── Peça pública ───────────────────────── */

export interface D4PanelProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  /** `drawer` (padrão): gaveta modal. `column`: coluna não modal a partir de 1280 px (abaixo, vira gaveta). */
  variant?: D4PanelVariant;
  /** Largura da gaveta: sm 380, md 420 (padrão), lg 540. */
  size?: D4PanelSize;
  side?: D4PanelSide;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Ícone à esquerda do título. */
  icon?: React.ReactNode;
  /** Botões extras no cabeçalho, ao lado do X (ex.: Fixar). */
  headerAccessory?: React.ReactNode;
  /** Rodapé fixo (Cancelar / ação). Sem ele não há rodapé. */
  footer?: React.ReactNode;
  busy?: boolean;
  dirty?: boolean;
  dismissOnOutside?: boolean;
  /** Gaveta fechada continua no DOM. */
  keepMounted?: boolean;
  /** Classes do corpo que rola. */
  bodyClassName?: string;
  /** Classes do painel (largura/altura da gaveta; a tela vence o padrão). */
  className?: string;
  /** Coluna: guarda a largura escolhida em `localStorage` sob esta chave. Sem chave, não lembra. */
  resizeKey?: string;
  /** Coluna: largura padrão, mínima e máxima em px (padrão 380, 240, 480 como o `d4-rs`). */
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  /** Coluna: nome da alça para leitor de tela. */
  resizeLabel?: string;
  children: React.ReactNode;
}

function PanelParts({
  title,
  description,
  icon,
  headerAccessory,
  footer,
  bodyClassName,
  children,
}: Pick<D4PanelProps, "title" | "description" | "icon" | "headerAccessory" | "footer" | "bodyClassName" | "children">) {
  return (
    <>
      <DialogHeader className={cn("shrink-0 px-6 pb-2 pe-[72px] pt-6", headerAccessory && "pe-28")}>
        <div className="flex items-start gap-3">
          {icon ? <span className="flex shrink-0 items-center justify-center">{icon}</span> : null}
          <div className="min-w-0">
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </div>
        </div>
      </DialogHeader>
      {headerAccessory ? <div className="absolute end-16 top-5 z-10">{headerAccessory}</div> : null}
      <DialogClose />
      <div
        data-d4-part="panel-body"
        className={cn("min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-6 py-4", bodyClassName)}
      >
        {children}
      </div>
      {footer ? <DialogFooter className="shrink-0 px-6 pb-6 pt-4">{footer}</DialogFooter> : null}
    </>
  );
}

function D4PanelColumn({
  open,
  onOpenChange,
  side = "right",
  busy = false,
  dirty = false,
  dismissOnOutside = true,
  className,
  resizeKey,
  defaultWidth = 380,
  minWidth = 240,
  maxWidth = 480,
  resizeLabel = "Redimensionar painel",
  ...parts
}: D4PanelProps) {
  const { canDismiss, setOpen, requestClose, prompt } = useCloseGuard({ open, busy, dirty, onOpenChange });
  const value = React.useMemo(
    () => ({ open, onOpenChange: setOpen, canDismiss, requestClose, busy, dismissOnOutside }),
    [open, setOpen, canDismiss, requestClose, busy, dismissOnOutside],
  );
  const id = React.useId();
  const titleId = React.useId();
  const descId = React.useId();
  const [node, setNode] = React.useState<HTMLElement | null>(null);
  const nodeRef = React.useRef<HTMLElement | null>(null);
  // `<aside>` dentro de outro marco (main, nav...) não pode ser "complementary" (axe): vira região com nome.
  const [nested, setNested] = React.useState(false);
  const setRef = React.useCallback((el: HTMLElement | null) => {
    nodeRef.current = el;
    setNode(el);
    setNested(Boolean(el?.parentElement?.closest('main, [role="main"], nav, [role="navigation"], aside, [role="complementary"], [role="region"], section[aria-label], section[aria-labelledby], header, footer')));
  }, []);
  useOpenerFocusReturn(open);
  useDialogLabels(node, titleId, descId);
  const { width, commit, setLive } = useColumnWidth(resizeKey, defaultWidth, minWidth, maxWidth);

  if (!open) return null;

  return (
    <DialogContext.Provider value={value}>
      <div
        data-d4-part="panel-col"
        data-d4-side={side}
        className={cn("d4-panel-col", className)}
        style={{ width }}
      >
        <ResizeHandle
          width={width}
          min={minWidth}
          max={maxWidth}
          side={side}
          label={resizeLabel}
          controls={id}
          onLive={setLive}
          onCommit={commit}
        />
        <aside
          ref={setRef}
          id={id}
          data-d4-part="dlg-panel"
          data-d4-panel="column"
          role={nested ? "region" : undefined}
          className="relative flex h-full flex-col overflow-hidden"
          onKeyDown={(e) => escapeKeyHandler(() => nodeRef.current, requestClose)(e)}
        >
          <PanelParts {...parts} />
        </aside>
      </div>
      {prompt}
    </DialogContext.Provider>
  );
}

export function D4Panel(props: D4PanelProps) {
  const wide = useMediaQuery("(min-width: 1280px)");
  if (props.variant === "column" && wide) return <D4PanelColumn {...props} />;
  const {
    variant: _variant,
    title,
    description,
    icon,
    headerAccessory,
    footer,
    bodyClassName,
    className,
    children,
    resizeKey: _k,
    defaultWidth: _d,
    minWidth: _mn,
    maxWidth: _mx,
    resizeLabel: _l,
    ...shell
  } = props;
  return (
    <D4PanelDrawer {...shell} panelClassName={className}>
      <PanelParts
        title={title}
        description={description}
        icon={icon}
        headerAccessory={headerAccessory}
        footer={footer}
        bodyClassName={bodyClassName}
      >
        {children}
      </PanelParts>
    </D4PanelDrawer>
  );
}
