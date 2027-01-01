"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconX } from "@tabler/icons-react";

import { anyLayerOpen } from "@/components/crm/d4/d4-layer";
import { useD4LiftMenus } from "@/hooks/use-d4-lift-menus";

/**
 * Painel da barra lateral (protótipo d4.html `.dlg.nav-pop`): notificações
 * e menu do avatar. Fica preso no canto de baixo, ao lado da barra
 * (barra + 4px, 60px do chão), sem fundo escurecido. Esc e clique fora fecham;
 * o foco entra no primeiro controle e volta para quem abriu.
 *
 * `kind` escolhe a largura do protótipo: notificações 400, perfil 320.
 * `head` substitui o cabeçalho padrão (título + fechar) quando o painel tem o seu.
 */
export function D4NavPop({
  kind,
  title,
  head,
  onClose,
  children,
}: {
  kind: "notifications" | "me";
  title: string;
  head?: (ids: { titleId: string; close: ReactNode }) => ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useD4LiftMenus();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Foco inicial no próprio painel (sem anel): quem abre com o mouse não vê anel num controle,
    // e quem usa teclado chega ao primeiro controle com Tab. O leitor de tela lê o título.
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || anyLayerOpen()) return;
      e.preventDefault();
      onCloseRef.current();
    };
    // Clique fora fecha. O gatilho aberto alterna sozinho (fica de fora para não fechar e reabrir);
    // não dá para usar o foco: o Safari não foca botão no clique.
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || ref.current?.contains(t) || anyLayerOpen()) return;
      if (t.closest?.('[aria-haspopup="dialog"][aria-expanded="true"]')) return;
      onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const close = (
    <button type="button" className="d4-navpop-x" aria-label="Fechar" onClick={onClose}>
      <IconX aria-hidden="true" />
    </button>
  );

  return createPortal(
    <div ref={ref} className="d4-navpop" data-kind={kind} role="dialog" aria-labelledby={titleId} tabIndex={-1}>
      {head ? (
        head({ titleId, close })
      ) : (
        <div className="d4-navpop-head">
          <h2 className="d4-navpop-title" id={titleId}>
            {title}
          </h2>
          {close}
        </div>
      )}
      {children}
    </div>,
    document.body,
  );
}
