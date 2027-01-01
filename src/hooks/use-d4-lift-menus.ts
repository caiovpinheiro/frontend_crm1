import { useLayoutEffect } from "react";

let open = 0;

/**
 * Enquanto a folha do celular ou o painel da barra lateral está na tela, os menus abrem na frente dela
 * (`[data-d4-lift]` no `<html>`, ver d4-tokens.css). É um atributo, e não `:root:has(...)`: essa regra fazia o
 * navegador refazer o visual da página inteira a cada elemento que entrava em qualquer tela.
 */
export function useD4LiftMenus() {
  useLayoutEffect(() => {
    open += 1;
    document.documentElement.setAttribute("data-d4-lift", "");
    return () => {
      open -= 1;
      if (open === 0) document.documentElement.removeAttribute("data-d4-lift");
    };
  }, []);
}
