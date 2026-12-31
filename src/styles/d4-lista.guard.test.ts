/**
 * Trava das listas e tabelas da nova interface (D4). A lista é UMA peça só:
 * `d4-lista.css` (`d4-stbl` em tabela, `d4-stbl-g` em grade, `d4-stbl-fl` em
 * eventos). Falha quando surge:
 *   1. <table> sem a classe `d4-stbl`;
 *   2. lista com o cabeçalho de colunas antigo fora de DataView/`d4-stbl`;
 *   3. CSS de tela que redesenha linha, célula ou cabeçalho de tabela;
 *   4. CSS de tela com grade de 4 ou mais colunas (linha de lista feita à mão).
 * Exceção só com motivo, uma linha cada. Exceção que deixou de existir também falha.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "..");

const TABELAS: Record<string, string> = {
  "app/(app)/activities/tasks-d4.tsx": "calendário do mês, não é lista",
  "components/crm/d4/d4-period-calendar.tsx": "calendário de escolher período, não é lista",
  "app/(app)/settings/notifications/notifications-d4.tsx": "matriz de avisos (linha × canal) com chaves em cada cruzamento",
  "features/permissions/d4/role-table-d4.tsx": "matriz de permissões (ação × alcance) com escolhas em cada cruzamento",
  "features/settings/inbox-alerts-settings.tsx": "matriz de avisos da Inbox (conversa × canal) com chaves em cada cruzamento",
  "features/inbox-v2/extras/active-bots-button.tsx": "histórico curto dentro do balão de robôs ativos, sem colunas nomeadas",
  "components/ui/table.tsx": "peça da interface clássica; a nova não a usa",
  "components/crm/automations-table.tsx": "sem uso em nenhuma tela",
  "components/analytics/sources-chart.tsx": "só na clássica; a nova usa analytics-widgets-d4",
  "components/analytics/team-table.tsx": "só na clássica; a nova usa analytics-widgets-d4",
  "features/legacy-v1/reports.tsx": "só na clássica; a nova sai antes por reports-d4",
  "features/legacy-v1/developers.tsx": "tabela de parâmetros só da clássica; a nova usa developers-d4",
  "features/pipeline-v2/import-export.tsx": "só na clássica; a nova sai antes com a janela própria",
  "features/products-v2/inventory-panel.tsx": "só na clássica; a nova sai antes com a seção própria",
  "features/products-v2/offers-section.tsx": "só na clássica; a nova sai antes com a seção própria",
  "app/(app)/demands/client-page.tsx": "só na clássica; a nova usa demands-d4",
  "app/(app)/settings/tabulations/tabulations-dashboard.tsx": "só na clássica; a nova usa os cartões do Dashboard D4",
  "app/(app)/ai-agents-v2/[id]/compare-human.tsx": "só na clássica; a nova usa compare-d4",
  "app/(app)/ai-agents-v2/[id]/reply-quality.tsx": "só na clássica; a nova usa report-d4",
};
const CABECALHOS: Record<string, string> = {
  "app/(app)/settings/email-accounts/client-page.tsx": "só na clássica; a nova usa EmailAccountsD4",
  "app/(app)/settings/mcp/mcp-settings.tsx": "só na clássica; a nova usa McpAdminD4",
  "app/(app)/settings/tags/client-page.tsx": "só na clássica; a nova usa TagsListD4",
  "features/catalogs-v2/catalogs-page.tsx": "só na clássica; a nova usa CatalogsListD4",
  "features/products-v2/products-page.tsx": "só na clássica; a nova usa ProductsListD4",
  "features/legacy-v1/settings/channels.tsx": "só na clássica; a nova usa ChannelsCardsD4",
  "features/legacy-v1/settings/whatsapp-templates.tsx": "só na clássica; a nova usa WaTemplatesListD4",
  "features/distribution/leads-department-rules-section.tsx": "só na clássica; a nova usa as abas de widgets/distribution/d4",
  "features/distribution/settings-panel.tsx": "só na clássica; a nova usa DistributionWidgetConfigD4",
  "features/sidebar/sidebar-customization.tsx": "só na clássica; a nova sai antes com a lista de arrastar",
  "components/crm/automations-list-skeleton.tsx": "esqueleto de carregamento da clássica",
  "components/crm/dashboard/painel-deals.tsx": "só na clássica; a nova usa D4DashTable",
  "components/crm/dashboard/painel-service.tsx": "só na clássica; a nova usa D4DashTable",
  "components/crm/sortable-header.tsx": "é onde o cabeçalho e a linha da clássica são definidos",
  "components/pipeline/pipeline-list-view.tsx": "sem uso em nenhuma tela",
};
const CSS_CELULAS: Record<string, string> = {
  ".d4-cal-m ": "calendário do mês",
  ".d4-cj-mx ": "matriz de avisos",
  ".d4-pm-mx ": "matriz de permissões",
  '"ia-tbl"': "matriz de avisos da Inbox: só o cabeçalho",
  ".d4-cj-invite": "convite pendente: fundo de aviso na linha",
  ".d4-rp-total": "linha de total no pé da tabela",
  ".d4-ag-actmore": "continuação da linha de cima: sem divisória entre as duas",
};
const CSS_GRADES: Record<string, string> = {
  ".d4-ag-doc": "documento enviado ao agente: cartão com ações, não é tabela",
  ".d4-ag-slot": "faixa de horário (de, até): campos de formulário",
  ".d4-cl-row": "dentro da lista de eventos canônica (d4-stbl-fr): só as colunas",
  ".d4-dist-ld": "ranking curto com barra na visão geral",
  ".d4-dist-rank": "ranking curto com barra",
  ".d4-rp-rank": "ranking com barra de proporção",
  ".d4-j2-sitem": "itens de arrastar em Configurações: campos editáveis na linha",
  ".d4-j2-stage": "etapas do funil de arrastar: campos editáveis na linha",
  ".d4-k1-sg-cond": "condição de segmento: campos de formulário",
};

function arquivos(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      // fora da nova interface: administração da plataforma e vitrine de peças
      if (!/^(\(admin\)|__tests__|showcase)$/.test(e.name)) arquivos(full, out);
    } else if (/\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name)) out.push(full);
  }
  return out;
}
const TELAS = ["app", "features", "components"].flatMap((d) => arquivos(path.join(SRC, d)));
const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/");
const CANONICA = /(?<![\w-])d4-stbl(?![\w-])/;

/** <table> cujo className não tem a peça canônica. */
export function tabelasFora(nome: string, texto: string): number {
  if (!texto.includes("<table")) return 0;
  const sf = ts.createSourceFile(nome, texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let n = 0;
  const visita = (no: ts.Node) => {
    if ((ts.isJsxOpeningElement(no) || ts.isJsxSelfClosingElement(no)) && no.tagName.getText() === "table") {
      const classe = no.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === "className");
      if (!classe || !CANONICA.test(classe.getText())) n++;
    }
    ts.forEachChild(no, visita);
  };
  visita(sf);
  return n;
}

