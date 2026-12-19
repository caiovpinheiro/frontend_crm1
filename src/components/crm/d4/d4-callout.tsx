import type { ReactNode } from "react";
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  IconSparkles,
  IconAlertOctagon,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

export type D4CalloutTone = "info" | "success" | "warning" | "danger" | "ai";

const TONE_ICON: Record<D4CalloutTone, TablerIcon> = {
  info: IconInfoCircle,
  success: IconCircleCheck,
  warning: IconAlertTriangle,
  danger: IconAlertOctagon,
  ai: IconSparkles,
};

/**
 * Aviso fixo na página (protótipo `.callout`). Usa as classes `.d4-callout` que
 * as telas já usam à mão: ícone, título, texto e, à direita, ações opcionais.
 * `role`: "alert" no tom `danger`, "status" nos outros (muda só com `role`).
 */
export function D4Callout({
  tone = "info",
  icon,
  title,
  children,
  actions,
  role,
  className,
  ...rest
}: {
  tone?: D4CalloutTone;
  icon?: TablerIcon;
  title?: ReactNode;
  /** O texto do aviso. */
  children?: ReactNode;
  /** Botões ou links à direita; no celular descem para uma linha própria. */
  actions?: ReactNode;
  role?: "status" | "alert" | "note";
  className?: string;
  id?: string;
  "aria-label"?: string;
}) {
  const Icon = icon ?? TONE_ICON[tone];
  const cls = ["d4-callout", actions ? "d4-callout-wrap" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <div className={cls} data-d4-tone={tone} role={role ?? (tone === "danger" ? "alert" : "status")} {...rest}>
      <Icon aria-hidden />
      <div>
        {title ? <p className="d4-callout-title">{title}</p> : null}
        {children ? <p className="d4-callout-text">{children}</p> : null}
      </div>
      {actions ? <div className="d4-callout-actions">{actions}</div> : null}
    </div>
  );
}
