"use client";

import type { ReactNode } from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconTrash } from "@tabler/icons-react";

/**
 * Peças pequenas das janelas de Produtos, Catálogos, Cotas e Mensagens na nova
 * interface. Só apresentação: quem usa guarda o estado e chama a API.
 * CSS em `styles/d4-config-o2.css`.
 */

/** Grupo de campos com título, sem caixa (o protótipo não usa caixas nas janelas). */
export function D4O2Group({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="d4-o2-group" aria-label={title}>
      <div className="d4-o2-group-h">
        <h3 className="d4-o2-group-t">{title}</h3>
        {action}
      </div>
      {children}
      {hint ? <p className="d4-fld-hint">{hint}</p> : null}
    </section>
  );
}

/** Linha de uma lista dentro da janela: nome, linha de contexto e ações à direita. */
export function D4O2Row({
  title,
  badge,
  meta,
  children,
}: {
  title: ReactNode;
  badge?: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="d4-o2-row">
      <span className="d4-o2-row-t">
        <span className="d4-o2-row-n">
          {title}
          {badge}
        </span>
        {meta ? <span className="d4-meta">{meta}</span> : null}
      </span>
      {children ? <span className="d4-o2-row-a">{children}</span> : null}
    </li>
  );
}

/** Lixeira de uma linha. */
export function D4O2Remove({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <D4Tip>
      <button
        type="button"
        className="d4-btn d4-o2-rm"
        data-variant="icon"
        aria-label={label}
        title="Remover"
        disabled={disabled}
        onClick={onClick}
      >
        <IconTrash aria-hidden />
      </button>
    </D4Tip>
  );
}
