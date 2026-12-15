import { expect, expectUi, test } from "./fixtures";

/**
 * Fluxos críticos do dia a dia, com os dados fictícios do modo preview.
 * Nada é enviado: o teste para antes do botão Enviar.
 */

test("Inbox: abre a conversa e prepara uma resposta", async ({ page, ui, pageErrors }) => {
  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Caixa de entrada" })).toBeVisible();
  await page.getByText("Ana Beatriz Costa").first().click();
  await expect(page.getByText("Selecione uma conversa")).toHaveCount(0);
  await expect(page.getByText("Top! Manda a proposta por favor").first()).toBeVisible();
  const composer = page.getByPlaceholder(/Escreva uma mensagem/i);
  await expect(composer).toBeVisible();
  await composer.fill("Mensagem de teste, não enviar");
  await expect(composer).toHaveValue("Mensagem de teste, não enviar");
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Pipeline: Kanban, abrir negócio e trocar para Lista", async ({ page, ui, pageErrors }) => {
  await page.goto("/pipeline");
  for (const etapa of ["Novo lead", "Qualificado", "Proposta"]) {
    await expect(page.getByRole("heading", { name: etapa, exact: true })).toBeVisible();
  }
  await page.getByText("Ana Beatriz Ferreira").first().click();
  await expect(page).toHaveURL(/[?&]deal=/);
  await expect(page.getByText("#2001").first()).toBeVisible();
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(page.getByText("Carlos Eduardo Lima").first()).toBeVisible();
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Contatos: lista e busca", async ({ page, ui, pageErrors }) => {
  await page.goto("/contacts");
  await expect(page.getByRole("heading", { name: "Contatos", exact: true })).toBeVisible();
  await expect(page.getByText("Algo deu errado")).toHaveCount(0);
  const busca = page.getByRole("searchbox").or(page.getByPlaceholder(/Pesquisar|Buscar/i)).first();
  await expect(busca).toBeVisible();
  await busca.fill("zzz-sem-resultado");
  await expect(page.getByText("Algo deu errado")).toHaveCount(0);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Empresas: abre a ficha de uma empresa", async ({ page, ui, pageErrors }) => {
  await page.goto("/companies");
  await page.getByRole("button", { name: "Acme Tech", exact: true }).click();
  await expect(page.getByText("acme.com").first()).toBeVisible();
  await expect(page.getByText("Algo deu errado")).toHaveCount(0);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});
