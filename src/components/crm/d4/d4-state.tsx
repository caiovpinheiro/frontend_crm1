import type { ReactNode } from "react";
import {
  IconAlertCircle,
  IconCircleCheck,
  IconInbox,
  IconLoader2,
  IconLock,
  IconSearchOff,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4ListSkeleton } from "./d4-skeleton";

export type D4StateKind = "empty" | "noresults" | "success" | "error" | "denied" | "loading";

export type D4StateHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

const KIND_ICON: Record<D4StateKind, TablerIcon> = {
  empty: IconInbox,
  noresults: IconSearchOff,
  success: IconCircleCheck,
  error: IconAlertCircle,
  denied: IconLock,
  loading: IconLoader2,
};

/**
 * Estado de lista/painel da nova interface (protótipo d4.html `state()`):
 * ícone num círculo tracejado, título, texto e ações. `error` vira alerta
 * para leitores de tela, como no protótipo.
 *
 * - `kind="noresults"` (sem resultado): se vier `onClear`, mostra o botão que
 *   desfaz os filtros. O texto (`clearLabel`, padrão "Limpar filtros") e a função
 *   são de quem usa; o componente não conhece filtro nenhum.
 * - `headingLevel`: nível do título (padrão 2). Ajuste para não pular nível
 *   (tela com h1 seguido de h3 é "heading-order" no axe).
 * - `icon` é opcional: sem ele vale o ícone do tipo.
 */
export function D4State({
  kind = "empty",
  icon,
  title,
  text,
  actions,
  headingLevel = 2,
  onClear,
  clearLabel = "Limpar filtros",
}: {
  kind?: D4StateKind;
  icon?: TablerIcon;
  title: string;
  text?: ReactNode;
  actions?: ReactNode;
  headingLevel?: D4StateHeadingLevel;
  onClear?: () => void;
  clearLabel?: string;
}) {
  const Icon = icon ?? KIND_ICON[kind];
  const Heading = `h${headingLevel}` as "h2";
  const clear =
    kind === "noresults" && onClear ? (
      <button type="button" className="d4-btn" onClick={onClear}>
        {clearLabel}
      </button>
    ) : null;
  // Carregando em painel ou cartão é esqueleto, não texto; o leitor de tela ouve o título.
  if (kind === "loading") return <D4ListSkeleton rows={3} label={title} />;
  return (
    <div className="d4-state" data-d4-kind={kind} role={kind === "error" ? "alert" : undefined}>
      <div className="d4-state-icon" aria-hidden>
        <Icon />
      </div>
      <Heading className="d4-state-title">{title}</Heading>
      {text ? <p className="d4-state-text">{text}</p> : null}
      {clear || actions ? (
        <div className="d4-state-actions">
          {clear}
          {actions}
        </div>
      ) : null}
    </div>
  );
}
