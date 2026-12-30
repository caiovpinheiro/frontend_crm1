import { expect, expectUi, test } from "./fixtures";

/** Distribuição na nova interface, com os dados fictícios do modo preview. */
test("Distribuição (D4): abre, troca as 5 abas, abre e fecha Simular e Editar", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Tela da nova interface; a atual tem a sua própria cobertura.");

  await page.goto("/widgets/distribution");
  await expectUi(page, ui);
  await expect(page.getByRole("heading", { name: "Distribuição", level: 1 })).toBeVisible();
  await expect(page.getByRole("tab", { name: /^Ao vivo/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("region", { name: "Indicadores de distribuição" })).toBeVisible();

  // As cinco abas: cada uma mostra o seu painel.
  const abas: { nome: string; marca: () => ReturnType<typeof page.locator> }[] = [
    { nome: "Departamentos", marca: () => page.getByText("Tipo de distribuição").first() },
    { nome: "Equipe", marca: () => page.getByRole("table", { name: "Consultores na distribuição" }) },
    { nome: "Cobertura", marca: () => page.getByRole("list", { name: "Legenda" }) },
    { nome: "Histórico", marca: () => page.getByLabel("Buscar por contato, telefone, responsável ou departamento") },
    { nome: "Ao vivo", marca: () => page.getByRole("region", { name: "Indicadores de distribuição" }) },
  ];
  for (const a of abas) {
    await page.getByRole("tab", { name: new RegExp(`^${a.nome}`) }).click();
    await expect(page.getByRole("tab", { name: new RegExp(`^${a.nome}`) })).toHaveAttribute("aria-selected", "true");
    await expect(a.marca()).toBeVisible();
  }

  // Simular: abre, mostra o resultado e o Esc fecha logo em seguida.
  await page.getByRole("button", { name: /Simular próximo lead/ }).click();
  const simular = page.getByRole("dialog", { name: "Simular próximo lead" });
  await expect(simular).toBeVisible();
  await expect(simular.getByText(/Iria para|Ninguém receberia agora/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(simular).toBeHidden();

  // Editar (na Equipe): abre o diálogo, o foco vai para dentro, Cancelar fecha e o foco volta ao botão.
  await page.getByRole("tab", { name: "Equipe" }).click();
  await expect(page.getByRole("tab", { name: "Equipe" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("table", { name: "Consultores na distribuição" })).toBeVisible();
  const editar = page.getByRole("button", { name: "Editar Ana Souza" });
  await editar.click();
  const dialogo = page.getByRole("dialog", { name: "Distribuição de Ana" });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
  await expect(editar).toBeFocused();

  expect(pageErrors).toEqual([]);
});
