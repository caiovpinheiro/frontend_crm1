"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { IconX as X } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { DialogContentD4 } from "@/components/ui/dialog-d4";
import { DialogContext, useDialogContext } from "@/components/ui/dialog-context";
import { DialogDiscardPrompt } from "@/components/ui/dialog-discard";
import { ModalPortalContext } from "@/components/ui/modal-portal-context";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export interface DialogProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Só D4: ação em andamento; X, Esc e clique fora não fecham. */
  busy?: boolean;
  /** Só D4: há alteração não salva; fechar pergunta "Descartar alterações?".
   * O botão Cancelar entra na regra usando `useDialogRequestClose`. */
  dirty?: boolean;
  children: React.ReactNode;
}

function Dialog({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  busy = false,
  dirty = false,
  children,
}: DialogProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : uncontrolledOpen;
  // Clique que abre o modal já passou do pointerdown. O `<dialog>` sobe
  // pra top-layer e o mesmo pointerup/click é retargetado no backdrop
  // ou no X — sem um gate, abre e fecha no mesmo gesto. Só libera
  // dismiss no próximo pointerdown, com o modal já aberto.
  const allowDismiss = React.useRef(false);
  const d4 = useUiD4Active();

  React.useEffect(() => {
    if (!open) {
      allowDismiss.current = false;
      return;
    }
    allowDismiss.current = false;
    const unlock = () => {
      allowDismiss.current = true;
    };
    window.addEventListener("pointerdown", unlock, { capture: true, once: true });
    // Só na D4: qualquer tecla também libera (quem abriu pelo teclado precisa
    // conseguir fechar). `repeat` é a tecla que abriu, ainda apertada.
    const unlockKey = (e: KeyboardEvent) => {
      if (!e.repeat) unlock();
    };
    if (d4) window.addEventListener("keydown", unlockKey, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlockKey, true);
    };
  }, [open, d4]);

  const canDismiss = React.useCallback(() => allowDismiss.current, []);

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!next && !allowDismiss.current) return;
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  const [asking, setAsking] = React.useState(false);
  // Fechou por fora (salvou, trocou de rota): a pergunta não sobrevive.
  if (asking && !open) setAsking(false);

  const requestClose = React.useCallback(() => {
    if (d4) {
      if (!allowDismiss.current || busy) return;
      if (dirty) {
        setAsking(true);
        return;
      }
    }
    setOpen(false);
  }, [d4, busy, dirty, setOpen]);

  const value = React.useMemo(
    () => ({ open, onOpenChange: setOpen, canDismiss, requestClose, busy }),
    [open, setOpen, canDismiss, requestClose, busy]
  );

  return (
    <DialogContext.Provider value={value}>
      {children}
      {d4 && asking ? (
        <DialogDiscardPrompt
          onAnswer={(discard) => {
            setAsking(false);
            if (discard) setOpen(false);
          }}
        />
      ) : null}
    </DialogContext.Provider>
  );
}

/**
 * Pedido de fechar para botões próprios da janela (Cancelar): respeita `busy`
 * e `dirty` na D4; na interface atual só fecha. Use dentro de `<Dialog>`.
 */
function useDialogRequestClose(): () => void {
  return useDialogContext("useDialogRequestClose").requestClose;
}

/**
 * Presets de largura pra padronizar modais no app inteiro. Antes cada
 * tela passava `panelClassName="sm:max-w-md"` / `max-w-lg` / etc. de
 * forma inconsistente e o UX ficava "ilha no canto" em monitores
 * grandes quando a modal era pequena demais pro conteúdo.
 *
 * Escolha pela complexidade do formulário:
 * - sm  ~384px : confirmações (AlertDialog), 1-2 campos
 * - md  ~512px : formulário curto (3-5 campos, uma coluna)
 * - lg  ~672px : formulário médio (até 10 campos, grid 2 colunas)
 * - xl  ~896px : formulário complexo (wizard, configuração ampla)
 * - 2xl ~1152px: builders, previews lado-a-lado
 */
export type DialogSize = "sm" | "md" | "lg" | "xl" | "2xl";

const DIALOG_SIZE_CLASS: Record<DialogSize, string> = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  "2xl": "max-w-6xl",
};

