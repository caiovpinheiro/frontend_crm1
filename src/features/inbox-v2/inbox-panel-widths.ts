/**
 * Larguras dos painéis do Inbox no desktop (lista | chat | contato).
 *
 * Antes eram px fixos (lista 300, contato 300): a 1.280 px sobravam ~500 px
 * para o chat e a lista cortava nomes. Agora o padrão é PROPORCIONAL à área
 * útil — lista ~30%, contato ~28%, chat o resto — com mínimos/máximos. Quem
 * arrastou o resizer mantém a largura que escolheu (só é encolhida se o chat
 * ficar espremido).
 */

/** Largura da NavRail recolhida (`--nav-rail-w`); expandida são 220. */
const NAV_RAIL_PX = 72;
/** `gap-2` entre as 3 colunas do grid. */
const GAPS_PX = 16;

export const INBOX_LIST_WIDTH = { pct: 0.3, min: 280, max: 440 } as const;
export const INBOX_ASIDE_WIDTH = { pct: 0.28, min: 260, max: 420 } as const;
/** Menor largura aceitável para o chat antes de encolher os outros painéis. */
export const INBOX_CHAT_MIN_WIDTH = 400;
/** Limites do arrasto manual. */
export const INBOX_LIST_DRAG = { min: 220, max: 520 } as const;
export const INBOX_ASIDE_DRAG = { min: 240, max: 480 } as const;

/**
 * D4 (protótipo d4-dl.css + d4-rs.css): vão de 20 px entre a NavRail e a
 * página, 24 px de margem à direita e 20 px entre os painéis.
 */
const D4_PAGE_PX = 20 + 24;
const D4_GAP_PX = 20;
/** A conversa nunca fica abaixo disto (`--rs-chat-min`). */
const D4_CHAT_MIN_PX = 400;

/** Lista: `clamp(300px, 22vw, 360px)`; 300 px até 1100 px de tela. */
export function inboxD4ListDefault(viewport: number): number {
  return viewport <= 1100 ? 300 : clamp(Math.round(viewport * 0.22), 300, 360);
}
/**
 * Contato: `clamp(300px, 22vw, 380px)` do protótipo, medido na TELA. `viewport` já vem em px de
 * layout (janela ÷ `--d-scale`), então os 22% caem certos; os limites de 300 e 380 px são de tela e
 * também vão ÷ `scale` (0,88 no computador), senão a 2000 px a ficha parava em 380 × 0,88 = 334 px.
 */
export function inboxD4AsideDefault(viewport: number, scale: number = 1): number {
  const s = scale > 0 ? scale : 1;
  return clamp(Math.round(viewport * 0.22), Math.round(300 / s), Math.round(380 / s));
}

function resolveD4(
  input: {
    viewport: number;
    storedList: number | null;
    storedAside: number | null;
    asideCollapsed: boolean;
    navRail?: number;
    scale?: number;
  },
): { list: number; aside: number; chat: number } {
  const aside = input.asideCollapsed
    ? 0
    : clamp(input.storedAside ?? inboxD4AsideDefault(input.viewport, input.scale), INBOX_ASIDE_DRAG.min, INBOX_ASIDE_DRAG.max);
  const gaps = aside > 0 ? 2 * D4_GAP_PX : D4_GAP_PX;
  const available = Math.max(0, input.viewport - (input.navRail ?? NAV_RAIL_PX) - D4_PAGE_PX - gaps);
  const wanted = input.storedList ?? inboxD4ListDefault(input.viewport);
  const list = Math.max(INBOX_LIST_DRAG.min, Math.min(wanted, available - D4_CHAT_MIN_PX - aside));
  return { list, aside, chat: Math.max(0, available - list - aside) };
}

