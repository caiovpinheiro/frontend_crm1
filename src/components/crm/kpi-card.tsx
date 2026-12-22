"use client";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

export const KPI_TONES = {
  brand: "bg-chip-blue-soft text-chip-blue",
  violet: "bg-chip-violet-soft text-chip-violet",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  orange: "bg-chip-orange-soft text-chip-orange",
  red: "bg-chip-red-soft text-chip-red",
  neutral: "bg-secondary text-muted-foreground",
} as const;

export type KpiTone = keyof typeof KPI_TONES;

/** Tom equivalente da nova interface (data-d4-tone). */
const KPI_D4_TONE: Record<KpiTone, string> = {
  brand: "info",
  violet: "ai",
  success: "success",
  warning: "warning",
  orange: "warning",
  red: "danger",
  neutral: "neutral",
};

/** Texto do valor para o `title` (só quando é texto/número). */
function textOf(value: React.ReactNode): string | undefined {
  return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
}

type KpiCardProps = {
  label: string;
  value: React.ReactNode;
  /** Texto auxiliar ao lado do valor (ex.: "de 5"). */
  hint?: string;
  /** Rótulo de estado presente ao lado do título (ex.: "hoje"). */
  badge?: string;
  /** Ajuda ao lado do título (ex.: ícone ? com explicação). */
  labelHint?: React.ReactNode;
  icon: React.ReactNode;
  tone?: KpiTone;
  /** Quando true, destaca o card (filtro/segmento ativo). */
  active?: boolean;
  /** Se passado, o card vira botão acionável. */
  onClick?: () => void;
  className?: string;
  /** Força o layout compacto (padding/ícone/valor menores) em qualquer breakpoint. */
  compact?: boolean;
  /**
   * Valor de texto longo (ex.: nome de motivo): até 2 linhas, nome completo no
   * `title`, e o `hint` desce para a linha de baixo em vez de espremer o valor.
   */
  wrapValue?: boolean;
};

/**
 * Mini-KPI do padrão Automações: ícone à esquerda + label sentence-case + valor.
 * Usado em Automações, Contatos e Empresas.
 */
export function KpiCard({
  label,
  value,
  hint,
  badge,
  labelHint,
  icon,
  tone = "brand",
  active = false,
  onClick,
  className,
  compact = false,
  wrapValue = false,
}: KpiCardProps) {
  const d4 = useUiD4Active();
  const classNames = cn(
    "flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all",
    "max-sm:gap-2.5 max-sm:p-3",
    compact && "gap-2.5 p-3",
    active
      ? "border-primary bg-primary/10"
      : "border-border bg-card",
    onClick &&
      !active &&
      "cursor-pointer hover:border-primary/30 hover:bg-secondary/50",
    className,
  );

  const body = (
    <>
      <span
        data-d4-part={d4 ? "kpi-ic" : undefined}
        data-d4-tone={d4 ? KPI_D4_TONE[tone] : undefined}
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl",
          "max-sm:size-9",
          compact && "size-9",
          KPI_TONES[tone],
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">
        {/*
         * Rótulo em até 2 linhas, quebrando só entre palavras (sem cortar
         * "Atendime/ntos"). Abaixo de `md` o selo ("período", "hoje") desce
         * para baixo do título em vez de espremê-lo nos cards 2×2.
         */}
        <p
          data-d4-part={d4 ? "kpi-l" : undefined}
          className={cn(
            "flex min-w-0 items-baseline gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground",
            badge && "max-md:flex-col max-md:items-start max-md:gap-0",
          )}
        >
          <span
            className="line-clamp-2 min-w-0 text-balance break-normal"
            title={label}
          >
            {label}
          </span>
          {labelHint ? <span className="inline-flex shrink-0 self-center">{labelHint}</span> : null}
          {badge ? (
            <span data-kpi-badge className="shrink-0 font-medium text-muted-foreground/80">
              {badge}
            </span>
          ) : null}
        </p>
        {wrapValue ? (
          <p className="mt-0.5 min-w-0 text-base font-bold leading-snug tracking-tight">
            <span className="line-clamp-2 break-words" title={textOf(value)}>
              {value}
            </span>
            {hint && (
              <small className="block break-words text-xs font-medium text-muted-foreground">
                {hint}
              </small>
            )}
          </p>
        ) : (
          <p
            data-d4-part={d4 ? "kpi-v" : undefined}
            className={cn(
              "mt-0.5 flex min-w-0 items-baseline gap-1.5 text-2xl font-bold tracking-tight",
              "max-sm:text-xl",
              compact && "text-xl",
            )}
          >
            <span className="min-w-0 truncate" title={textOf(value)}>
              {value}
            </span>
            {hint && (
              <small className="shrink-0 text-lg font-medium text-muted-foreground">
                {hint}
              </small>
            )}
          </p>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        data-d4-part={d4 ? "kpi" : undefined}
        className={classNames}
      >
        {body}
      </button>
    );
  }

  return <div data-d4-part={d4 ? "kpi" : undefined} className={classNames}>{body}</div>;
}

export type KpiSquareItem = {
  key: string;
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  /** Tom do ícone (padrão Contatos/Empresas). */
  tone?: KpiTone;
  /** Cor CSS alternativa ao tone (padrão Logs/Distribuição). */
  accent?: string;
  percent?: number;
  active?: boolean;
  onClick?: () => void;
};

const KPI_SQUARE_SCROLL_CLASS =
  "-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden lg:hidden";

/**
 * Faixa mobile/APK: KPIs em quadrados com h-scroll (libera altura de tela).
 * Em `lg+` não renderiza — o caller mantém o grid/desktop separado.
 */
export function KpiSquareScroll({
  items,
  className,
}: {
  items: readonly KpiSquareItem[];
  className?: string;
}) {
  return (
    <div className={cn(KPI_SQUARE_SCROLL_CLASS, className)}>
      {items.map((item) => {
        const classNames = cn(
          "flex aspect-square w-[104px] shrink-0 flex-col justify-between rounded-xl border p-2.5 text-left transition-colors",
          item.active
            ? "border-primary bg-primary/10"
            : "border-border bg-card",
          item.onClick && !item.active && "cursor-pointer",
        );

        const iconWrap = item.tone ? (
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-[var(--radius-md)] [&>svg]:size-4",
              KPI_TONES[item.tone],
            )}
          >
            {item.icon}
          </span>
        ) : (
          <span
            className="flex size-7 items-center justify-center rounded-full"
            style={
              item.accent
                ? {
                    background: `color-mix(in srgb, ${item.accent} 14%, transparent)`,
                    color: item.accent,
                  }
                : undefined
            }
          >
            {item.icon}
          </span>
        );

        const body = (
          <>
            {iconWrap}
            <div className="min-w-0">
              <div className="flex items-baseline gap-1">
                <p className="truncate text-lg font-extrabold leading-none tabular-nums text-foreground">
                  {item.value}
                </p>
                {item.percent !== undefined && (
                  <span
                    className="font-display text-[10px] font-bold tabular-nums"
                    style={item.accent ? { color: item.accent } : undefined}
                  >
                    {item.percent}%
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-[10px] font-semibold leading-tight tracking-wide text-muted-foreground">
                {item.label}
              </p>
            </div>
          </>
        );

        if (item.onClick) {
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={item.active}
              onClick={item.onClick}
              className={classNames}
            >
              {body}
            </button>
          );
        }

        return (
          <div key={item.key} className={classNames}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
