import type { CSSProperties } from "react";

import { d4Scale } from "@/lib/ui-variant";

/**
 * Estilo do @hello-pangea/dnd dentro de uma área em escala (`--d-scale`).
 *
 * A lib mede em px da janela (`getBoundingClientRect`, cursor) e devolve
 * `top/left/width/height/transform` nesses px; o `zoom` da área multiplica tudo
 * de novo e o item arrastado encolhe e foge do dedo. Com a escala em 1
 * (computador, interface clássica) devolve o próprio objeto da lib.
 *
 * `detached`: o item vai para o `<body>` enquanto é arrastado, fora da área em
 * escala; leva o `zoom` junto para continuar do mesmo tamanho.
 */
export function d4DragStyle(
  style: CSSProperties | undefined,
  { detached = false }: { detached?: boolean } = {},
): CSSProperties | undefined {
  if (!style || (style.position !== "fixed" && !style.transform)) return style;
  const s = d4Scale();
  if (s === 1) return style;
  const px = <T>(v: T) => (typeof v === "number" ? v / s : v);
  const out: CSSProperties = { ...style };
  if (style.position === "fixed") {
    out.top = px(style.top);
    out.left = px(style.left);
    out.width = px(style.width);
    out.height = px(style.height);
    if (detached) out.zoom = s;
  }
  if (style.transform) {
    out.transform = style.transform.replace(/(-?\d*\.?\d+(?:e-?\d+)?)px/g, (_, n: string) => `${Number(n) / s}px`);
  }
  return out;
}