export interface DialogContentProps
  extends Omit<React.HTMLAttributes<HTMLDialogElement>, "children"> {
  children: React.ReactNode;
  /** Preset de largura (default: "md"). Chamadores podem ainda
   * sobrescrever via `panelClassName="max-w-..."` — o twMerge no `cn`
   * garante que a última classe vence. */
  size?: DialogSize;
  /** Classes extras no painel (shell arredondado: borda, bg, tamanho,
   * shadow). Útil pra sobrescrever largura/cor de fundo por modal. */
  panelClassName?: string;
  /** Classes extras no wrapper de scroll interno (padding, gap, overflow).
   * Modais full-bleed que gerenciam o próprio padding/scroll passam
   * `bodyClassName="p-0 gap-0"` aqui. Default: `grid gap-4 p-6`. */
  bodyClassName?: string;
  /** Aceito por compat com o editor de fluxo (shadcn). Sem efeito aqui. */
  showCloseButton?: boolean;
}

const DialogContentClassic = React.forwardRef<HTMLDialogElement, DialogContentProps>(
  ({ className, children, size = "md", panelClassName, bodyClassName, showCloseButton: _showCloseButton, ...props }, ref) => {
    const { open, onOpenChange, canDismiss } = useDialogContext("DialogContent");
    const internalRef = React.useRef<HTMLDialogElement | null>(null);
    // Nó publicado no contexto de portal: popovers/menus (DropdownGlass) portam
    // pra dentro do `<dialog>` (top-layer) em vez do body, senão ficam atrás do
    // backdrop e os cliques são interceptados pelo modal.
    const [portalNode, setPortalNode] = React.useState<HTMLDialogElement | null>(
      null
    );

    const leavingTopLayer = React.useRef(false);
    const setRefs = React.useCallback(
      (node: HTMLDialogElement | null) => {
        if (node === null) {
          const prev = internalRef.current;
          if (prev?.open) {
            leavingTopLayer.current = true;
            try {
              prev.close();
            } catch {
              /* já saiu da top-layer */
            }
            leavingTopLayer.current = false;
          }
        }
        internalRef.current = node;
        setPortalNode(node);
        if (typeof ref === "function") ref(node);
        else if (ref != null)
          (ref as React.MutableRefObject<HTMLDialogElement | null>).current =
            node;
      },
      [ref]
    );

    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);

    // Reexecuta quando `mounted` fica true — o portal só existe após isso.
    // rAF: showModal depois do evento atual, pra o clique do gatilho
    // não cair no backdrop. O gate `canDismiss` é o que impede o close.
    React.useEffect(() => {
      if (!mounted) return;
      const el = internalRef.current;
      if (!el) return;
      if (open) {
        const raf = requestAnimationFrame(() => {
          if (!el.isConnected) return;
          if (!el.open) {
            try {
              el.showModal();
            } catch {
              /* already open / not connected */
            }
          }
        });
        return () => cancelAnimationFrame(raf);
      }
      if (el.open) {
        el.close();
      }
    }, [open, mounted]);

    React.useEffect(() => {
      if (!mounted || !open) return;
      const el = internalRef.current;
      if (!el) return;
      const onClose = () => {
        if (leavingTopLayer.current) return;
        if (!canDismiss()) {
          if (!el.open && el.isConnected) {
            try {
              el.showModal();
            } catch {
              /* ignore */
            }
          }
          return;
        }
        onOpenChange?.(false);
      };
      el.addEventListener("close", onClose);
      return () => el.removeEventListener("close", onClose);
    }, [open, mounted, onOpenChange, canDismiss]);

    const onDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
      if (e.target !== internalRef.current) return;
      if (!canDismiss()) return;
      onOpenChange?.(false);
    };

    // Fechado: some do DOM. Um `<dialog>` invisível com `fixed inset-0 z-50`
    // (wizard/playground sempre montados) interceptava o clique do lápis —
    // o editor abria e o mesmo clique caía no backdrop e fechava.
    if (!mounted || !open) return null;

    return createPortal(
      <dialog
        ref={setRefs}
        data-d4-part="dlg"
        className={cn(
          // `<dialog>` nativo tem estilos do UA (margin: auto, border,
          // etc.) que já tentam centralizar, mas tiramos tudo pra o
          // nosso wrapper controlar layout. `h-full w-full` garante
          // que, mesmo se algum agente de acessibilidade/tema ignorar
          // `open:flex`, o backdrop continue ocupando a tela toda.
          "fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0",
          "backdrop:bg-black/30 backdrop:backdrop-blur-md",
          "open:flex open:items-center open:justify-center open:p-4",
          className
        )}
        onClick={onDialogClick}
        onCancel={(e) => {
          e.preventDefault();
          if (!canDismiss()) return;
          onOpenChange?.(false);
        }}
        {...props}
      >
        <div
          role="document"
          data-d4-part="dlg-panel"
          className={cn(
            // Painel base glass (DS v2):
            // - radius via token --radius-2xl
            // - superfície via --glass-bg-modal (dark automático)
            // - max-h dinâmico acompanha o viewport mobile (100dvh)
            //
            // IMPORTANTE: `overflow-hidden` (nao auto) fica NESTE nivel pra
            // recortar a scrollbar do wrapper interno no formato dos cantos
            // arredondados. Se o scroll ficasse aqui (elemento arredondado),
            // a scrollbar — que e um retangulo reto — vazaria pelos cantos
            // superior/inferior direito, parecendo estar "fora" da modal.
            // O scroll real acontece no wrapper interno abaixo.
            "relative z-50 mx-auto my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[opacity,transform] duration-200",
            DIALOG_SIZE_CLASS[size],
            panelClassName
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <ModalPortalContext.Provider value={portalNode}>
            {/* Wrapper de scroll: aqui vive o overflow-y-auto + padding. Como
                o pai tem overflow-hidden + rounded, a scrollbar deste wrapper
                fica recortada no formato dos cantos (nunca "fora"). O `p-6`
                garante que o conteudo respira e a scrollbar fica encostada
                na borda interna, nao no canto arredondado. Modais full-bleed
                sobrescrevem via bodyClassName (ex: p-0 gap-0). */}
            <div
              className={cn(
                "grid min-h-0 flex-1 gap-4 overflow-y-auto overflow-x-hidden p-6",
                bodyClassName
              )}
            >
              {children}
            </div>
          </ModalPortalContext.Provider>
        </div>
      </dialog>,
      document.body
    );
  }
);
DialogContentClassic.displayName = "DialogContentClassic";

