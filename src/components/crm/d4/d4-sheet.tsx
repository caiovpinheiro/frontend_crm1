"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconX } from "@tabler/icons-react";

import { useD4LiftMenus } from "@/hooks/use-d4-lift-menus";

/**
 * Voltar do Android (e do navegador) fecha a folha antes de navegar, só no lado web: ao abrir, a folha
 * empilha uma entrada no histórico com o MESMO estado do Next (`__NA`/árvore) e uma marca; o voltar
 * tira essa entrada (o Next restaura a mesma página, sem recarregar) e a folha fecha. Fechou de outro
 * jeito: a folha tira a própria entrada com `history.back()`. A casca nativa não muda (o Capacitor já
 * chama `history.back()` no botão voltar).
 *
 * Serve para qualquer folha que MONTA ao abrir e desmonta ao fechar (D4Sheet, folha do negócio da Inbox
 * a 412 px...): uma linha no componente da folha, `useBackCloses(onClose)`. A URL não muda, então a
 * conversa aberta (`?c=`) fica onde está e só a folha fecha.
 */
export function useBackCloses(onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const marker = `d4-sheet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const base = (window.history.state ?? {}) as Record<string, unknown>;
    // Já estamos numa entrada de folha (outra folha acabou de fechar, ou a remontagem do StrictMode):
    // reaproveita a entrada em vez de empilhar outra, para o voltar não precisar de dois toques.
    if (typeof base.d4Sheet === "string") window.history.replaceState({ ...base, d4Sheet: marker }, "");
    else window.history.pushState({ ...base, d4Sheet: marker }, "");
    let poppedHere = false;
    const onPop = () => {
      poppedHere = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (poppedHere) return;
      // Depois do tick: se outra entrada já entrou por cima (link que navegou, ou a remontagem do
      // StrictMode em dev), a entrada da folha fica e nada volta.
      window.setTimeout(() => {
        const state = window.history.state as { d4Sheet?: string } | null;
        if (state?.d4Sheet === marker) window.history.back();
      }, 0);
    };
  }, []);
}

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
  nav,
  children,
}: {
  title: string;
  onClose: () => void;
  /** Cabeçalho próprio no lugar de título + fechar (ex.: notificações, perfil). Use `titleId` no título. */
  head?: (ids: { titleId: string; close: ReactNode }) => ReactNode;
  /** Painel de navegação (Mais, perfil, notificações): o fundo só escurece, sem desfoque. */
  nav?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = `d4-sheet-${title.toLowerCase()}`;
  useBackCloses(onClose);
  useD4LiftMenus();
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
    <div className="d4-sheet-wrap" data-nav={nav ? "" : undefined}>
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
