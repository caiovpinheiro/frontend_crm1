import type { CSSProperties, ReactNode } from "react";

import { IconTrendingDown, IconTrendingUp } from "@tabler/icons-react";

import { D4Badge, type D4Tone } from "./d4-deal-pieces";

/**
 * Indicador da nova interface (protótipo d4-dash.js `kpi()`): quadrado com
 * ícone à esquerda, rótulo, valor e, embaixo, a variação contra o período
 * anterior (seta e cor pelo sentido bom) ou um selo ("hoje").
 */
export function D4Kpi({
  icon,
  tone,
  label,
  value,
  delta,
  goodDown = false,
  badge,
  help,
  hint,
  text = false,
  vs = "vs período anterior",
  deltaUnit = "%",
}: {
  icon: ReactNode;
  /** Cor do quadrado do ícone; sem ela, a cor padrão. */
  tone?: D4Tone;
  label: string;
  value: ReactNode;
  /** Variação em % contra o período anterior; `undefined` não mostra nada. */
  delta?: number;
  /** Para indicadores em que cair é bom (ex.: tempo de espera). */
  goodDown?: boolean;
  badge?: string;
  /** Ajuda ao lado do rótulo. */
  help?: ReactNode;
  /** Texto curto no rodapé (ex.: "12 abertos antes do período"). */
  hint?: ReactNode;
  /** Valor em texto (ex.: nome do motivo): fonte menor e quebra de linha. */
  text?: boolean;
  /** Unidade colada na variação; "" quando o texto ao lado já diz ("pontos vs. …"). */
  deltaUnit?: "%" | "";
  /** Texto ao lado da variação. */
  vs?: string;
}) {
  const hasDelta = typeof delta === "number" && Number.isFinite(delta);
  const up = hasDelta && delta >= 0;
  const good = hasDelta && (goodDown ? delta <= 0 : delta >= 0);
  const sign = !hasDelta ? "" : delta > 0 ? "+" : delta < 0 ? "−" : "";
  const deltaText = hasDelta
    ? `${sign}${Math.abs(delta).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${deltaUnit}`
    : "";
  return (
    <article className="d4-kpi">
      <div className="d4-kpi-label">
        <span className="d4-kpi-tile" data-d4-tone={tone} aria-hidden="true">
          {icon}
        </span>
        <span className="d4-kpi-l">{label}</span>
        {help}
      </div>
      <div
        className="d4-kpi-value"
        data-text={text ? "" : undefined}
        style={typeof value === "string" ? ({ "--d4-kpi-ch": value.length } as CSSProperties) : undefined}
      >
        {value}
      </div>
      {hasDelta || badge || hint ? (
        <div className="d4-kpi-foot">
          {badge ? <D4Badge tone="info">{badge}</D4Badge> : null}
          {hasDelta ? (
            <>
              <span className="d4-kpi-delta" data-good={good ? "true" : "false"}>
                {up ? <IconTrendingUp aria-hidden="true" /> : <IconTrendingDown aria-hidden="true" />}
                <span>{deltaText}</span>
              </span>
              <span className="d4-kpi-vs">{vs}</span>
            </>
          ) : null}
          {hint ? <span className="d4-kpi-hint">{hint}</span> : null}
        </div>
      ) : null}
    </article>
  );
}
