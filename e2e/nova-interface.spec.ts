import { expect, expectUi, test } from "./fixtures";

/**
 * A chave "Nova interface" (Perfil) liga e desliga a classe `ui-d4` na hora,
 * sem recarregar, e a escolha vale ao navegar para outra tela.
 */
test("a chave em Perfil troca a interface sem recarregar", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/profile");
  await expect(page.getByRole("heading", { name: "Nova interface" })).toBeVisible();
  await expectUi(page, ui);

  const chave = page.getByRole("switch", { name: "Usar a nova interface" });
  await expect(chave).toHaveAttribute("aria-checked", ui === "d4" ? "true" : "false");

  // Marca o documento: se a página recarregar, a marca some.
  await page.evaluate(() => ((window as unknown as { __semReload: boolean }).__semReload = true));

  const outra = ui === "d4" ? "classic" : "d4";
  await chave.click();
  await expectUi(page, outra);
  await expect(chave).toHaveAttribute("aria-checked", outra === "d4" ? "true" : "false");
  expect(await page.evaluate(() => (window as unknown as { __semReload?: boolean }).__semReload)).toBe(true);

  // A escolha vale nas outras telas.
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Pipeline", exact: true })
    .click();
  await expect(page).toHaveURL(/\/pipeline/);
  await expectUi(page, outra);

  // E volta.
  await page.goto("/settings/profile");
  await page.getByRole("switch", { name: "Usar a nova interface" }).click();
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("vitrine das peças da D4", async ({ page, ui, pageErrors }) => {
  await page.goto("/nova-interface/pecas");
  await expect(page.getByRole("heading", { name: "Nova interface · peças" })).toBeVisible();
  if (ui === "classic") {
    await expect(page.getByRole("button", { name: "Ligar a nova interface" })).toBeVisible();
  } else {
    await expect(page.getByRole("button", { name: "Ligar a nova interface" })).toHaveCount(0);
  }
  await expect(page.getByText("Parado há 12 d").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Mais ações de Implantação CRM" }).first()).toBeVisible();
  // Com a D4, as peças têm o visual dela (raio do selo vem do token).
  const selo = page.locator(".d4-badge").first();
  const raio = await selo.evaluate((el) => getComputedStyle(el).borderRadius);
  if (ui === "d4") expect(raio).not.toBe("0px");
  else expect(raio).toBe("0px");
  expect(pageErrors).toEqual([]);
});

test("barra lateral: rótulos sob os ícones na D4, só ícones na atual", async ({ page, ui, pageErrors }) => {
  await page.goto("/activities");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const tarefas = nav.getByRole("link", { name: /^Tarefas/ });
  await expect(tarefas).toBeVisible();
  if (ui === "d4") {
    await expect(tarefas).toHaveAttribute("aria-current", "page");
    await expect(tarefas.locator(".d4-rail-label")).toHaveText(/^Tarefas/);
    await nav.getByRole("link", { name: "Pipeline", exact: true }).click();
    await expect(page).toHaveURL(/\/pipeline/);
    await expect(nav.getByRole("link", { name: "Pipeline", exact: true })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("button", { name: "Expandir menu" }).click();
    await expect(nav.locator(".d4-rail-item")).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Pipeline", exact: true })).toHaveAttribute("aria-current", "page");
  } else {
    await expect(nav.locator(".d4-rail-item")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("barra lateral abaixo de 1100px: recolhida e sem seta na D4, preferência mantida", async ({ page, ui, pageErrors }) => {
  const salva = () => page.evaluate(() => window.localStorage.getItem("crm:sidebar-expanded"));
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto("/activities");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const recolher = nav.getByRole("button", { name: "Recolher navegação" });
  await nav.getByRole("button", { name: "Expandir menu" }).click();
  await expect(recolher).toBeVisible();

  await page.setViewportSize({ width: 1099, height: 900 });
  if (ui === "d4") {
    const tarefas = nav.locator(".d4-rail-item", { hasText: "Tarefas" });
    await expect(tarefas).toBeVisible();
    await expect(nav.getByRole("button", { name: /Expandir menu|Recolher navegação/ })).toHaveCount(0);
    // Recarregar estreito também não mexe na preferência salva.
    await page.reload();
    await expect(tarefas).toBeVisible();
    await expect(nav.getByRole("button", { name: /Expandir menu|Recolher navegação/ })).toHaveCount(0);
  } else {
    await expect(recolher).toBeVisible();
  }
  expect(await salva()).toBe("1");

  await page.setViewportSize({ width: 1100, height: 900 });
  await expect(recolher).toBeVisible();
  expect(await salva()).toBe("1");
  expect(pageErrors).toEqual([]);
});

test("barra lateral: tarefas atrasadas no contador, só na D4, e concluir diminui", async ({ page, ui, pageErrors }) => {
  await page.goto("/activities");
  const tarefas = page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: /^Tarefas/ });
  await expect(tarefas).toBeVisible();
  if (ui === "d4") {
    // Na prévia há 1 ou 2 atrasadas, conforme a hora do dia (uma é de hoje, às 11h).
    const contador = tarefas.locator(".d4-count");
    await expect(contador).toHaveText(/^[12]$/);
    const antes = Number(await contador.textContent());
    await expect(tarefas).toHaveAccessibleName(antes === 1 ? /^Tarefas ?, 1 atrasada$/ : /^Tarefas ?, 2 atrasadas$/);
    await page.getByRole("checkbox", { name: "Concluída: Preparar proposta Initech" }).click();
    if (antes === 1) await expect(contador).toHaveCount(0);
    else await expect(contador).toHaveText(String(antes - 1));
  } else {
    await expect(tarefas).toHaveAccessibleName("Tarefas");
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("barra lateral: \"Cliente respondeu\" no contador da Inbox, só na D4", async ({ page, ui, pageErrors }) => {
  await page.goto("/activities");
  const inbox = page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: /^Inbox/ });
  await expect(inbox).toBeVisible();
  if (ui === "d4") {
    const contador = inbox.locator(".d4-count");
    await expect(contador).toHaveText(/^\d+$/);
    await expect(inbox).toHaveAccessibleName(/^Inbox ?, \d+ clientes? respond(eu|eram)$/);
    // Segue com número dentro da própria Inbox.
    await inbox.click();
    await expect(page).toHaveURL(/\/inbox/);
    await expect(contador).toHaveText(/^\d+$/);
  } else {
    await expect(inbox).toHaveAccessibleName("Inbox");
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});
