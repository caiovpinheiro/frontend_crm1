import type { ReactNode } from "react";
import type { Icon as TablerIcon } from "@tabler/icons-react";

/** Cartão de seção de uma ficha (o mesmo da ficha do contato): ícone, título, contagem e ação à direita. */
export function D4SectionCard({
  icon: Icon,
  title,
  count,
  action,
  children,
}: {
  icon: TablerIcon;
  title: string;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="d4-scard d4-ct-card" aria-label={title}>
      <div className="d4-scard-head">
        <span className="d4-scard-ic" aria-hidden="true">
          <Icon />
        </span>
        <h2 className="d4-scard-title d4-ct-card-title">{title}</h2>
        {count != null ? (
          <span className="d4-count">
            {count}
            <span className="d4-sr"> no total</span>
          </span>
        ) : null}
        {action ? <div className="d4-scard-acts">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}
