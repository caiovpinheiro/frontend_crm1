/**
 * Capa da primeira pintura da nova interface (D4).
 *
 * O HTML do servidor sai sempre na interface atual (`useUiD4Active` vale `false`
 * no SSR); sem a capa, quem usa a D4 vê a interface atual até o JavaScript
 * carregar. O script do layout raiz cria a capa FORA do `<body>` (antes dele: o `:has(~ body …)` do CSS conta com isso): o React não a
 * hidrata nem sabe dela, então ela não tem como causar erro de hidratação. Sai
 * por `finishD4Boot`, quando a tela assume, ou no prazo do `d4-boot.css`.
 */
import { UI_D4_CLASS, isUiD4ToggleEnabled } from "@/lib/ui-variant";

export const D4_BOOT_ID = "d4-boot";

const bloco = (w: string, h: string, r = "8px", cls = "") =>
  `<span class="d4-skel${cls}" style="--d4-w:${w};--d4-h:${h};--d4-r:${r}"></span>`;

const linha = (w: number) =>
  `<div class="d4-skel-row">${bloco("40px", "40px", "50%")}<div class="d4-skel-lines">${bloco(`${w}%`, "14px")}${bloco(`${w / 2}%`, "12px")}</div></div>`;

/** Desenho da capa. Texto fixo: nada vindo do endereço ou do usuário entra aqui. */
export const D4_BOOT_HTML = [
  `<div class="d4-boot-rail"></div>`,
  `<div class="d4-mtop">${bloco("36px", "36px", "12px")}${bloco("120px", "16px")}</div>`,
  `<div class="d4-boot-main"><div class="d4-boot-head">${bloco("180px", "24px")}${bloco("320px", "40px", "9999px", " d4-boot-find")}</div>`,
  `<div class="d4-boot-body">${[62, 48, 70, 54, 66, 44].map(linha).join("")}</div></div>`,
  `<div class="d4-tabbar"></div>`,
].join("");

/**
 * Trecho do script do layout raiz, depois do `uiVariantBootScript`. Vazio sem a
 * flag de build. O Admin fica de fora: tem moldura própria e não avisa a capa.
 */
export function d4BootScript(toggleEnabled: boolean = isUiD4ToggleEnabled()): string {
  if (!toggleEnabled) return "";
  return `if (el.classList.contains(${JSON.stringify(UI_D4_CLASS)}) && !/^\\/admin(\\/|$)/.test(location.pathname)) { var boot = document.createElement("div"); boot.id = boot.className = ${JSON.stringify(D4_BOOT_ID)}; boot.style.display = "none"; boot.setAttribute("aria-hidden", "true"); boot.innerHTML = ${JSON.stringify(D4_BOOT_HTML)}; el.insertBefore(boot, document.body); }`;
}

/** Tira a capa. Pode ser chamada mais de uma vez; ela não volta na mesma carga. */
export function finishD4Boot(): void {
  if (typeof document !== "undefined") document.getElementById(D4_BOOT_ID)?.remove();
}

/**
 * Páginas com `<Suspense>` próprio (`D4BootSuspense`): assumem depois do layout e
 * avisam por conta própria. Nas outras, a capa sai quando o layout assume. O
 * teste confere esta lista com os arquivos `page.tsx`.
 */
export const D4_BOOT_PAGES = [
  "/ai-agents-v2",
  "/ai-agents-v2/[id]",
  "/analytics",
  "/analytics/inbox",
  "/campaigns/segments",
  "/dashboard",
  "/developers",
  "/pipeline",
  "/pipeline/flow",
  "/pipeline/list",
  "/reports",
  "/saleshub",
  "/settings/api-tokens",
  "/settings/appearance",
  "/settings/custom-fields",
  "/settings/loss-reasons",
  "/settings/mcp",
  "/settings/message-models",
  "/settings/mobile-layout",
  "/settings/notifications",
  "/settings/permissions",
  "/settings/proactive-sends",
  "/settings/products",
  "/settings/quick-replies",
  "/settings/schedules",
  "/settings/security",
  "/settings/tabulations",
  "/settings/team",
  "/settings/whatsapp-templates",
  "/widgets/distribution",
];

const pagePatterns = D4_BOOT_PAGES.map((p) => new RegExp(`^${p.replace(/\[\w+\]/g, "[^/]+")}/?$`));

/** Esta página avisa sozinha quando assumiu? */
export function pageFinishesD4Boot(pathname: string): boolean {
  return pagePatterns.some((p) => p.test(pathname));
}
