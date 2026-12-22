"use client";

/**
 * Peças de apresentação da edição no próprio valor (nova interface, D4).
 * Não buscam nem gravam: quem decide é o `InlineFieldEditor` / `InlineNativeEditor`.
 * CSS em `src/styles/d4-campos.css`.
 */

import * as React from "react";
import { IconAlertCircle, IconCheck, IconLoader2, IconX } from "@tabler/icons-react";

/** Salvar e cancelar: 32 px no computador, 44 px no celular. Sem perder o foco do campo ao apertar. */
export function D4EditActions({
  onSave,
  onCancel,
  pending = false,
  showSave = true,
}: {
  onSave?: () => void;
  onCancel: () => void;
  pending?: boolean;
  showSave?: boolean;
}) {
  return (
    <span className="d4-ed-act">
      {showSave ? (
        <button
          type="button"
          className="d4-ed-btn"
          data-kind="save"
          aria-label="Salvar"
          disabled={pending}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onSave}
        >
          {pending ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
        </button>
      ) : null}
      <button
        type="button"
        className="d4-ed-btn"
        data-kind="cancel"
        aria-label="Cancelar"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onCancel}
      >
        <IconX aria-hidden="true" />
      </button>
    </span>
  );
}

/** Erro embaixo do campo, no mesmo desenho do `D4Field`. */
export function D4EditError({ id, message }: { id: string; message: string }) {
  return (
    <p className="d4-fld-err" id={id} role="alert">
      <IconAlertCircle aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

/**
 * Esc cancela só a edição: o evento não sobe para a ficha/janela de trás.
 * Com calendário ou lista aberta por cima, o Esc é deles (eles fecham a si mesmos).
 */
export function escapeCancelsEdit(e: React.KeyboardEvent, cancel: () => void) {
  if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
  if (e.defaultPrevented) return;
  if (document.querySelector("[data-date-picker-portal]")) return;
  e.preventDefault();
  e.stopPropagation();
  cancel();
}

/**
 * Data: o calendário abre fora do campo, então não há "saída do campo" para ouvir.
 * Grava ao clicar ou focar fora do editor e do calendário (o mesmo momento do campo de texto).
 */
export function useCommitOnLeave(ref: React.RefObject<HTMLElement | null>, active: boolean, commit: () => void) {
  const commitRef = React.useRef(commit);
  React.useEffect(() => {
    commitRef.current = commit;
  });
  React.useEffect(() => {
    if (!active) return;
    // O clique fora dispara ponteiro e foco: é uma saída só, uma gravação só.
    let last = -Infinity;
    const onLeave = (e: Event) => {
      const t = e.target;
      if (!(t instanceof Element) || ref.current?.contains(t) || t.closest("[data-date-picker-portal]")) return;
      if (e.timeStamp - last < 500) return;
      last = e.timeStamp;
      commitRef.current();
    };
    document.addEventListener("pointerdown", onLeave, true);
    document.addEventListener("focusin", onLeave);
    return () => {
      document.removeEventListener("pointerdown", onLeave, true);
      document.removeEventListener("focusin", onLeave);
    };
  }, [active, ref]);
}

/** Devolve o foco ao valor quando a edição termina por teclado ou pelos botões (não ao clicar fora). */
export function useRestoreFocus(editing: boolean): {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  mark: () => void;
  clear: () => void;
} {
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const pending = React.useRef(false);
  React.useEffect(() => {
    if (!editing && pending.current) {
      pending.current = false;
      triggerRef.current?.focus();
    }
  }, [editing]);
  /** `mark`: chame antes de encerrar a edição por teclado ou botão. `clear`: edição que falhou ou terminou por clique fora não rouba o foco. */
  const mark = React.useCallback(() => {
    pending.current = true;
  }, []);
  const clear = React.useCallback(() => {
    pending.current = false;
  }, []);
  return { triggerRef, mark, clear };
}
