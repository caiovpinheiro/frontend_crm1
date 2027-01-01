/**
 * Trava dos avisos da nova interface (D4). Aviso flutuante (toast, desfazer, mensagem nova, progresso)
 * tem UMA peça: o Toaster da D4, usado por `toast.*`, `toastWithUndo` ou `<D4Notice>`. Esta varredura falha se surgir:
 *   1. caixa presa num canto ou borda da tela (`fixed` + top/right/bottom/left) fora da lista abaixo;
 *   2. componente com nome de aviso (toast, notice, banner, alert…) sem a peça e fora da lista;
 *   3. outro `<Toaster>` ou outra biblioteca de toast;
 *   4. regra `position: fixed` nova nos CSS da D4.
 * Exceção nova só com o motivo em uma linha. Se a caixa sumiu ou mudou a contagem, ajuste a lista.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const USE = "Aviso na D4 sai no Toaster da D4: toast.* / toastWithUndo, ou <D4Notice> (components/crm/d4/d4-notice.tsx).";

/** Caixa que só a interface clássica desenha: na D4 o arquivo usa a peça indicada em `d4`. */
const CLASSIC_ONLY: Record<string, { boxes: number; d4: string }> = {
  "src/components/inbox/whatsapp-incoming-call-widget.tsx": { boxes: 1, d4: 'className="d4-cl-dock"' }, // ligação: painel de ligação da D4
  "src/components/layout/inbox-message-alerts.tsx": { boxes: 1, d4: "<D4Notice" },
  "src/components/layout/realtime-paused-notice.tsx": { boxes: 1, d4: "<D4Notice" },
  "src/components/layout/task-alert-center.tsx": { boxes: 1, d4: "<D4Notice" },
  "src/components/layout/update-banner.tsx": { boxes: 1, d4: "<FormDialog" }, // novidades: janela aberta pelo sino
  "src/components/pipeline/bulk-actions-bar.tsx": { boxes: 2, d4: "<D4Notice" }, // barra de seleção e pílula da operação
  "src/components/pipeline/stage-undo-toast.tsx": { boxes: 1, d4: "<D4Notice" },
  "src/features/inbox-v2/context/message-toast-context.tsx": { boxes: 1, d4: "<D4Notice" },
  "src/features/softphone/components/softphone-widget.tsx": { boxes: 1, d4: "<D4Notice" },
};

/** Caixas presas na tela que existem na D4 e não são aviso. */
const NOT_A_NOTICE: Record<string, { boxes: number; why: string }> = {
  "src/app/(app)/inbox/_components/inbox-header-controls.tsx": { boxes: 1, why: "Botão de mostrar o cabeçalho; não aparece na D4 (sem faixa para recolher)." },
  "src/components/crm/mobile-bottom-nav.tsx": { boxes: 1, why: "Barra de navegação do celular da interface clássica." },
  "src/components/inbox/whatsapp-call-chip.tsx": { boxes: 1, why: "Áudio da ligação, caixa invisível de 1px." },
  "src/components/pipeline/kanban-board.tsx": { boxes: 1, why: "Área de soltar para excluir, só durante o arraste do card." },
  "src/components/pipeline/kanban-filters/filter-dropdown.tsx": { boxes: 1, why: "Lista de opções do filtro; não é usada em nenhuma tela." },
  "src/components/pwa/install-prompt.tsx": { boxes: 1, why: "Convite de instalar; não é usado em nenhuma tela." },
  "src/components/pwa/push-permission-prompt.tsx": { boxes: 1, why: "Convite de notificações; não é usado em nenhuma tela." },
  "src/components/ui/settings-transition.tsx": { boxes: 1, why: "Painel lateral de configurações; não é usado em nenhuma tela." },
  "src/features/email-v2/components/inbox-refatorado.tsx": { boxes: 1, why: "Botão de escrever e-mail no celular (clássica)." },
  "src/features/softphone/components/deal-call-button.tsx": { boxes: 1, why: "Botão de ligar, não é aviso." },
  "src/features/whatsapp-groups/group-info-panel.tsx": { boxes: 1, why: "Painel lateral do grupo." },
};

/** Arquivos com nome de aviso que não desenham aviso flutuante. */
const NAMED_LIKE_NOTICE: Record<string, string> = {
  "src/app/(app)/ai-agents-v2/[id]/notices-step.tsx": "Passo do assistente do agente de IA (formulário).",
  "src/components/crm/page-demo-banner.tsx": "Faixa de dados de demonstração dentro da página.",
  "src/components/crm/session-alert.tsx": "Faixa da janela de 24h dentro da conversa.",
  "src/components/layout/nav-message-alerts.tsx": "Contagem de não lidas do menu, sem desenho.",
  "src/components/layout/update-banner.tsx": "Na D4 o aviso é item do sino e as novidades abrem em janela.",
  "src/components/layout/whatsapp-health-banner.tsx": "Faixa da saúde do WhatsApp; não é usada em nenhuma tela.",
  "src/components/ui/alert-dialog.tsx": "Janela de confirmação.",
  "src/components/ui/toaster-switch.tsx": "Escolhe o Toaster da interface em uso.",
};

