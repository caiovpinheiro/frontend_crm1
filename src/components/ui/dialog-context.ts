"use client";

import * as React from "react";

import type { CloseReason } from "@/components/ui/use-close-guard";

export type DialogContextValue = {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  /** False until a pointerdown happens while the dialog is already open. */
  canDismiss: () => boolean;
  /** Pedido de fechar (X, Esc, fora, Cancelar): na D4 respeita `busy` e `dirty`. O motivo é informativo. */
  requestClose: (reason?: CloseReason) => void;
  /** D4: ação em andamento. */
  busy: boolean;
  /** D4: clicar no fundo fecha (padrão). */
  dismissOnOutside: boolean;
};

export const DialogContext = React.createContext<DialogContextValue | null>(null);

export function useDialogContext(component: string) {
  const ctx = React.useContext(DialogContext);
  if (!ctx) {
    throw new Error(`${component} must be used within <Dialog>`);
  }
  return ctx;
}
