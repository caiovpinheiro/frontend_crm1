"use client";

/**
 * Peças da nova interface (D4) das janelas de escolha do campo de mensagem:
 * Respostas rápidas (/), Modelos internos e Executar automação. Só desenho —
 * quem monta decide dados, busca e o que acontece ao escolher.
 * Janela da base (`Dialog`), busca à esquerda do corpo e lista em cartões.
 */
import * as React from "react";
import { IconLoader2, IconSearch } from "@tabler/icons-react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useScrollRegionProps } from "@/components/ui/use-scroll-region";
import { cn } from "@/lib/utils";

export function InboxPickerDialogD4({
  open,
  onClose,
  title,
  description,
  search,
  footer,
  wide = false,
  maxHeight,
  dialogClassName,
  dialogStyle,
  panelClassName,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  /** Campo de busca (fixo acima da lista). */
  search?: React.ReactNode;
  footer?: React.ReactNode;
  /** Largura do protótipo: 560 px nas listas de modelos; 680 px em Automações. */
  wide?: boolean;
  /** Altura máxima do protótipo em px CSS: 666 (Modelos internos) ou 692 (Automações); a lista rola por dentro. Sem ela, até a altura da tela. */
  maxHeight?: 666 | 692;
  /** Classe e estilo no `<dialog>` (ex.: menu "/" ancorado acima do campo de mensagem). */
  dialogClassName?: string;
  dialogStyle?: React.CSSProperties;
  panelClassName?: string;
  children: React.ReactNode;
}) {
  const [body, setBody] = React.useState<HTMLDivElement | null>(null);
  const scrollProps = useScrollRegionProps(body, open);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        size="lg"
        className={dialogClassName}
        style={dialogStyle}
        panelClassName={cn(
          wide ? "max-w-[680px]" : "max-w-[560px]",
          maxHeight === 666 && "max-h-[min(666px,calc((100dvh-48px)/var(--d-scale,1)))]",
          maxHeight === 692 && "max-h-[min(692px,calc((100dvh-48px)/var(--d-scale,1)))]",
          panelClassName,
        )}
        bodyClassName="flex flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="shrink-0 px-6 pb-2 pe-[72px] pt-6">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogClose />
        {search ? <div className="shrink-0 px-6 pb-3 pt-2">{search}</div> : null}
        <div
          ref={setBody}
          {...scrollProps}
          data-d4-part="dlg-body"
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 py-2"
        >
          {children}
        </div>
        {footer ? <DialogFooter className="shrink-0 px-6 pb-6 pt-4 sm:justify-start">{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}

/** Busca da janela: caixa de 44 px; vira combobox quando `listId` aponta a lista. */
export const InboxPickerSearchD4 = React.forwardRef<
  HTMLInputElement,
  {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    label: string;
    listId?: string;
    /** Tipo da lista ligada ao campo; `grid` quando cada linha tem mais de um alvo. */
    popup?: "listbox" | "grid";
    activeId?: string;
    onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
    trailing?: React.ReactNode;
  }
>(function InboxPickerSearchD4(
  { value, onChange, placeholder, label, listId, popup, activeId, onKeyDown, trailing },
  ref,
) {
  return (
    <label className="d4-search w-full!">
      <IconSearch className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        ref={ref}
        type="search"
        value={value}
        autoComplete="off"
        aria-label={label}
        placeholder={placeholder}
        role={listId ? "combobox" : undefined}
        aria-expanded={listId ? true : undefined}
        aria-haspopup={listId ? popup : undefined}
        aria-controls={listId}
        aria-autocomplete={listId ? "list" : undefined}
        aria-activedescendant={activeId}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        className="h-full min-w-0 flex-1 border-0 bg-transparent! p-0 text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
      {trailing}
    </label>
  );
});

export function InboxPickerSectionD4({
  label,
  count,
  icon,
  children,
}: {
  label: string;
  count?: number;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={label} className="pb-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {icon}
        <span>{label}</span>
        {typeof count === "number" ? <span className="tabular-nums font-medium">{count}</span> : null}
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

export function InboxPickerCardD4({
  icon,
  title,
  meta,
  preview,
  active,
  pending,
  disabled,
  trailing,
  optionId,
  asOption,
  onClick,
  onMouseEnter,
  onMouseDown,
}: {
  icon: React.ReactNode;
  title: string;
  meta?: React.ReactNode;
  preview: string;
  active?: boolean;
  pending?: boolean;
  disabled?: boolean;
  trailing?: React.ReactNode;
  optionId?: string;
  asOption?: boolean;
  onClick: () => void;
  onMouseEnter?: () => void;
  onMouseDown?: React.MouseEventHandler<HTMLButtonElement>;
}) {
  return (
    <button
      type="button"
      id={optionId}
      role={asOption ? "option" : undefined}
      aria-selected={asOption ? Boolean(active) : undefined}
      aria-busy={pending || undefined}
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseDown={onMouseDown}
      className={cn(
        "flex min-h-11 w-full items-start gap-3 rounded-xl border bg-card px-3.5 py-3 text-left transition-colors",
        "hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60",
        active ? "border-primary bg-secondary" : "border-border",
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {pending ? <IconLoader2 className="size-[18px] animate-spin" aria-hidden /> : icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title}</span>
          {meta}
          {trailing}
        </span>
        <span className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted-foreground">{preview}</span>
      </span>
    </button>
  );
}

export function InboxPickerStateD4({
  loading,
  error,
  onRetry,
  children,
}: {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  children?: React.ReactNode;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12" role="status" aria-label="Carregando">
        <IconLoader2 className="size-6 animate-spin text-muted-foreground" aria-hidden />
      </div>
    );
  }
  if (error) {
    return (
      <div className="py-10 text-center" role="alert">
        <p className="text-sm text-destructive">{error}</p>
        {onRetry ? (
          <button type="button" onClick={onRetry} className="mt-2 min-h-11 text-sm font-semibold text-primary hover:underline">
            Tentar de novo
          </button>
        ) : null}
      </div>
    );
  }
  return <div className="py-10 text-center text-sm text-muted-foreground">{children}</div>;
}
