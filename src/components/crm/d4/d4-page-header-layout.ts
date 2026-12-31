/**
 * Arrumação do cabeçalho padrão da nova interface: ÚNICO lugar que decide.
 * - "uma": uma linha sempre que couber, nem que seja recolhendo (resumo → menu de atalhos → filtros, visões e secundárias
 *   em ícone); duas só quando nem recolhido cabe com o texto da ação principal, ou, em janela estreita, nas telas que
 *   pedem (`narrowSplit`: o protótipo delas tem a faixa de busca e filtros embaixo do título).
 * - "duas": sempre duas linhas, com a busca geral em campo.
 */
export type D4HeaderLayout = "uma" | "duas";

export const D4_HEADER_LAYOUT: D4HeaderLayout = "uma";

/** Daqui para cima é uma linha até o último aperto (ação principal em ícone); abaixo, vale o `narrowSplit` (protótipo). */
export const D4_HEADER_MIN_WINDOW = 1360;
/** Largura mínima do próprio cabeçalho para isso: a que ele tem em 1360 com a barra lateral recolhida, menos a folga da rolagem. */
export const D4_HEADER_MIN_WIDTH = 1230;

/** Folga entre passar para uma linha e voltar para duas: 1 px a mais ou a menos não troca a arrumação. */
export const D4_HEADER_HOLD = 24;

/**
 * Largura guardada para cada número (até 999.999), medida ou não: "9" virar "10" ou "41.007" não muda a conta de linhas.
 */
const NUMBER_ROOM = [
  [".d4-psum strong", 52],
  [".d4-ph-chips :is(.d4-ag-n, .d4-count)", 40],
] as const;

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

/** Algum pedaço do cabeçalho passa da própria caixa? Vale também para a que encolheu até 0 (a da busca). */
function headerOverflows(main: Element): boolean {
  return [main, ...main.querySelectorAll(BOXES)].some((el) => el.scrollWidth > el.clientWidth + SLACK);
}

/**
 * Largura do cabeçalho inteiro numa linha, sem apertar nada (busca com 300, resumo e atalhos completos). Mede e devolve
 * tudo como estava; a altura fica presa durante a medida para a página não rolar.
 */
export function d4HeaderNeed(root: HTMLElement): number {
  const main = root.querySelector<HTMLElement>(".d4-ph-main");
  const parts = [...root.querySelectorAll<HTMLElement>(".d4-ph-id, .d4-ph-bar")];
  if (!main || !parts.length) return 0;
  const { d4Lines, d4Tight, d4Chips } = root.dataset;
  const minHeight = root.style.minHeight;
  const off = [...root.querySelectorAll(".d4-psum-i[data-off]")];
  root.style.minHeight = `${root.offsetHeight}px`;
  root.dataset.d4Lines = "1";
  root.dataset.d4Tight = "";
  delete root.dataset.d4Chips;
  off.forEach((el) => el.removeAttribute("data-off"));
  root.dataset.d4Measure = "";

  const width = (el: Element) => el.getBoundingClientRect().width;
  let need = parts.reduce((sum, el) => sum + width(el), (parseFloat(getComputedStyle(main).columnGap) || 0) * (parts.length - 1));
  for (const [selector, room] of NUMBER_ROOM) {
    root.querySelectorAll(selector).forEach((el) => (need += Math.max(0, room - width(el))));
  }

  delete root.dataset.d4Measure;
  off.forEach((el) => el.setAttribute("data-off", ""));
  if (d4Chips) root.dataset.d4Chips = d4Chips;
  root.dataset.d4Tight = d4Tight ?? "";
  root.dataset.d4Lines = d4Lines;
  root.style.minHeight = minHeight;
  return Math.ceil(need);
}

/**
 * Cabe numa linha com tudo recolhido menos a ação principal? `spare` é uma folga a mais, em px. Mexe nos atributos do
 * cabeçalho e não os devolve: quem chama arruma em seguida com `fitD4Header`.
 */
