import { expect, expectUi, test } from "./fixtures";

/** Relatório de mensageria, com os dados fictícios do modo preview. */
test("Relatórios: indicadores, dica do gráfico, tabela e sincronizar", async ({ page, ui, pageErrors }) => {
  await page.goto("/reports");
  // Na nova interface os indicadores de mensagens ficam na aba Atendimento e os custos na Financeiro.
  if (ui === "d4") await page.getByRole("tab", { name: "Atendimento" }).click();
  await expect(page.getByText("Total de mensagens")).toBeVisible();
  if (ui !== "d4") {
    await expect(page.getByText("Custo Meta (oficial)")).toBeVisible();
    await expect(page.getByText("Total estimado (USD)")).toBeAttached();
  }
  if (ui === "d4") {
    await expect(page.getByRole("heading", { name: "Relatórios", level: 1 })).toBeVisible();
    // A dica aparece inteira, fora da área com rolagem do gráfico.
    await page.locator(".d4-rp-day").nth(3).hover();
    await expect(page.locator(".d4-rp-tip")).toContainText("Total:");
    // No Atendimento o resumo fica no pé da tela, sob o aviso flutuante de novidades: abre sem depender do ponteiro.
    await page.getByText("Ver dados em tabela").dispatchEvent("click");
    await expect(page.locator(".d4-rp-data tbody tr")).toHaveCount(9);
    await page.getByRole("tab", { name: "Financeiro" }).click();
    await expect(page.getByText("Custo Meta (oficial)")).toBeVisible();
    await expect(page.getByText("Total estimado (USD)")).toBeAttached();
  } else {
    await expect(page.getByRole("heading", { name: "Relatório de Mensageria" })).toBeVisible();
    await expect(page.locator(".d4-rp-page")).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Sincronizar Meta" }).click();
  await expect(page.getByText(/Meta sincronizada: 42 buckets/)).toBeVisible();
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});
