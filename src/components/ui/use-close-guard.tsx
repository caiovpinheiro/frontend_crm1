"use client";

import * as React from "react";

import { DialogDiscardPrompt } from "@/components/ui/dialog-discard";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/** Quem pediu para fechar (mesmos nomes de `D4LayerCloseReason`, mais X e Cancelar). */
export type CloseReason = "esc" | "outside" | "x" | "cancel";

export interface CloseGuardOptions {
  open: boolean;
  /** Só D4: ação em andamento; X, Esc, fora e Cancelar não fecham. */
  busy?: boolean;
  /** Só D4: alteração não salva; fechar pergunta "Descartar alterações?". */
  dirty?: boolean;
  /** Muda o estado de quem usa (já com o estado interno, se houver). Chamado com `false` ao fechar. */
  onOpenChange?: (open: boolean) => void;
}

export interface CloseGuard {
  /** False até um gesto (ponteiro; na D4 também tecla) acontecer com a camada já aberta. */
  canDismiss: () => boolean;
  /** `onOpenChange` com a trava do 1º gesto: o fechamento vindo do fundo, do X ou do Esc nativo. */
  setOpen: (next: boolean) => void;
  /** Pedido de fechar: na D4 respeita 1º gesto, `busy` e `dirty`; na clássica só fecha, sem trava. */
  requestClose: (reason?: CloseReason) => void;
  /** Pergunta "Descartar alterações?" pronta para pôr na árvore (null quando não há). */
  prompt: React.ReactNode;
}

/**
 * Trava do primeiro gesto + pergunta de descartar, compartilhadas por janela e
 * painel lateral. O gesto que abriu a camada ainda está no ar: o `<dialog>`
 * sobe para a top-layer e o mesmo pointerup/click cai no fundo ou no X. Só
 * libera o fechamento no próximo `pointerdown` (na D4, ou em tecla nova).
 */
export function useCloseGuard({ open, busy = false, dirty = false, onOpenChange }: CloseGuardOptions): CloseGuard {
  const d4 = useUiD4Active();
  const allowDismiss = React.useRef(false);

  React.useEffect(() => {
    allowDismiss.current = false;
    if (!open) return;
    const unlock = () => {
      allowDismiss.current = true;
    };
    window.addEventListener("pointerdown", unlock, { capture: true, once: true });
    // Só na D4: qualquer tecla também libera (quem abriu pelo teclado precisa
    // conseguir fechar). `repeat` é a tecla que abriu, ainda apertada.
    const unlockKey = (e: KeyboardEvent) => {
      if (!e.repeat) unlock();
    };
    if (d4) window.addEventListener("keydown", unlockKey, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlockKey, true);
    };
  }, [open, d4]);

  const canDismiss = React.useCallback(() => allowDismiss.current, []);

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!next && !allowDismiss.current) return;
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  const [asking, setAsking] = React.useState(false);
  // Fechou por fora (salvou, trocou de rota) ou deixou de estar sujo: a pergunta não sobrevive.
  if (asking && (!open || !dirty)) setAsking(false);

  const requestClose = React.useCallback(
    (_reason?: CloseReason) => {
      if (!d4) {
        // Clássica: o Cancelar da tela sempre fechou. A trava é só do fundo/X/Esc nativos.
        onOpenChange?.(false);
        return;
      }
      if (!allowDismiss.current || busy) return;
      if (dirty) {
        setAsking(true);
        return;
      }
      onOpenChange?.(false);
    },
    [d4, busy, dirty, onOpenChange],
  );

  const onAnswer = React.useCallback(
    (discard: boolean) => {
      setAsking(false);
      // `busy` pode ter ligado com a pergunta aberta: não fecha no meio da ação.
      if (discard && !busy) onOpenChange?.(false);
    },
    [busy, onOpenChange],
  );

  const prompt = d4 && asking ? <DialogDiscardPrompt onAnswer={onAnswer} /> : null;

  return { canDismiss, setOpen, requestClose, prompt };
}