const DialogContent = React.forwardRef<HTMLDialogElement, DialogContentProps>(
  (props, ref) => {
    const d4 = useUiD4Active();
    return d4 ? <DialogContentD4 ref={ref} {...props} /> : <DialogContentClassic ref={ref} {...props} />;
  }
);
DialogContent.displayName = "DialogContent";

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-d4-part="dlg-head"
    className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-d4-part="dlg-foot"
    className={cn(
      "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h2
    ref={ref}
    data-d4-part="dlg-title"
    className={cn("font-display text-lg font-bold leading-tight tracking-tight text-[var(--text-primary)]", className)}
    {...props}
  />
));
DialogTitle.displayName = "DialogTitle";

const DialogDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    data-d4-part="dlg-desc"
    className={cn("text-sm text-[var(--text-muted)]", className)}
    {...props}
  />
));
DialogDescription.displayName = "DialogDescription";

export interface DialogCloseProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

const DialogClose = React.forwardRef<HTMLButtonElement, DialogCloseProps>(
  ({ className, children, type = "button", onClick, ...props }, ref) => {
    const { onOpenChange, canDismiss, requestClose, busy } = useDialogContext("DialogClose");
    const d4 = useUiD4Active();
    return (
      <button
        ref={ref}
        type={type}
        data-d4-part="dlg-close"
        className={cn(
          "absolute end-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none",
          className
        )}
        aria-label="Fechar"
        aria-disabled={d4 && busy ? true : undefined}
        onClick={(e) => {
          onClick?.(e);
          if (d4) {
            if (!e.defaultPrevented) requestClose();
            return;
          }
          if (!e.defaultPrevented && canDismiss()) onOpenChange?.(false);
        }}
        {...props}
      >
        {children ?? <X className="size-4" />}
      </button>
    );
  }
);
DialogClose.displayName = "DialogClose";

export {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
  useDialogRequestClose,
};
