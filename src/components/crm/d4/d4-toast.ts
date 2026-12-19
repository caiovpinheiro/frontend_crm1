import { toast } from "sonner";

/** Quanto o "Desfazer" fica na tela (ms). Mais que um aviso comum: dá tempo de ler e decidir. */
export const D4_UNDO_MS = 8000;

/**
 * Aviso com "Desfazer" por 8 s (ações leves usam isto no lugar de confirmação).
 * `onUndo` roda uma vez, quando a pessoa clica; o aviso fecha em seguida.
 * Funciona nas duas interfaces (o Toaster é o mesmo `sonner`); devolve o id do aviso.
 */
export function toastWithUndo({
  message,
  onUndo,
  label = "Desfazer",
}: {
  message: string;
  onUndo: () => void;
  label?: string;
}): string | number {
  return toast(message, {
    duration: D4_UNDO_MS,
    action: { label, onClick: () => onUndo() },
  });
}
