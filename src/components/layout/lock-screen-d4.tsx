"use client";

import * as React from "react";

/** Marca as telas de bloqueio: uma não tenta passar à frente da outra. */
const MARK = "data-app-lock";

/** (Re)abre como o último `<dialog>` modal: por cima de tudo, e com o que está atrás inerte. */
function raise(node: HTMLDialogElement) {
  if (!node.isConnected) return;
  if (node.open) node.close();
  node.showModal();
}

/**
 * Tela que bloqueia o app na nova interface (biometria e atualização obrigatória).
 * As janelas da D4 usam `showModal()` e z-index não passa por cima delas; por isso o bloqueio também usa, não
 * fecha com Esc, reabre se o navegador o fechar e volta para a frente quando outra janela abre depois dele.
 */
export function LockScreenD4({ titleId, children }: { titleId: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDialogElement>(null);

  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    raise(node);

    // `close` chega numa tarefa depois: se já reabrimos (ou a tela saiu), não há o que fazer.
    const onClose = () => {
      if (node.isConnected && !node.open) node.showModal();
    };
    node.addEventListener("close", onClose);

    // `showModal()` põe o atributo `open`: o observador roda antes de a tela ser desenhada.
    const observer = new MutationObserver((records) => {
      const other = records.some(
        ({ target: t }) => t instanceof HTMLDialogElement && t.open && !t.hasAttribute(MARK),
      );
      if (other) raise(node);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["open"], subtree: true });

    return () => {
      observer.disconnect();
      node.removeEventListener("close", onClose);
      if (node.open) node.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      {...{ [MARK]: "" }}
      aria-labelledby={titleId}
      className="d4-lock fixed inset-0 z-[9999] m-0 h-full max-h-none w-full max-w-none border-0"
      onCancel={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="d4-lock-card">{children}</div>
    </dialog>
  );
}
