import type { ReactNode } from "react";

import type { Icon as TablerIcon } from "@tabler/icons-react";

/**
 * Cartão de seção de Configurações na nova interface (protótipo d4-s2.js
 * `head()` dentro de `.card`): ícone num quadrado, título, a linha de
 * contexto ("36 tags · 11 sem uso") e as ações à direita; depois o corpo e,
 * opcional, um rodapé com uma nota.
 */
export function D4SettingsCard({
  icon: Icon,
  title,
  meta,
  actions,
  children,
  foot,
  headingLevel = 2,
  className,
}: {
  icon: TablerIcon;
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
  headingLevel?: 2 | 3;
  /** Classe extra no `<section>` (ajustes de uma tela). */
  className?: string;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <section className={className ? `d4-scard ${className}` : "d4-scard"}>
      <div className="d4-scard-head">
        <span className="d4-scard-ic" aria-hidden>
          <Icon />
        </span>
        <div className="d4-scard-t">
          <Heading className="d4-scard-title">{title}</Heading>
          {meta ? <p className="d4-meta">{meta}</p> : null}
        </div>
        {actions ? <div className="d4-scard-acts">{actions}</div> : null}
      </div>
      {children}
      {foot ? <div className="d4-scard-foot">{foot}</div> : null}
    </section>
  );
}

/**
 * Cabeçalho de coluna ordenável (protótipo `.table th[aria-sort]`): o botão
 * troca a ordem; a seta vem do `aria-sort`.
 */
export function D4SortTh({
  label,
  dir,
  onSort,
  align,
}: {
  label: string;
  dir: "asc" | "desc" | null;
  onSort: () => void;
  align?: "right";
}) {
  return (
    <th
      scope="col"
      aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined}
      data-d4-align={align}
    >
      <button type="button" onClick={onSort}>
        {label}
      </button>
    </th>
  );
}

/** Uso de um item (protótipo `.s2-use`): texto e uma barra proporcional ao maior uso. */
export function D4Usage({ text, pct }: { text: string; pct: number }) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className="d4-suse">
      <span>{text}</span>
      <span className="d4-progress" aria-hidden>
        <span style={{ width: `${v}%` }} />
      </span>
    </div>
  );
}