/** Regras `position: fixed` dos CSS da D4 (arquivo → seletores). */
const CSS_FIXED: Record<string, string> = {
  "d4-boot.css .ui-d4 > .d4-boot:has(~ body .v2-nav-rail-fixed)": "Tela de carregamento.",
  "d4-chat.css .ui-d4 .d4-chat-aside": "Painel lateral do chat.",
  "d4-chat.css .ui-d4 .d4-lb-back": "Fundo da foto ampliada.",
  'd4-filters.css .ui-d4 .d4-fp.d4-fp-sheet.d4-fp-sheet.d4-fp-sheet[data-d4-part="dlg-panel"]': "Painel de filtros.",
  "d4-janelas-s3.css .ui-d4 .d4-jan-drop": "Área de soltar arquivo.",
  "d4-ligacoes.css .ui-d4 .d4-cl-dock": "Painel da ligação; os avisos sobem para cima dele.",
  "d4-overlays.css .ui-d4 .d4-layer": "Camada de menus.",
  "d4-overlays.css .ui-d4 .d4-menu-layer[data-sheet]": "Menu em folha no celular.",
  'd4-page.css .ui-d4 .d4-selbar[data-placement="fixed"]': "Barra de seleção e de salvar; os avisos sobem para cima dela.",
  "d4-pieces.css .ui-d4 .d4-auto-tip": "Dica do botão do cabeçalho que ficou só com ícone.",
  "d4-pieces.css .ui-d4 .d4-ix-qpop": "Lista de filas do Inbox.",
  "d4-pieces.css .ui-d4 .d4-ix-qscrim": "Fundo da lista de filas.",
  "d4-pieces.css .ui-d4 .d4-mtop": "Topo do celular.",
  "d4-pieces.css .ui-d4 .d4-navpop": "Menu do trilho.",
  "d4-pieces.css .ui-d4 .d4-sheet-wrap": "Folha do celular.",
  "d4-pieces.css .ui-d4 .d4-tabbar": "Barra de baixo do celular.",
  "d4-pipeline.css .ui-d4 .d4-deal-404": "Tela de negócio não encontrado.",
  "d4-pipeline.css .ui-d4 .d4-ix-msheet": "Folha do negócio no celular.",
};

const NOTICE_NAME = /(toast|snackbar|notice|banner|alert|undo)/i;
const EDGE = /(?:^|[\s:])-?(?:top|right|bottom|left|inset-x|inset-y)-(?!auto|full|1\/2)\S+/;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const rel = (abs: string) => path.relative(ROOT, abs).split(path.sep).join("/");

