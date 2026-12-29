import { UI_D4_CLASS } from "@/lib/ui-variant";

/**
 * Quando a capa da primeira pintura (D4) pode sair. Página com `<Suspense>`
 * próprio assume depois do layout: ela deixa um marcador no HTML
 * (`D4BootSuspense`) e a capa do layout espera o aviso dela.
 */
export const D4_BOOT_WAIT = "data-d4-boot-wait";

let done: boolean | null = null;
const listeners = new Set<() => void>();

export function subscribeD4Boot(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * A capa ainda precisa cobrir a tela? A resposta é decidida na primeira consulta
 * da carga: quem abre uma página dessas depois, navegando, não vê a capa voltar.
 */
export function isD4BootPending(): boolean {
  done ??= !(
    document.documentElement.classList.contains(UI_D4_CLASS) &&
    document.querySelector(`[${D4_BOOT_WAIT}]`)
  );
  return !done;
}

/** A página assumiu: a capa sai e não volta nesta carga. */
export function finishD4Boot(): void {
  if (done) return;
  done = true;
  listeners.forEach((l) => l());
}

/** Só para teste. */
export function resetD4Boot(): void {
  done = null;
}
