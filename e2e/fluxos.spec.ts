import type { Page } from "@playwright/test";
import { expect, expectUi, test } from "./fixtures";

/**
 * Fluxos críticos do dia a dia, com os dados fictícios do modo preview.
 * Nada é enviado: o teste para antes do botão Enviar.
 */

test("Inbox: abre a conversa e prepara uma resposta", async ({ page, ui, pageErrors }) => {
  await page.goto("/inbox");
  const titulo = ui === "d4" ? "Inbox" : "Caixa de entrada";
  await expect(page.getByRole("heading", { name: titulo, exact: true }).first()).toBeVisible();
  // Na D4 o 1º texto com o nome é o rótulo invisível do botão (1px); clica no cartão.
  if (ui === "d4") await page.locator(".d4-cvi", { hasText: "Ana Beatriz Costa" }).first().click();
  else await page.getByText("Ana Beatriz Costa").first().click();
  await expect(page.getByText("Selecione uma conversa")).toHaveCount(0);
  await expect(page.getByText("Top! Manda a proposta por favor").first()).toBeVisible();
  const composer = page.getByPlaceholder(ui === "d4" ? /^Mensagem$/ : /Escreva uma mensagem/i);
  await expect(composer).toBeVisible();
  await composer.fill("Mensagem de teste, não enviar");
  await expect(composer).toHaveValue("Mensagem de teste, não enviar");
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Inbox: o navegador avisa que caiu e não avisa que voltou — a conversa abre mesmo assim", async ({ page, ui, pageErrors }) => {
  await page.goto("/inbox");
  const card = ui === "d4" ? page.locator(".d4-cvi", { hasText: "Ana Beatriz Costa" }) : page.getByText("Ana Beatriz Costa");
  await expect(card.first()).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await card.first().click();
  await expect(page.getByText("Top! Manda a proposta por favor").first()).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("Inbox: na D4 abre a primeira sem marcar como lida; na clássica espera a escolha", async ({ page, ui, pageErrors }) => {
  // Anota os pedidos (os dados da prévia respondem dentro da página) e troca o
  // tempo real por um que o teste controla.
  await page.addInitScript(() => {
    const w = window as unknown as { __req: string[]; __emit: (name: string, data: unknown) => void };
    w.__req = [];
    const native = window.fetch.bind(window);
    let current: typeof fetch | null = null;
    Object.defineProperty(window, "fetch", {
      configurable: true,
      get: () => current ?? native,
      set: (fn: typeof fetch) => {
        current = (input, init) => {
          const url = input instanceof Request ? input.url : String(input);
          w.__req.push(`${init?.method ?? "GET"} ${new URL(url, location.origin).pathname}`);
          return fn(input, init);
        };
      },
    });
    const sources: Map<string, Set<(e: unknown) => void>>[] = [];
    class FakeEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private listeners = new Map<string, Set<(e: unknown) => void>>();
      constructor() {
        sources.push(this.listeners);
        setTimeout(() => this.onopen?.(), 0);
      }
      addEventListener(name: string, fn: (e: unknown) => void) {
        if (!this.listeners.has(name)) this.listeners.set(name, new Set());
        this.listeners.get(name)!.add(fn);
      }
      removeEventListener(name: string, fn: (e: unknown) => void) {
        this.listeners.get(name)?.delete(fn);
      }
      close() {
        this.listeners.clear();
      }
    }
    (window as unknown as { EventSource: unknown }).EventSource = FakeEventSource;
    w.__emit = (name, data) => {
      for (const l of sources) for (const fn of l.get(name) ?? []) fn({ type: name, data: JSON.stringify(data) });
    };
  });
  const lidas = () =>
    page.evaluate(() => (window as unknown as { __req: string[] }).__req.filter((r) => /^POST .*\/read$/.test(r)));
  const chega = (conversationId: string, contactId: string) =>
    page.evaluate(
      ([c, ct]) =>
        (window as unknown as { __emit: (n: string, d: unknown) => void }).__emit("new_message", {
          conversationId: c,
          contactId: ct,
          direction: "in",
          content: "Chegou agora",
          messageType: "text",
          timestamp: new Date().toISOString(),
        }),
      [conversationId, contactId],
    );

  await page.goto("/inbox?tab=entrada");
  // Primeira da fila Entrada nos dados da prévia.
  const primeira = page.getByRole("button", { name: /^Abrir conversa com Henrique Pereira/ });
  // D4: a página tem um <main> só; a conversa é uma região rotulada dentro dele.
  const conversa = page.getByRole("region", { name: "Conversa com Henrique Pereira" });
  if (ui === "d4") {
    // Computador: a primeira da fila abre sozinha e continua não lida.
    await expect(conversa).toBeVisible();
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByText("Selecione uma conversa")).toHaveCount(0);
    await expect(primeira).toHaveAccessibleName(/1 não lida/);
    await chega("cv-8", "ct-8");
    await expect(primeira).toHaveAccessibleName(/2 não lidas/);
    expect(await lidas()).toEqual([]);
    // Clicar na conversa conta como ler: um pedido só.
    await conversa.getByRole("log", { name: "Mensagens" }).click();
    await expect.poll(lidas).toEqual(["POST /api/conversations/cv-8/read"]);
    await expect(primeira).not.toHaveAccessibleName(/não lida/);

    // Começar a escrever também conta.
    await page.goto("/inbox?tab=entrada");
    await expect(conversa).toBeVisible();
    const composer = page.getByPlaceholder(ui === "d4" ? /^Mensagem$/ : /Escreva uma mensagem/i);
    await composer.focus();
    expect(await lidas()).toEqual([]);
    await composer.pressSequentially("Oi");
    await expect.poll(lidas).toEqual(["POST /api/conversations/cv-8/read"]);

    // Fila vazia: cartão da nova interface.
    await page.goto("/inbox?tab=agente_ia");
    await expect(page.locator(".d4-ix-none").getByRole("heading", { name: "Selecione uma conversa" })).toBeVisible();

    // Celular: continua abrindo na lista.
    await page.setViewportSize({ width: 412, height: 900 });
    await page.goto("/inbox?tab=entrada");
    await expect(primeira).toBeVisible();
    await expect(conversa).toHaveCount(0);
    expect(await lidas()).toEqual([]);
  } else {
    await expect(page.getByText("Ana Beatriz Costa").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Selecione uma conversa" })).toBeVisible();
    await expect(page.locator(".d4-ix-none")).toHaveCount(0);
    expect(await lidas()).toEqual([]);
    await page.getByText("Ana Beatriz Costa").first().click();
    await expect.poll(lidas).toEqual(["POST /api/conversations/cv-1/read"]);
    await chega("cv-1", "ct-1");
    await expect.poll(async () => (await lidas()).length).toBe(2);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Pipeline: Kanban, abrir negócio e trocar para Lista", async ({ page, ui, pageErrors }) => {
  await page.goto("/pipeline");
  for (const etapa of ["Novo lead", "Qualificado", "Proposta"]) {
    await expect(page.getByRole("heading", { name: etapa, exact: true })).toBeVisible();
  }
  if (ui === "d4") {
    // Barra do topo da nova interface: título, "Novo negócio" e a visão do funil.
    const head = page.locator("header.d4-pipe-head");
    await expect(head).toBeVisible();
    await expect(head.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
    await expect(head.getByRole("button", { name: "Novo negócio" })).toBeVisible();
    const views = head.getByRole("group", { name: "Visão do funil" });
    await expect(views.getByRole("button", { name: "Kanban" })).toHaveAttribute("aria-pressed", "true");
    await expect(views.getByRole("button", { name: "Lista" })).toHaveAttribute("aria-pressed", "false");
    // Colunas da nova interface: cabeçalho por etapa com contagem; "Adicionar negócio" no pé.
    const cols = page.locator("section.d4-col");
    await expect(cols.first()).toBeVisible();
    expect(await cols.count()).toBeGreaterThanOrEqual(3);
    const novo = page.getByRole("region", { name: "Coluna Novo lead" });
    await expect(novo.locator(".d4-col-head")).toContainText("Novo lead");
    await expect(novo.getByRole("button", { name: "Adicionar negócio em Novo lead" })).toBeVisible();
    // Ganho e Perdido ficam fora do quadro até "Exibir todas as fases" (como no protótipo).
    await expect(page.getByRole("region", { name: "Coluna Ganho" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Coluna Perdido" })).toHaveCount(0);
    // Cabeçalho de uma linha do protótipo: funil em pílula, resumo e "⋯" com o tour.
    await expect(head.getByRole("button", { name: /^Funil: / })).toBeVisible();
    await expect(head.locator(".d4-psum")).toContainText("negócio");
    await expect(head.getByRole("button", { name: "Mais ações do pipeline" })).toBeVisible();
    // Card da nova interface: "⋯ Mais ações" (K15) com "Mover de etapa", sem abrir o negócio.
    const card = page.locator("a.d4-deal").first();
    await expect(card).toBeVisible();
    const more = card.getByRole("button", { name: /^Mais ações de / });
    await more.click();
    const actions = page.getByRole("menu", { name: /^Mais ações de / });
    await expect(actions).toBeVisible();
    // Ordem do protótipo ("Trocar responsável" aparece porque o preview tem a permissão).
    const items = await actions.getByRole("menuitem").allInnerTexts();
    expect(items.map((t) => t.trim().split("\n")[0].trim())).toEqual([
      "Abrir negócio",
      "Mover de etapa",
      "Trocar responsável",
      "Marcar como ganho",
      "Marcar como perdido",
      "Duplicar negócio",
      "Excluir negócio",
    ]);
    await actions.getByRole("menuitem", { name: "Mover de etapa" }).click();
    const menu = page.getByRole("dialog", { name: "Mover de etapa" });
    await expect(menu).toBeVisible();
    await expect(page).not.toHaveURL(/[?&]deal=/);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(more).toBeFocused();
    await more.click();
    await expect(actions).toBeVisible();
    await expect(page).not.toHaveURL(/[?&]deal=/);
    await page.keyboard.press("Escape");
    await expect(actions).toHaveCount(0);
    await expect(more).toBeFocused();
    await more.click();
    await actions.getByRole("menuitem", { name: "Abrir negócio" }).click();
    await expect(page).toHaveURL(/[?&]deal=/);
    await page.goto("/pipeline");
  } else {
    await expect(page.locator("a[href*='/pipeline?deal=']").first()).toBeVisible();
    await expect(page.locator(".d4-deal")).toHaveCount(0);
    await expect(page.locator(".d4-col")).toHaveCount(0);
    await expect(page.locator(".d4-pipe-head")).toHaveCount(0);
  }
  // Popover do card (responsável/tags): Esc fecha e devolve o foco ao gatilho.
  const popTrigger = page.locator('a[href*="/pipeline?deal="] button[aria-haspopup="listbox"]').first();
  await popTrigger.click();
  await expect(popTrigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(popTrigger).toHaveAttribute("aria-expanded", "false");
  await expect(popTrigger).toBeFocused();
  await expect(page).not.toHaveURL(/[?&]deal=/);
  await page.getByText("Ana Beatriz Ferreira").first().click();
  await expect(page).toHaveURL(/[?&]deal=/);
  await expect(page.getByText("#2001").first()).toBeVisible();
  // Painel do negócio: cabeçalho da nova interface (K05, K06, K07, K15).
  if (ui === "d4") {
    // Página do negócio (protótipo `.b-dws-head`): título, legenda, Voltar e
    // Mais ações no cabeçalho da página; o cartão escuro mantém o progresso.
    const head = page.locator(".d4-dws-head");
    await expect(head.getByRole("heading", { level: 1 })).toBeVisible();
    // K05 em bolhas: "#N", funil, "Etapa X de Y" (o mock do detalhe numera à parte do board).
    await expect(head.locator(".d4-psum-i")).toHaveText([/^#\d+$/, /.+/, /^Etapa \d+ de \d+$/]);
    await expect(head.getByRole("button", { name: "Voltar para o Pipeline" })).toBeVisible();
    const hero = page.locator("header.d4-hero");
    await expect(hero).toBeVisible();
    await expect(hero.getByRole("list", { name: /^Progresso no funil/ })).toBeVisible();
    // No desktop o cartão não recolhe (o título está no cabeçalho da página).
    await expect(hero.getByRole("button", { name: "Recolher cabeçalho" })).toHaveCount(0);
    const headMore = head.getByRole("button", { name: /^Mais ações/ });
    await headMore.click();
    await expect(page.locator(".d4-menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".d4-menu")).toHaveCount(0);
    await expect(headMore).toBeFocused();
  } else {
    await expect(page.locator(".d4-hero")).toHaveCount(0);
  }
  // Corpo do painel: na D4 a mesma barra de abas da Inbox (pílula escura); na
  // interface atual, a aba preenchida — o CSS da D4 não vaza para a atual.
  if (ui === "d4") {
    await expect(page.locator('.d4-dws-tabs .d4-ix-tab[aria-selected="true"]')).toContainText("Conversa");
  } else {
    const activeTab = page.locator('[data-d4-part="tab"][data-d4-active]').first();
    await expect(activeTab).toContainText("Conversa");
    expect(await activeTab.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  }
  // Perfil/Produto: só a presença aqui. A troca é intermitente no modo
  // preview (nas duas interfaces), então é conferida à mão no DEV.
  await expect(page.locator('[data-d4-part="side-tab"]')).toHaveCount(2);
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  // A Lista vem de /api/deals (mock à parte do board): conferir uma linha
  // dela, não um nome do Kanban, que só aparece até a Lista carregar.
  await expect(page.getByRole("button", { name: "Lista", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "Abrir negócio Implantação CRM Acme" })).toBeVisible();
  // Lista da nova interface: linhas com as peças D4 (K05 legenda, K01 avatar
  // com canal, K06 pílula da etapa, K12 selo de status); na atual, nenhuma.
  const row = page.locator('[data-d4-part="list-row"]').filter({ hasText: "Implantação CRM Acme" });
  if (ui === "d4") {
    // "#N · 02/12" ou só "#N" se a data faltar — nunca um "·" pendurado.
    await expect(row.locator(".d4-list-deal .d4-caption")).toHaveText(/^#\d+( · \d{2}\/\d{2}(\/\d{4})?)?$/);
    await expect(row.locator(".d4-stage")).toBeVisible();
    await expect(row.locator(".d4-avatar").first()).toBeVisible();
    // Como no protótipo, a coluna Status não existe na aba Abertos; em Todos, o selo aparece.
    await expect(row.locator(".d4-badge")).toHaveCount(0);
    await page.getByRole("tablist", { name: "Filtrar negócios por status" }).getByRole("tab", { name: /^Todos/ }).click();
    await expect(row.locator(".d4-badge")).toBeVisible();
  } else {
    await expect(page.locator(".d4-list-deal")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Pipeline: link com busca e negócio aberto não dá erro de hidratação", async ({ page, ui, pageErrors }) => {
  // Com `?deal=` o board é renderizado no servidor. A busca (`?q=`) precisa
  // começar igual nos dois lados, senão o React acusa #418 (achado no DEV).
  await page.goto("/pipeline?q=Ana&sort=name_az&deal=2001");
  await expect(page.getByRole("heading", { name: "Pipeline", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/[?&]deal=/);
  await expect(page.getByRole("button", { name: "Voltar" }).first()).toBeVisible();
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Pipeline: Flow com fila por etapa e conversa", async ({ page, ui, pageErrors }) => {
  await page.goto("/pipeline/flow");
  const etapas = page.getByRole("tablist", { name: "Filtrar por etapa" });
  await expect(etapas.getByRole("tab", { name: /Todos/ })).toHaveAttribute("aria-selected", "true");
  if (ui === "d4") {
    // Faixa de etapas em chips (número da coluna e contagem) e a fila com o
    // item de conversa da Inbox, com os dados do negócio.
    await expect(etapas).toHaveClass(/d4-flr/);
    const itens = page.locator(".d4-flq");
    await expect(itens.first()).toBeVisible();
    await expect(itens.first().locator(".d4-avatar")).toBeVisible();
    await expect(itens.first().locator(".d4-deal-row")).toBeVisible();
    // Ordenação no menu D4.
    await page.getByRole("button", { name: /^Ordenar: / }).click();
    const ordem = page.getByRole("menu", { name: "Ordenar", exact: true });
    await expect(ordem.getByRole("menuitemradio")).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(ordem).toHaveCount(0);
    // Escolher um negócio abre a conversa com o cabeçalho D4.
    await expect(page.getByRole("heading", { name: "Selecione um negócio" })).toBeVisible();
    await itens.first().locator(".d4-cvi-open").click();
    await expect(page.locator(".d4-fl-chat .d4-ix-conv")).toBeVisible();
    await expect(page.locator(".d4-fl-chat").getByRole("button", { name: /Negócio/ })).toBeVisible();
    // Filtrar por etapa.
    const qualificado = etapas.getByRole("tab", { name: /Qualificado/ });
    await qualificado.click();
    await expect(qualificado).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".d4-flq-title")).toHaveText("Qualificado");
  } else {
    await expect(page.locator(".d4-flr, .d4-flq")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

/**
 * Faz `/api/*` cujo caminho casa com `re` responder 500 enquanto
 * `window.__falhar` for verdadeiro. Envolve o fetch dos mocks do preview
 * (instalado depois deste script) sem recursão.
 */
async function falharApi(page: Page, re: string) {
  await page.addInitScript((re) => {
    const rx = new RegExp(re);
    const w = window as unknown as { __falhar: boolean };
    w.__falhar = true;
    const envolve = (base: typeof fetch): typeof fetch => (i, init) => {
      const u = new URL(typeof i === "string" ? i : i instanceof URL ? i.href : i.url, location.origin);
      if (w.__falhar && rx.test(u.pathname)) {
        return Promise.resolve(new Response(JSON.stringify({ message: "falhou" }), { status: 500, headers: { "content-type": "application/json" } }));
      }
      return base(i, init);
    };
    let atual: typeof fetch = envolve(window.fetch);
    Object.defineProperty(window, "fetch", { configurable: true, get: () => atual, set: (v) => { atual = envolve(v); } });
  }, re);
}

const voltarApi = (page: Page) => page.evaluate(() => { (window as unknown as { __falhar: boolean }).__falhar = false; });

test("Pipeline: falha no Kanban, na Lista e no Flow mostra erro com Tentar de novo (D4)", async ({ page, ui, pageErrors }) => {
  await falharApi(page, "^/api/(pipelines/[^/]+/board|deals)$");
  // Kanban: falha do board não pode virar "funil sem etapas".
  await page.goto("/pipeline");
  if (ui === "d4") {
    const erro = page.getByRole("alert").filter({ hasText: "Não foi possível carregar o funil" });
    await expect(erro).toBeVisible();
    await expect(page.getByText("não retornou etapas")).toHaveCount(0);
    await voltarApi(page);
    await erro.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.locator("a.d4-deal").first()).toBeVisible();
  } else {
    // Interface atual: comportamento de antes, nenhuma peça D4.
    await expect(page.getByText("Selecione um pipeline")).toBeVisible();
    await expect(page.locator(".d4-state")).toHaveCount(0);
    await voltarApi(page);
  }
  // Lista: falha em /api/deals, sem o texto cru do servidor.
  await page.evaluate(() => { (window as unknown as { __falhar: boolean }).__falhar = true; });
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  if (ui === "d4") {
    const erro = page.getByRole("alert").filter({ hasText: "Não foi possível carregar os negócios" });
    await expect(erro).toBeVisible();
    await expect(page.getByText("falhou", { exact: true })).toHaveCount(0);
    await voltarApi(page);
    await erro.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByRole("link", { name: "Abrir negócio Implantação CRM Acme" })).toBeVisible();
  } else {
    await expect(page.getByText("falhou", { exact: true })).toBeVisible();
    await expect(page.locator(".d4-state")).toHaveCount(0);
  }
  // Flow: falha do board não pode virar "Nenhum negócio encontrado".
  await page.goto("/pipeline/flow");
  if (ui === "d4") {
    const erro = page.getByRole("alert").filter({ hasText: "Não foi possível carregar a fila" });
    await expect(erro).toBeVisible();
    await expect(page.getByText("Nenhum negócio encontrado")).toHaveCount(0);
    await voltarApi(page);
    await erro.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.locator(".d4-flq").first()).toBeVisible();
  } else {
    await expect(page.getByText("Nenhum deal encontrado")).toBeVisible();
    await expect(page.locator(".d4-state")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Pipeline (D4): no celular de 412px não há rolagem horizontal", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Layout de celular da nova interface.");
  await page.setViewportSize({ width: 412, height: 915 });
  const semRolagem = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  await page.goto("/pipeline");
  await expect(page.locator("a.d4-deal").first()).toBeVisible();
  expect(await semRolagem()).toBe(true);
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(page.locator('[data-d4-part="list-row"]').first()).toBeVisible();
  expect(await semRolagem()).toBe(true);
  await page.goto("/pipeline/flow");
  await expect(page.locator(".d4-flq").first()).toBeVisible();
  expect(await semRolagem()).toBe(true);
  await page.goto("/pipeline?deal=2001");
  await expect(page.getByRole("button", { name: "Voltar" }).first()).toBeVisible();
  expect(await semRolagem()).toBe(true);
  expect(pageErrors).toEqual([]);
});

test("Configurações: menu das seções e cabeçalho", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/tags");
  await expect(page.getByRole("heading", { name: "Tags", exact: true }).first()).toBeVisible();
  if (ui === "d4") {
    // Menu sempre visível, em grupos, com a seção aberta marcada.
    const menu = page.getByRole("navigation", { name: "Seções de configurações" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("group", { name: "Conta" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Tags" })).toHaveAttribute("aria-current", "page");
    // Cabeçalho do protótipo: título "Configurações", o caminho "Org · Grupo › Seção" e a busca ⌘K.
    await expect(page.getByRole("heading", { name: "Configurações", level: 1 })).toBeVisible();
    await expect(page.locator(".d4-set-ph .d4-ph-sub")).toHaveText(/Vendas › Tags$/);
    await expect(page.locator(".d4-set-ph").getByRole("button", { name: /Buscar ou ir para/ })).toBeVisible();
    // Conteúdo de Tags: cartão com "Nova tag" e a tabela com uso e ações.
    const tabela = page.getByRole("table", { name: "Tags" });
    await expect(page.getByRole("button", { name: "Nova tag" })).toBeVisible();
    await expect(tabela.locator("tbody tr").first()).toBeVisible();
    await expect(tabela.getByRole("button", { name: /^Renomear / }).first()).toBeVisible();
    // O CRM não mescla tags: sem o botão.
    await expect(tabela.getByRole("button", { name: /^Mesclar / })).toHaveCount(0);
    await tabela.getByRole("button", { name: "Uso" }).click();
    await expect(tabela.locator("th[aria-sort]")).toHaveText("Uso");
    await page.getByRole("searchbox", { name: "Buscar tag" }).fill("vip");
    await expect(tabela.locator("tbody tr")).toHaveCount(1);
    await page.getByRole("searchbox", { name: "Buscar tag" }).fill("");
    // Seleção em massa como em Usuários: sem caixas até "Selecionar vários" no ⋯.
    await expect(tabela.getByRole("checkbox")).toHaveCount(0);
    await page.getByRole("button", { name: "Mais ações de tags" }).click();
    await page.getByRole("menuitem", { name: /^Selecionar vários/ }).click();
    await expect(tabela.getByRole("checkbox", { name: "Selecionar todas" })).toBeFocused();
    await tabela.getByRole("checkbox", { name: /^Selecionar (?!todas)/ }).first().check();
    const massa = page.getByRole("toolbar", { name: "Ações em massa nas tags" });
    await expect(massa.getByRole("button", { name: /Excluir/ })).toBeVisible();
    await massa.getByRole("button", { name: "Limpar seleção" }).click();
    await expect(massa).toHaveCount(0);
    await expect(tabela.getByRole("checkbox")).toHaveCount(0);
    // Busca no menu.
    await menu.getByRole("searchbox").fill("produt");
    await expect(menu.getByRole("link")).toHaveCount(1);
    await expect(menu.getByRole("link", { name: "Produtos" })).toBeVisible();
    await menu.getByRole("searchbox").fill("");
    // Trocar de seção pelo menu.
    await menu.getByRole("link", { name: "Canais" }).click();
    await expect(page).toHaveURL(/\/settings\/channels/);
    await expect(menu.getByRole("link", { name: "Canais" })).toHaveAttribute("aria-current", "page");
  } else {
    await expect(page.locator(".d4-setnav, .d4-ph")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Produtos: abas Catálogo, Cotas e Mensagens", async ({ page, ui, pageErrors }) => {
  const abas: { tab: string; cartao: string }[] = [
    { tab: "catalog", cartao: "Catálogos" },
    { tab: "cotas", cartao: "Categorias de desconto" },
    { tab: "mensagens", cartao: "Mensagens de produto" },
  ];
  for (const { tab, cartao } of abas) {
    await page.goto(`/settings/products?tab=${tab}`);
    if (ui === "d4") {
      await expect(page.locator(".d4-set-ph .d4-ph-sub")).toHaveText(/Vendas › Produtos$/);
    } else {
      await expect(page.getByRole("heading", { name: "Produtos", exact: true }).first()).toBeVisible();
    }
    if (ui === "d4") {
      await expect(page.locator(".d4-scard-title", { hasText: cartao })).toBeVisible();
    } else {
      await expect(page.locator(".d4-scard")).toHaveCount(0);
    }
  }
  if (ui === "d4") {
    // Cotas: as duas listas em segmentos.
    await page.goto("/settings/products?tab=cotas");
    const seg = page.getByRole("group", { name: "Tipo de desconto" });
    await seg.getByRole("button", { name: "Cotas avulsas (legado)" }).click();
    await expect(seg.getByRole("button", { name: "Cotas avulsas (legado)" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".d4-scard-title", { hasText: "Cotas avulsas" })).toBeVisible();
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Diálogos: visual da D4 e fechar por Cancelar", async ({ page, ui, pageErrors }) => {
  const painel = page.locator('[data-d4-part="dlg-panel"]');
  const raio = () => painel.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  // Confirmação de excluir tag (existe nas duas interfaces). Só abre e cancela.
  await page.goto("/settings/tags");
  if (ui === "d4") {
    // D4 (protótipo): Excluir fica no ⋯ da linha.
    await page.getByRole("button", { name: "Mais ações de Novo lead" }).click();
    await page.getByRole("menuitem", { name: /^Excluir/ }).click();
    await expect(painel.getByRole("heading", { name: "Excluir a tag Novo lead?" })).toBeVisible();
  } else {
    await page.getByRole("button", { name: /^Excluir Novo lead/ }).click();
    await expect(painel.getByRole("heading", { name: "Excluir tag?" })).toBeVisible();
  }
  if (ui === "d4") expect(await raio()).toBe("28px");
  else expect(await raio()).not.toBe("28px");
  await painel.getByRole("button", { name: "Cancelar" }).click();
  await expect(painel).toHaveCount(0);
  if (ui === "d4") {
    // Formulários: Nova tag e Novo produto abrem no visual da D4 e fecham.
    for (const { rota, titulo } of [
      { rota: "/settings/tags", titulo: "Nova tag" },
      { rota: "/settings/products?tab=products", titulo: "Novo produto" },
    ]) {
      await page.goto(rota);
      await page.locator(".d4-scard-acts").getByRole("button", { name: titulo }).click();
      await expect(painel.getByRole("heading", { name: titulo })).toBeVisible();
      expect(await raio()).toBe("28px");
      if (titulo === "Novo produto") {
        // Janela da D4 (protótipo): Nome no topo; Tipo de produto e Catálogo continuam nela.
        await expect(painel.getByLabel("Nome", { exact: true })).toBeVisible();
        const tipo = painel.getByRole("group", { name: "Tipo de produto" });
        for (const t of ["Produto", "Serviço", "Curso"]) await expect(tipo.getByText(t, { exact: true })).toBeVisible();
        await expect(painel.getByLabel("Catálogo", { exact: true })).toBeVisible();
      }
      await painel.getByRole("button", { name: "Cancelar" }).click();
      await expect(painel).toHaveCount(0);
    }
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Campos personalizados: Campos, Grupos e Extensão", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/custom-fields");
  const cartoes: [string, string][] = [
    ["Campos", "Campos personalizados"],
    ["Grupos", "Grupos de campos de negócio"],
    ["Extensão", "Extensão do cartão"],
  ];
  if (ui === "d4") {
    // D4: Grupos e Extensão do cartão entram pelo ⋯ do cartão de Campos; "Campos" volta.
    await expect(page.locator(".d4-scard-title", { hasText: "Campos personalizados" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Visão" })).toHaveCount(0);
    for (const [item, cartao] of [["Organizar grupos", "Grupos de campos de negócio"], ["Extensão do cartão", "Extensão do cartão"]]) {
      await page.getByRole("button", { name: "Mais ações de campos" }).click();
      await page.getByRole("menuitem", { name: new RegExp(`^${item}`) }).click();
      await expect(page.locator(".d4-scard-title", { hasText: cartao })).toBeVisible();
      await page.getByRole("button", { name: "Campos", exact: true }).click();
      await expect(page.locator(".d4-scard-title", { hasText: "Campos personalizados" })).toBeVisible();
    }
    // Janela do campo como no protótipo: título com a entidade e "Mais opções" recolhido.
    await page.getByRole("button", { name: "Novo campo" }).first().click();
    const dlg = page.getByRole("dialog", { name: "Novo campo em Negócios" });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole("button", { name: "Mais opções" })).toHaveAttribute("aria-expanded", "false");
    await expect(dlg.getByRole("button", { name: "Adicionar campo" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
  } else {
    const modos = page.getByRole("tablist", { name: "Modo de exibição" });
    for (const [modo] of cartoes) {
      await modos.getByRole("tab", { name: modo, exact: true }).click();
      await expect(modos.getByRole("tab", { name: modo, exact: true })).toHaveAttribute("aria-selected", "true");
      await expect(page.locator(".d4-scard")).toHaveCount(0);
    }
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Respostas rápidas e Templates do WhatsApp (D4): menu, rotas antigas e janela", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Seções da nova interface.");
  // Link antigo do hub cai na seção nova; o menu marca o item certo.
  await page.goto("/settings/message-models?tab=quick");
  await expect(page).toHaveURL(/\/settings\/quick-replies/);
  await expect(page.getByRole("link", { name: "Respostas rápidas" }).first()).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".d4-scard-title", { hasText: "Respostas rápidas" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Tipo de modelo" })).toHaveCount(0);
  const tabela = page.getByRole("table", { name: "Respostas rápidas" });
  await expect(tabela).toBeVisible();
  await expect(tabela.getByRole("columnheader", { name: "Atalho" })).toHaveCount(0);
  await expect(page.getByText("Dado pendente")).toHaveCount(0);
  // Nova resposta: valida título; prévia; Esc fecha.
  await page.getByRole("button", { name: "Nova resposta" }).first().click();
  const janela = page.getByRole("dialog", { name: "Nova resposta rápida" });
  await expect(janela.getByLabel("Atalho")).toHaveCount(0);
  await expect(janela.getByRole("button", { name: "Mais opções" })).toHaveAttribute("aria-expanded", "false");
  await janela.getByRole("button", { name: "Criar resposta" }).click();
  await expect(janela.getByText("Dê um título, como Tabela de preços.")).toBeVisible();
  await janela.getByRole("textbox", { name: /^Mensagem/ }).fill("Olá!");
  await expect(janela.locator(".d4-tpl-bub")).toHaveText("Olá!");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Hub antigo sem aba → Templates do WhatsApp.
  await page.goto("/settings/message-models");
  await expect(page).toHaveURL(/\/settings\/whatsapp-templates/);
  await expect(page.getByRole("link", { name: "Templates do WhatsApp" }).first()).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: /^Templates/ }).first()).toHaveAttribute("aria-pressed", "true");
  expect(pageErrors).toEqual([]);
});

test("Configurações › Perfil: cartões e barra de salvar", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/profile");
  const nome = page.locator("#name");
  await expect(nome).toHaveValue("Gestor Demo");
  if (ui === "d4") {
    for (const cartao of ["Seus dados", "Mensagens", "Senha e acesso", "Menu lateral", "Nova interface"]) {
      await expect(page.locator(".d4-scard-title", { hasText: cartao })).toBeVisible();
    }
    const barra = page.getByRole("region", { name: "Alterações não salvas" });
    await expect(barra).toHaveCount(0);
    await nome.fill("Gestor Demo Silva");
    await expect(barra).toBeVisible();
    await barra.getByRole("button", { name: "Descartar" }).click();
    await expect(nome).toHaveValue("Gestor Demo");
    await expect(barra).toHaveCount(0);
    const fim = page.getByRole("switch", { name: "Mensagem de finalização de conversa" });
    await expect(fim).toHaveAttribute("aria-checked", "false");
    await fim.click();
    await expect(page.getByLabel("Sua mensagem de encerramento")).toBeVisible();
    // Menu lateral: linhas da D4; a seta troca a ordem e libera o Salvar menu.
    const menu = page.getByRole("list", { name: "Itens do menu lateral, na ordem em que aparecem" });
    await expect(menu.locator(".d4-sfield").first()).toContainText("Dashboard");
    const salvarMenu = page.getByRole("button", { name: "Salvar menu" });
    await expect(salvarMenu).toBeDisabled();
    await page.getByRole("button", { name: "Mover Pipeline para cima" }).click();
    await expect(menu.locator(".d4-sfield").first()).toContainText("Pipeline");
    await expect(salvarMenu).toBeEnabled();
  } else {
    await expect(page.locator(".d4-scard")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Contatos: lista e busca", async ({ page, ui, pageErrors }) => {
  await page.goto("/contacts");
  await expect(page.getByRole("heading", { name: "Contatos", exact: true })).toBeVisible();
  await expect(page.getByText("Algo deu errado")).toHaveCount(0);
  // Linhas da nova interface: avatar com canal (K01) e legenda; na atual, nenhuma.
  // A página monta as variantes de tablet e desktop juntas; vale a visível.
  const rows = page.locator('[data-d4-part="list-row"]:visible');
  if (ui === "d4") {
    await expect(rows.first().locator(".d4-list-contact .d4-avatar")).toBeVisible();
    await expect(rows.first().locator(".d4-list-name-btn")).toBeVisible();
  } else {
    await expect(page.locator(".d4-list-contact")).toHaveCount(0);
  }
  const busca = page.getByRole("searchbox").or(page.getByPlaceholder(/Pesquisar|Buscar/i)).first();
  await expect(busca).toBeVisible();
  await busca.fill("zzz-sem-resultado");
  await expect(page.getByText("Algo deu errado")).toHaveCount(0);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Empresas: abre a ficha de uma empresa", async ({ page, ui, pageErrors }) => {
  await page.goto("/companies");
  // Nova interface: avatar quadrado só em Empresas (K14); na atual, nenhum.
  const acme = page.locator('[data-d4-part="list-row"]').filter({ hasText: "Acme Tech" });
  if (ui === "d4") {
    // Empresas abre em Cartões; a lista (linhas com avatar quadrado) vem do segmentado do cabeçalho.
    await page.getByRole("group", { name: "Modo de visualização" }).getByRole("button", { name: "Lista" }).click();
    await expect(acme.locator('.d4-avatar[data-shape="square"]')).toBeVisible();
    // Protótipo: a segunda linha da empresa é o segmento; o e-mail é conferido na janela da empresa.
    await expect(acme.locator(".d4-list-deal .d4-caption")).toContainText("Software");
  } else {
    await expect(page.locator(".d4-list-contact")).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Acme Tech", exact: true }).click();
  if (ui === "d4") await expect(page.getByRole("dialog").getByLabel(/^E-mail/)).toHaveValue("acme.com");
  else await expect(page.getByText("acme.com").first()).toBeVisible();
  await expect(page.getByText("Algo deu errado")).toHaveCount(0);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Permissões: lista de Papéis", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/permissions");
  if (ui === "d4") {
    // Protótipo #/settings/permissoes: cartões de papel com o nome em português no lugar da lista lateral.
    const papeis = page.getByRole("group", { name: "Papéis da organização" });
    await expect(papeis.getByRole("button", { name: /^Administrador/ })).toBeVisible();
    const linha = papeis.getByRole("button").first();
    expect(await linha.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("16px");
    await expect(page.locator('[data-d4-part="acc-row"]')).toHaveCount(0);
  } else {
    const papeis = page.getByRole("button", { name: /^Papéis/ });
    await expect(papeis).toHaveAttribute("aria-pressed", "true");
    const linha = page.locator('[data-d4-part="acc-row"]').first();
    await expect(linha).toBeVisible();
    const raio = await linha.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
    expect(raio).not.toBe("16px");
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Contato: ficha abre com dados, negócios e histórico", async ({ page, ui, pageErrors }) => {
  await page.goto("/contacts/ct-1");
  await expect(page.getByRole("heading", { level: 1, name: "Ana Beatriz Costa" })).toBeVisible();
  if (ui === "d4") {
    // Protótipo `contactPage`: cabeçalho com ações e 4 cards.
    const head = page.locator("header.d4-ct-head");
    await expect(head.getByRole("link", { name: /Mensagem/ })).toHaveAttribute("href", /^\/inbox/);
    for (const card of ["Dados", "Negócios", "Conversas", "Linha do tempo"]) {
      await expect(page.getByRole("region", { name: card, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("region", { name: "Negócios" }).getByRole("link").first()).toHaveAttribute(
      "href",
      /^\/pipeline\//
    );
    const more = head.getByRole("button", { name: "Mais ações do contato" });
    await more.click();
    await expect(page.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator(".d4-menu")).toHaveCount(0);
    await expect(more).toBeFocused();
  } else {
    await expect(page.locator(".d4-ct-page")).toHaveCount(0);
    await expect(page.getByText(/Negócios vinculados/i).first()).toBeVisible();
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Tarefas: Lista em blocos, concluir na linha, janelinha do evento e trocar de visão", async ({ page, ui, pageErrors }) => {
  await page.goto("/activities");
  await expect(page.getByText("Algo deu errado")).toHaveCount(0);
  if (ui === "d4") {
    await expect(page.getByRole("heading", { level: 1, name: "Tarefas" })).toBeVisible();
    // Blocos da Lista: Atrasadas (ontem) e Amanhã sempre têm tarefa nos dados de prévia.
    await expect(page.getByRole("heading", { level: 2, name: "Atrasadas" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Amanhã" })).toBeVisible();
    // Tipos no cabeçalho: nesta largura as pílulas cabem num botão com a escolha e a lista em menu.
    const tipos = page.getByRole("button", { name: /^Filtrar por tipo/ });
    const escolherTipo = async (nome: string) => {
      await tipos.click();
      await page.getByRole("menuitemradio", { name: nome }).click();
      await expect(tipos).toHaveAccessibleName(`Filtrar por tipo: ${nome}`);
    };
    await expect(tipos).toHaveAccessibleName("Filtrar por tipo: Todas");
    // Concluir e desfazer pela caixa da linha.
    const caixa = page.getByRole("checkbox", { name: "Concluída: Follow-up Acme" });
    await caixa.click();
    await expect(caixa).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Desfazer" }).first().click();
    await expect(caixa).toHaveAttribute("aria-checked", "false");
    // Filtro por tipo e volta.
    await escolherTipo("Reuniões");
    await expect(page.getByText("Follow-up Acme")).toHaveCount(0);
    // Um bloco só ocupa a largura toda da lista.
    const blocos = page.locator(".d4-planner > .d4-scard");
    await expect(blocos).toHaveCount(1);
    const lista = await page.locator(".d4-planner").boundingBox();
    const bloco1 = await blocos.boundingBox();
    expect(Math.abs((lista?.width ?? 0) - (bloco1?.width ?? -1))).toBeLessThan(2);
    await escolherTipo("Todas");
    // Visões: Dia (grade + Agenda do dia + janelinha), Semana e Mês.
    const visoes = page.getByRole("group", { name: "Visualização" });
    await visoes.getByRole("button", { name: "Dia" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Agenda do dia" })).toBeVisible();
    const bloco = page.getByRole("region", { name: /^Horários de / }).getByRole("button", { name: /^Ligação: Follow-up Acme/ });
    await bloco.click();
    const pop = page.getByRole("dialog", { name: "Follow-up Acme" });
    await expect(pop).toBeVisible();
    await expect(pop.getByRole("link", { name: /Abrir negócio/ })).toHaveAttribute("href", "/pipeline/dl-1");
    await page.keyboard.press("Escape");
    await expect(pop).toHaveCount(0);
    await expect(bloco).toBeFocused();
    await visoes.getByRole("button", { name: "Semana" }).click();
    await expect(page.getByRole("button", { name: "Próxima semana" })).toBeVisible();
    await visoes.getByRole("button", { name: "Mês" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    await visoes.getByRole("button", { name: "Lista" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Atrasadas" })).toBeVisible();
  } else {
    await expect(page.locator(".d4-tk-page")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Agentes de IA: filtros, tabela, menu, desligar com confirmação e Novo agente", async ({ page, ui, pageErrors }) => {
  await page.goto("/ai-agents-v2");
  if (ui === "d4") {
    const lista = page.getByRole("list", { name: "Agentes de IA" });
    await expect(lista.getByRole("listitem")).toHaveCount(4);
    const filtros = page.getByRole("group", { name: "Filtrar agentes" });
    await filtros.getByRole("button", { name: "Desligados" }).click();
    await expect(lista.getByRole("listitem")).toHaveCount(2);
    await filtros.getByRole("button", { name: "Todos" }).click();
    // Tabela e volta.
    // Cartões|Lista fica no segmentado do cabeçalho.
    const formato = page.getByRole("group", { name: "Formato da lista" });
    await formato.getByRole("button", { name: "Lista" }).click();
    await expect(page.getByRole("table")).toContainText("128 conversas");
    // Modelo e gasto de hoje saíram do cartão (fora do protótipo) e ficam na tabela.
    await expect(page.getByRole("table")).toContainText("GPT-4.1 mini");
    await expect(page.getByRole("table")).toContainText("≈ US$ 1,84");
    await formato.getByRole("button", { name: "Cartões" }).click();
    // "⋯" abre, Esc fecha e devolve o foco.
    const mais = page.getByRole("button", { name: "Mais ações de Suporte técnico" });
    await mais.click();
    await expect(page.getByRole("menuitem", { name: "Testar" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(mais).toBeFocused();
    // Desligar pede confirmação.
    await page.getByRole("switch", { name: "Desligar Suporte técnico" }).click();
    await page.getByRole("button", { name: "Desligar", exact: true }).click();
    await expect(page.getByRole("switch", { name: "Ligar Suporte técnico" })).toHaveAttribute("aria-checked", "false");
    await expect(filtros.getByRole("button", { name: "Desligados" })).toContainText("3");
    // Novo agente: só cria com nome e modelo.
    await page.getByRole("button", { name: "Novo agente" }).click();
    await expect(page.getByLabel("Nome do agente")).toBeFocused();
    const criar = page.getByRole("button", { name: "Criar", exact: true });
    await page.getByLabel("Nome do agente").fill("Bia");
    await expect(criar).toBeDisabled();
    await page.getByRole("radio", { name: /^Atendimento/ }).click();
    await expect(criar).toBeEnabled();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(criar).toHaveCount(0);
  } else {
    await expect(page.getByText("v7 publicada · Responde sozinho")).toBeVisible();
    await expect(page.locator(".d4-ag-page")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Editor do agente: abas, atalhos da Visão geral, desligar com confirmação e conversa de teste", async ({ page, ui, pageErrors }) => {
  await page.goto("/ai-agents-v2/ag-1");
  if (ui === "d4") {
    const abas = page.getByRole("navigation", { name: "Seções do agente" });
    await expect(abas.getByRole("button")).toHaveCount(9);
    const numeros = page.getByRole("region", { name: "Indicadores" });
    await expect(numeros).toContainText("128");
    await expect(numeros).toContainText("63%");
    // Desligar no topo pede confirmação; cancelar não muda nada.
    const ligado = page.getByRole("switch", { name: "Agente ligado" });
    await ligado.click();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(ligado).toHaveAttribute("aria-checked", "true");
    // A conversa começa fechada, abre no Testar e não se perde ao trocar de aba.
    await expect(page.getByLabel("Mensagem de teste")).toHaveCount(0);
    await page.getByRole("button", { name: "Testar", exact: true }).first().click();
    await page.getByLabel("Mensagem de teste").fill("preciso do boleto");
    await page.keyboard.press("Enter");
    const conversa = page.getByRole("log", { name: "Mensagens do teste" });
    await expect(conversa).toContainText("me confirma o CPF do titular?");
    await conversa.getByRole("button", { name: "Por que respondeu isso" }).click();
    await conversa.getByRole("button", { name: "Ajustar o assunto" }).click();
    await expect(page).toHaveURL(/section=cuida/);
    // O atalho abre o próprio assunto; a conversa continua ao fechar.
    await page.getByRole("button", { name: "Pronto", exact: true }).click();
    await expect(conversa).toContainText("preciso do boleto");
    await conversa.getByRole("button", { name: "Ver materiais" }).click();
    await expect(page.getByRole("heading", { name: "Conhecimento", level: 2 })).toBeFocused();
    // Link antigo de seção abre a aba certa.
    await page.goto("/ai-agents-v2/ag-1?section=validacao");
    await expect(abas.locator("[aria-current=page]")).toContainText("Publicação");
    await page.goto("/ai-agents-v2/ag-1?tab=test");
    await expect(page.getByLabel("Mensagem de teste")).toBeVisible();
  } else {
    await expect(page.getByText("Escutar a equipe").first()).toBeVisible();
    await expect(page.locator(".d4-ag-ed")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Editor do agente: Comportamento, Canais e horários e Transferência", async ({ page, ui, pageErrors }) => {
  await page.goto("/ai-agents-v2/ag-1?section=quem");
  if (ui === "d4") {
    const cartao = (titulo: string) => page.locator(".d4-ag-c").filter({ has: page.getByRole("heading", { name: titulo, level: 3, exact: true }) });
    // Tom de voz: ponto de partida, seletor e regra nova com foco no campo.
    const tom = cartao("Tom de voz");
    await expect(tom.getByRole("button", { name: "Acolhedor" })).toHaveAttribute("aria-pressed", "true");
    await tom.getByRole("button", { name: "Descontraído" }).click();
    await expect(tom.getByRole("textbox", { name: "Tom de voz" })).toHaveValue(/^Leve e próximo/);
    await tom.getByRole("group", { name: "Tamanho das respostas" }).getByRole("button", { name: "Curtas" }).click();
    await tom.getByRole("button", { name: "Adicionar regra" }).click();
    await expect(tom.getByRole("textbox", { name: "Regra 2" })).toBeFocused();
    await page.keyboard.type("Não prometa prazo.");
    // Salva sozinho e o rascunho volta igual ao trocar de aba.
    await expect(page.getByText(/^Salvo às/).first()).toBeVisible();
    await page.getByRole("navigation", { name: "Seções do agente" }).getByRole("button", { name: "Canais e horários" }).click();
    const horario = cartao("Horário de atendimento");
    const dias = horario.getByRole("list", { name: "Dias e horários" });
    await expect(dias.getByRole("listitem")).toHaveCount(7);
    // Desligar e ligar a segunda devolve os dois intervalos.
    const segunda = dias.getByRole("switch", { name: "Atende segunda" });
    await segunda.click();
    await expect(dias.getByLabel("Seg, intervalo 2: até")).toHaveCount(0);
    await segunda.click();
    await expect(dias.getByLabel("Seg, intervalo 2: até")).toHaveValue("18:00");
    // Outro fuso abre o campo livre.
    // O fuso passou a ser o seletor comum da nova interface (combobox com opções).
    await horario.getByRole("combobox", { name: /^Fuso horário/ }).click();
    // No seletor comum o foco fica no campo e a opção ativa é marcada (aria-activedescendant).
    await expect(page.getByRole("option", { name: "Brasília (UTC−3)" })).toHaveAttribute("data-active", "true");
    await page.keyboard.press("Escape");
    await expect(horario.getByRole("combobox", { name: /^Fuso horário/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(horario.getByLabel("Nome do fuso")).toHaveValue("America/Sao_Paulo");
    await cartao("Como ele responde").getByRole("radio", { name: /Sugerir para a equipe/ }).check();
    // Transferência: editar uma mensagem automática no lugar.
    await page.getByRole("navigation", { name: "Seções do agente" }).getByRole("button", { name: "Transferência" }).click();
    const mensagens = cartao("Mensagens automáticas");
    await mensagens.getByRole("button", { name: "Editar Mensagem repetida" }).click();
    await expect(mensagens.getByRole("textbox", { name: "Mensagem repetida" })).toBeFocused();
    await page.keyboard.type("Já recebi, um instante.");
    await mensagens.getByRole("button", { name: "Pronto: Mensagem repetida" }).click();
    await expect(mensagens.getByText("Já recebi, um instante.")).toBeVisible();
    await expect(mensagens.getByText("personalizada", { exact: true })).toHaveCount(2);
    await page.getByRole("navigation", { name: "Seções do agente" }).getByRole("button", { name: "Comportamento" }).click();
    await expect(cartao("Tom de voz").getByRole("textbox", { name: "Regra 2" })).toHaveValue("Não prometa prazo.");
  } else {
    await expect(page.getByRole("heading", { name: "Tom de voz" })).toBeVisible();
    await expect(page.locator(".d4-ag-flow, .d4-ag-c")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Editor do agente: Conhecimento e Assuntos e ações", async ({ page, ui, pageErrors }) => {
  await page.goto("/ai-agents-v2/ag-1?section=sabe");
  if (ui === "d4") {
    const parte = (nome: string) => page.locator(".d4-ag-parts").getByRole("button", { name: nome, exact: true });
    const cartao = (titulo: string) => page.locator(".d4-ag-c").filter({ has: page.getByRole("heading", { name: titulo, level: 3, exact: true }) });
    // Materiais: situação de cada um, busca e texto novo numa janela.
    const materiais = cartao("Materiais");
    await expect(materiais.getByRole("listitem")).toHaveCount(5);
    await expect(materiais).toContainText("Não foi lido");
    await page.getByLabel("Pergunta de cliente").fill("segunda via");
    await page.keyboard.press("Enter");
    await expect(cartao("O que ele acharia")).toContainText("82% parecido");
    await materiais.getByRole("button", { name: "Adicionar texto" }).click();
    await page.getByRole("dialog").getByLabel("Título").fill("Prazos de entrega");
    await page.getByRole("dialog").getByLabel("Conteúdo").fill("O prazo é de 5 dias úteis.");
    await page.getByRole("dialog").getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(materiais).toContainText("Prazos de entrega");
    // Calendário: a importação passa por conferência antes de entrar.
    await parte("Calendário").click();
    await page.getByLabel("Ou cole o texto, uma data por linha").fill("02/03/2027 a 05/03/2027 – Semana de inscrições");
    await page.getByRole("button", { name: "Ler datas" }).click();
    await page.getByRole("button", { name: "Adicionar às atuais" }).click();
    await expect(page.getByRole("region", { name: "Tabela de datas" }).getByRole("row")).toHaveCount(5);
    await parte("Dados do cliente e da empresa").click();
    await expect(page.getByRole("region", { name: "Permissões por campo" }).getByRole("rowheader")).toHaveCount(4);
    await parte("Escutar a equipe").click();
    await expect(cartao("Propostas")).toContainText("O estorno aparece em até 2 faturas");
    // Assunto: a edição toma o lugar da lista e o foco volta ao botão.
    await page.getByRole("navigation", { name: "Seções do agente" }).getByRole("button", { name: "Assuntos e ações" }).click();
    await cartao("Assuntos").getByRole("button", { name: "Editar o assunto “Segunda via de boleto”" }).click();
    await page.getByLabel("Palavras ou frases do cliente").fill("fatura vencida");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Pronto", exact: true }).click();
    await expect(cartao("Assuntos")).toContainText("2 palavras");
    await expect(page.getByRole("button", { name: "Editar o assunto “Segunda via de boleto”" })).toBeFocused();
    await parte("Atalhos automáticos").click();
    await expect(cartao("Atalhos automáticos")).toContainText("Sempre que estiver fora do horário, enviar a mensagem.");
    await parte("Fora do escopo").click();
    await page.getByPlaceholder("Ex.: negociação de dívida").fill("Processos");
    await page.keyboard.press("Enter");
    await expect(cartao("Assuntos que ele não trata").getByRole("listitem")).toHaveCount(3);
    await expect(page.getByText(/^Salvo às/).first()).toBeVisible();
  } else {
    await expect(page.getByRole("tab", { name: "Materiais" })).toBeVisible();
    await expect(page.locator(".d4-ag-flow, .d4-ag-parts")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Editor do agente: Testar, Relatório e Publicação", async ({ page, ui, pageErrors }) => {
  await page.goto("/ai-agents-v2/ag-1?section=testes");
  if (ui === "d4") {
    const parte = (nome: string) => page.locator(".d4-ag-parts").getByRole("button", { name: nome, exact: true });
    const cartao = (titulo: string | RegExp) => page.locator(".d4-ag-c").filter({ has: page.getByRole("heading", { name: titulo, level: 3 }) });
    const aba = (nome: string) => page.getByRole("navigation", { name: "Seções do agente" }).getByRole("button", { name: nome }).click();
    // Testar abre em "Conversa de teste", como no protótipo.
    await expect(parte("Conversa de teste")).toHaveAttribute("aria-pressed", "true");
    // Pelo WhatsApp: marcar erro abre o campo, e cancelar devolve o foco.
    await parte("Pelo WhatsApp").click();
    await expect(cartao("Conversas pelo WhatsApp")).toContainText("11999990001");
    await page.getByRole("button", { name: "Marcar erro" }).click();
    await expect(page.getByLabel("Onde o agente errou e o que você esperava?")).toBeFocused();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByRole("button", { name: "Marcar erro" })).toBeFocused();
    // Comparar: o assunto escolhido filtra os pontos.
    await parte("Comparar com a equipe").click();
    const detalhe = cartao(/^Comparação de /);
    await expect(detalhe.getByRole("button", { name: "Onde errou · 2" })).toHaveAttribute("aria-pressed", "true");
    await detalhe.getByRole("region", { name: "Por assunto" }).getByRole("button", { name: "Falar com vendas" }).click();
    await expect(detalhe.getByRole("button", { name: "Onde errou · 1" })).toBeVisible();
    await detalhe.getByRole("button", { name: "Todos os assuntos" }).click();
    // Feedback: resolver tira dos abertos.
    await parte("Feedback").click();
    await expect(page.getByRole("button", { name: "Abertos · 4" })).toBeVisible();
    await page.getByRole("button", { name: "Resolvido: Uso no tablet" }).click();
    await expect(page.getByRole("button", { name: "Abertos · 3" })).toBeVisible();
    // Relatório: filtro com várias escolhas e a linha que abre.
    await aba("Relatório");
    await expect(cartao("Auditoria do motor")).toContainText("96,9%");
    const acoes = cartao("Relatório de ações");
    const linhas = acoes.getByRole("region", { name: "Lista de ações" }).locator("tbody tr");
    await expect(linhas).toHaveCount(7);
    await acoes.getByRole("button", { name: "Situação Todas" }).click();
    await page.getByRole("checkbox", { name: /^Barrada/ }).check();
    await page.keyboard.press("Escape");
    await expect(linhas).toHaveCount(2);
    await acoes.getByRole("button", { name: /^Ver mais de Criou tarefa/ }).click();
    await expect(acoes).toContainText("Número de teste");
    await acoes.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(linhas).toHaveCount(8);
    // Publicação: conferência, versões e a janela de publicar.
    await aba("Publicação");
    await expect(cartao("Versões")).toBeVisible();
    await cartao("Modelo de IA").getByRole("button", { name: /GPT-4\.1 mini/ }).click();
    await expect(page.getByLabel("Buscar modelo")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(cartao("Modelo de IA").getByRole("button", { name: /GPT-4\.1 mini/ })).toBeFocused();
  } else {
    await expect(page.getByRole("tab", { name: "Comparar com a equipe" })).toBeVisible();
    await expect(page.locator(".d4-ag-flow, .d4-ag-parts")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Automações: filtros, erro, menu, tabela e Nova automação", async ({ page, ui, pageErrors }) => {
  await page.goto("/automations");
  if (ui === "d4") {
    const cartoes = page.getByRole("list", { name: "Automações" }).locator(":scope > li");
    await expect(cartoes).toHaveCount(10);
    await expect(page.getByRole("region", { name: "Automações com erro" })).toContainText("AR Pós-Graduação – MSG");
    await page.getByRole("button", { name: /^Pausadas/ }).click();
    await expect(cartoes).toHaveCount(5);
    await page.getByRole("searchbox").fill("zzz");
    await page.getByRole("button", { name: "Mostrar todas" }).click();
    await expect(cartoes).toHaveCount(10);
    const mais = page.getByRole("button", { name: "Mais ações de Encerramento" });
    await mais.click();
    await expect(page.getByRole("menuitem", { name: "Editar fluxo" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(mais).toBeFocused();
    // Cartões|Lista fica à vista no cabeçalho padrão.
    await page.getByRole("group", { name: "Formato da lista" }).getByRole("button", { name: "Lista" }).click();
    await expect(page.getByRole("row")).toHaveCount(11);
    await page.getByRole("link", { name: "Nova automação" }).click();
    await expect(page.getByLabel("Nome")).toBeFocused();
    await page.keyboard.type("Boas-vindas");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("radio", { name: "Estágio alterado" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.getByRole("button", { name: "Próximo" }).click();
    await expect(page.getByRole("button", { name: "Criar e abrir o fluxo" })).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText("Tag adicionada");
  } else {
    await expect(page.getByText("Encerramento", { exact: true }).first()).toBeVisible();
    await expect(page.locator(".d4-ag-page")).toHaveCount(0);
    await page.goto("/automations/new");
    await expect(page.getByText("Passo 1 de 3 · Identificação")).toBeVisible();
    await expect(page.getByRole("button", { name: "Próximo →" })).toBeVisible();
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Automações: editor de fluxo (moldura)", async ({ page, ui, pageErrors }) => {
  await page.goto("/automations/au-3001");
  if (ui === "d4") {
    const nome = "Boas-vindas e qualificação no WhatsApp";
    const titulo = page.getByRole("button", { name: nome });
    await expect(titulo).toBeVisible();
    await titulo.click();
    const campo = page.getByLabel("Nome da automação");
    await expect(campo).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(campo).toHaveCount(0);
    await expect(titulo).toBeFocused();
    await expect(page.getByText("Ativa", { exact: true })).toBeVisible();
    await expect(page.getByText("1.310 execuções · 98% de sucesso")).toBeVisible();
    // Zoom, ajuste e legenda das conexões.
    await expect(page.getByRole("button", { name: "Aumentar zoom" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Diminuir zoom" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ajustar à tela" })).toBeVisible();
    const legenda = page.getByRole("note", { name: "Legenda das conexões" });
    await expect(legenda).toContainText("Navegação");
    await expect(legenda).toContainText("Resposta");
    await expect(legenda).toContainText("Erro / sem resposta");
    // O editor ignora mudanças nos primeiros 400ms depois da carga (mudanças
    // programáticas não viram rascunho; o build de produção abre em ~0,3s e o
    // teste corria mais rápido que a janela). Espera a janela passar antes de
    // editar, senão "Alterações não salvas" nunca aparece.
    await page.waitForTimeout(600);
    // Cartões do passo (variante D4): classe, gatilho preenchido, seleção
    // abre a configuração dentro do cartão e rodapé com números em 900.
    const cards = page.locator(".react-flow__node");
    await expect(cards.first()).toBeVisible();
    expect(await page.locator(".d4-fxc").count()).toBeGreaterThan(0);
    await expect(page.locator(".d4-fxc[data-d4-fam='brand'][data-d4-fill]").first()).toBeVisible();
    await expect(page.locator(".d4-fxc-num").first()).toBeVisible();
    await expect(page.locator(".d4-fxc-num").first()).toHaveCSS("font-weight", "900");
    const alvo = page.locator(".d4-fxc:not([data-d4-fill]) .d4-fxc-ntt").first();
    await alvo.click();
    const cardSel = page.locator(".d4-fxc[data-d4-sel]").first();
    await expect(cardSel).toBeVisible();
    await expect(cardSel.getByLabel("Configuração do passo")).toBeVisible();
    // Gaveta Blocos: pesquisa e adiciona um passo.
    const antes = await cards.count();
    await page.getByRole("button", { name: "Blocos" }).click();
    const gaveta = page.getByRole("region", { name: "Blocos" });
    await expect(page.getByRole("searchbox", { name: "Pesquisar bloco" })).toBeFocused();
    await page.keyboard.type("tag");
    await gaveta.getByRole("button", { name: "Adicionar tag" }).click();
    await expect(gaveta).toHaveCount(0);
    await expect(cards).toHaveCount(antes + 1);
    await expect(page.getByText("Alterações não salvas")).toBeVisible();
    // Menu "⋯": ações, opção de liga e desliga e ocultar erros.
    await page.getByRole("button", { name: "Mais ações" }).click();
    await expect(page.getByRole("menuitem", { name: "Pausar automação" })).toBeVisible();
    await expect(page.getByRole("menuitemcheckbox", { name: "Continuar se o consultor responder" })).toBeVisible();
    const tracejadas = page.locator('.react-flow__edge path[style*="stroke-dasharray"]');
    await expect(tracejadas.first()).toBeAttached();
    await page.getByRole("menuitem", { name: "Ocultar erros" }).click();
    await expect(page.getByText("Conexões de erro ocultas")).toBeVisible();
    await expect(tracejadas).toHaveCount(0);
    // Simulador: painel flutuante (não modal) com rodapé; Esc fecha.
    await page.getByRole("button", { name: "Simular", exact: true }).click();
    const sim = page.locator(".d4-fx-simp");
    await expect(sim).toBeVisible();
    await expect(sim.locator(".d4-fx-sim-redo")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sim).toHaveCount(0);
    // Histórico de execuções: diálogo D4 com 4 abas.
    await page.locator(".d4-fxc").first().getByText("Sucessos").first().click();
    const logs = page.locator(".d4-dlg").filter({ has: page.locator(".d4-fxl-tab") });
    await expect(logs).toBeVisible();
    await expect(logs.locator(".d4-fxl-tab")).toHaveCount(4);
    await page.keyboard.press("Escape");
    await expect(logs).toHaveCount(0);
  } else {
    await expect(page.locator(".d4-fx-page")).toHaveCount(0);
    await expect(page.locator(".react-flow").first()).toBeVisible();
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Campanhas: cartões, chip Com erro e filtro", async ({ page, ui, pageErrors }) => {
  await page.goto("/campaigns");
  if (ui === "d4") {
    const cartoes = page.locator(".d4-cpn-cards > li");
    await expect(cartoes).toHaveCount(8);
    // Status no cabeçalho: nesta largura, um botão com a escolha e a lista em menu.
    await page.getByRole("button", { name: /^Filtrar por status/ }).click();
    const chip = page.getByRole("menuitemradio", { name: /^Com erro/ });
    await expect(chip).toBeVisible();
    await chip.click();
    await expect(cartoes).toHaveCount(1);
    await expect(cartoes.first().getByText("Com erro")).toBeVisible();
  } else {
    await expect(page.getByRole("heading", { name: "Campanhas" }).first()).toBeVisible();
    await expect(page.locator(".d4-cpn-cards")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Notificações: push e instalação", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/notifications");
  if (ui === "d4") {
    await expect(page.getByRole("heading", { name: "Notificações push" })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Avisar neste dispositivo" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Instalar o aplicativo" })).toBeVisible();
  } else {
    await expect(page.getByRole("heading", { name: "Notificações push neste dispositivo" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sobre o aplicativo" })).toBeVisible();
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Equipe: lista de usuários", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/team");
  await expect(page.getByText("Agente Demo A").first()).toBeVisible();
  if (ui === "d4") {
    await expect(page.getByRole("heading", { name: "Usuários" })).toBeVisible();
    await expect(page.locator("table.d4-team")).toBeVisible();
    // Função na tabela, com o nome dela, como na produção; Telefonia fica no Editar usuário.
    await expect(page.locator("table.d4-team").getByRole("columnheader", { name: "Função" })).toBeVisible();
  } else {
    await expect(page.locator("table.d4-team")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Equipe: Expediente e Departamentos", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/team");
  // Nova interface: sem abas; Expediente e Departamentos ficam no ⋯ do cartão de Usuários.
  const abrir = async (nome: string) => {
    if (ui === "d4") {
      await page.getByRole("button", { name: "Mais ações de usuários e equipes" }).click();
      await page.getByRole("menuitem", { name: nome }).click();
    } else {
      await page.getByRole("button", { name: nome, exact: true }).click();
    }
  };
  await abrir("Expediente");
  await expect(page.getByText("agente.b@example.com").first()).toBeVisible();
  if (ui === "d4") {
    await expect(page.locator("table.d4-sched")).toBeVisible();
    await page.getByRole("group", { name: "Filtrar por status" }).getByRole("button", { name: /^Ausente/ }).click();
    await expect(page.locator("table.d4-sched tbody tr")).toHaveCount(1);
  }
  if (ui === "d4") await page.getByRole("button", { name: "Usuários", exact: true }).click();
  await abrir("Departamentos");
  await expect(page.getByText("Vendas").first()).toBeVisible();
  if (ui === "d4") await expect(page.locator("table.d4-depts")).toBeVisible();
  else await expect(page.locator("table.d4-depts")).toHaveCount(0);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Segurança: links antigos das abas", async ({ page, ui, pageErrors }) => {
  if (ui === "d4") {
    // Nova interface: sem abas; ?tab= leva ao item próprio do menu (replace, sem entrada extra no histórico).
    await page.goto("/settings/security?tab=api");
    await expect(page).toHaveURL(/\/settings\/api-tokens/);
    await page.goto("/settings/security?tab=permissions&role=new");
    await expect(page).toHaveURL(/\/settings\/permissions\?role=new/);
    await page.goto("/settings/security?tab=flags");
    await expect(page.getByRole("heading", { name: "Senha", exact: true })).toBeVisible();
    // As opções da organização não têm rota no servidor: o cartão não aparece.
    await expect(page.getByRole("heading", { name: /^Avançado/ })).toHaveCount(0);
  } else {
    await page.goto("/settings/security?tab=api");
    await expect(page).toHaveURL(/\/settings\/security\?tab=api/);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações: todas as seções abrem sem erro", async ({ page, ui, pageErrors }) => {
  test.setTimeout(180_000);
  for (const rota of [
    "api-tokens", "catalogs", "channels", "conversations", "cotas", "custom-fields",
    "email-accounts", "mcp", "message-models", "mobile-layout", "notifications", "permissions",
    "pipeline", "products", "profile", "proactive-sends", "security", "support", "tabulations",
    "tags", "team", "unidades",
  ]) {
    await page.goto(`/settings/${rota}`);
    await expect(page.getByText("Algo deu errado")).toHaveCount(0);
    // Pipeline tem layout próprio (fora do SettingsV2Shell): só confere que abre.
    if (rota === "pipeline") continue;
    if (ui === "d4") await expect(page.locator('[data-d4-part="sbody"]')).toHaveCount(1);
    else await expect(page.locator('[data-d4-part="sbody"]')).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Telas restantes: Analytics, Logs, Chamadas, Demandas, Keeps e Bwipo Chat", async ({ page, ui, pageErrors }) => {
  test.setTimeout(150_000);
  // Ligações e Demandas têm tela própria na D4 (entrega H, fiel ao protótipo), sem o corpo genérico "sbody".
  // Analytics também (lote K1, moldura de Relatórios).
  const propria: Record<string, string> = {
    "/analytics": "main.d4-k1-an-page",
    "/widgets/calls": "main.d4-cl-page",
    "/demands": "main.d4-dm-page",
  };
  for (const rota of ["/analytics", "/logs", "/widgets/calls", "/demands", "/bwipo-keeps", "/bwipo-chat?room=tc-1"]) {
    await page.goto(rota);
    await expect(page.getByText("Algo deu errado")).toHaveCount(0);
    const tela = propria[rota];
    if (tela) {
      await expect(page.locator(tela)).toHaveCount(ui === "d4" ? 1 : 0);
      await expect(page.locator('[data-d4-part="sbody"]')).toHaveCount(0);
    } else if (ui === "d4") await expect(page.locator('[data-d4-part="sbody"]')).toHaveCount(1);
    else await expect(page.locator('[data-d4-part="sbody"]')).toHaveCount(0);
  }
  // Chat com a conversa de exemplo aberta.
  await expect(page.getByText("Fechei a proposta da Acme, pode revisar?").last()).toBeVisible();
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("E-mail, Grupos de WhatsApp e Developers", async ({ page, ui, pageErrors }) => {
  test.setTimeout(120_000);
  for (const rota of ["/email", "/grupos-whatsapp", "/developers"]) {
    await page.goto(rota);
    await expect(page.getByText("Algo deu errado")).toHaveCount(0);
    // API Docs tem tela própria na D4 (lote K1, moldura de Configurações), sem o corpo genérico "sbody".
    if (rota === "/developers") {
      await expect(page.locator("main.d4-k1-dv-page")).toHaveCount(ui === "d4" ? 1 : 0);
      await expect(page.locator('[data-d4-part="sbody"]')).toHaveCount(0);
    } else if (ui === "d4") await expect(page.locator('[data-d4-part="sbody"]')).toHaveCount(1);
    else await expect(page.locator('[data-d4-part="sbody"]')).toHaveCount(0);
  }
  // Menu da documentação sem o começo cortado (a primeira seção aparece inteira).
  await expect(page.getByRole("button", { name: "Introdução", exact: true })).toBeVisible();
  const box = await page.getByRole("button", { name: "Introdução", exact: true }).boundingBox();
  expect(box!.x).toBeGreaterThan(60);
  await page.goto("/email");
  await expect(page.getByText("Proposta do plano anual").first()).toBeVisible();
  await page.goto("/grupos-whatsapp");
  await expect(page.getByText("Obrigado pelo retorno rápido!").last()).toBeVisible();
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

// Configurações (parte S1): na D4 cada tela abre com o seu cartão principal; a clássica não ganha cartão D4.
for (const [tela, rota, titulo] of [
  ["Horário de atendimento", "/settings/schedules", /^Expediente$/],
  ["Conversas", "/settings/conversations", /^Assinatura do agente$/],
  ["Suporte", "/settings/support", /^(Meus chamados|Suporte ainda não configurado)$/],
] as const) {
  test(`Configurações: ${tela} abre com o cartão principal`, async ({ page, ui, pageErrors }) => {
    await page.goto(rota);
    await expect(page.getByText("Algo deu errado")).toHaveCount(0);
    if (ui === "d4") await expect(page.locator(".d4-scard").getByRole("heading", { name: titulo }).first()).toBeVisible();
    else await expect(page.locator(".d4-scard")).toHaveCount(0);
    await expectUi(page, ui);
    expect(pageErrors).toEqual([]);
  });
}

/**
 * A prévia não tem templates: 3 de exemplo só nestes testes (aprovado, reprovado com automação, em análise),
 * por fora do previewFetch depois que a prévia o instala. O que a tela envia fica em `window.__enviados`.
 */
async function templatesDeExemplo(page: Page, extras: Record<string, unknown>[] = []) {
  await page.addInitScript((extras) => {
    const T = (id: string, name: string, status: string, body: string, extra: Record<string, unknown> = {}) => ({
      id, name, status, category: "UTILITY", language: "pt_BR", components: [{ type: "BODY", text: body }], ...extra,
    });
    const rows = [
      T("t1", "boas_vindas", "APPROVED", "Olá, {{1}}! Como posso ajudar?", {
        category: "MARKETING",
        components: [
          { type: "BODY", text: "Olá, {{1}}! Como posso ajudar?", example: { body_text: [["Helena"]] } },
          { type: "FOOTER", text: "Atlas" },
          { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Quero saber mais" }, { type: "URL", text: "Ver site", url: "https://atlas.exemplo.com" }] },
        ],
      }),
      T("t4", "cobranca_v2", "REJECTED", "Sua fatura de {{1}} vence em {{2}}.", { rejected_reason: "Mistura cobrança com oferta." }),
      T("t5", "reengajamento_30d", "PENDING", "Oi, {{1}}! Ainda posso ajudar?"),
      ...extras,
    ];
    const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
    const w = window as unknown as { __previewFetchInstalled?: boolean; fetch: typeof fetch; __enviados?: unknown[] };
    const t = setInterval(() => {
      if (!w.__previewFetchInstalled) return;
      clearInterval(t);
      const top = w.fetch;
      w.__enviados = [];
      w.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        const u = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        if (init?.method === "POST" && u.includes("/api/meta/whatsapp/message-templates")) {
          w.__enviados?.push(JSON.parse(String(init.body)));
          return Promise.resolve(json({ id: "novo", category: "UTILITY" }));
        }
        const get = !init?.method || init.method === "GET";
        if (get && u.includes("/api/meta/whatsapp/message-templates")) return Promise.resolve(json({ data: rows }));
        if (u.includes("/api/whatsapp-template-configs/hidden?name=cobranca_v2"))
          return Promise.resolve(json({ automations: [{ id: "a5", number: 5, name: "Cobrança amigável", active: true }], activeCount: 1 }));
        return top(input, init);
      };
    }, 5);
  }, extras);
}

test("Configurações › Templates do WhatsApp (D4): status, aviso de reprovado, filtro e busca", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Lista da nova interface.");
  await templatesDeExemplo(page);
  await page.goto("/settings/whatsapp-templates");
  const status = page.getByRole("group", { name: "Filtrar por status" });
  await expect(status.getByRole("button", { name: /^Todos\s*3/ })).toHaveAttribute("aria-pressed", "true");
  // Aviso do reprovado com a automação que depende dele.
  await expect(page.getByText("Template “cobranca_v2” reprovado pela Meta").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver automação" })).toHaveAttribute("href", "/automations/a5");
  const cartoes = page.locator("ul.d4-j2-tpls > li");
  await expect(cartoes).toHaveCount(3);
  await status.getByRole("button", { name: /^Reprovados/ }).click();
  await expect(cartoes).toHaveCount(1);
  await expect(cartoes.first()).toContainText("cobranca_v2");
  await status.getByRole("button", { name: /^Todos/ }).click();
  await page.getByRole("searchbox", { name: /Buscar template/ }).fill("boas");
  await expect(cartoes).toHaveCount(1);
  await expect(cartoes.first()).toContainText("boas_vindas");
  expect(pageErrors).toEqual([]);
});

test("Configurações › Templates do WhatsApp (D4): duplicar preenche a janela e não envia sozinho", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Janela da nova interface.");
  await templatesDeExemplo(page);
  await page.goto("/settings/whatsapp-templates");
  await page.getByRole("button", { name: "Mais ações de boas_vindas" }).click();
  await page.getByRole("menuitem", { name: /^Duplicar/ }).click();
  const criar = page.getByRole("dialog", { name: "Criar template" });
  await expect(criar.getByLabel("Nome", { exact: true })).toHaveValue("boas_vindas_v2");
  await expect(criar.getByRole("combobox", { name: "Categoria" })).toContainText("Marketing");
  await expect(criar.getByRole("textbox", { name: "Texto", exact: true })).toHaveValue("Olá, {{1}}! Como posso ajudar?");
  await expect(criar.getByLabel("Exemplo de {{1}}")).toHaveValue("Helena");
  await expect(criar.getByLabel("Texto do botão 1")).toHaveValue("Quero saber mais");
  await expect(criar.getByLabel("Endereço do botão 2")).toHaveValue("https://atlas.exemplo.com");
  const enviados = () => page.evaluate(() => (window as unknown as { __enviados: Record<string, unknown>[] }).__enviados);
  expect(await enviados()).toEqual([]);
  // Cancelar descarta a cópia: "Criar template" abre vazio.
  await criar.getByRole("button", { name: "Cancelar" }).click();
  await expect(criar).toHaveCount(0);
  expect(await enviados()).toEqual([]);
  await page.getByRole("button", { name: "Criar template" }).first().click();
  await expect(criar.getByLabel("Nome", { exact: true })).toHaveValue("");
  await expect(criar.getByRole("combobox", { name: "Categoria" })).toContainText("Utilidade");
  await criar.getByRole("button", { name: "Cancelar" }).click();
  // Duplicar e enviar: uma criação só, com o nome novo e o conteúdo da cópia.
  await page.getByRole("button", { name: "Mais ações de boas_vindas" }).click();
  await page.getByRole("menuitem", { name: /^Duplicar/ }).click();
  await criar.getByRole("button", { name: "Enviar para análise" }).click();
  await expect(criar).toHaveCount(0);
  const depois = await enviados();
  expect(depois).toHaveLength(1);
  expect(depois[0]).toMatchObject({
    name: "boas_vindas_v2",
    category: "MARKETING",
    body: "Olá, {{1}}! Como posso ajudar?",
    footer: "Atlas",
    buttons: [{ type: "QUICK_REPLY", text: "Quero saber mais" }, { type: "URL", text: "Ver site", url: "https://atlas.exemplo.com" }],
    bodyExamples: { "1": "Helena" },
  });
  expect(pageErrors).toEqual([]);
});

test("Configurações › Templates do WhatsApp (D4): janela do template, Internos e Flows", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Janela da nova interface.");
  await templatesDeExemplo(page);
  await page.goto("/settings/whatsapp-templates");
  // Criar: variável, exemplo obrigatório, botão e prévia; o envio é o mesmo da clássica.
  await page.getByRole("button", { name: "Criar template" }).first().click();
  const criar = page.getByRole("dialog", { name: "Criar template" });
  await criar.getByLabel("Nome", { exact: true }).fill("Lembrete_pagamento");
  const texto = criar.getByRole("textbox", { name: "Texto", exact: true });
  await texto.fill("Olá, ");
  await criar.getByRole("button", { name: "Adicionar variável" }).click();
  await expect(texto).toHaveValue("Olá, {{1}}");
  // O foco volta ao campo depois de "Adicionar variável"; sem esperar, o próximo fill podia se perder.
  await expect(texto).toBeFocused();
  await texto.fill("Olá, {{1}}! Sua fatura vence hoje.");
  await criar.getByRole("button", { name: "Enviar para análise" }).click();
  await expect(page.getByText(/Informe o exemplo de Corpo \{\{1\}\}/)).toBeVisible();
  await criar.getByLabel("Exemplo de {{1}}").fill("Helena");
  await criar.getByRole("button", { name: "Adicionar botão" }).click();
  await criar.getByLabel("Texto do botão 1").fill("Já paguei");
  const previa = criar.getByRole("complementary", { name: "Prévia da mensagem" });
  await expect(previa).toContainText("Olá, Helena! Sua fatura vence hoje.");
  await expect(previa).toContainText("Já paguei");
  await expect(criar.getByRole("button", { name: /^Mais opções/ })).toHaveAttribute("aria-expanded", "false");
  await criar.getByRole("button", { name: "Enviar para análise" }).click();
  await expect(criar).toHaveCount(0);
  const enviados = await page.evaluate(() => (window as unknown as { __enviados: Record<string, unknown>[] }).__enviados);
  expect(enviados).toHaveLength(1);
  expect(enviados[0]).toMatchObject({
    name: "lembrete_pagamento",
    language: "pt_BR",
    category: "UTILITY",
    parameterFormat: "POSITIONAL",
    body: "Olá, {{1}}! Sua fatura vence hoje.",
    headerFormat: "NONE",
    buttons: [{ type: "QUICK_REPLY", text: "Já paguei" }],
    bodyExamples: { "1": "Helena" },
  });
  // Abrir: só leitura; sem envio, porque o CRM não reenvia um template que já existe.
  await page.getByRole("button", { name: "Abrir reengajamento_30d" }).click();
  const analise = page.getByRole("dialog", { name: "Template reengajamento_30d" });
  await expect(analise.getByText(/^Em análise pela Meta/)).toBeVisible();
  await expect(analise.getByRole("textbox", { name: "Texto", exact: true })).toBeDisabled();
  await expect(analise.getByRole("button", { name: /Enviar para análise/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Abrir boas_vindas" }).click();
  await expect(page.getByRole("dialog", { name: "Template boas_vindas" })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: /Enviar para análise/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Internos e Flows: cartões da nova interface no seletor.
  const tipo = page.getByRole("group", { name: "Tipo de modelo" });
  await tipo.getByRole("button", { name: /^Internos/ }).click();
  await expect(page.locator(".d4-scard-title", { hasText: "Modelos internos" })).toBeVisible();
  await page.getByRole("button", { name: "Novo modelo" }).first().click();
  const interno = page.getByRole("dialog", { name: "Novo modelo" });
  await interno.getByRole("button", { name: "Criar modelo" }).click();
  await expect(interno.getByText("Escreva a mensagem.")).toBeVisible();
  await page.keyboard.press("Escape");
  await tipo.getByRole("button", { name: /^Flows/ }).click();
  await expect(page.locator(".d4-scard-title", { hasText: /^Flows$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Novo flow" }).first()).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("Configurações › Funis e etapas: abas Etapas e Canais e automações", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/pipeline");
  if (ui === "d4") {
    // Protótipo d4-b.js/d4-dp.js: abas, etapas com nome e probabilidade, Ganho e Perdido fixos.
    const abas = page.getByRole("tablist", { name: "Configuração do funil" });
    await expect(abas.getByRole("tab", { name: "Etapas" })).toHaveAttribute("aria-selected", "true");
    const etapas = page.getByRole("list", { name: "Etapas do funil" });
    await expect(etapas.getByRole("textbox", { name: "Nome da etapa" }).first()).toBeVisible();
    await expect(etapas).toContainText("Etapa fixa do funil");
    // Mudar a probabilidade junta no "Salvar" da barra; Descartar volta ao salvo.
    const prob = etapas.getByRole("slider").first();
    await prob.focus();
    await page.keyboard.press("ArrowRight");
    const barra = page.getByRole("region", { name: "Alterações não salvas" });
    await expect(barra).toBeVisible();
    await barra.getByRole("button", { name: "Descartar" }).click();
    await expect(barra).toHaveCount(0);
    // Segunda aba: canais de entrada, opção de negócio repetido e gatilhos por etapa.
    await abas.getByRole("tab", { name: "Canais e automações" }).click();
    await expect(page.locator(".d4-scard-title", { hasText: "Canais de entrada" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Se o contato já tem negócio aberto" })).toBeVisible();
    await expect(page.locator(".d4-scard-title", { hasText: "Gatilhos por etapa" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Gatilho em / }).first()).toBeVisible();
    // Janela do gatilho (protótipo): escolher a ação, depois configurar; Esc fecha.
    await page.getByRole("button", { name: /^Gatilho em / }).first().click();
    const janela = page.getByRole("dialog", { name: /^Novo gatilho em / });
    await expect(janela.getByRole("button", { name: /Enviar mensagem/ })).toHaveAttribute("aria-disabled", "true");
    await janela.getByRole("button", { name: /^Iniciar automação/ }).click();
    const cfg = page.getByRole("dialog", { name: "Configurar gatilho" });
    await expect(cfg.getByRole("combobox", { name: "Automação" })).toBeVisible();
    await cfg.getByRole("button", { name: "Criar gatilho" }).click();
    await expect(cfg.getByRole("alert")).toHaveText("Escolha a automação.");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } else {
    // Clássica: o quadro de automações por etapa e "Negócios duplicados", sem as abas da D4.
    await expect(page.getByText("Negócios duplicados")).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Configuração do funil" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Adicionar automação" }).first()).toBeVisible();
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

/**
 * Motivos de perda de um funil com memória: a prévia só responde `{ ok: true }` às gravações,
 * então a lista nunca mudaria. Começa sem exigir motivo e anota cada gravação em `__gravou`.
 */
async function motivosComMemoria(page: Page) {
  await page.addInitScript(() => {
    type F = typeof window.fetch;
    const gravou: string[] = [];
    (window as unknown as { __gravou: string[] }).__gravou = gravou;
    const nomes: Record<string, string> = { m1: "Sem orçamento" };
    let ids = ["m1"];
    let exige = false;
    const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
    const wrap = (orig: F): F =>
      async function (input, init) {
        const { pathname } = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.origin);
        const metodo = (init?.method ?? "GET").toUpperCase();
        const doFunil = /^\/api\/pipelines\/[^/]+\/loss-reasons$/.test(pathname);
        if (!doFunil && pathname !== "/api/settings/loss-reasons") return orig.call(window, input, init);
        const corpo = metodo === "GET" ? {} : JSON.parse(String(init?.body));
        if (metodo !== "GET") gravou.push(`${metodo} ${doFunil ? "funil" : "motivo"} ${JSON.stringify(corpo)}`);
        if (!doFunil) {
          if (metodo !== "POST") return json([]);
          nomes.novo = corpo.label;
          return json({ id: "novo" });
        }
        if (typeof corpo.lossReasonRequired === "boolean") exige = corpo.lossReasonRequired;
        if (corpo.reasonIds) ids = corpo.reasonIds;
        return json({
          id: "f1", name: "Funil", lossReasonRequired: exige, lossReasonAllowOther: true,
          reasons: ids.map((id, position) => ({ id, label: nomes[id], position, linkId: `l-${id}` })),
        });
      };
    let atual = wrap(window.fetch.bind(window));
    Object.defineProperty(window, "fetch", { configurable: true, get: () => atual, set: (v: F) => { atual = wrap(v); } });
  });
}

test("Configurações › Motivos de perda: tela própria na D4, Funil na clássica", async ({ page, ui, pageErrors }) => {
  if (ui === "d4") await motivosComMemoria(page);
  await page.goto("/settings/loss-reasons");
  if (ui === "d4") {
    // Protótipo #/settings/motivos-de-perda: cartão com seletor de funil. Cada mudança grava na hora, como na produção: não há barra de salvar.
    await expect(page).toHaveURL(/\/settings\/loss-reasons/);
    await expect(page.locator(".d4-scard-title", { hasText: "Motivos de perda" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Funil" })).toBeVisible();
    // Sem exigir motivo, a lista e o campo novo ficam parados.
    const exigir = page.getByRole("switch", { name: /Exigir motivo ao marcar como perdido/ });
    const novo = page.getByRole("textbox", { name: "Novo motivo" });
    const adicionar = page.getByRole("button", { name: "Adicionar" });
    await expect(exigir).not.toBeChecked();
    await expect(novo).toBeDisabled();
    await expect(adicionar).toBeDisabled();
    await exigir.click();
    await expect(exigir).toBeChecked();
    await expect(novo).toBeEnabled();
    await novo.fill("Projeto adiado");
    await adicionar.click();
    const nomes = page.getByRole("list", { name: /^Motivos de perda, na ordem/ }).getByRole("textbox", { name: /^Nome do motivo/ });
    await expect(nomes).toHaveCount(2);
    await expect(nomes.last()).toHaveValue("Projeto adiado");
    await expect(novo).toHaveValue("");
    await expect(page.getByRole("region", { name: "Alterações não salvas" })).toHaveCount(0);
    // Cada gravação saiu uma vez só, mesmo com o campo perdendo o foco no clique do botão.
    expect(await page.evaluate(() => (window as unknown as { __gravou: string[] }).__gravou)).toEqual([
      'PUT funil {"lossReasonRequired":true}',
      'POST motivo {"label":"Projeto adiado"}',
      'PUT funil {"reasonIds":["m1","novo"]}',
    ]);
  } else {
    await expect(page).toHaveURL(/\/settings\/pipeline/);
    await expect(page.getByText("Negócios duplicados")).toBeVisible();
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Produtos (D4): outras telas no menu do cartão e volta por ‹ Produtos", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "só existe na nova interface");
  await page.goto("/settings/products");
  const cartao = (t: string) => page.locator(".d4-scard-title", { hasText: t });
  await expect(cartao("Produtos")).toBeVisible();
  for (const [item, titulo] of [
    ["Catálogos", "Catálogos"],
    ["Cotas de desconto", "Categorias de desconto"],
    ["Mensagens", "Mensagens de produto"],
  ]) {
    await page.locator(".d4-scard-acts [aria-haspopup]").click();
    await page.getByRole("menuitem", { name: new RegExp(`^${item}`) }).click();
    await expect(cartao(titulo)).toBeVisible();
    await page.getByRole("button", { name: "Produtos", exact: true }).click();
    await expect(cartao("Produtos")).toBeVisible();
  }
  // Pelo endereço próprio, Catálogos e Cotas são subtelas: o menu marca Produtos.
  for (const [url, titulo] of [
    ["/settings/catalogs", "Catálogos"],
    ["/settings/cotas", "Categorias de desconto"],
  ]) {
    await page.goto(url);
    await expect(cartao(titulo)).toBeVisible();
    await expect(page.locator('.d4-setnav [aria-current="page"]')).toHaveText("Produtos");
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Templates do WhatsApp (D4): a cópia mantém ordem dos botões, arquivo e código", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Janela da nova interface.");
  const base = { status: "APPROVED", category: "MARKETING", language: "en_US", parameter_format: "POSITIONAL" };
  const link = { type: "URL", text: "Ver fatura", url: "https://atlas.exemplo.com/fatura" };
  const rapida = { type: "QUICK_REPLY", text: "Já paguei" };
  await templatesDeExemplo(page, [
    {
      ...base, id: "x1", name: "fatura", components: [
        { type: "HEADER", format: "IMAGE", example: { header_handle: ["https://meta.exemplo/antigo"] } },
        { type: "BODY", text: "Olá, {{1}}! Sua fatura chegou.", example: { body_text: [["Helena"]] } },
        { type: "FOOTER", text: "Atlas" },
        { type: "BUTTONS", buttons: [link, rapida] },
      ],
    },
    {
      ...base, id: "x2", name: "codigo", category: "AUTHENTICATION", components: [
        { type: "BODY", text: "{{1}} é o seu código.", add_security_recommendation: false, example: { body_text: [["123456"]] } },
        { type: "FOOTER", code_expiration_minutes: 5 },
        { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: "Copiar" }] },
      ],
    },
    { ...base, id: "x3", name: "misturado", components: [{ type: "BODY", text: "Oi, tudo bem?" }, { type: "BUTTONS", buttons: [rapida, link, { ...rapida, text: "Depois" }] }] },
  ]);
  await page.goto("/settings/whatsapp-templates");
  const criar = page.getByRole("dialog", { name: "Criar template" });
  const enviados = () => page.evaluate(() => (window as unknown as { __enviados: Record<string, unknown>[] }).__enviados);
  const duplicar = async (nome: string) => {
    await page.getByRole("button", { name: `Mais ações de ${nome}` }).click();
    await page.getByRole("menuitem", { name: /^Duplicar/ }).click();
    await expect(criar).toBeVisible();
  };
  const enviar = async () => {
    await criar.getByRole("button", { name: "Enviar para análise" }).click();
    await expect(criar).toHaveCount(0);
  };

  // Links antes das respostas rápidas, na janela e no envio; o arquivo é pedido de novo.
  await duplicar("fatura");
  await expect(criar.getByLabel("Texto do botão 1")).toHaveValue("Ver fatura");
  await expect(criar.getByLabel("Texto do botão 2")).toHaveValue("Já paguei");
  await expect(criar.getByText("envie de novo o arquivo de exemplo")).toBeVisible();
  await criar.getByLabel("Arquivo de exemplo").fill("https://atlas.exemplo.com/novo.png");
  await enviar();
  // Autenticação: aviso desligado e prazo do original.
  await duplicar("codigo");
  await enviar();
  // Ordem que o formulário não repete: JSON com o conteúdo inteiro.
  await duplicar("misturado");
  await expect(criar.getByLabel("Conteúdo do template em JSON")).toBeVisible();
  await enviar();

  const [fatura, codigo, misturado] = await enviados();
  expect(fatura).toMatchObject({
    name: "fatura_v2", language: "en_US", category: "MARKETING", parameterFormat: "POSITIONAL",
    headerFormat: "IMAGE", headerMediaUrl: "https://atlas.exemplo.com/novo.png",
    body: "Olá, {{1}}! Sua fatura chegou.", bodyExamples: { "1": "Helena" }, footer: "Atlas",
  });
  expect(fatura.buttons).toEqual([link, rapida]);
  expect(codigo).toMatchObject({
    name: "codigo_v2", language: "en_US", category: "AUTHENTICATION", body: "{{1}} é o seu código.",
    addSecurityRecommendation: false, codeExpirationMinutes: 5, otpType: "COPY_CODE", otpButtonText: "Copiar",
  });
  expect(misturado).toMatchObject({
    raw: true,
    payload: { name: "misturado_v2", components: [{ type: "BODY" }, { type: "BUTTONS", buttons: [rapida, link, { ...rapida, text: "Depois" }] }] },
  });
  expect(pageErrors).toEqual([]);
});

test("E-mail: janela Regras e ausência", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "janela da nova interface");
  await page.goto("/email");
  const menu = page.getByRole("button", { name: "Mais ações de e-mail" });
  await expect(page.getByText("Proposta do plano anual").first()).toBeVisible();
  await menu.click();
  await page.getByRole("menuitem", { name: "Regras" }).click();
  const janela = page.getByRole("dialog", { name: "Regras e ausência" });
  await janela.getByRole("button", { name: "Encaminhar", exact: true }).click();
  await janela.getByRole("button", { name: "Adicionar regra" }).click();
  await expect(janela.getByText("Informe o e-mail para encaminhar.")).toBeVisible();
  await janela.getByRole("button", { name: "Fora do escritório" }).click();
  await expect(janela.getByLabel("Mensagem")).toBeVisible();
  await expect(janela.getByRole("button", { name: "Salvar ausência" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(janela).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("Configurações: Tabulações e Contas de e-mail e suas janelas", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "telas da nova interface");
  test.setTimeout(120_000);
  await page.goto("/settings/tabulations");
  await expect(page.getByRole("heading", { name: "Tabulações", level: 2 })).toBeVisible();
  await page.getByRole("button", { name: "Nova tabulação" }).first().click();
  const nova = page.getByRole("dialog", { name: "Nova tabulação" });
  await nova.getByRole("button", { name: "Adicionar subnível" }).click();
  await expect(nova.getByLabel("Nome do subnível 1, nível 2")).toBeVisible();
  await expect(nova.getByRole("button", { name: "Criar tabulação" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Descartar" }).click();
  await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Dashboard de tabulações" })).toBeVisible();

  await page.goto("/settings/email-accounts");
  await expect(page.getByText("vendas@example.com").first()).toBeVisible();
  await page.getByRole("button", { name: "Editar vendas@example.com" }).click();
  const editar = page.getByRole("dialog", { name: "Editar conta de e-mail" });
  await expect(editar.getByLabel("Servidor IMAP")).toHaveValue("imap.example.com");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Mais ações de vendas@example.com" }).click();
  await page.getByRole("menuitem", { name: "Desconectar" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("A caixa original no servidor não é afetada.");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

/** Um flow de duas telas para o editor; guarda o que a tela envia em `__flow`. Só no teste. */
async function flowDeExemplo(page: Page) {
  await page.addInitScript(() => {
    const campo = (id: string, label: string, fieldType: string, extra: Record<string, unknown> = {}) => ({
      id, fieldKey: id, label, fieldType, options: [], required: false, sortOrder: 0, mapping: null, ...extra,
    });
    let flow: Record<string, unknown> = {
      id: "flow-e2e", name: "Pré-matrícula", status: "DRAFT", flowCategory: "LEAD_GENERATION", metaFlowId: null,
      screens: [
        { id: "t1", title: "Seus dados", sortOrder: 0, fields: [
          campo("nome", "Nome completo", "TEXT", { required: true, mapping: { targetKind: "DEAL_NATIVE", nativeKey: "title", customFieldId: null } }),
          campo("turno", "Turno", "RADIO", { sortOrder: 1, options: ["Manhã", "Noite"] }),
        ] },
        { id: "t2", title: "Contato", sortOrder: 1, fields: [campo("email", "E-mail", "EMAIL")] },
      ],
    };
    const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
    const w = window as unknown as { __previewFetchInstalled?: boolean; fetch: typeof fetch; __flow?: { pedido: string; corpo: unknown }[] };
    w.__flow = [];
    // Entra no mesmo instante em que os dados de exemplo da prévia são ligados, antes da 1ª busca.
    const ligar = () => {
      const top = w.fetch;
      w.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        const u = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        const m = init?.method ?? "GET";
        if (u.includes("/lead-mapping-fields"))
          return Promise.resolve(json({ nativeFields: [{ key: "title", label: "Título do negócio" }], customFields: [{ id: "cf-turno", name: "turno", label: "Turno preferido", type: "SELECT" }] }));
        if (!u.includes("/api/whatsapp-flow-definitions/flow-e2e")) return top(input, init);
        if (m !== "GET") w.__flow?.push({ pedido: `${m} ${u.split("/flow-e2e")[1]}`, corpo: init?.body ? JSON.parse(String(init.body)) : null });
        if (u.endsWith("/publish")) {
          flow = { ...flow, status: "PUBLISHED", metaFlowId: "1033802062390246" };
          return Promise.resolve(json({ metaFlowId: "1033802062390246", validationErrors: [] }));
        }
        if (m === "PUT") {
          const b = JSON.parse(String(init?.body)) as { name: string; flowCategory: string; screens: { fields: object[] }[] };
          flow = { ...flow, ...b, screens: b.screens.map((s, i) => ({ ...s, id: `n${i}`, fields: s.fields.map((f, j) => ({ ...f, id: `n${i}-${j}` })) })) };
        }
        return Promise.resolve(json(flow));
      };
    };
    let ligado: boolean | undefined;
    Object.defineProperty(window, "__previewFetchInstalled", {
      configurable: true,
      get: () => ligado,
      set: (v: boolean) => {
        ligado = v;
        ligar();
      },
    });
  });
}

test("Configurações › Editor de Flow: abre sem mudar nada, salva pela barra e confirma antes de publicar", async ({ page, ui, pageErrors }) => {
  await flowDeExemplo(page);
  await page.goto("/settings/message-models/flows/flow-e2e");
  const enviados = () => page.evaluate(() => (window as unknown as { __flow: { pedido: string; corpo: Record<string, unknown> }[] }).__flow);
  if (ui !== "d4") {
    // Clássica: três colunas e botões fixos, sem a barra nem a confirmação da D4.
    await expect(page.getByRole("button", { name: "Guardar rascunho" })).toBeVisible();
    await expect(page.getByText("Mapeamento (CRM)")).toBeVisible();
    await expect(page.locator(".d4-fe")).toHaveCount(0);
    await expectUi(page, ui);
    expect(pageErrors).toEqual([]);
    return;
  }
  const telas = page.getByRole("tablist", { name: "Telas do flow" });
  await expect(telas.getByRole("tab")).toHaveCount(2);
  // Subtela de Templates do WhatsApp: só esse item fica marcado no menu.
  const marcado = page.getByRole("navigation", { name: "Seções de configurações" }).locator('[aria-current="page"]');
  await expect(marcado).toHaveText(["Templates do WhatsApp"]);
  await expect(page.getByRole("link", { name: "Flows", exact: true })).toHaveAttribute("href", "/settings/whatsapp-templates?tab=flows");
  const barra = page.getByRole("region", { name: "Alterações não salvas" });
  await expect(barra).toHaveCount(0);
  expect(await enviados()).toEqual([]);
  // "Gravar em" fica dentro da pergunta; a barra aparece com a mudança.
  await page.getByRole("button", { name: /^Turno Seleção única/ }).click();
  await page.getByRole("combobox", { name: "Gravar em (resposta de Turno)" }).click();
  await page.getByRole("option", { name: "Turno preferido" }).click();
  await expect(barra).toBeVisible();
  // Categoria em português, com o código de hoje no envio.
  await page.getByRole("button", { name: /^Mais opções/ }).click();
  await page.getByRole("combobox", { name: "Categoria" }).click();
  await page.getByRole("option", { name: "Agendamento" }).click();
  await barra.getByRole("button", { name: "Salvar" }).click();
  await expect(barra).toHaveCount(0);
  const salvo = await enviados();
  expect(salvo).toHaveLength(1);
  expect(salvo[0].corpo).toMatchObject({
    name: "Pré-matrícula",
    flowCategory: "APPOINTMENT_BOOKING",
    screens: [
      { title: "Seus dados", fields: [{ fieldKey: "nome" }, { fieldKey: "turno", options: ["Manhã", "Noite"], mapping: { targetKind: "CUSTOM_FIELD", customFieldId: "cf-turno" } }] },
      { title: "Contato", fields: [{ fieldKey: "email", fieldType: "EMAIL" }] },
    ],
  });
  // Publicar: confirmação com foco em Cancelar; só depois salva e publica.
  await page.getByRole("button", { name: "Publicar na Meta" }).click();
  const janela = page.getByRole("alertdialog", { name: "Publicar “Pré-matrícula” na Meta?" });
  await expect(janela.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(janela).toHaveCount(0);
  expect(await enviados()).toHaveLength(1);
  await page.getByRole("button", { name: "Publicar na Meta" }).click();
  await janela.getByRole("button", { name: "Publicar na Meta" }).click();
  await expect(janela).toHaveCount(0);
  const depois = await enviados();
  expect(depois.map((x) => x.pedido)).toEqual(["PUT ", "PUT ", "POST /publish"]);
  expect(depois[1].corpo).toEqual(salvo[0].corpo);
  // Publicado: as perguntas ficam só para leitura.
  await expect(page.getByRole("button", { name: "Atualizar perguntas da Meta" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Adicionar pergunta" })).toHaveCount(0);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

/* Configurações de plataforma na nova interface: cada tela abre a janela principal e fecha.
   Os dados vêm do próprio teste (a prévia não simula estas rotas). */
const plataforma: {
  nome: string;
  url: string;
  mocks: Record<string, unknown>;
  cartao: string;
  abrir: (page: Page) => Promise<void>;
  janela: string;
}[] = [
  {
    nome: "Unidades",
    url: "/settings/unidades",
    mocks: {
      "/api/org-units": { orgUnits: [{ id: "u1", name: "Matriz", legalName: null, taxId: null, address: null, active: true }] },
    },
    cartao: "Unidades",
    abrir: async (page) => {
      // Sem item de menu: o cabeçalho ainda diz onde a tela fica.
      await expect(page.locator(".d4-set-ph").first()).toContainText("Organização › Unidades");
      await page.locator(".d4-scard-acts").getByRole("button", { name: "Nova unidade" }).click();
    },
    janela: "Nova unidade",
  },
  {
    nome: "Assistentes de IA (MCP)",
    url: "/settings/mcp",
    mocks: {
      "/api/settings/mcp": {
        config: { enabled: true, allowedScopes: ["leads:read"], allowAllUsers: false, exposeContactPii: false, customFieldIds: [] },
        customFields: [],
        canManage: true,
        canConnect: true,
        cannotConnectReason: null,
        connectionUrl: null,
        scopes: [{ id: "leads:read", label: "Leads", description: "Negócios e suas etapas" }],
        status: null,
      },
      "/api/settings/mcp/connections": {
        items: [
          {
            id: "c1", clientName: "Claude", redirectHost: "claude.ai", scopes: ["leads:read"], consentedScopes: ["leads:read"],
            createdAt: "2026-01-10T12:00:00.000Z", lastUsedAt: null, lastError: null, lastErrorAt: null, revokedAt: null,
            user: { id: "1", name: "Ana", email: "ana@exemplo.test" }, isMine: true,
          },
        ],
      },
      "/api/settings/mcp/audit": { items: [], nextCursor: null },
    },
    cartao: "Conexões autorizadas",
    abrir: async (page) => {
      // Sem endereço configurado, a nova interface não mostra nome de variável.
      await expect(page.getByText("O endereço de conexão ainda não foi configurado.")).toBeVisible();
      await expect(page.locator("body")).not.toContainText("MCP_PUBLIC_URL");
      await page.getByRole("button", { name: "Permissões de Claude" }).click();
    },
    janela: "Permissões da conexão",
  },
  {
    nome: "Envios proativos",
    url: "/settings/proactive-sends",
    mocks: {
      "/api/settings/proactive-sends": { stopped: false, readable: true, updatedAt: null, holdMaxHours: 24 },
    },
    cartao: "Envios proativos",
    abrir: async (page) => {
      await page.getByRole("switch", { name: /Parar envios proativos/ }).click();
    },
    janela: "Parar envios proativos?",
  },
];

for (const tela of plataforma) {
  test(`Configurações › ${tela.nome}: abre na nova interface, abre a janela e fecha`, async ({ page, ui, pageErrors }) => {
    test.skip(ui !== "d4", "Só a nova interface");
    // O preview responde dentro do próprio `fetch` da página (a rede não é chamada),
    // então os dados do teste entram num invólucro do `fetch`, por cima do dele.
    await page.addInitScript((mocks: Record<string, unknown>) => {
      type F = typeof window.fetch;
      const wrap = (orig: F): F =>
        async function (input, init) {
          const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.origin);
          const body = (init?.method ?? "GET").toUpperCase() === "GET" ? mocks[url.pathname] : undefined;
          if (body !== undefined) return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
          return orig.call(window, input, init);
        };
      let atual = wrap(window.fetch.bind(window));
      Object.defineProperty(window, "fetch", { configurable: true, get: () => atual, set: (v: F) => { atual = wrap(v); } });
    }, tela.mocks);
    await page.goto(tela.url);
    await expect(page.locator(".d4-scard-title", { hasText: tela.cartao }).first()).toBeVisible();
    await tela.abrir(page);
    const janela = page.getByRole("dialog").or(page.getByRole("alertdialog")).filter({ hasText: tela.janela });
    await expect(janela).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(janela).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
}

test("Configurações: /settings/ai leva a Agentes de IA e o menu não tem Configuração de IA", async ({ page, pageErrors }) => {
  await page.goto("/settings/ai");
  await expect(page).toHaveURL(/\/ai-agents-v2/);
  await page.goto("/settings/profile");
  await expect(page.getByRole("link", { name: /Perfil/i }).first()).toBeVisible();
  await expect(page.locator('a[href="/settings/ai"]')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("Configurações › Permissões: tabela por módulo, descartar e janela Novo papel", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/permissions?role=role-supervisor");
  if (ui === "d4") {
    // Protótipo d4-s1.js: tabela Módulo × Ver/Criar/Editar/Excluir/Exportar/Alcance.
    await expect(page.getByRole("heading", { name: "Supervisor SP" })).toBeVisible();
    const excluir = page.getByRole("checkbox", { name: "Excluir em Contatos" });
    await expect(excluir).not.toBeChecked();
    await excluir.check();
    // Marcar uma célula não mexe nas outras ações.
    await expect(page.getByRole("checkbox", { name: "Exportar em Contatos" })).not.toBeChecked();
    const ver = page.getByRole("checkbox", { name: "Ver em Contatos" });
    await expect(ver).toBeChecked();
    // Protótipo: desmarcar Ver limpa a linha; marcar uma ação liga Ver de novo.
    await ver.uncheck();
    await expect(excluir).not.toBeChecked();
    await excluir.check();
    await expect(ver).toBeChecked();
    const barra = page.getByRole("region", { name: "Alterações não salvas" });
    await barra.getByRole("button", { name: "Descartar" }).click();
    await expect(barra).toHaveCount(0);
    await expect(excluir).not.toBeChecked();
    // Novo papel sem nome: o erro aparece na janela e nada é enviado; Esc fecha.
    await page.getByRole("button", { name: "Novo papel" }).click();
    const janela = page.getByRole("dialog", { name: "Novo papel" });
    await janela.getByRole("button", { name: "Criar papel" }).click();
    await expect(janela.getByText("Dê um nome ao papel.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } else {
    // Clássica: o editor de papel de sempre, sem a tabela da D4.
    await expect(page.getByRole("heading", { name: "Supervisor SP" })).toBeVisible();
    await expect(page.locator(".d4-pm")).toHaveCount(0);
  }
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Configurações: App Mobile abre com o cartão principal", async ({ page, ui, pageErrors }) => {
  await page.goto("/settings/mobile-layout");
  await expect(page.getByText("Algo deu errado")).toHaveCount(0);
  if (ui === "d4") await expect(page.locator(".d4-scard").getByRole("heading", { name: /^Barra inferior do app$/ }).first()).toBeVisible();
  else await expect(page.locator(".d4-scard")).toHaveCount(0);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});