/** Quantas caixas presas num canto/borda da tela o arquivo desenha (classe ou estilo em linha). */
export function countEdgeBoxes(name: string, text: string): number {
  if (!/\bfixed\b/.test(text)) return 0;
  const sf = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let boxes = 0;
  const strings = (node: ts.Node, out: string[] = []): string[] => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) out.push(node.text);
    ts.forEachChild(node, (n) => void strings(n, out));
    return out;
  };
  const isBox = (cls: string) => /(?:^|\s)(?:[\w-]+:)*fixed(?:\s|$)/.test(cls) && !/(?:^|\s)inset-0(?:\s|$)/.test(cls) && EDGE.test(cls);
  const visit = (node: ts.Node): void => {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && /className$/i.test(node.name.text) && node.initializer) {
      if (isBox(strings(node.initializer).join(" "))) boxes++;
      return;
    }
    // Constante de classes fora do JSX (`const PILL = "fixed bottom-4 …"`).
    if (ts.isVariableDeclaration(node) && node.initializer && (ts.isStringLiteralLike(node.initializer) || ts.isCallExpression(node.initializer)) && isBox(strings(node.initializer).join(" "))) {
      boxes++;
      return;
    }
    if (ts.isObjectLiteralExpression(node)) {
      const props = new Map<string, ts.Expression>();
      for (const p of node.properties) if (ts.isPropertyAssignment(p)) props.set(p.name.getText(sf).replace(/["']/g, ""), p.initializer);
      const position = props.get("position");
      // Popover junto do botão calcula a posição; aviso caseiro usa número ou texto fixo.
      const pinned = ["top", "right", "bottom", "left"].some((k) => {
        const v = props.get(k);
        return v && (ts.isNumericLiteral(v) || (ts.isStringLiteralLike(v) && v.text !== "auto"));
      });
      if (position && ts.isStringLiteralLike(position) && position.text === "fixed" && !props.has("inset") && pinned) boxes++;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return boxes;
}

const files = walk(path.join(ROOT, "src")).filter((f) => /\.tsx$/.test(f) && !/\.(test|spec)\.tsx$/.test(f) && !/showcase/i.test(f));
const sources = new Map(files.map((f) => [rel(f), readFileSync(f, "utf8")]));

describe("trava dos avisos da D4", () => {
  it("a varredura enxerga caixa caseira por classe, por constante e por estilo; popover não conta", () => {
    expect(countEdgeBoxes("a.tsx", '<div className="pointer-events-auto fixed right-4 top-4 z-[80]" />')).toBe(1);
    expect(countEdgeBoxes("a.tsx", '<div className={cn("fixed z-50", on && "max-md:bottom-20")} />')).toBe(1);
    expect(countEdgeBoxes("a.tsx", 'const BOX = "fixed bottom-4 left-4"; const A = () => <div className={BOX} />;')).toBe(1);
    expect(countEdgeBoxes("a.tsx", '<div style={{ position: "fixed", bottom: 16, right: 16 }} />')).toBe(1);
    expect(countEdgeBoxes("a.tsx", '<div style={{ position: "fixed", top: pos.top, left: pos.left }} />')).toBe(0);
    expect(countEdgeBoxes("a.tsx", '<div className="fixed inset-0 z-50" />')).toBe(0);
  });

  it("nenhuma caixa presa na tela fora da lista", () => {
    const problems: string[] = [];
    const listed: Record<string, { boxes: number }> = { ...CLASSIC_ONLY, ...NOT_A_NOTICE };
    for (const [file, text] of sources) {
      const n = countEdgeBoxes(file, text);
      const ok = listed[file]?.boxes ?? 0;
      if (n > ok) problems.push(`${file}: ${n} caixa(s) presa(s) na tela, a lista permite ${ok}. ${USE}`);
      if (n < ok) problems.push(`${file}: a lista diz ${ok}, achei ${n}. Ajuste d4-notices.guard.test.ts.`);
    }
    for (const file of Object.keys(listed)) if (!sources.has(file)) problems.push(`${file}: não existe mais. Tire da lista.`);
    expect(problems.join("\n")).toBe("");
  }, 30_000);

  it("onde a clássica tem caixa própria, a D4 usa a peça", () => {
    const missing = Object.entries(CLASSIC_ONLY).filter(([file, { d4 }]) => !sources.get(file)?.includes(d4) || !/useUiD4Active\(\)/.test(sources.get(file)!));
    expect(missing.map(([file, { d4 }]) => `${file}: falta ${d4} no ramo da D4. ${USE}`).join("\n")).toBe("");
  });

  it("componente com nome de aviso usa a peça ou está na lista", () => {
    const problems: string[] = [];
    for (const [file, text] of sources) {
      const base = path.basename(file);
      if (!NOTICE_NAME.test(base)) continue;
      const uses = /<D4Notice\b/.test(text) || /from "sonner"/.test(text);
      const why = NAMED_LIKE_NOTICE[file];
      if (!uses && !why) problems.push(`${file}: nome de aviso sem a peça. ${USE}`);
      if (uses && why) problems.push(`${file}: já usa a peça. Tire da lista.`);
    }
    for (const file of Object.keys(NAMED_LIKE_NOTICE)) if (!sources.has(file)) problems.push(`${file}: não existe mais. Tire da lista.`);
    expect(problems.join("\n")).toBe("");
  });

  it("um Toaster por interface e uma biblioteca só", () => {
    const toasters = [...sources].filter(([, t]) => /<Toaster\b/.test(t.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""))).map(([f]) => f).sort();
    expect(toasters).toEqual(["src/app/layout.tsx", "src/components/crm/d4/d4-toaster.tsx"]);
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).filter((d) => /toast|sonner|notistack|snackbar/i.test(d))).toEqual(["sonner"]);
  });

  it("nenhum `position: fixed` novo nos CSS da D4", () => {
    const found = new Set<string>();
    for (const f of readdirSync(HERE).filter((n) => /^d4-.*\.css$/.test(n))) {
      const css = readFileSync(path.join(HERE, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const m of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) if (/position:\s*fixed/.test(m[2])) found.add(`${f} ${m[1].trim()}`);
    }
    expect([...found].filter((k) => !CSS_FIXED[k]).map((k) => `${k}: position fixed novo. ${USE}`).join("\n")).toBe("");
    expect(Object.keys(CSS_FIXED).filter((k) => !found.has(k)).join("\n")).toBe("");
  });
});