/** D4 no tablet (768–1023): lista de até 300 px; conversa com pelo menos 400 px. */
export function resolveInboxD4TabletListWidth(viewport: number, navRail: number = NAV_RAIL_PX): number {
  const available = Math.max(0, viewport - navRail - D4_PAGE_PX - D4_GAP_PX);
  return Math.max(INBOX_LIST_DRAG.min, Math.min(300, available - D4_CHAT_MIN_PX));
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function resolveInboxPanelWidths(input: {
  /** `window.innerWidth`. */
  viewport: number;
  /** Largura escolhida pela pessoa no resizer (`null` = padrão proporcional). */
  storedList: number | null;
  storedAside: number | null;
  /** Painel do contato recolhido ocupa 0. */
  asideCollapsed: boolean;
  /** Largura da NavRail (72 recolhida, 220 expandida). */
  navRail?: number;
  /**
   * Nova interface (D4, protótipo `.ix`): larguras do protótipo (lista e
   * contato a 22% da tela, conversa com pelo menos 400 px).
   */
  d4?: boolean;
  /** D4: `--d-scale` (0,88 no computador), para o padrão do contato medir na tela o mesmo que o protótipo. */
  scale?: number;
}): { list: number; aside: number; chat: number } {
  if (input.d4) return resolveD4(input);
  const available = Math.max(
    0,
    input.viewport - (input.navRail ?? NAV_RAIL_PX) - GAPS_PX,
  );

  let list =
    input.storedList != null
      ? clamp(input.storedList, INBOX_LIST_DRAG.min, INBOX_LIST_DRAG.max)
      : clamp(
          Math.round(available * INBOX_LIST_WIDTH.pct),
          INBOX_LIST_WIDTH.min,
          INBOX_LIST_WIDTH.max,
        );
  let aside = input.asideCollapsed
    ? 0
    : input.storedAside != null
      ? clamp(input.storedAside, INBOX_ASIDE_DRAG.min, INBOX_ASIDE_DRAG.max)
      : clamp(
          Math.round(available * INBOX_ASIDE_WIDTH.pct),
          INBOX_ASIDE_WIDTH.min,
          INBOX_ASIDE_WIDTH.max,
        );

  // Chat espremido: contato cede primeiro, depois a lista — nunca abaixo do mínimo.
  let overflow = list + aside + INBOX_CHAT_MIN_WIDTH - available;
  if (overflow > 0 && aside > 0) {
    const floor = input.storedAside != null ? INBOX_ASIDE_DRAG.min : INBOX_ASIDE_WIDTH.min;
    const cut = Math.min(overflow, Math.max(0, aside - floor));
    aside -= cut;
    overflow -= cut;
  }
  if (overflow > 0) {
    const floor = input.storedList != null ? INBOX_LIST_DRAG.min : INBOX_LIST_WIDTH.min;
    list -= Math.min(overflow, Math.max(0, list - floor));
  }

  return { list, aside, chat: Math.max(0, available - list - aside) };
}

/** Tablet (768–1023): lista + conversa; o contato vira gaveta. */
export const INBOX_TABLET_LIST_WIDTH = { pct: 0.42, min: 280, max: 340 } as const;

/** Menor largura da conversa no tablet antes de a lista ceder. */
const TABLET_CHAT_MIN_WIDTH = 300;
const TABLET_LIST_FLOOR = 240;

export function resolveInboxTabletListWidth(
  viewport: number,
  navRail: number = NAV_RAIL_PX,
): number {
  const available = Math.max(0, viewport - navRail);
  const list = clamp(
    Math.round(available * INBOX_TABLET_LIST_WIDTH.pct),
    INBOX_TABLET_LIST_WIDTH.min,
    INBOX_TABLET_LIST_WIDTH.max,
  );
  // NavRail expandida: a conversa não pode ficar espremida — a lista cede.
  return available - list < TABLET_CHAT_MIN_WIDTH
    ? Math.max(TABLET_LIST_FLOOR, available - TABLET_CHAT_MIN_WIDTH)
    : list;
}
