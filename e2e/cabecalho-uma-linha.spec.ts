import type { Page } from "@playwright/test";
import { expect, expectUi, test } from "./fixtures";

/**
 * Trava: na nova interface nenhum cabeçalho quebra em duas linhas em 1280 e 1440 (nem em 1440 com a barra lateral aberta),
 * nada sai pela direita e nenhum botão cobre outro. As abas de seção (`.d4-ph-tabs`) têm faixa própria e não contam.
 */
const TELAS = [
  "/dashboard", "/pipeline", "/pipeline/flow", "/pipeline/list", "/inbox", "/contacts", "/companies", "/activities", "/email",
  "/campaigns", "/automations", "/ai-agents-v2", "/bwipo-keeps", "/demands", "/bwipo-chat", "/grupos-whatsapp", "/job-openings",
  "/widgets", "/widgets/calls", "/widgets/distribution", "/logs", "/reports", "/analytics",
];

/** Problemas do cabeçalho da tela; vazio = tudo certo. */
function problemas(page: Page) {
  return page.evaluate(() => {
    const root = [...document.querySelectorAll<HTMLElement>(".d4-std")].find((e) => e.getClientRects().length);
    if (!root) return ["sem cabeçalho"];
    const right = root.getBoundingClientRect().right;
    const itens = [...root.querySelectorAll<HTMLElement>("h1, button, a, .d4-search, .d4-psum")]
      .filter((e) => !e.closest(".d4-ph-tabs") && !e.parentElement?.closest(".d4-search, button, a"))
      .map((e) => ({ nome: (e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 30), r: e.getBoundingClientRect() }))
      .filter((i) => i.r.width > 4 && i.r.height > 4)
      .sort((a, b) => a.r.left - b.r.left);
    const meio = (r: DOMRect) => (r.top + r.bottom) / 2;
    const out: string[] = [];
    itens.forEach((i, n) => {
      if (Math.abs(meio(i.r) - meio(itens[0]!.r)) > 14) out.push(`outra linha: ${i.nome}`);
      if (i.r.right > right + 6) out.push(`fora: ${i.nome}`);
      const antes = itens[n - 1];
      if (antes && antes.r.right > i.r.left + 1) out.push(`sobreposto: ${antes.nome} / ${i.nome}`);
    });
    return out;
  });
}

/** Dados na tela e cabeçalho já medido com eles (números do resumo e contagens mudam a conta). */
async function pronta(page: Page) {
  await expect(page.locator(".d4-std").first()).toBeVisible();
  await expect(page.locator('[aria-busy="true"]:visible')).toHaveCount(0);
  await page.waitForTimeout(600);
}

test("Cabeçalho em uma linha em 1280 e 1440, com a barra lateral recolhida ou aberta", async ({ page, ui }) => {
  test.skip(ui !== "d4", "só a nova interface usa a peça");
  test.setTimeout(300_000);
  for (const tela of TELAS) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(tela);
    await expectUi(page, ui);
    await pronta(page);
    for (const width of [1440, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(200);
      await expect.poll(() => problemas(page), { message: `${tela} em ${width}` }).toEqual([]);
    }
  }
  // Barra lateral aberta: a escolha fica guardada e vale para as telas seguintes.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: /^Expandir/ }).first().click();
  for (const tela of TELAS) {
    await page.goto(tela);
    await expect(page.getByRole("button", { name: /^Recolher/ }).first()).toBeVisible();
    await pronta(page);
    await expect.poll(() => problemas(page), { message: `${tela} em 1440 com a lateral aberta` }).toEqual([]);
  }
});
