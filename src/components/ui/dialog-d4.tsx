"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { anyLayerOpen } from "@/components/crm/d4/d4-layer";
import { useDialogContext } from "@/components/ui/dialog-context";
import { ModalPortalContext } from "@/components/ui/modal-portal-context";
import { registerTopDialog } from "@/components/ui/top-dialog";
import {
  escapeKeyHandler,
  useDialogLabels,
  useNativeCloseAsRequest,
  useOpenerFocusReturn,
  useShowModal,
} from "@/components/ui/dialog-d4-shared";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { cn } from "@/lib/utils";

import { useScrollRegionProps } from "./use-scroll-region";
import type { DialogContentProps, DialogSize } from "./dialog";

/** Larguras do protótipo (440/560/780/920/1140), antes da escala `--d-scale`. */
const SIZE_CLASS: Record<DialogSize, string> = {
  sm: "max-w-[440px]",
  md: "max-w-[560px]",
  lg: "max-w-[780px]",
  xl: "max-w-[920px]",
  "2xl": "max-w-[1140px]",
};

/**
 * Janela da D4 (protótipo `dialog.dlg`). Mesma API do DialogContent.
 *
 * - Sem `bodyClassName`: corpo padrão (`dlg-flow`), com DialogHeader e
 *   DialogFooter presos em cima e embaixo enquanto o meio rola.
 * - Com `bodyClassName`: quem chama manda no miolo; a janela dá só a casca.
 */
export const DialogContentD4 = React.forwardRef<HTMLDialogElement, DialogContentProps>(
  function DialogContentD4(
    {
      className,
      children,
      size = "md",
      panelClassName,
      bodyClassName,
      showCloseButton: _showCloseButton,
      onKeyDown,
      onClick,
      ...props
    },
    ref,
  ) {
    const { open, requestClose, dismissOnOutside } = useDialogContext("DialogContent");
    const titleId = React.useId();
    const descId = React.useId();
    const nodeRef = React.useRef<HTMLDialogElement | null>(null);
    const panelRef = React.useRef<HTMLDivElement>(null);
    const [bodyEl, setBodyEl] = React.useState<HTMLDivElement | null>(null);
    const scrollProps = useScrollRegionProps(bodyEl, open);
    const [node, setNode] = React.useState<HTMLDialogElement | null>(null);
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);

    const leaving = React.useRef(false);
    const setRefs = React.useCallback(
      (el: HTMLDialogElement | null) => {
        if (!el && nodeRef.current?.open) {
          leaving.current = true;
          nodeRef.current.close();
          leaving.current = false;
        }
        nodeRef.current = el;
        setNode(el);
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      },
      [ref],
    );

    useKeyboardInset(nodeRef, node !== null);

    // Devolve o foco a quem abriu, se ninguém o levou para outro lugar.
    const opener = useOpenerFocusReturn(open);
    useShowModal(node, true, panelRef, opener, leaving);
    useNativeCloseAsRequest(node, true, leaving, requestClose);

    // Entra no registro da janela de cima (avisos portam para dentro dela).
    React.useEffect(() => (node ? registerTopDialog(node) : undefined), [node]);

    useDialogLabels(node, titleId, descId);

    // Só fecha pelo fundo se o clique também começou nele (arrastar seleção de
    // texto para fora não conta) e se não havia menu aberto por cima.
    const pressedOutside = React.useRef(false);

    if (!mounted || !open) return null;

    return createPortal(
      <dialog
        ref={setRefs}
        data-d4-part="dlg"
        className={cn(
          "fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0",
          "open:flex open:items-center open:justify-center",
          className,
        )}
        {...props}
        onPointerDown={(e) => {
          props.onPointerDown?.(e);
          pressedOutside.current = e.target === nodeRef.current && !anyLayerOpen();
        }}
        onClick={(e) => {
          onClick?.(e);
          if (e.defaultPrevented || !dismissOnOutside) return;
          if (e.target === nodeRef.current && pressedOutside.current) requestClose("outside");
        }}
        onKeyDown={escapeKeyHandler(() => nodeRef.current, requestClose, onKeyDown)}
        onCancel={(e) => {
          // `cancel` de <input type="file"> borbulha até aqui.
          if (e.target !== nodeRef.current) return;
          e.preventDefault();
          requestClose("esc");
        }}
      >
        <div
          ref={panelRef}
          role="document"
          tabIndex={-1}
          data-d4-part="dlg-panel"
          className={cn(
            "relative z-50 mx-auto my-auto flex max-h-[calc((100dvh-48px)/var(--d-scale,1))] w-full flex-col overflow-hidden",
            SIZE_CLASS[size],
            // Telas antigas põem a largura no <dialog>; aqui ela vale para o painel.
            className?.split(/\s+/).filter((c) => /(^|:)max-w-/.test(c)),
            panelClassName,
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <ModalPortalContext.Provider value={node}>
            <div
              ref={setBodyEl}
              {...scrollProps}
              data-d4-part={bodyClassName ? undefined : "dlg-flow"}
              className={
                bodyClassName
                  ? cn("grid min-h-0 flex-1 gap-4 overflow-y-auto overflow-x-hidden p-6", bodyClassName)
                  : undefined
              }
            >
              {children}
            </div>
          </ModalPortalContext.Provider>
        </div>
      </dialog>,
      document.body,
    );
  },
);
