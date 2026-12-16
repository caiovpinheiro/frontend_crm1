import type { ReactNode } from "react";
import type { Icon as TablerIcon } from "@tabler/icons-react";

export type D4StateKind = "empty" | "success" | "error" | "denied" | "loading";

/**
 * Estado de lista/painel da nova interface (protótipo d4.html `state()`):
 * ícone num círculo tracejado, título, texto e ações. `error` vira alerta
 * para leitores de tela, como no protótipo.
 */
export function D4State({
  kind = "empty",
  icon: Icon,
  title,
  text,
  actions,
  headingLevel = 2,
}: {
  kind?: D4StateKind;
  icon: TablerIcon;
  title: string;
  text?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <div className="d4-state" data-d4-kind={kind} role={kind === "error" ? "alert" : undefined}>
      <div className="d4-state-icon" aria-hidden>
        <Icon />
      </div>
      <Heading className="d4-state-title">{title}</Heading>
      {text ? <p className="d4-state-text">{text}</p> : null}
      {actions ? <div className="d4-state-actions">{actions}</div> : null}
    </div>
  );
}
