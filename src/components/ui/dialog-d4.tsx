"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { anyLayerOpen } from "@/components/crm/d4/d4-layer";
import { useDialogContext } from "@/components/ui/dialog-context";
import { ModalPortalContext } from "@/components/ui/modal-portal-context";
import { registerTopDialog } from "@/components/ui/top-dialog";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { cn } from "@/lib/utils";

import type { DialogContentProps, DialogSize } from "./dialog";

/** Larguras do protótipo (440/560/780/920/1140), antes da escala `--d-scale`. */
const SIZE_CLASS: Record<DialogSize, string> = {
  sm: "max-w-[440px]",
  md: "max-w-[560px]",
  lg: "max-w-[780px]",
  xl: "max-w-[920px]",
  "2xl": "max-w-[1140px]",
};

const FIELD =
  'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), select:not(:disabled), [role="combobox"]:not(:disabled), [data-dropdown-trigger]:not(:disabled)';
const CONTROL = 'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

/** 1º campo; sem campo, 1º botão do conteúdo. Nunca o X nem o cabeçalho. No toque, o painel (não abre o teclado). */
function focusInitial(panel: HTMLElement) {
  const marked = panel.querySelector<HTMLElement>("[data-autofocus]");
  const usable = (sel: string) =>
    [...panel.querySelectorAll<HTMLElement>(sel)].find(
      (el) => !el.closest('[data-d4-part="dlg-close"], [data-d4-part="dlg-head"], [aria-hidden="true"]') &&
        el.getAttribute("aria-label") !== "Fechar" &&
        (el.checkVisibility?.() ?? true),
    );
  const touch = window.matchMedia?.("(pointer: coarse)").matches;
  const target = touch ? panel : (marked ?? usable(FIELD) ?? usable(CONTROL) ?? panel);
  target.focus({ preventScroll: true });
}

/** Quem abriu. Item de menu some ao abrir a janela: vale o botão que dá nome ao menu. */
function resolveOpener(el: Element | null): HTMLElement | null {
  if (!(el instanceof HTMLElement) || el === document.body) return null;
  const menu = el.closest('[role="menu"]');
  if (!menu) return el;
  const trigger = document.getElementById(menu.getAttribute("aria-labelledby") ?? "");
  return trigger ?? el;
}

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
    const opener = React.useRef<HTMLElement | null>(null);
    React.useLayoutEffect(() => {
      if (!open) return;
      opener.current = resolveOpener(document.activeElement);
      return () => {
        const back = opener.current;
        requestAnimationFrame(() => {
          const at = document.activeElement;
          if ((!at || at === document.body) && back?.isConnected) back.focus({ preventScroll: true });
        });
      };
    }, [open]);

    // rAF: showModal depois do evento atual, para o clique do gatilho não cair no fundo.
    React.useEffect(() => {
      if (!node) return;
      const raf = requestAnimationFrame(() => {
        if (!node.isConnected || node.open) return;
        if (!opener.current?.isConnected) opener.current = resolveOpener(document.activeElement);
        try {
          node.showModal();
        } catch {
          return; // saiu do DOM neste quadro
        }
        if (panelRef.current) focusInitial(panelRef.current);
      });
      return () => cancelAnimationFrame(raf);
    }, [node]);

    // O Chrome pode fechar o <dialog> sozinho (2º Esc sem interação): volta a
    // abrir e passa pelo mesmo pedido, para valer `busy` e `dirty`.
    React.useEffect(() => {
      if (!node) return;
      const onClose = (e: Event) => {
        // `close` chega numa tarefa posterior: se já saiu do DOM, o fechamento já foi tratado.
        if (!node.isConnected || e.target !== node || leaving.current) return;
        if (!node.open) node.showModal();
        requestClose("esc");
      };
      node.addEventListener("close", onClose);
      return () => node.removeEventListener("close", onClose);
    }, [node, requestClose]);

    // Entra no registro da janela de cima (avisos portam para dentro dela).
    React.useEffect(() => (node ? registerTopDialog(node) : undefined), [node]);

    // Nome e descrição pelo título e texto do cabeçalho. O título pode chegar
    // depois (estado de um filho): o observador religa quando a árvore muda.
    React.useEffect(() => {
      if (!node) return;
      const linked: Record<string, string | undefined> = {};
      const link = (attr: string, sel: string, id: string) => {
        const el = node.querySelector<HTMLElement>(sel);
        const current = node.getAttribute(attr);
        // Valor que não é nosso (nem o último que pusemos) é da tela: não mexe.
        const ours = !current || current === id || current === linked[attr];
        if (!el) {
          if (current && ours) node.removeAttribute(attr);
          linked[attr] = undefined;
          return;
        }
        if (!ours) return;
        if (!el.id) el.id = id;
        node.setAttribute(attr, el.id);
        linked[attr] = el.id;
      };
      const run = () => {
        if (!node.hasAttribute("aria-label")) link("aria-labelledby", '[data-d4-part="dlg-title"], h1, h2', titleId);
        link("aria-describedby", '[data-d4-part="dlg-desc"]', descId);
      };
      run();
      if (typeof MutationObserver === "undefined") return;
      const mo = new MutationObserver(run);
      mo.observe(node, { childList: true, subtree: true });
      return () => mo.disconnect();
    }, [node, titleId, descId]);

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
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.key !== "Escape" || e.defaultPrevented || e.nativeEvent.isComposing) return;
          // Eventos de janelas filhas sobem pela árvore do React: não são desta.
          if (!nodeRef.current?.contains(e.target as Node)) return;
          e.preventDefault();
          e.stopPropagation();
          requestClose("esc");
        }}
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
