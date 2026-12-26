"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";

interface PaginationGlassProps {
  /** Texto legado à esquerda (quando não há `total` estruturado). */
  label?: string;
  /** Total de itens — renderiza badge circular + resumo à esquerda. */
  total?: number;
  entityLabel?: string;
  page?: number;
  lastPage?: number;
  canPrev?: boolean;
  canNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  className?: string;
  /** Valor atual de itens por página. Quando definido junto de `onPerPageChange`, renderiza o seletor. */
  perPage?: number;
  onPerPageChange?: (value: number) => void;
  /** Opções do seletor de itens por página. Default: 25, 50, 100. */
  perPageOptions?: readonly number[];
  /** Esconde os botões Anterior/Próxima (ex.: listas com scroll infinito). */
  showNav?: boolean;
  /** Total é piso (ex.: busca de contatos no teto 5000) — badge mostra "5.000+". */
  totalCapped?: boolean;
  /**
   * Nova interface (D4), opt-in por tela: rodapé do protótipo (`.lp-foot`):
   * "1–12 de 12 negócios", "Itens por página" e "Página X de Y".
   */
  variant?: "d4";
  /** Singular da entidade no D4 ("negócio") quando o total é 1. */
  entitySingular?: string;
  /** D4: `false` deixa o rodapé no fluxo, no fim da tabela (sem grudar no pé da tela). Padrão: gruda, como hoje. */
  sticky?: boolean;
}

const DEFAULT_PER_PAGE_OPTIONS = [25, 50, 100] as const;

/** Página de lista: cresce com as linhas; se a lista for curta, empurra o rodapé ao fundo. */
export const LIST_PAGE_PANE_CLASS = "flex w-full min-h-min min-w-0 flex-1 flex-col";

/**
 * Stack da lista: ocupa a coluna de conteúdo (`w-full`) e só cresce além
 * dela quando as colunas pedem (`min-w-max`, scroll-X da página).
 * Não usar `min-w-0` aqui — o `cn("w-max min-w-full", …)` das páginas
 * perdia o `min-w-full` no tailwind-merge e a tabela virava uma ilha.
 */
export const LIST_PAGE_STACK_CLASS = "w-full min-w-max";

/** Mesma escala da meta esquerda e do rótulo "Por página". */
const META_TEXT = "text-sm leading-relaxed text-muted-foreground";

export function PaginationGlass({
  label,
  total,
  entityLabel = "itens",
  page,
  lastPage,
  canPrev = false,
  canNext = false,
  onPrev,
  onNext,
  className,
  perPage,
  onPerPageChange,
  perPageOptions = DEFAULT_PER_PAGE_OPTIONS,
  showNav = true,
  totalCapped = false,
  variant,
  entitySingular,
  sticky = true,
}: PaginationGlassProps) {
  const showPerPage = perPage !== undefined && onPerPageChange !== undefined;
  const hasTotal = typeof total === "number";
  const paged =
    hasTotal && typeof page === "number" && typeof lastPage === "number";

  if (variant === "d4") {
    const pg = page ?? 1;
    const fmt = (n: number) => n.toLocaleString("pt-BR");
    const unit = total === 1 && entitySingular ? entitySingular : entityLabel;
    const from = hasTotal && total > 0 && perPage ? (pg - 1) * perPage + 1 : 0;
    const to = hasTotal && perPage ? Math.min(pg * perPage, total) : 0;
    return (
      <div data-pagination-glass data-d4-sticky={sticky ? undefined : "off"} className={cn("d4-lp-foot", className)}>
        <p className="d4-lp-count" aria-live="polite">
          {hasTotal ? (
            from > 0 ? (
              <>
                <strong>
                  {fmt(from)}–{fmt(to)}
                </strong>{" "}
                de {fmt(total)}
                {totalCapped ? "+" : ""} {unit}
              </>
            ) : (
              <>
                {fmt(total)} {unit}
              </>
            )
          ) : (
            label
          )}
        </p>
        <div className="d4-lp-ctl">
          {showPerPage ? (
            <label className="d4-lp-per">
              <span>Itens por página</span>
              <SelectSwitch
                className="d4-lp-select"
                d4Label="Itens por página"
                options={perPageOptions.map((opt) => ({ value: String(opt), label: String(opt) }))}
                value={String(perPage)}
                onValueChange={(v) => onPerPageChange?.(Number(v))}
              />
            </label>
          ) : null}
          {showNav ? (
            <nav className="d4-lp-nav" aria-label="Páginas">
              <button type="button" className="d4-btn" onClick={onPrev} disabled={!canPrev}>
                <ChevronLeft aria-hidden />
                <span>Anterior</span>
              </button>
              {paged ? (
                <span className="d4-lp-pg">
                  Página {fmt(pg)} de {fmt(lastPage)}
                </span>
              ) : null}
              <button type="button" className="d4-btn" onClick={onNext} disabled={!canNext}>
                <span>Próxima</span>
                <ChevronRight aria-hidden />
              </button>
            </nav>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div
      data-pagination-glass
      className={cn(
        "mt-auto flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-3 pb-6",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {hasTotal ? (
          <>
            <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-full border border-border bg-card px-2.5 text-sm font-semibold tabular-nums text-foreground">
              {total.toLocaleString("pt-BR")}
              {totalCapped ? "+" : ""}
            </span>
            <span className={META_TEXT}>
              {paged ? (
                <>
                  {entityLabel} · página{" "}
                  <span className="font-semibold text-foreground">{page}</span>
                  {" "}de{" "}
                  <span className="font-semibold text-foreground">{lastPage}</span>
                </>
              ) : (
                entityLabel
              )}
            </span>
          </>
        ) : label ? (
          <span className={cn("shrink-0", META_TEXT)}>{label}</span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
        {showPerPage && (
          <div className="flex items-center gap-2">
            <span className={cn("shrink-0", META_TEXT)}>Por página</span>
            <div className="flex items-center rounded-full border border-border bg-card p-1">
              {perPageOptions.map((opt) => {
                const active = opt === perPage;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onPerPageChange?.(opt)}
                    aria-pressed={active}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 text-sm font-semibold tabular-nums transition-colors",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {showNav && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              disabled={!canPrev}
              className={cn(
                "inline-flex items-center justify-center gap-1 rounded-full border border-border bg-card px-3 py-2 text-sm font-medium transition-colors",
                canPrev
                  ? "text-foreground hover:bg-muted/60"
                  : "cursor-not-allowed text-muted-foreground opacity-50",
              )}
            >
              <ChevronLeft size={14} className="shrink-0" />
              Anterior
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!canNext}
              className={cn(
                "inline-flex items-center justify-center gap-1 rounded-full border border-border bg-card px-3 py-2 text-sm font-medium transition-colors",
                canNext
                  ? "text-foreground hover:bg-muted/60"
                  : "cursor-not-allowed text-muted-foreground opacity-50",
              )}
            >
              Próxima
              <ChevronRight size={14} className="shrink-0" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
