import type { KeyboardEvent } from "react";

/**
 * Linha de lista que se comporta como botão (interface clássica): foco e Enter abrem.
 * Na nova interface a linha não é botão: quem abre pelo teclado é o botão do nome,
 * porque um botão não pode conter outros (caixa de seleção, menu).
 */
export function rowButtonProps(open: () => void) {
  return {
    role: "button",
    tabIndex: 0,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        open();
      }
    },
  };
}
