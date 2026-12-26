"use client"

import { useMemo, useState } from "react"
import { cn } from "@/lib/utils"

export interface HeatmapCell {
  /** Índice da coluna (ex: hora 0-23). */
  x: number
  /** Índice da linha (ex: dia da semana 0-6). */
  y: number
  /** Valor numérico da célula. */
  value: number
}

interface HeatmapGridProps {
  data: HeatmapCell[]
  /** Rótulos do eixo X (colunas). */
  xLabels: string[]
  /** Rótulos do eixo Y (linhas). */
  yLabels: string[]
  /** Cor base usada na intensidade (default: brand). */
  baseColor?: string
  /** Formata o valor exibido no tooltip. */
  formatValue?: (value: number) => string
  className?: string
  /** Nova interface (protótipo `heat()`): rótulos em negrito, uma hora a cada três e legenda "Menos … Mais". */
  d4?: boolean
}

const D4_BIN_PCT = [0, 22, 40, 60, 80, 100]

export function HeatmapGrid({
  data,
  xLabels,
  yLabels,
  baseColor = "var(--brand-primary)",
  formatValue = (v) => String(v),
  className,
  d4 = false,
}: HeatmapGridProps) {
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)

  const { max, lookup } = useMemo(() => {
    const lookup = new Map<string, number>()
    let max = 0
    for (const cell of data) {
      lookup.set(`${cell.x}-${cell.y}`, cell.value)
      if (cell.value > max) max = cell.value
    }
    return { max: max || 1, lookup }
  }, [data])

  if (d4) {
    const bin = (v: number) => (v <= max * 0.04 ? 0 : Math.min(5, Math.ceil((v / max) * 5)))
    const fill = (b: number) =>
      b === 0 ? undefined : `color-mix(in srgb, ${baseColor} ${D4_BIN_PCT[b]}%, var(--card))`
    return (
      <div className={cn("d4-dz-hm", className)}>
        <div
          className="d4-dz-hm-grid"
          role="img"
          aria-label="Mapa de calor por hora"
          style={{ gridTemplateColumns: `max-content repeat(${xLabels.length}, minmax(14px, 1fr))` }}
        >
          <span />
          {xLabels.map((label, i) => (
            <span key={i} className="d4-dz-hm-x">
              {i % 3 === 0 ? label.replace(/\D/g, "").padStart(2, "0").slice(0, 2) : ""}
            </span>
          ))}
          {yLabels.map((yLabel, y) => (
            <div key={yLabel} className="d4-dz-hm-row">
              <span className="d4-dz-hm-y">{yLabel}</span>
              {xLabels.map((xl, x) => {
                const value = lookup.get(`${x}-${y}`) ?? 0
                const b = bin(value)
                return (
                  <span
                    key={x}
                    className="d4-dz-hm-c"
                    data-b={b}
                    style={{ background: fill(b) }}
                    title={`${yLabel} · ${xl} · ${formatValue(value)}`}
                  />
                )
              })}
            </div>
          ))}
        </div>
        <div className="d4-dz-hm-scale" aria-hidden="true">
          <span>Menos</span>
          {[1, 2, 3, 4, 5].map((b) => (
            <span key={b} className="d4-dz-hm-c" data-b={b} style={{ background: fill(b) }} />
          ))}
          <span>Mais</span>
        </div>
      </div>
    )
  }

  return (
    <div className={cn("w-full overflow-x-auto", className)}>
      <div className="min-w-[640px] pt-1">
        {/* Linhas */}
        <div className="flex flex-col gap-1">
          {yLabels.map((yLabel, y) => (
            <div key={yLabel} className="flex items-center gap-1.5">
              <span className="w-9 shrink-0 text-right font-display text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {yLabel}
              </span>
              <div className="flex flex-1 gap-1">
                {xLabels.map((_, x) => {
                  const value = lookup.get(`${x}-${y}`) ?? 0
                  const intensity = value / max
                  const isHover = hover?.x === x && hover?.y === y
                  return (
                    <div
                      key={x}
                      className="relative flex-1"
                      onMouseEnter={() => setHover({ x, y })}
                      onMouseLeave={() => setHover(null)}
                    >
                      <div
                        className={cn(
                          "aspect-square w-full rounded-[var(--radius-sm)] border transition-all duration-150",
                          isHover ? "border-[var(--brand-primary)] scale-[1.08]" : "border-transparent",
                        )}
                        style={{
                          background:
                            value === 0
                              ? "var(--glass-bg-subtle)"
                              : `color-mix(in srgb, ${baseColor} ${Math.round(18 + intensity * 82)}%, transparent)`,
                        }}
                        role="img"
                        aria-label={`${yLabel} ${xLabels[x]}: ${formatValue(value)}`}
                      />
                      {isHover && (
                        <div
                          className={cn(
                            "pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-[var(--radius-sm)] bg-[var(--tooltip-bg)] px-2 py-1 font-display text-[11px] font-semibold text-[var(--tooltip-text)] shadow-[var(--glass-shadow)]",
                            y === 0
                              ? "top-[calc(100%+6px)]"
                              : "bottom-[calc(100%+6px)]",
                          )}
                        >
                          {xLabels[x]} · {formatValue(value)}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Eixo X */}
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="w-9 shrink-0" />
          <div className="flex flex-1 gap-1">
            {xLabels.map((label, i) => (
              <span
                key={i}
                className="flex-1 text-center font-display text-[9px] font-medium text-[var(--text-muted)]"
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
