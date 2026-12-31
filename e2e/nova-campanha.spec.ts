import { expect, expectUi, test } from "./fixtures";
import type { Page } from "@playwright/test";

/**
 * Nova campanha (`/campaigns/new`), com os dados fictícios do modo preview.
 * Clássica: diálogo de 3 passos. D4: página de 4 etapas (Público, Mensagem,
 * Agendamento, Revisão). Nos dois, criar grava só um RASCUNHO: nenhum pedido
 * para `/launch` pode sair.
 */

type Pedido = { metodo: string; caminho: string; corpo: unknown };

/** Anota os pedidos (a prévia responde dentro da página, então `page.route` não os vê). */
async function anotarPedidos(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __pedidos: { metodo: string; caminho: string; corpo: string | null }[] };
    w.__pedidos = [];
    const nativo = window.fetch.bind(window);
    let atual: typeof fetch | null = null;
    Object.defineProperty(window, "fetch", {
      configurable: true,
      get: () => atual ?? nativo,
      set: (fn: typeof fetch) => {
        atual = (input, init) => {
          const url = input instanceof Request ? input.url : String(input);
          w.__pedidos.push({
            metodo: (init?.method ?? "GET").toUpperCase(),
            caminho: new URL(url, location.origin).pathname,
            corpo: typeof init?.body === "string" ? init.body : null,
          });
          return fn(input, init);
        };
      },
    });
  });
}

async function pedidos(page: Page): Promise<Pedido[]> {
  const brutos = await page.evaluate(
    () => (window as unknown as { __pedidos: { metodo: string; caminho: string; corpo: string | null }[] }).__pedidos,
  );
  return brutos.map((p) => ({ metodo: p.metodo, caminho: p.caminho, corpo: p.corpo ? JSON.parse(p.corpo) : null }));
}

/** Escolhe um cartão de opção (rádio) clicando no cartão visível, não no input escondido. */
async function escolher(page: Page, texto: string | RegExp) {
  await page.locator("label").filter({ hasText: texto }).first().click();
}

