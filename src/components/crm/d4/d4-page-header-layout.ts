/**
 * Arrumação do cabeçalho padrão da nova interface: ÚNICO lugar que decide.
 * - "uma": uma linha; sem espaço (janela abaixo de 1360 px ou barra lateral aberta) quebra em duas.
 * - "duas": sempre duas linhas, com a busca geral em campo.
 */
export type D4HeaderLayout = "uma" | "duas";

export const D4_HEADER_LAYOUT: D4HeaderLayout = "uma";

/** Janela mínima para caber numa linha (protótipo). */
export const D4_HEADER_MIN_WINDOW = 1360;
/** Largura mínima do próprio cabeçalho para uma linha: a que ele tem em 1360 com a barra lateral recolhida, menos a folga da rolagem. */
export const D4_HEADER_MIN_WIDTH = 1230;

/** Quantas vezes o cabeçalho ainda aperta depois do resumo: 1 filtros, 2 visões e secundárias, 3 ação principal (só ícone). */
const TIGHT_STEPS = [1, 2, 3] as const;

/** Botões que perdem o texto em cada passo (o mesmo do d4-page.css). */
const LABELS = [
  ".d4-ph-find .d4-fbtn, .d4-ph-find .d4-per-trigger, .d4-ph-find .d4-pipe-tool",
  ".d4-ph-modes .d4-seg-item, .d4-ph-do > .d4-btn[data-d4-sec]",
  ".d4-ph-do > :is(.d4-btn-primary, .d4-tk-new)",
] as const;

const BOXES = ".d4-ph-id, .d4-ph-bar, .d4-ph-find, .d4-ph-search, .d4-sfb, .d4-ph-modes, .d4-ph-do";
/** Folga: o selo de contagem fica 4 px para fora do botão só com ícone. */
const SLACK = 5;

/** Algum pedaço do cabeçalho passa da própria caixa? */
function headerOverflows(main: Element): boolean {
  return [main, ...main.querySelectorAll(BOXES)].some((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + SLACK);
}

/**
 * Faz o conteúdo caber, do mais folgado ao mais apertado, na mesma ordem em todas as telas: atalhos em pílulas viram
 * um botão com menu (só em quem usa `D4HeaderChips`); itens do resumo saem
 * inteiros, da direita para a esquerda (o primeiro fica); depois os filtros viram ícone; por fim visões, secundárias
 * e a ação principal. Escreve só atributos (`data-d4-lines`, `data-d4-chips`, `data-d4-tight`, `data-off`): o visual é do d4-page.css.
 */
export function fitD4Header(
  root: HTMLElement,
  { lines, leadOnly = false, overflows = headerOverflows }: { lines: 1 | 2; leadOnly?: boolean; overflows?: (main: Element) => boolean },
): void {
  const main = root.querySelector(".d4-ph-main");
  if (!main) return;
  const pill = root.querySelector<HTMLElement>(".d4-psum");
  const items = [...(pill?.querySelectorAll(".d4-psum-i") ?? [])];
  const show = (n: number) => items.forEach((el, i) => el.toggleAttribute("data-off", i >= n));

  root.dataset.d4Lines = String(lines);
  root.dataset.d4Tight = "";
  let tight = 0;
  let shown = leadOnly && lines === 1 ? Math.min(1, items.length) : items.length;
  show(shown);
  delete root.dataset.d4Chips;
  if (root.querySelector(".d4-hchips") && overflows(main)) root.dataset.d4Chips = "menu";
  while (shown > 1 && overflows(main)) show(--shown);
  for (const step of TIGHT_STEPS) {
    if (!overflows(main)) break;
    tight = step;
    root.dataset.d4Tight = TIGHT_STEPS.slice(0, step).join(" ");
  }
  // botão que ficou só com ícone: o nome vira dica (quem já tem dica própria fica como está)
  LABELS.forEach((selector, i) =>
    root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      if (tight > i && !el.title && !el.hasAttribute("data-state")) {
        el.title = el.getAttribute("aria-label") ?? el.querySelector(":scope > span")?.textContent ?? "";
        el.dataset.autoTitle = "";
      } else if (tight <= i && "autoTitle" in el.dataset) {
        el.removeAttribute("title");
        delete el.dataset.autoTitle;
      }
    }),
  );
  // o que saiu da pílula continua na dica (e no leitor de tela)
  if (pill) {
    if (shown < items.length) pill.title = pill.textContent ?? "";
    else pill.removeAttribute("title");
  }
}

/** Uma ou duas linhas, igual em todas as telas: sai da constante, da janela e da largura do cabeçalho. */
export function d4HeaderLines(windowWidth: number, headerWidth: number, layout: D4HeaderLayout = D4_HEADER_LAYOUT): 1 | 2 {
  if (layout === "duas") return 2;
  return windowWidth < D4_HEADER_MIN_WINDOW || headerWidth < D4_HEADER_MIN_WIDTH ? 2 : 1;
}
