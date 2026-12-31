import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Selo de informação que a API ainda não tem: laranja com ponto (`d4-badge` de aviso).
 * `title` leva a explicação; um por tela.
 */
export function D4PendingBadge({
  title,
  text = "Dado pendente",
  className,
  mobileOnly,
}: {
  title: string;
  text?: ReactNode;
  className?: string;
  /** Só no celular: o CSS de quem usa esconde a partir de 768px. */
  mobileOnly?: boolean;
}) {
  return (
    <span className={cn("d4-badge d4-pend cursor-help", className)} data-d4-tone="warning" data-d4-mobile={mobileOnly ? "" : undefined} title={title}>
      {text}
    </span>
  );
}
