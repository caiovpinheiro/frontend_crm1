/** Janela, menu ou área `.nokey` por cima do desenho do fluxo. */
const OVER = 'dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], .nokey';
/** Janela que toma a tela: com ela aberta, nada atrás responde ao teclado, onde quer que o foco esteja. */
const MODAL = 'dialog[open], [aria-modal="true"]';

/**
 * A tecla é de uma janela, não do desenho do fluxo? Copiar, colar, duplicar e apagar passo
 * perguntam aqui antes de agir: Backspace numa lista da janela não pode apagar o passo atrás.
 */
export function isFlowShortcutBlocked(target: EventTarget | null): boolean {
  if (target instanceof Element && target.closest(OVER)) return true;
  return document.querySelector(MODAL) !== null;
}
