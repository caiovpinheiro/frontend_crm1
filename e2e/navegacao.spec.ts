import { expect, expectUi, test } from "./fixtures";

/**
 * Cada tela principal abre, mostra o título e não tem erro de JavaScript —
 * na interface atual e na nova.
 */
const TELAS: { rota: string; titulo: string | RegExp }[] = [
  { rota: "/dashboard", titulo: "Dashboard" },
  { rota: "/inbox", titulo: "Caixa de entrada" },
  { rota: "/pipeline", titulo: "Pipeline" },
  { rota: "/contacts", titulo: "Contatos" },
  { rota: "/companies", titulo: "Empresas" },
  { rota: "/activities", titulo: "Tarefas" },
  { rota: "/automations", titulo: "Automações" },
  { rota: "/settings/profile", titulo: "Perfil" },
];

for (const { rota, titulo } of TELAS) {
  test(`abre ${rota}`, async ({ page, ui, pageErrors }) => {
    const res = await page.goto(rota);
    expect(res?.status()).toBeLessThan(400);
    await expect(page.getByRole("heading", { name: titulo, exact: true }).first()).toBeVisible();
    await expect(page.getByText("Algo deu errado")).toHaveCount(0);
    await expectUi(page, ui);
    expect(pageErrors).toEqual([]);
  });
}
