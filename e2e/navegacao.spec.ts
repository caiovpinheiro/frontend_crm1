import { expect, expectUi, test } from "./fixtures";

/**
 * Cada tela principal abre, mostra o título e não tem erro de JavaScript —
 * na interface atual e na nova.
 */
const TELAS: { rota: string; titulo: string | RegExp; tituloD4?: string }[] = [
  { rota: "/dashboard", titulo: "Dashboard" },
  // Na nova interface o título da Inbox é "Inbox", como no protótipo.
  { rota: "/inbox", titulo: "Caixa de entrada", tituloD4: "Inbox" },
  { rota: "/pipeline", titulo: "Pipeline" },
  { rota: "/contacts", titulo: "Contatos" },
  { rota: "/companies", titulo: "Empresas" },
  { rota: "/activities", titulo: "Tarefas" },
  { rota: "/ai-agents-v2", titulo: "Agentes de IA" },
  { rota: "/automations", titulo: "Automações" },
  // Na nova interface o título das Configurações é "Configurações"; a seção vai no caminho.
  { rota: "/settings/profile", titulo: "Perfil", tituloD4: "Configurações" },
];

for (const { rota, titulo, tituloD4 } of TELAS) {
  test(`abre ${rota}`, async ({ page, ui, pageErrors }) => {
    const res = await page.goto(rota);
    expect(res?.status()).toBeLessThan(400);
    const nome = ui === "d4" && tituloD4 ? tituloD4 : titulo;
    await expect(page.getByRole("heading", { name: nome, exact: true }).first()).toBeVisible();
    await expect(page.getByText("Algo deu errado")).toHaveCount(0);
    await expectUi(page, ui);
    expect(pageErrors).toEqual([]);
  });
}
