"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cva, type VariantProps } from "class-variance-authority";
import { IconX as X } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { D4PanelDrawer } from "@/components/crm/d4/d4-panel";
import { DialogContext } from "@/components/ui/dialog-context";
import { ModalPortalContext } from "@/components/ui/modal-portal-context";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

type SheetContextValue = {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  busy: boolean;
  dirty: boolean;
  dismissOnOutside: boolean;
};

const SheetContext = React.createContext<SheetContextValue | null>(null);

function useSheetContext(component: string) {
  const ctx = React.useContext(SheetContext);
  if (!ctx) {
    throw new Error(`${component} must be used within <Sheet>`);
  }
  return ctx;
}

export interface SheetProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Só D4: ação em andamento; X, Esc e clique fora não fecham. */
  busy?: boolean;
  /** Só D4: há alteração não salva; fechar pergunta "Descartar alterações?". */
  dirty?: boolean;
  /** Só D4: `false` = clicar no fundo não fecha. Padrão: fecha. */
  dismissOnOutside?: boolean;
  children: React.ReactNode;
}

function Sheet({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  busy = false,
  dirty = false,
  dismissOnOutside = true,
  children,
}: SheetProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : uncontrolledOpen;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  const value = React.useMemo(
    () => ({ open, onOpenChange: setOpen, busy, dirty, dismissOnOutside }),
    [open, setOpen, busy, dirty, dismissOnOutside]
  );

  return (
    <SheetContext.Provider value={value}>{children}</SheetContext.Provider>
  );
}

export interface SheetTriggerProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

const SheetTrigger = React.forwardRef<HTMLButtonElement, SheetTriggerProps>(
  ({ onClick, ...props }, ref) => {
    const { onOpenChange } = useSheetContext("SheetTrigger");
    return (
      <button
        ref={ref}
        type="button"
        {...props}
        onClick={(e) => {
          onClick?.(e);
          if (!e.defaultPrevented) onOpenChange?.(true);
        }}
      />
    );
  }
);
SheetTrigger.displayName = "SheetTrigger";

const sheetPanelVariants = cva(
  "relative z-50 grid gap-4 border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl transition-[transform,opacity] duration-300 ease-out",
  {
    variants: {
      side: {
        top: "w-full max-h-[85vh] rounded-b-[var(--radius-2xl)]",
        bottom: "w-full max-h-[85vh] rounded-t-[var(--radius-2xl)]",
        left: "h-full max-w-sm rounded-r-[var(--radius-2xl)]",
        right: "h-full max-w-sm rounded-l-[var(--radius-2xl)]",
      },
    },
    defaultVariants: {
      side: "right",
    },
  }
);

const sheetFlexVariants = cva("flex h-full w-full bg-transparent p-0", {
  variants: {
    side: {
      top: "flex-col items-stretch justify-start",
      bottom: "flex-col items-stretch justify-end",
      left: "flex-row items-stretch justify-start",
      right: "flex-row items-stretch justify-end",
    },
  },
  defaultVariants: { side: "right" },
});

export interface SheetContentProps
  extends Omit<React.HTMLAttributes<HTMLDialogElement>, "children">,
    VariantProps<typeof sheetPanelVariants> {
  children: React.ReactNode;
}

const SheetContentClassic = React.forwardRef<HTMLDialogElement, SheetContentProps>(
  ({ className, children, side = "right", ...props }, ref) => {
    const { open, onOpenChange } = useSheetContext("SheetContent");
    const internalRef = React.useRef<HTMLDialogElement | null>(null);
    // Nó publicado no contexto de portal: popovers/menus (DropdownGlass) portam
    // pra dentro do `<dialog>` (top-layer) em vez do body, senão ficam atrás do
    // backdrop e os cliques são interceptados pelo modal.
    const [portalNode, setPortalNode] = React.useState<HTMLDialogElement | null>(
      null
    );

    const setRefs = React.useCallback(
      (node: HTMLDialogElement | null) => {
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

    // Depende de `mounted`: no primeiro paint o portal ainda não existe
    // (return null acima). Sem isso, abrir um Sheet já montado com open=true
    // (ex.: EditContactDialog) chama este effect com el=null e nunca chama
    // showModal() de novo — o drawer fica invisível.
    React.useEffect(() => {
      if (!mounted) return;
      const el = internalRef.current;
      if (!el) return;
      if (open) {
        if (!el.open) el.showModal();
      } else if (el.open) {
        el.close();
      }
    }, [open, mounted]);

    React.useEffect(() => {
      const el = internalRef.current;
      if (!el) return;
      const onClose = () => onOpenChange?.(false);
      el.addEventListener("close", onClose);
      return () => el.removeEventListener("close", onClose);
    }, [onOpenChange]);

    const onBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) onOpenChange?.(false);
    };

    if (!mounted) return null;

    return createPortal(
      <dialog
        ref={setRefs}
        className={cn(
          "fixed inset-0 z-50 m-0 max-h-none max-w-none border-0 bg-transparent",
          "backdrop:bg-black/30 backdrop:backdrop-blur-md",
          "open:flex open:h-full open:w-full open:max-h-none open:max-w-none"
        )}
        onCancel={(e) => {
          e.preventDefault();
          onOpenChange?.(false);
        }}
        {...props}
      >
        <div
          className={cn(sheetFlexVariants({ side }))}
          onClick={onBackdropClick}
        >
          <div
            role="document"
            className={cn(sheetPanelVariants({ side }), "overflow-hidden p-6", className)}
            onClick={(e) => e.stopPropagation()}
          >
            <ModalPortalContext.Provider value={portalNode}>
              {children}
            </ModalPortalContext.Provider>
          </div>
        </div>
      </dialog>,
      document.body
    );
  }
);
SheetContentClassic.displayName = "SheetContentClassic";

