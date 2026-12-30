"use client";

import * as React from "react";

import { useConfirm } from "@/components/ui/confirm-dialog";

/**
 * "Descartar alterações?" da janela com `dirty` (só D4). Usa a confirmação
 * destrutiva da D4 (via `useConfirm`): "Continuar editando" tem o foco; Esc também continua.
 */
export function DialogDiscardPrompt({ onAnswer }: { onAnswer: (discard: boolean) => void }) {
  const { confirm, dialog } = useConfirm();
  const answer = React.useRef(onAnswer);
  React.useEffect(() => {
    answer.current = onAnswer;
  });
  React.useEffect(() => {
    void confirm({
      title: "Descartar alterações?",
      description: "O que você preencheu nesta janela será perdido.",
      confirmLabel: "Descartar",
      cancelLabel: "Continuar editando",
      destructive: true,
      tone: "warning",
    }).then((ok) => answer.current(ok));
  }, [confirm]);
  return dialog;
}
