import { expect, expectUi, test } from "./fixtures";

/** Relatório de mensageria, com os dados fictícios do modo preview. */
test("Relatórios: indicadores, dica do gráfico, tabela e sincronizar", async ({ page, ui, pageErrors }) => {
  await page.goto("/reports");
  await expect(page.getByText("Total de mensagens")).toBeVisible();
  await expect(page.getByText("Custo Meta (oficial)")).toBeVisible();
  await expect(page.getByText("Total estimado (USD)")).toBeAttached();
  if (ui === "d4") {
    await expect(page.getByRole("heading", { name: "Relatórios", level: 1 })).toBeVisible();
    // A dica aparece inteira, fora da área com rolagem do gráfico.
    await page.locator(".d4-rp-day").nth(3).hover();
    await expect(page.locator(".d4-rp-tip")).toContainText("Total:");
    await page.getByText("Ver dados em tabela").click();
    await expect(page.locator(".d4-rp-data tbody tr")).toHaveCount(9);
  } else {
    await expect(page.getByRole("heading", { name: "Relatório de Mensageria" })).toBeVisible();
    await expect(page.locator(".d4-rp-page")).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Sincronizar Meta" }).click();
  await expect(page.getByText(/Meta sincronizada: 42 buckets/)).toBeVisible();
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});