/** Usa o cabeçalho de colunas das listas, mas não a peça canônica (direta ou por DataView). */
export function cabecalhoFora(texto: string): boolean {
  if (!/<(ListColumnLabel|SortableHeader)\b|\bLIST_CARD_ROW_CLASS\b/.test(texto)) return false;
  return !/<DataView\b/.test(texto) && !/(?<![\w-])d4-stbl(-g)?(?![\w-])/.test(texto);
}

type Regra = { sel: string; corpo: string };
/** Vírgula dentro de `:is(a, b)` não separa seletores. */
function separa(sel: string): string[] {
  let nivel = 0;
  const out = [""];
  for (const ch of sel) {
    if (ch === "(") nivel++;
    if (ch === ")") nivel--;
    if (ch === "," && nivel === 0) out.push("");
    else out[out.length - 1] += ch;
  }
  return out;
}
function regras(css: string): Regra[] {
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...limpo.matchAll(/([^{};]+)\{([^{}]*)\}/g)].flatMap((m) =>
    separa(m[1]).map((s) => ({ sel: s.trim().replace(/\s+/g, " "), corpo: m[2] })),
  );
}
const ALVO = /(?:^|[\s>+~])(?:td|th|tr|\.d4-stbl(?:-(?:g|h|r|fl|fr|ck|main))?)(?:[.:[][^\s>+~]*)?$/;
const DESENHO = /(?:^|;)\s*(?:height|min-height|padding[\w-]*|font(?:-size)?|background(?:-color)?|border(?!-collapse|-spacing)[\w-]*|box-shadow)\s*:/;

/** CSS que muda altura, margem, letra, fundo, borda ou sombra de linha/célula. */
export function celulasFora(css: string): string[] {
  return regras(css).filter((r) => ALVO.test(r.sel) && DESENHO.test(r.corpo)).map((r) => r.sel);
}

function trilhas(valor: string): number {
  let nivel = 0, total = 0, dentro = false;
  for (const ch of valor.trim()) {
    if (ch === "(") nivel++;
    if (ch === ")") nivel--;
    if (/\s/.test(ch) && nivel === 0) dentro = false;
    else if (!dentro) { total++; dentro = true; }
  }
  return total;
}
/** CSS com grade de 4+ colunas: quase sempre uma linha de lista feita à mão. */
export function gradesFora(css: string): string[] {
  return regras(css)
    .filter((r) => trilhas(r.corpo.match(/grid-template-columns:\s*([^;]*)/)?.[1] ?? "") >= 4)
    .map((r) => r.sel);
}

const CSS_TELAS = readdirSync(HERE).filter((f) => /^d4-.*\.css$/.test(f) && f !== "d4-lista.css");
const porCss = (varre: (css: string) => string[]) =>
  [...new Set(CSS_TELAS.flatMap((f) => varre(readFileSync(path.join(HERE, f), "utf8"))))].sort();

/** Prefixo da exceção = classe/atributo que identifica a peça no seletor. */
function confere(achados: string[], excecoes: Record<string, string>, ajuda: string) {
  const chaves = Object.keys(excecoes);
  const novos = achados.filter((a) => !chaves.some((k) => a.includes(k)));
  expect(novos, `${ajuda}\nSe for mesmo outra coisa, registre a exceção com o motivo em d4-lista.guard.test.ts.`).toEqual([]);
  const mortas = chaves.filter((k) => !achados.some((a) => a.includes(k)));
  expect(mortas, "Exceção que não existe mais: tire da lista.").toEqual([]);
  for (const k of chaves) expect(excecoes[k].length, `motivo de ${k}`).toBeGreaterThan(10);
}

describe("listas e tabelas da D4: uma peça só (d4-lista.css)", () => {
  it("toda <table> usa a classe canônica d4-stbl", () => {
    const fora = TELAS.filter((f) => tabelasFora(f, readFileSync(f, "utf8")) > 0).map(rel);
    confere(fora, TABELAS, "Tabela fora do padrão: use <div className=\"d4-stbl-wrap\"><table className=\"d4-stbl\"> dentro de um d4-scard.");
  });

  it("toda lista com cabeçalho de colunas usa DataView ou a grade canônica", () => {
    const fora = TELAS.filter((f) => cabecalhoFora(readFileSync(f, "utf8"))).map(rel);
    confere(fora, CABECALHOS, "Lista fora do padrão: use DataView/DataRow/DataCell (components/automations/data-view.tsx).");
  });

  it("nenhum CSS de tela redesenha linha, célula ou cabeçalho", () => {
    confere(porCss(celulasFora), CSS_CELULAS, "O desenho da linha mora em d4-lista.css: não mude altura, margem, letra, fundo ou borda na tela.");
  });

  it("nenhum CSS de tela monta linha de lista em grade própria", () => {
    confere(porCss(gradesFora), CSS_GRADES, "Linha em grade própria: use d4-stbl (tabela) ou d4-stbl-g (grade).");
  });

  // A posição na tela é medida em e2e/nova-interface.spec.ts; aqui a regra que a garante não pode sair.
  it("celular: ⋯ no canto de cima e \"+\" sem tags fora do fluxo", () => {
    const css = (f: string) => readFileSync(path.join(HERE, f), "utf8");
    const menu = css("d4-lista.css").split("\n").find((l) => l.includes('.d4-stbl-r > .d4-stbl-act:not(:has(.d4-btn:not([data-variant="icon"])))') && l.includes("position:"));
    expect(menu).toMatch(/position: absolute; top: \d+px; right:/);
    const mais = css("d4-pieces.css").split("\n").find((l) => l.includes('[data-d4-col="tags"]:not(:has(.d4-tag)) {'));
    expect(mais).toMatch(/position: absolute;/);
  });

  it("celular: Logs mostra todos os campos, dois por linha", () => {
    const linha = readFileSync(path.join(HERE, "d4-lista.css"), "utf8").split("\n").find((l) => l.includes(".d4-stbl-pair .d4-stbl-r"));
    expect(linha).toMatch(/flex: 0 0 calc\(50% - 6px\)/);
    for (const f of ["features/softphone/components/call-history-list.tsx", "features/system-usage/system-usage-tab.tsx"])
      expect(readFileSync(path.join(SRC, f), "utf8")).toContain("d4-stbl-pair");
  });

  it("a trava pega os desvios que ela promete pegar", () => {
    expect(tabelasFora("x.tsx", 'const a = <table className="w-full"><tbody /></table>;')).toBe(1);
    expect(tabelasFora("x.tsx", 'const a = <table className="d4-stbl-x"><tbody /></table>;')).toBe(1);
    expect(tabelasFora("x.tsx", 'const a = <table className={cn("d4-stbl", b)}><tbody /></table>;')).toBe(0);
    expect(cabecalhoFora("<div><ListColumnLabel>Nome</ListColumnLabel></div>")).toBe(true);
    expect(cabecalhoFora("<DataView header={<ListColumnLabel>Nome</ListColumnLabel>} />")).toBe(false);
    expect(celulasFora(".ui-d4 .d4-novo .d4-stbl td { padding: 4px; }")).toHaveLength(1);
    expect(celulasFora(".ui-d4 .d4-novo > .d4-stbl-r { border-radius: 16px; }")).toHaveLength(1);
    expect(celulasFora(".ui-d4 .d4-novo .d4-stbl td { white-space: nowrap; }")).toHaveLength(0);
    expect(gradesFora(".ui-d4 .d4-novo-row { display: grid; grid-template-columns: 40px minmax(0, 1fr) 90px auto; }")).toHaveLength(1);
    expect(gradesFora(".ui-d4 .d4-novo { grid-template-columns: repeat(4, minmax(0, 1fr)); }")).toHaveLength(0);
  });
});