test("Nova campanha (clássica): o diálogo de 3 passos abre e cria o rascunho", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "classic", "Fluxo do diálogo da interface atual.");
  await anotarPedidos(page);
  await page.goto("/campaigns/new");
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByText("Nova campanha").first()).toBeVisible();
  await expect(dialogo.getByText(/Passo 1 de 3/)).toBeVisible();
  await expect(page.locator(".d4-cn-page")).toHaveCount(0);

  await dialogo.getByPlaceholder("Ex.: Black Friday 2026").fill("Campanha de teste");
  await dialogo.getByRole("button", { name: /^Texto livre/ }).click();
  await dialogo.getByRole("button", { name: /Último canal conversado/ }).click();
  await dialogo.getByRole("button", { name: "Continuar" }).click();

  await expect(dialogo.getByText(/Passo 2 de 3/)).toBeVisible();
  await expect(dialogo.getByText(/contatos? na audiência/)).toBeVisible();
  await dialogo.getByRole("button", { name: "Continuar" }).click();

  await expect(dialogo.getByText(/Passo 3 de 3/)).toBeVisible();
  await dialogo.getByPlaceholder("Digite a mensagem que será enviada...").fill("Olá! Teste de campanha.");
  await dialogo.getByRole("button", { name: "Criar campanha" }).click();
  await page.waitForURL(/\/campaigns\/\d+$/);

  const criacoes = (await pedidos(page)).filter((p) => p.metodo === "POST" && p.caminho === "/api/campaigns");
  expect(criacoes).toHaveLength(1);
  expect(criacoes[0].corpo).toMatchObject({
    name: "Campanha de teste",
    type: "TEXT",
    useLastConversationChannel: true,
    textContent: "Olá! Teste de campanha.",
  });
  expect((await pedidos(page)).filter((p) => p.caminho.endsWith("/launch"))).toEqual([]);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Nova campanha (D4): as 4 etapas com template com variável criam só o rascunho", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Página de 4 etapas da nova interface.");
  await anotarPedidos(page);
  await page.goto("/campaigns/new");
  await expect(page.getByRole("heading", { name: "Nova campanha", level: 1 })).toBeVisible();
  await expect(page.getByText(/Etapa 1 de 4/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Quem vai receber", level: 2 })).toBeVisible();

  // Etapa 1: sem nome, o erro aparece junto do campo e a etapa não muda.
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Informe o nome da campanha para continuar.")).toBeVisible();
  await expect(page.getByText(/Etapa 1 de 4/)).toBeVisible();
  await page.getByLabel("Nome", { exact: false }).first().fill("Campanha de teste");
  // Como no protótipo, a etapa abre em "Segmento salvo"; o teste segue por condições.
  await expect(page.getByRole("button", { name: "Segmento salvo" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Condições" }).click();
  await expect(page.getByRole("status").filter({ hasText: /contatos? na audiência/ })).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();

  // Etapa 2: canal Meta conectado e template com `{{1}}` mapeado por padrão.
  await expect(page.getByRole("heading", { name: "O que será enviado", level: 2 })).toBeVisible();
  await expect(page.getByText(/Etapa 2 de 4/)).toBeVisible();
  await escolher(page, "WhatsApp Vendas");
  await escolher(page, /boas_vindas[\s\S]*Português \(Brasil\)/);
  await expect(page.getByRole("region", { name: "Prévia da mensagem" }).first().locator(".d4-var")).toHaveText("Primeiro nome do contato");
  await page.getByRole("button", { name: "Continuar" }).click();

  // Etapa 3: agendar sem data é erro; "Ao lançar" libera.
  await expect(page.getByRole("heading", { name: "Quando enviar", level: 2 })).toBeVisible();
  await escolher(page, /^Agendar/);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Escolha o dia e a hora do envio.")).toBeVisible();
  await expect(page.getByText(/Etapa 3 de 4/)).toBeVisible();
  await escolher(page, /Ao lançar a campanha/);
  await page.getByRole("button", { name: "Continuar" }).click();

  // Etapa 4: revisão deixa claro que é rascunho; criar vai para a campanha.
  await expect(page.getByRole("heading", { name: "Revise antes de criar", level: 2 })).toBeVisible();
  // A prévia tem um canal WhatsApp desconectado ("WhatsApp Antigo"): a revisão mostra o
  // aviso com Reconectar. O canal escolhido está conectado, então a nota segue a de rascunho.
  // Que criar não envia segue conferido abaixo pela rede (sem `/launch`).
  await expect(page.getByRole("alert").filter({ hasText: "WhatsApp desconectado" })).toBeVisible();
  await expect(page.getByText(/criada como rascunho/)).toBeVisible();
  await expect(page.getByText("Reconecte o WhatsApp para continuar.")).toHaveCount(0);
  await page.getByRole("button", { name: "Criar campanha" }).click();
  await page.waitForURL(/\/campaigns\/\d+$/);

  const todos = await pedidos(page);
  const criacoes = todos.filter((p) => p.metodo === "POST" && p.caminho === "/api/campaigns");
  expect(criacoes).toHaveLength(1);
  const corpo = criacoes[0].corpo as Record<string, unknown>;
  expect(corpo).toMatchObject({
    name: "Campanha de teste",
    type: "TEMPLATE",
    useLastConversationChannel: false,
    channelId: "ch-1",
    templateName: "boas_vindas",
    templateLanguage: "pt_BR",
    sendRate: 80,
    filters: { hasPhone: true },
  });
  expect(corpo.scheduledAt ?? null).toBeNull();
  expect(JSON.stringify(corpo.templateComponents)).toContain("{{contact.name|first_name}}");
  // Criar não lança: nada de `/launch` (nem `/schedule`).
  expect(todos.filter((p) => /\/(launch|schedule)$/.test(p.caminho))).toEqual([]);
  await expectUi(page, ui);
  expect(pageErrors).toEqual([]);
});

test("Nova campanha (D4): no celular de 412px não há rolagem horizontal", async ({ page, ui, pageErrors }) => {
  test.skip(ui !== "d4", "Página de 4 etapas da nova interface.");
  await page.setViewportSize({ width: 412, height: 900 });
  await page.goto("/campaigns/new");
  await expect(page.getByRole("heading", { name: "Nova campanha", level: 1 })).toBeVisible();
  const semRolagem = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(await semRolagem()).toBe(true);

  await page.getByLabel("Nome", { exact: false }).first().fill("Campanha de teste");
  await page.getByRole("button", { name: "Condições" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "O que será enviado", level: 2 })).toBeVisible();
  await escolher(page, "WhatsApp Vendas");
  await escolher(page, /boas_vindas[\s\S]*Português \(Brasil\)/);
  await expect(page.getByRole("region", { name: "Prévia da mensagem" }).first()).toBeVisible();
  expect(await semRolagem()).toBe(true);
  expect(pageErrors).toEqual([]);
});
