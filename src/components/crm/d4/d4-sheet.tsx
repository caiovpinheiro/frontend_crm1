"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconX } from "@tabler/icons-react";

/**
 * Folha de baixo do protótipo (diálogo no celular): alça, título e fechar.
 * Usada pelas folhas "Criar" e "Mais" da barra do celular (`mobile-shell-d4`).
 * Marcação e comportamento são os de sempre; o painel lateral (`d4-panel`) usa a mesma
 * linguagem visual, mas por baixo de um `<dialog>` com trava de fechamento.
 */
export function D4Sheet({
  title,
  onClose,
  head,
  children,
}: {
  title: string;
  onClose: () => void;
  /** Cabeçalho próprio no lugar de título + fechar (ex.: notificações, perfil). Use `titleId` no título. */
  head?: (ids: { titleId: string; close: ReactNode }) => ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = `d4-sheet-${title.toLowerCase()}`;
  // Devolve o foco a quem abriu a folha (Esc, fechar ou toque no fundo), como o <dialog> nativo faz.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Foco inicial na própria folha (sem anel); Tab leva ao primeiro controle.
    ref.current?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [onClose]);

  const close = (
    <button type="button" className="d4-sheet-close" aria-label="Fechar" onClick={onClose}>
      <IconX aria-hidden="true" />
    </button>
  );

  return (
    <div className="d4-sheet-wrap">
      <button type="button" className="d4-sheet-backdrop" aria-label="Fechar" tabIndex={-1} onClick={onClose} />
      <div ref={ref} className="d4-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        {head ? (
          head({ titleId, close })
        ) : (
          <div className="d4-sheet-head">
            <h2 className="d4-sheet-title" id={titleId}>
              {title}
            </h2>
            {close}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
