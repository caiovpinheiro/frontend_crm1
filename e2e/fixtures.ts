import { test as base, expect, type Page } from "@playwright/test";

export type UiVariant = "classic" | "d4";

/**
 * Fixtures comuns:
 * - `ui`: a interface desta rodada, pelo nome do projeto (`classic` ou `d4`).
 * - a interface da rodada é gravada uma vez por aba (`crm-ui`), antes do
 *   primeiro paint; trocar pela chave em Perfil continua valendo ao navegar.
 * - `pageErrors`: erros de JavaScript não tratados na página. Todo teste
 *   termina exigindo zero.
 */
export const test = base.extend<{ ui: UiVariant; pageErrors: string[] }>({
  ui: async ({}, provide, testInfo) => {
    await provide(testInfo.project.name === "d4" ? "d4" : "classic");
  },
  pageErrors: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`${err.name}: ${err.message}`));
    await provide(errors);
  },
  page: async ({ page, ui }, provide) => {
    // A interface da rodada vai no cache local que o anti-FOUC lê; no preview
    // o mock de `/api/profile/preferences` responde com o mesmo valor.
    await page.addInitScript((v) => {
      if (sessionStorage.getItem("e2e-ui-set")) return;
      sessionStorage.setItem("e2e-ui-set", "1");
      if (v === "d4") localStorage.setItem("crm-ui", "d4");
      else localStorage.removeItem("crm-ui");
    }, ui);
    await provide(page);
  },
});

export { expect };

/** A interface aplicada no <html> bate com a da rodada. */
export async function expectUi(page: Page, ui: UiVariant) {
  const html = page.locator("html");
  if (ui === "d4") await expect(html).toHaveClass(/(^|\s)ui-d4(\s|$)/);
  else await expect(html).not.toHaveClass(/(^|\s)ui-d4(\s|$)/);
}
