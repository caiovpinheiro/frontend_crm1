/**
 * Chave de interface (migração D4): `appearance.ui` em
 * `GET/PATCH /api/profile/preferences/appearance` (contrato do backend).
 *
 * - `"d4"` liga a classe `ui-d4` no `<html>`; `"classic"` ou `null` = interface atual.
 * - Só vale em build com `NEXT_PUBLIC_UI_D4_TOGGLE=1` (hoje só a imagem do DEV).
 *   Sem a flag, nada muda — nem para quem tiver `ui: "d4"` salvo.
 * - `localStorage` (`crm-ui`) é só cache para o script anti-FOUC do layout raiz;
 *   a fonte de verdade é a preferência no servidor (paridade browser/APK).
 */

export type UiVariant = "classic" | "d4";

export const UI_VARIANT_STORAGE_KEY = "crm-ui";
export const UI_D4_CLASS = "ui-d4";

/** A nova interface está aplicada agora? Leitura direta do `<html>` (para funções que não são hooks). */
export function isUiD4Now(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains(UI_D4_CLASS);
}

/** Flag de build. `process.env.NEXT_PUBLIC_*` é embutido pelo Next no `next build`. */
export function isUiD4ToggleEnabled(): boolean {
  return process.env.NEXT_PUBLIC_UI_D4_TOGGLE === "1";
}

export function isUiVariant(value: unknown): value is UiVariant {
  return value === "classic" || value === "d4";
}

/** A interface que vale de fato: sem a flag de build, sempre a atual. */
export function effectiveUiVariant(
  serverUi: unknown,
  toggleEnabled: boolean = isUiD4ToggleEnabled(),
): UiVariant {
  return toggleEnabled && serverUi === "d4" ? "d4" : "classic";
}

/** Aplica a classe no `<html>` e atualiza o cache do anti-FOUC. */
export function applyUiVariant(variant: UiVariant): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle(UI_D4_CLASS, variant === "d4");
  try {
    if (variant === "d4") localStorage.setItem(UI_VARIANT_STORAGE_KEY, "d4");
    else localStorage.removeItem(UI_VARIANT_STORAGE_KEY);
  } catch {
    /* localStorage indisponível */
  }
}

/**
 * Trecho do script anti-FOUC do layout raiz (roda antes do primeiro paint).
 * Vazio sem a flag de build, para a imagem de produção não carregar nada disso.
 */
export function uiVariantBootScript(
  toggleEnabled: boolean = isUiD4ToggleEnabled(),
): string {
  if (!toggleEnabled) return "";
  // O modo salvo da barra lateral entra junto, para a página já nascer na largura
  // certa. Mesmas chaves e mesmo corte de 1100px do NavRailV2 (use-nav-rail-mode).
  return `if (localStorage.getItem(${JSON.stringify(UI_VARIANT_STORAGE_KEY)}) === "d4") { el.classList.add(${JSON.stringify(UI_D4_CLASS)}); el.dataset.navMode = localStorage.getItem("crm:sidebar-expanded") === "1" && window.innerWidth >= 1100 ? "expanded" : localStorage.getItem("crm:sidebar-compact") === "1" ? "compact" : "hybrid"; }`;
}

/** Escala geral da D4 (`--d-scale`, d4-tokens.css); 1 na interface atual.
 *  Converte px da janela (cursor, `innerWidth`) em px de layout do `.v2-root`. */
export function d4Scale(): number {
  if (typeof window === "undefined") return 1;
  const v = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--d-scale"),
  );
  return v > 0 ? v : 1;
}

/** `zoom` da D4 para o que abre solto no `body` (fora do `.v2-root`, que já o aplica).
 *  Vazio na interface atual. Quem usa posiciona com `d4LayoutRect` e `d4Viewport`. */
export function d4PortalZoom(): { zoom?: string } {
  return isUiD4Now() ? { zoom: "var(--d-scale, 1)" } : {};
}

/** Retângulo do elemento em px de layout: o que `top/left` de um elemento com o zoom da D4
 *  espera. Com escala 1 é o próprio `getBoundingClientRect`. */
export function d4LayoutRect(el: Element): DOMRect {
  const r = el.getBoundingClientRect();
  const s = d4Scale();
  if (s === 1) return r;
  const out = {
    x: r.left / s,
    y: r.top / s,
    top: r.top / s,
    left: r.left / s,
    right: r.right / s,
    bottom: r.bottom / s,
    width: r.width / s,
    height: r.height / s,
  };
  return { ...out, toJSON: () => out };
}

/** Janela em px de layout da D4 (par de `d4LayoutRect`). */
export function d4Viewport(): { width: number; height: number } {
  const s = d4Scale();
  return { width: window.innerWidth / s, height: window.innerHeight / s };
}
