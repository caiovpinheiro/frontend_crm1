import type { CSSProperties, ReactNode } from "react";

type SkelStyle = CSSProperties & { "--d4-w"?: string; "--d4-h"?: string; "--d4-r"?: string };

/** Um bloco de esqueleto (decorativo). Medidas em CSS: `width="40%"`, `height={14}`. */
export function D4Skeleton({
  width,
  height,
  radius,
  className,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  className?: string;
}) {
  const px = (v: number | string) => (typeof v === "number" ? `${v}px` : v);
  const style: SkelStyle = {};
  if (width !== undefined) style["--d4-w"] = px(width);
  if (height !== undefined) style["--d4-h"] = px(height);
  if (radius !== undefined) style["--d4-r"] = px(radius);
  return <span className={className ? `d4-skel ${className}` : "d4-skel"} style={style} aria-hidden />;
}

/** Casca dos esqueletos padrão: avisa o leitor de tela ("Carregando…") e esconde os blocos. */
function Shell({ label, kind, children }: { label: string; kind: string; children: ReactNode }) {
  return (
    <div className={`d4-skel-box d4-skel-${kind}`} role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div aria-hidden>{children}</div>
    </div>
  );
}

const range = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i);

/** Lista: avatar redondo e duas linhas por item. */
export function D4ListSkeleton({ rows = 5, label = "Carregando…" }: { rows?: number; label?: string }) {
  return (
    <Shell label={label} kind="list">
      {range(rows).map((i) => (
        <div className="d4-skel-row" key={i}>
          <D4Skeleton width={40} height={40} radius="50%" />
          <div className="d4-skel-lines">
            <D4Skeleton width={`${55 + ((i * 13) % 25)}%`} height={14} />
            <D4Skeleton width={`${30 + ((i * 17) % 25)}%`} height={12} />
          </div>
        </div>
      ))}
    </Shell>
  );
}

/** Cartões: grade de cartões com título e linhas. */
export function D4CardSkeleton({ cards = 3, label = "Carregando…" }: { cards?: number; label?: string }) {
  return (
    <Shell label={label} kind="cards">
      {range(cards).map((i) => (
        <div className="d4-skel-card" key={i}>
          <D4Skeleton width={40} height={40} radius={13} />
          <D4Skeleton width="60%" height={16} />
          <D4Skeleton width="90%" height={12} />
          <D4Skeleton width="45%" height={12} />
        </div>
      ))}
    </Shell>
  );
}

/** Formulário: rótulo curto e campo de 44 px, vezes `fields`. */
export function D4FormSkeleton({ fields = 4, label = "Carregando…" }: { fields?: number; label?: string }) {
  return (
    <Shell label={label} kind="form">
      {range(fields).map((i) => (
        <div className="d4-skel-field" key={i}>
          <D4Skeleton width={`${22 + ((i * 11) % 20)}%`} height={12} />
          <D4Skeleton height={44} radius={14} />
        </div>
      ))}
    </Shell>
  );
}
