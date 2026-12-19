"use client";

import * as React from "react";

import type { CloseReason } from "@/components/ui/use-close-guard";

/**
 * Pedaços de `<dialog>` modal da D4 que a janela (`dialog-d4.tsx`) e o painel
 * lateral (`crm/d4/d4-panel.tsx`) usam do mesmo jeito. Só D4.
 */

const FIELD =
  'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), select:not(:disabled), [role="combobox"]:not(:disabled), [data-dropdown-trigger]:not(:disabled)';
const CONTROL = 'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

/** 1º campo; sem campo, 1º botão do conteúdo. Nunca o X nem o cabeçalho. No toque, o painel (não abre o teclado). */
export function focusInitial(panel: HTMLElement) {
  const marked = panel.querySelector<HTMLElement>("[data-autofocus]");
  const usable = (sel: string) =>
    [...panel.querySelectorAll<HTMLElement>(sel)].find(
      (el) =>
        !el.closest('[data-d4-part="dlg-close"], [data-d4-part="dlg-head"], [aria-hidden="true"]') &&
        el.getAttribute("aria-label") !== "Fechar" &&
        (el.checkVisibility?.() ?? true),
    );
  const touch = window.matchMedia?.("(pointer: coarse)").matches;
  const target = touch ? panel : (marked ?? usable(FIELD) ?? usable(CONTROL) ?? panel);
  target.focus({ preventScroll: true });
}

/** Quem abriu. Item de menu some ao abrir a janela: vale o botão que dá nome ao menu. */
export function resolveOpener(el: Element | null): HTMLElement | null {
  if (!(el instanceof HTMLElement) || el === document.body) return null;
  const menu = el.closest('[role="menu"]');
  if (!menu) return el;
  const trigger = document.getElementById(menu.getAttribute("aria-labelledby") ?? "");
  return trigger ?? el;
}

/**
 * Devolve o foco a quem abriu, se ninguém o levou para outro lugar.
 * Devolve o ref de quem abriu (o `showModal` também o consulta).
 */
export function useOpenerFocusReturn(open: boolean) {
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
  return opener;
}

/** Liga/desliga a marca recebida por argumento (função à parte: o lint do React Compiler barra escrita direta em argumento de hook). */
function setFlag(flag: React.MutableRefObject<boolean>, value: boolean) {
  flag.current = value;
}

/**
 * Abre o `<dialog>` (modal) quando `open` e o fecha quando deixa de estar.
 * rAF: `showModal` depois do evento atual, para o clique do gatilho não cair no fundo.
 * `leaving` fica ligado enquanto fechamos nós mesmos (o `close` nativo não vira pedido).
 */
export function useShowModal(
  node: HTMLDialogElement | null,
  open: boolean,
  panelRef: React.RefObject<HTMLElement | null>,
  opener: React.RefObject<HTMLElement | null>,
  leaving: React.MutableRefObject<boolean>,
) {
  React.useEffect(() => {
    if (!node) return;
    if (!open) {
      if (node.open) {
        setFlag(leaving, true);
        try {
          node.close();
        } finally {
          setFlag(leaving, false);
        }
      }
      return;
    }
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
  }, [node, open, panelRef, opener, leaving]);
}

/**
 * O Chrome pode fechar o `<dialog>` sozinho (2º Esc sem interação): volta a
 * abrir e passa pelo mesmo pedido, para valer `busy` e `dirty`.
 */
export function useNativeCloseAsRequest(
  node: HTMLDialogElement | null,
  open: boolean,
  leaving: React.MutableRefObject<boolean>,
  requestClose: (reason?: CloseReason) => void,
) {
  React.useEffect(() => {
    if (!node) return;
    const onClose = (e: Event) => {
      // `close` chega numa tarefa posterior: se já saiu do DOM (ou fechamos de propósito), já foi tratado.
      if (!open || !node.isConnected || e.target !== node || leaving.current) return;
      if (!node.open) node.showModal();
      requestClose("esc");
    };
    node.addEventListener("close", onClose);
    return () => node.removeEventListener("close", onClose);
  }, [node, open, leaving, requestClose]);
}

/**
 * Nome e descrição pelo título e texto do cabeçalho. O título pode chegar
 * depois (estado de um filho): o observador religa quando a árvore muda.
 */
export function useDialogLabels(node: HTMLElement | null, titleId: string, descId: string) {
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
}

/** Esc da janela/painel: só o que nasceu dentro dele, e com `preventDefault` (senão o Esc nativo fecha). */
export function escapeKeyHandler<T extends HTMLElement>(
  node: () => HTMLElement | null,
  requestClose: (reason?: CloseReason) => void,
  after?: (e: React.KeyboardEvent<T>) => void,
) {
  return (e: React.KeyboardEvent<T>) => {
    after?.(e);
    if (e.key !== "Escape" || e.defaultPrevented || e.nativeEvent.isComposing) return;
    // Eventos de janelas filhas sobem pela árvore do React: não são desta.
    if (!node()?.contains(e.target as Node)) return;
    e.preventDefault();
    e.stopPropagation();
    requestClose("esc");
  };
}