export function d4HeaderFitsTight(root: HTMLElement, spare: number, overflows: (main: Element) => boolean = headerOverflows): boolean {
  const main = root.querySelector<HTMLElement>(".d4-ph-main");
  if (!main) return true;
  const minHeight = root.style.minHeight;
  root.style.minHeight = `${root.offsetHeight}px`;
  root.dataset.d4Lines = "1";
  root.dataset.d4Tight = "1 2";
  if (root.querySelector(".d4-hchips")) root.dataset.d4Chips = "menu";
  root.querySelectorAll(".d4-psum-i").forEach((el, i) => el.toggleAttribute("data-off", i > 0));
  // o número que fica à vista guarda o mesmo lugar da outra medida
  const [selector, room] = NUMBER_ROOM[0];
  const n = root.querySelector(selector);
  const pad = spare + (n ? Math.max(0, room - n.getBoundingClientRect().width) : 0);
  main.style.paddingRight = `${pad}px`;
  const fits = !overflows(main);
  main.style.paddingRight = "";
  root.style.minHeight = minHeight;
  return fits;
}

/**
 * Faz o conteúdo caber, do mais folgado ao mais apertado, na mesma ordem em todas as telas: itens do resumo saem
 * inteiros, da direita para a esquerda, até ficar só o primeiro; depois os atalhos em pílulas viram um botão com menu
 * (em quem usa `D4HeaderChips`); depois os filtros viram ícone; por fim visões, secundárias e a ação principal.
 * Em duas linhas o resumo e os atalhos não dividem espaço: se quem não cabia eram os atalhos, o resumo volta inteiro. Escreve só atributos (`data-d4-lines`, `data-d4-chips`, `data-d4-tight`, `data-off`): o visual é do d4-page.css.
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
  const shrinkPill = () => {
    while (shown > 1 && overflows(main)) show(--shown);
  };
  shrinkPill();
  if (root.querySelector(".d4-hchips") && overflows(main)) {
    root.dataset.d4Chips = "menu";
    if (lines === 2) {
      show((shown = items.length));
      shrinkPill();
    }
  }
  for (const step of TIGHT_STEPS) {
    if (!overflows(main)) break;
    tight = step;
    root.dataset.d4Tight = TIGHT_STEPS.slice(0, step).join(" ");
  }
  // botão que ficou só com ícone: o nome vira dica (`D4AutoTip`); quem já tem dica própria fica como está
  LABELS.forEach((selector, i) =>
    root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      if (tight > i && !el.title && !el.hasAttribute("data-state")) {
        const text = el.querySelector(":scope > span")?.textContent ?? "";
        el.dataset.autoTip = el.getAttribute("aria-label") ?? text;
        // o texto some da tela e do leitor: sem `aria-label` próprio, o nome fica aqui
        if (text && (!el.hasAttribute("aria-label") || "autoName" in el.dataset)) {
          el.setAttribute("aria-label", text);
          el.dataset.autoTip = text;
          el.dataset.autoName = "";
        }
      } else if (tight <= i && "autoTip" in el.dataset) {
        delete el.dataset.autoTip;
        if ("autoName" in el.dataset) {
          el.removeAttribute("aria-label");
          delete el.dataset.autoName;
        }
      }
    }),
  );
  // o que saiu da pílula continua na dica (e no leitor de tela)
  if (pill) {
    if (shown < items.length) pill.title = pill.textContent ?? "";
    else pill.removeAttribute("title");
  }
}

/**
 * Uma ou duas linhas, igual em todas as telas. `need` é a largura de tudo numa linha (`d4HeaderNeed`; só é medida quando
 * decide), `fitsTight` diz se cabe recolhido com a folga pedida (`d4HeaderFitsTight`) e `was` é a arrumação atual: quem
 * já está em uma linha só sai dela quando falta espaço de fato.
 */
export function d4HeaderLines(
  windowWidth: number,
  headerWidth: number,
  {
    need,
    fitsTight = () => false,
    narrowSplit = false,
    was,
    layout = D4_HEADER_LAYOUT,
  }: { need: () => number; fitsTight?: (spare: number) => boolean; narrowSplit?: boolean; was?: 1 | 2; layout?: D4HeaderLayout },
): 1 | 2 {
  if (layout === "duas") return 2;
  const hold = was === 1 ? D4_HEADER_HOLD : 0;
  if (windowWidth >= D4_HEADER_MIN_WINDOW - hold && headerWidth >= D4_HEADER_MIN_WIDTH - hold) return 1;
  if (need() + D4_HEADER_HOLD - hold <= headerWidth) return 1;
  if (narrowSplit && windowWidth < D4_HEADER_MIN_WINDOW - hold) return 2;
  return fitsTight(D4_HEADER_HOLD - hold) ? 1 : 2;
}
