"use client";

/*
 * Hook para popovers que precisam escapar de stacking contexts
 * aninhados (ex.: cada Draggable do @hello-pangea/dnd cria um
 * stacking context próprio com transform; popovers absolutos
 * dentro dele ficam atrás de cards seguintes mesmo com z-9999).
 *
 * Solução: renderizar via createPortal em document.body com
 * position: fixed e coordenadas calculadas do trigger.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { d4LayoutRect, d4Viewport } from "@/lib/ui-variant";

export interface PortalPopoverState {
  open: boolean;
  /** Em px de layout: o popover leva o zoom da D4 (`d4PortalZoom`). */
  rect: DOMRect | null;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  popoverRef: React.RefObject<HTMLDivElement | null>;
  toggle: () => void;
  close: () => void;
}

export function usePortalPopover(): PortalPopoverState {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  // Mede o trigger já no toggle: o portal só renderiza com `rect`, então
  // depender apenas do efeito custa um frame (e falha se o ref só for
  // preenchido depois, como em triggers com Slot/asChild).
  const toggle = useCallback(() => {
    if (triggerRef.current) setRect(d4LayoutRect(triggerRef.current));
    setOpen((v) => !v);
  }, []);

  // Atualiza posicao quando abre e reage a scroll/resize.
  useEffect(() => {
    if (!open) return;
    function updatePosition() {
      if (triggerRef.current) {
        setRect(d4LayoutRect(triggerRef.current));
      }
    }
    updatePosition();
    // capture:true para pegar scroll de containers internos (kanban col).
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  // Click-outside: ignora cliques no trigger OU no popover (ambos
  // sao agora "donos" do popover, em DOMs diferentes via portal).
  // Usa capture:true para interceptar ANTES dos handlers do Radix, evitando
  // que a camada de bloqueio de pointer-events do DropdownMenu (modal=true)
  // seja interpretada como "clique fora".
  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      const t = e.target as Node;

      // Ignora elementos que foram removidos do DOM antes deste handler
      // rodar (ex: Radix fecha seu portal antes do mousedown borbulhar).
      if (!document.contains(t)) return;

      // Resolve o Element mais próximo — e.target pode ser um Text node
      // quando o usuário clica no texto de um item (ex: opção de dropdown
      // Radix). Sem isso, instanceof Element falha e o guard abaixo nunca
      // roda, causando o fechamento indevido do popover.
      const el: Element | null =
        t instanceof Element ? t : (t as Node).parentElement;

      // Ignora cliques dentro de QUALQUER portal do Radix (DropdownMenu,
      // Select, Tooltip, Popover…). O atributo data-radix-portal está
      // presente em todos os containers de portal do Radix, cobrindo
      // também casos onde a camada de bloqueio (modal=true) intercepta
      // o evento antes dos elementos reais.
      if (el) {
        if (
          el.closest("[data-radix-portal]") ||
          el.closest("[data-radix-popper-content-wrapper]") ||
          el.closest("[data-radix-select-viewport]") ||
          el.closest("[data-radix-dropdown-menu-content]") ||
          el.closest("[data-assignee-popover]") ||
          el.closest("[role='listbox']") ||
          el.closest("[role='menu']")
        ) {
          return;
        }
      }

      if (
        triggerRef.current &&
        !triggerRef.current.contains(t) &&
        popoverRef.current &&
        !popoverRef.current.contains(t)
      ) {
        setOpen(false);
      }
    }
    // capture:true garante que este handler roda ANTES dos listeners do Radix,
    // permitindo verificar o alvo original antes de qualquer re-montagem do DOM.
    document.addEventListener("mousedown", onClickOutside, true);
    return () => document.removeEventListener("mousedown", onClickOutside, true);
  }, [open]);

  // Esc fecha e devolve o foco ao gatilho (teclado: definição de pronto da
  // migração D4). Se o Esc nasce dentro de um menu/popover do Radix aberto
  // por cima, quem fecha é ele — este só fecha na próxima tecla.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("[data-radix-popper-content-wrapper], [role='menu']")) return;
      // Marca como tratado para o painel do negócio não fechar junto.
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return { open, rect, triggerRef, popoverRef, toggle, close };
}

/**
 * Calcula posicao do popover a partir do rect do trigger.
 * - Auto-flip vertical se ultrapassa o bottom do viewport.
 * - Clamp horizontal: quando o popover (largura `popoverWidth`)
 *   ultrapassaria a borda direita da viewport, alinha pela DIREITA do
 *   trigger (ou encosta na margem), evitando "vazar" a tela — caso
 *   comum quando o trigger fica na sidebar direita.
 */
export function computePopoverPosition(
  rect: DOMRect | null,
  popoverHeight = 280,
  popoverWidth = 256,
  margin = 8,
): { top: number; left: number } {
  if (!rect) return { top: 0, left: 0 };
  const viewportH = typeof window !== "undefined" ? d4Viewport().height : 800;
  const viewportW = typeof window !== "undefined" ? d4Viewport().width : 1200;

  const spaceBelow = viewportH - rect.bottom;
  const flipUp = spaceBelow < popoverHeight && rect.top > popoverHeight;
  const top = flipUp ? rect.top - popoverHeight - 4 : rect.bottom + 4;

  // Horizontal: tenta alinhar pela esquerda do trigger. Se estourar a
  // direita, alinha o popover pela direita do trigger; por fim, faz
  // clamp para nunca passar das margens da viewport.
  let left = rect.left;
  if (left + popoverWidth + margin > viewportW) {
    left = rect.right - popoverWidth;
  }
  left = Math.max(margin, Math.min(left, viewportW - popoverWidth - margin));

  return { top, left };
}
