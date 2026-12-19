"use client";

import * as React from "react";

export type DialogContextValue = {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  /** False until a pointerdown happens while the dialog is already open. */
  canDismiss: () => boolean;
  /** Pedido de fechar (X, Esc, fora, Cancelar): na D4 respeita `busy` e `dirty`. */
  requestClose: () => void;
  /** D4: ação em andamento. */
  busy: boolean;
};

export const DialogContext = React.createContext<DialogContextValue | null>(null);

export function useDialogContext(component: string) {
  const ctx = React.useContext(DialogContext);
  if (!ctx) {
    throw new Error(`${component} must be used within <Dialog>`);
  }
  return ctx;
}
