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

test("barra lateral: rótulos sob os ícones na D4 (híbrida), só ícones na atual", async ({ page, ui, pageErrors }) => {
  await page.goto("/activities");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const tarefas = nav.getByRole("link", { name: /^Tarefas/ });
  await expect(tarefas).toBeVisible();
  if (ui === "d4") {
    await expect(tarefas).toHaveAttribute("aria-current", "page");
    await expect(tarefas).toHaveAttribute("data-layout", "label");
    await expect(tarefas.locator(".d4-rail-label")).toHaveText(/^Tarefas/);
    await nav.getByRole("link", { name: "Pipeline", exact: true }).click();
    await expect(page).toHaveURL(/\/pipeline/);
    await expect(nav.getByRole("link", { name: "Pipeline", exact: true })).toHaveAttribute("aria-current", "page");
    // Expandida: o mesmo item passa a ser uma linha, e a página atual continua marcada.
    await nav.getByRole("button", { name: "Expandir menu" }).click();
    await expect(nav.getByRole("link", { name: "Pipeline", exact: true })).toHaveAttribute("data-layout", "row");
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
    // Estreita não expande: volta ao modo recolhido (híbrido), com rótulo.
    await expect(tarefas).toHaveAttribute("data-layout", "label");
    await expect(nav.getByRole("button", { name: /Expandir menu|Recolher navegação/ })).toHaveCount(0);
    // Recarregar estreito também não mexe na preferência salva.
    await page.reload();
    await expect(tarefas).toBeVisible();
    await expect(tarefas).toHaveAttribute("data-layout", "label");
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

test("barra lateral híbrida: grupo \"Aplicativos\" abre por clique e por teclado, só na D4", async ({ page, ui, pageErrors }) => {
  await page.goto("/activities");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const grupo = nav.getByRole("button", { name: /^Aplicativos/ });
  if (ui === "d4") {
    await expect(grupo).toHaveAttribute("aria-expanded", "false");
    await expect(nav.getByRole("button", { name: "Mais", exact: true })).toHaveCount(0);
    // Clique abre; Esc fecha e devolve o foco ao ícone do grupo.
    await grupo.click();
    await expect(grupo).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("menuitem", { name: /^Bwipo Keeps/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(grupo).toHaveAttribute("aria-expanded", "false");
    await expect(grupo).toBeFocused();
    // Teclado: Enter abre e → também.
    await page.keyboard.press("Enter");
    await expect(grupo).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(grupo).toHaveAttribute("aria-expanded", "false");
    await expect(grupo).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(grupo).toHaveAttribute("aria-expanded", "true");
    // Escolher um destino navega e acende o grupo.
    await page.getByRole("menuitem", { name: /^Bwipo Keeps/ }).click();
    await expect(page).toHaveURL(/\/bwipo-keeps/);
    await expect(grupo).toHaveAttribute("aria-expanded", "false");
    await expect(grupo).toHaveAttribute("data-active", "");
  } else {
    await expect(grupo).toHaveCount(0);
    await expect(nav.locator(".d4-rail-item")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("barra lateral: \"Compacta\" no menu da conta sobrevive ao recarregar, só na D4", async ({ page, ui, pageErrors }) => {
  await page.goto("/activities");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  if (ui === "d4") {
    // Seletor da barra: linha "Barra lateral" do painel da conta, abaixo do tema.
    const conta = nav.getByRole("button", { name: /^Conta de / });
    const modos = page.getByRole("dialog").getByRole("radiogroup", { name: "Barra lateral" });
    const tarefas = nav.getByRole("link", { name: /^Tarefas/ });
    await expect(tarefas).toHaveAttribute("data-layout", "label");
    await conta.click();
    const compacta = modos.getByRole("radio", { name: "Compacta" });
    await expect(modos.getByRole("radio", { name: "Híbrida" })).toHaveAttribute("aria-checked", "true");
    await compacta.click();
    await expect(compacta).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    await expect(modos).toHaveCount(0);
    await expect(tarefas).toHaveAttribute("data-layout", "icon");
    expect(await page.evaluate(() => window.localStorage.getItem("crm:sidebar-compact"))).toBe("1");

    await page.reload();
    await expect(tarefas).toHaveAttribute("data-layout", "icon");
    await conta.click();
    await expect(modos.getByRole("radio", { name: "Compacta" })).toHaveAttribute("aria-checked", "true");
    // Volta ao padrão para não sujar as outras telas do mesmo perfil de navegador.
    await modos.getByRole("radio", { name: "Híbrida" }).click();
    await page.keyboard.press("Escape");
    await expect(tarefas).toHaveAttribute("data-layout", "label");
  } else {
    await expect(nav.locator(".d4-rail-item")).toHaveCount(0);
    await nav.getByRole("button", { name: "Abrir menu da conta" }).click();
    await expect(page.getByRole("menuitemradio", { name: "Compacta" })).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "Compacta" })).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("barra lateral: entrar direto em /campaigns acende \"Automação\", só na D4", async ({ page, ui, pageErrors }) => {
  await page.goto("/campaigns");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const grupo = nav.getByRole("button", { name: /^Automação/ });
  if (ui === "d4") {
    await expect(grupo).toHaveAttribute("data-active", "");
    // Aberto, o destino atual é o único marcado.
    await grupo.click();
    await expect(page.getByRole("menuitem", { name: /^Campanhas/ })).toHaveAttribute("aria-current", "page");
    await expect(page.locator('[role="menu"] [aria-current="page"]')).toHaveCount(1);
  } else {
    await expect(grupo).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Celular: na lista, o ⋯ fica na linha do nome e o + sem tags não cria linha", async ({ page, ui }) => {
  test.skip(ui !== "d4", "cartão da lista só existe na nova interface");
  await page.setViewportSize({ width: 390, height: 844 });
  type Linha = { y: number; h: number; alt: number };
  /** Posição (dentro do cartão) do ⋯, do "+" das tags e dos outros conteúdos, em px. */
  const medir = () =>
    page.locator(".d4-stbl > tbody > tr:has(.d4-stbl-act [aria-haspopup=menu]), .d4-stbl-r:has(.d4-stbl-act [aria-haspopup=menu])").evaluateAll((rows) =>
      rows
        .filter((r) => (r as HTMLElement).offsetWidth > 0)
        .map((row) => {
          const base = row.getBoundingClientRect();
          const pos = (e: Element | null) => {
            const b = e?.getBoundingClientRect();
            return b && b.height > 0 ? { y: b.top - base.top, h: b.height, alt: base.height } : null;
          };
          return {
            menu: pos(row.querySelector(".d4-stbl-act [aria-haspopup=menu]")),
            nome: pos(row.querySelector(".d4-stbl-main")),
            etapa: pos(row.querySelector('[data-d4-col="stageName"]')),
            mais: row.querySelector(".d4-dl-tags .d4-tag") ? null : pos(row.querySelector('[data-d4-col="tags"] button')),
          };
        }),
    );
  const mesmaLinha = (a: Linha, b: Linha) => a.y < b.y + b.h && b.y < a.y + a.h;
  for (const url of ["/pipeline/list", "/contacts", "/settings/team", "/settings/tags"]) {
    await page.goto(url);
    await expect(page.locator(".d4-stbl-act [aria-haspopup=menu]:visible").first()).toBeVisible();
    const linhas = await medir();
    expect(linhas.length, url).toBeGreaterThan(0);
    for (const l of linhas) {
      expect(mesmaLinha(l.menu!, l.nome!), `${url}: ⋯ fora da linha do nome`).toBe(true);
      expect(l.menu!.y, `${url}: ⋯ fora do topo do cartão`).toBeLessThan(12);
      if (l.mais) expect(mesmaLinha(l.mais, l.etapa!), `${url}: "+" sem tags em linha própria`).toBe(true);
    }
    if (url === "/pipeline/list") expect(linhas.some((l) => l.mais)).toBe(true);
  }
});
