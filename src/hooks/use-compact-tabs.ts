import { useEffect, useState, type RefObject } from "react";

/**
 * Faixa de abas da nova interface (`.d4-ix-tabs`): quando os nomes não cabem, marca
 * `data-compact` e só a aba aberta mostra o nome; as outras ficam no ícone (devolve `true`
 * para a tela pôr o nome na dica). O nome não abre ao passar o mouse: a aba vizinha fugiria do clique. Com espaço, nada muda. Mede sempre com os nomes abertos, e só quando a
 * largura da faixa ou `deps` mudam: a animação das abas não pode disparar nova medida.
 */
export function useCompactTabs(ref: RefObject<HTMLElement | null>, ...deps: unknown[]): boolean {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const fit = () => {
      const was = bar.hasAttribute("data-compact");
      bar.setAttribute("data-measuring", "");
      bar.removeAttribute("data-compact");
      const over = bar.scrollWidth > bar.clientWidth + 1;
      bar.toggleAttribute("data-compact", over);
      if (over) void bar.offsetWidth;
      bar.removeAttribute("data-measuring");
      setCompact(over);
      if (over !== was) bar.dispatchEvent(new Event("scroll"));
    };
    // O nome abre depois do clique: a aba aberta só tem a largura final no fim da animação.
    const keep = (e: TransitionEvent) => {
      if (e.propertyName !== "grid-template-columns") return;
      const on = bar.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="page"]');
      if (!on || !(e.target instanceof Node) || !on.contains(e.target)) return;
      const left = on.offsetLeft - (bar.firstElementChild as HTMLElement).offsetLeft;
      if (left < bar.scrollLeft) bar.scrollLeft = left;
      else if (left + on.offsetWidth > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = left + on.offsetWidth - bar.clientWidth;
    };
    bar.addEventListener("transitionend", keep);
    fit();
    if (typeof ResizeObserver === "undefined") return () => bar.removeEventListener("transitionend", keep);
    let last = bar.clientWidth;
    const ro = new ResizeObserver(() => {
      if (bar.clientWidth === last) return;
      last = bar.clientWidth;
      fit();
    });
    ro.observe(bar);
    // A letra da página pode chegar depois da primeira medida.
    let alive = true;
    void document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
      ro.disconnect();
      bar.removeEventListener("transitionend", keep);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- quem chama diz o que muda a largura dos nomes
  }, deps);
  return compact;
}
