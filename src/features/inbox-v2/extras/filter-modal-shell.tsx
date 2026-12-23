"use client";

/*
 * Moldura da janela clássica de filtros da Inbox (rascunho + "Aplicar filtros").
 * Fica em arquivo próprio para que `filter-panel.tsx` (que abre a janela por
 * portal) não junte portal + camada fixa; a interface nova (D4) usa D4FilterPanel.
 */

import * as React from "react";
import { IconAdjustmentsHorizontal as SlidersHorizontal, IconCheck, IconX as X } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { ModalPortalContext } from "@/components/ui/modal-portal-context";

export function InboxFilterModalShell({
  title,
  onClose,
  draftCount,
  onClear,
  onApply,
  clearDisabled,
  wide,
  children,
}: {
  title: string;
  onClose: () => void;
  draftCount: number;
  onClear: () => void;
  onApply: () => void;
  clearDisabled: boolean;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const [portalNode, setPortalNode] = React.useState<HTMLDivElement | null>(null);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-(--z-popover) flex items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-md"
        onMouseDown={onClose}
        aria-hidden
      />
      <div
        ref={setPortalNode}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "relative flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-lg)] backdrop-blur-xl",
          wide ? "h-[min(84vh,720px)] max-w-[980px]" : "h-[min(92dvh,100%)] max-w-lg",
        )}
      >
        <ModalPortalContext.Provider value={portalNode}>
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--glass-border-subtle)] px-5 py-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-enterprise-bg)] text-[var(--brand-primary)]">
                <SlidersHorizontal className="size-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[16px] font-bold tracking-tight text-[var(--text-primary)]">
                    {title}
                  </h2>
                  {draftCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand-primary)] px-1.5 font-display text-[10px] font-bold text-white">
                      {draftCount}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-body text-[12px] text-[var(--text-muted)]">
                  Ordenação, responsável, canal, etapa, origem e tags
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)]"
              aria-label="Fechar"
            >
              <X className="size-4" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-hidden">{children}</div>

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--glass-border-subtle)] bg-[var(--glass-bg-panel)] px-5 py-3">
            <p className="font-body text-[12px] text-[var(--text-muted)]">
              <b className="font-semibold text-[var(--brand-primary)]">{draftCount}</b>{" "}
              critérios selecionados
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onClear}
                disabled={clearDisabled}
                className="inline-flex h-9 items-center rounded-[var(--radius-md)] px-3 font-display text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-40"
              >
                Limpar tudo
              </button>
              <button
                type="button"
                onClick={onApply}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--brand-primary)] px-4 font-display text-[12px] font-bold text-white shadow-[0_4px_12px_rgba(91,111,245,0.35)] transition-opacity hover:opacity-90"
              >
                <IconCheck size={13} />
                Aplicar filtros
              </button>
            </div>
          </footer>
        </ModalPortalContext.Provider>
      </div>
    </div>
  );
}
