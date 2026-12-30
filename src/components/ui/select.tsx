"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconChevronDown as ChevronDown } from "@tabler/icons-react";

import { useModalPortalContainer } from "@/components/ui/modal-portal-context";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";
import { d4PortalZoom, d4LayoutRect, d4Viewport } from "@/lib/ui-variant";

export interface SelectNativeProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {}

const SelectNative = React.forwardRef<HTMLSelectElement, SelectNativeProps>(
  ({ className, children, disabled, ...props }, ref) => {
    return (
      <div
        className={cn(
          "relative grid w-full items-center [&>select]:col-start-1 [&>select]:row-start-1"
        )}
      >
        <select
          ref={ref}
          disabled={disabled}
          className={cn(
            // Padrão filtro/segmento — contorno leve + hover primary-soft.
            "col-start-1 row-start-1 flex h-9 w-full appearance-none rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-modal,#fff)] py-1 ps-3 pe-9 font-display text-[12.5px] font-semibold text-[var(--text-primary)] shadow-none outline-none transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-50",
            "focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]/40",
            "aria-invalid:border-[var(--color-danger)] aria-invalid:ring-[var(--color-danger)]/20",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className={cn(
            "pointer-events-none col-start-1 row-start-1 ms-auto me-2.5 size-4 justify-self-end text-[var(--text-muted)]",
            disabled && "opacity-50"
          )}
        />
      </div>
    );
  }
);
SelectNative.displayName = "SelectNative";

type SelectContextValue = {
  value?: string;
  onValueChange?: (value: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  labels: Record<string, React.ReactNode>;
  registerLabel: (value: string, label: React.ReactNode) => void;
  triggerRef: React.RefObject<HTMLDivElement | null>;
};

const SelectContext = React.createContext<SelectContextValue | null>(null);

function useSelectContext(component: string) {
  const ctx = React.useContext(SelectContext);
  if (!ctx) throw new Error(`${component} must be used within <Select>`);
  return ctx;
}

function Select({
  value,
  onValueChange,
  children,
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const [labels, setLabels] = React.useState<Record<string, React.ReactNode>>(
    {}
  );
  const triggerRef = React.useRef<HTMLDivElement>(null);
  const registerLabel = React.useCallback(
    (itemValue: string, label: React.ReactNode) => {
      setLabels((prev) =>
        prev[itemValue] === label ? prev : { ...prev, [itemValue]: label }
      );
    },
    []
  );

  return (
    <SelectContext.Provider
      value={{ value, onValueChange, open, setOpen, labels, registerLabel, triggerRef }}
    >
      <div ref={triggerRef} className="relative">{children}</div>
    </SelectContext.Provider>
  );
}

function SelectTrigger({
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { size?: "sm" | "default" }) {
  const { open, setOpen } = useSelectContext("SelectTrigger");
  return (
    <button
      type="button"
      data-slot="select-trigger"
      aria-expanded={open}
      className={cn(
        "flex h-9 w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      onClick={() => setOpen(!open)}
      {...props}
    >
      {children}
      <ChevronDown aria-hidden className="size-4 shrink-0 opacity-60" />
    </button>
  );
}

function SelectValue({
  placeholder,
  children,
  className,
}: {
  placeholder?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { value, labels } = useSelectContext("SelectValue");
  const shown = children ?? (value ? labels[value] : null) ?? placeholder;
  return (
    <span
      data-slot="select-value"
      className={cn("flex flex-1 truncate text-left", className)}
    >
      {shown}
    </span>
  );
}

function getNodeText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(getNodeText).join("");
  if (React.isValidElement(node)) {
    const child = (node.props as { children?: React.ReactNode }).children;
    return getNodeText(child);
  }
  return "";
}

function collectItemLabels(
  nodes: React.ReactNode,
  labels: Record<string, React.ReactNode>,
  register: (value: string, label: React.ReactNode) => void,
): void {
  React.Children.forEach(nodes, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === SelectItem) {
      const { value: itemValue, children: itemChildren } = child.props as {
        value?: string;
        children?: React.ReactNode;
      };
      if (itemValue == null) return;
      const text = getNodeText(itemChildren);
      // Só atualiza o estado se o rótulo mudou (evita re-renderizações em loop).
      if (!text || getNodeText(labels[itemValue]) !== text) {
        register(itemValue, itemChildren);
      }
    } else if (child.type === React.Fragment) {
      collectItemLabels(
        (child.props as { children?: React.ReactNode }).children,
        labels,
        register,
      );
    }
  });
}

/** Altura máxima da lista (antes `max-h-60`). */
const LIST_MAX_HEIGHT = 240;

function SelectContent({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const { open, setOpen, triggerRef, labels, registerLabel } =
    useSelectContext("SelectContent");
  const ref = React.useRef<HTMLDivElement>(null);
  const [position, setPosition] = React.useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
    up: boolean;
  } | null>(null);
  // Dentro de um modal/painel (<dialog> no top layer) a lista porta para
  // dentro dele; no body ela ficava atrás do backdrop e sem clique.
  const portalContainer = useModalPortalContainer();
  const d4 = useUiD4Active();

  React.useEffect(() => {
    collectItemLabels(children, labels, registerLabel);
  }, [children, labels, registerLabel]);

  React.useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = d4LayoutRect(trigger);
      const vh = d4Viewport().height;
      // Posição fixa = coordenadas da janela. Perto do fim da tela a lista
      // abria para baixo e ficava cortada: sem espaço embaixo, abre para cima,
      // e a altura acompanha o espaço que sobra.
      const margin = 8;
      const below = vh - rect.bottom - margin;
      const above = rect.top - margin;
      const wanted = Math.min(ref.current?.scrollHeight ?? LIST_MAX_HEIGHT, LIST_MAX_HEIGHT);
      const up = below < wanted && above > below;
      setPosition({
        ...(up ? { bottom: vh - rect.top } : { top: rect.bottom }),
        left: rect.left,
        width: rect.width,
        maxHeight: Math.max(120, Math.min(LIST_MAX_HEIGHT, up ? above : below)),
        up,
      });
    };
    updatePosition();
    const onDoc = (e: MouseEvent) => {
      const clickedTrigger = triggerRef.current?.contains(e.target as Node);
      const clickedContent = ref.current?.contains(e.target as Node);
      if (!clickedTrigger && !clickedContent) {
        setOpen(false);
      }
    };
    // Só D4: Esc fecha só a lista (sem isto fecharia a janela). Captura + preventDefault
    // seguram também o `cancel` nativo do <dialog>.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.querySelector<HTMLElement>('[data-slot="select-trigger"]')?.focus({ preventScroll: true });
    };
    if (d4) document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("mousedown", onDoc);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("mousedown", onDoc);
    };
  }, [open, setOpen, triggerRef, d4]);

  if (!open || !position) {
    return null;
  }
  return createPortal(
    <div
      ref={ref}
      data-slot="select-content"
      style={{
        ...d4PortalZoom(),
        position: "fixed",
        top: position.top,
        bottom: position.bottom,
        left: position.left,
        width: position.width,
        maxHeight: position.maxHeight,
        zIndex: 50,
      }}
      className={cn(
        position.up ? "mb-1" : "mt-1",
        "overflow-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md",
        className
      )}
      {...props}
    >
      {children}
    </div>,
    portalContainer ?? document.body,
  );
}

function SelectItem({
  value,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { value: string }) {
  const { value: selected, onValueChange, setOpen } =
    useSelectContext("SelectItem");

  return (
    <button
      type="button"
      data-slot="select-item"
      data-selected={selected === value || undefined}
      // Selecionado no tom da marca, com ✓. Antes usava --accent (areia),
      // cor de aviso/lead que destoava do resto do sistema.
      className={cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted",
        selected === value && "bg-primary/10 font-medium text-primary hover:bg-primary/15",
        className
      )}
      onClick={() => {
        onValueChange?.(value);
        setOpen(false);
      }}
      {...props}
    >
      <span className="min-w-0 flex-1">{children}</span>
      {selected === value && <IconCheck aria-hidden className="size-4 shrink-0" />}
    </button>
  );
}

export {
  SelectNative,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  useSelectContext,
};