/**
 * D4: gaveta modal do painel lateral (`crm/d4/d4-panel`). Mesma API. O conteúdo continua sendo o da tela
 * (SheetHeader, SheetTitle…); a gaveta dá a casca, o foco, o Esc, `busy` e `dirty`. Fechada, continua
 * no DOM (como a clássica), para o conteúdo manter o estado interno. Só `left` e `right`.
 */
const SheetContentD4 = React.forwardRef<HTMLDialogElement, SheetContentProps & { side: "left" | "right" }>(
  ({ className, children, side, ...props }, ref) => {
    const { open, onOpenChange, busy, dirty, dismissOnOutside } = useSheetContext("SheetContent");
    return (
      <D4PanelDrawer
        ref={ref}
        open={open}
        onOpenChange={onOpenChange}
        busy={busy}
        dirty={dirty}
        dismissOnOutside={dismissOnOutside}
        keepMounted
        side={side}
        panelClassName={cn("grid gap-4 p-6", className)}
        {...props}
      >
        {children}
      </D4PanelDrawer>
    );
  }
);
SheetContentD4.displayName = "SheetContentD4";

const SheetContent = React.forwardRef<HTMLDialogElement, SheetContentProps>(
  ({ side = "right", ...props }, ref) => {
    const d4 = useUiD4Active();
    if (d4 && (side === "right" || side === "left")) return <SheetContentD4 ref={ref} side={side} {...props} />;
    return <SheetContentClassic ref={ref} side={side} {...props} />;
  }
);
SheetContent.displayName = "SheetContent";

const SheetHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => {
  const d4 = useUiD4Active();
  return (
    <div
      {...(d4 ? { "data-d4-part": "dlg-head" } : null)}
      className={cn("flex flex-col gap-2 text-center sm:text-start", className)}
      {...props}
    />
  );
};
SheetHeader.displayName = "SheetHeader";

const SheetFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => {
  const d4 = useUiD4Active();
  return (
    <div
      {...(d4 ? { "data-d4-part": "dlg-foot" } : null)}
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    />
  );
};
SheetFooter.displayName = "SheetFooter";

const SheetTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => {
  const d4 = useUiD4Active();
  return (
    <h2
      ref={ref}
      {...(d4 ? { "data-d4-part": "dlg-title" } : null)}
      className={cn("font-display text-lg font-bold tracking-tight text-[var(--text-primary)]", className)}
      {...props}
    />
  );
});
SheetTitle.displayName = "SheetTitle";

const SheetDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => {
  const d4 = useUiD4Active();
  return (
    <p
      ref={ref}
      {...(d4 ? { "data-d4-part": "dlg-desc" } : null)}
      className={cn("text-sm text-[var(--text-muted)]", className)}
      {...props}
    />
  );
});
SheetDescription.displayName = "SheetDescription";

export interface SheetCloseProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

const SheetClose = React.forwardRef<HTMLButtonElement, SheetCloseProps>(
  ({ className, children, type = "button", onClick, ...props }, ref) => {
    const { onOpenChange } = useSheetContext("SheetClose");
    const d4 = useUiD4Active();
    // D4: o X passa pela trava da gaveta (`busy`, `dirty`, 1º gesto). Fora dela, fecha direto.
    const guard = React.useContext(DialogContext);
    return (
      <button
        ref={ref}
        type={type}
        {...(d4 ? { "data-d4-part": "dlg-close", "aria-disabled": guard?.busy ? true : undefined } : null)}
        className={cn(
          "absolute end-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none",
          className
        )}
        aria-label="Fechar"
        {...props}
        onClick={(e) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          if (d4 && guard) guard.requestClose("x");
          else onOpenChange?.(false);
        }}
      >
        {children ?? <X className="size-4" />}
      </button>
    );
  }
);
SheetClose.displayName = "SheetClose";

export {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
  SheetClose,
  sheetPanelVariants,
};
