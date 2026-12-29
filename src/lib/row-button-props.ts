import type { KeyboardEvent } from "react";

/**
 * Linha de lista que recebe foco e abre com Enter, nas duas interfaces.
 * Na nova interface (`label` = nome da linha) ela é um grupo com nome, não um botão:
 * um botão não pode conter outros (caixa de seleção, nome, menu).
 */
export function rowButtonProps(open: () => void, label?: string) {
  return {
    ...(label === undefined ? { role: "button" } : { role: "group", "aria-label": label }),
    tabIndex: 0,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        open();
      }
    },
  };
}
