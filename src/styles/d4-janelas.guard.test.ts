/**
 * Trava das janelas da D4: confirmação, janela, folha e painel saem das peças comuns
 * (`Dialog`/`FormDialog`, `ConfirmDialogD4`/`useConfirm`, `D4Panel`, `D4Sheet`, `D4FilterPanel`).
 *
 * Falha quando aparece, em lugar que a D4 pode mostrar:
 *   - `window.confirm/alert/prompt`;
 *   - `<AlertDialogContent>`;
 *   - `role="dialog"`/`"alertdialog"` escrito à mão (fora das camadas flutuantes `D4Layer` e `DropdownMenuContent`);
 *   - sobreposição de tela cheia escrita à mão (`fixed inset-0`).
 *
 * O que está claramente atrás da condição da interface clássica não conta: ramo `else` de `if (d4)`,
 * `!d4 && …`, `d4 ? … : …`, código depois de `if (d4) return …` e componente chamado `…Classic`.
 * O resto precisa de motivo em EXCECOES, com a quantidade exata (a mais ou a menos falha).
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** As próprias peças (e o que só existe dentro delas). */
const PECAS = new Set([
  "components/ui/dialog.tsx",
  "components/ui/dialog-d4.tsx",
  "components/ui/alert-dialog.tsx",
  "components/ui/sheet.tsx",
  "components/ui/confirm-d4.tsx",
  "components/ui/confirm-dialog.tsx",
  "hooks/use-confirm.tsx",
  "components/crm/d4/d4-panel.tsx",
  "components/crm/d4/d4-sheet.tsx",
]);
/** Camada flutuante presa a um botão (menu, seletor, calendário): não é janela. */
const CAMADAS = new Set(["D4Layer", "DropdownMenuContent"]);

const EXCECOES: Record<string, { n: number; por: string }> = {
  "app/(app)/activities/tasks-d4-cal.tsx": { n: 1, por: "Caixa flutuante do dia no calendário, presa ao dia clicado." },
  "app/(app)/pipeline/_v2-client.tsx": { n: 1, por: "Menu Mover de etapa do cartão, preso ao botão." },
  "components/crm/d4/d4-nav-pop.tsx": { n: 1, por: "Painel flutuante do menu lateral, preso ao item." },
  "components/crm/inbox-queue-popover-d4.tsx": { n: 1, por: "Painel flutuante da fila, preso ao menu lateral." },
  "components/crm/message-bubble/message-actions-menu.tsx": { n: 1, por: "Menu da mensagem; vira \"dialog\" só enquanto mostra a busca de emojis." },
  "components/pipeline-progress.tsx": { n: 1, por: "Caixa flutuante da etapa, presa à barra do funil." },
  "components/sales-hub/deal-actions.tsx": { n: 1, por: "Seletor de etapa, preso ao botão." },
  "components/ui/date-picker.tsx": { n: 1, por: "Calendário do campo de data, preso ao campo." },
  "features/email-v2/components/email-client.tsx": { n: 1, por: "Opções de pesquisa do E-mail, presas ao campo de busca." },
  "features/inbox-v2/extras/active-bots-button.tsx": { n: 1, por: "Caixa flutuante das automações em execução, presa ao botão." },
  "features/inbox-v2/extras/assignee-popover.tsx": { n: 1, por: "Seletor de responsável, preso ao botão." },
  "app/(app)/inbox/_components/inbox-shell.tsx": { n: 1, por: "Ficha do contato no tablet: parte da tela da Inbox que desliza sobre a conversa." },
  "components/crm/deal-detail-panel.tsx": { n: 2, por: "Tela do negócio em tela cheia (e o carregando dela), não é janela." },
  "components/crm/app-loading.tsx": { n: 1, por: "Tela de carregamento." },
  "components/flow/flow-simulator.tsx": { n: 1, por: "Simular fluxo: painel não modal ao lado do quadro, já no desenho novo." },
  "features/team-chat/image-viewer.tsx": { n: 3, por: "Visualizador de imagem em tela cheia (D4 e clássica)." },
  "components/layout/lock-screen-d4.tsx": { n: 1, por: "Bloqueio do app e atualização obrigatória: não podem fechar e ficam na frente de qualquer janela." },
  "components/layout/native-apk-update-dialog.tsx": { n: 1, por: "Atualização obrigatória do app na clássica: não pode fechar." },
  "features/webchat-widget/webchat-panel.tsx": { n: 1, por: "Chat do site do cliente: aparece fora do CRM." },
  "components/crm/mobile-more-sheet.tsx": { n: 2, por: "Só a barra de baixo clássica abre (MobileBottomNavClassic)." },
  "features/inbox-v2/extras/filter-modal-shell.tsx": { n: 2, por: "Só a clássica abre: na D4 a Inbox usa o D4FilterPanel (`live`)." },
  "features/softphone/components/softphone-widget.tsx": { n: 1, por: "CallPanel só é montado depois dos retornos da D4 (CallDockLiveD4)." },
  "features/whatsapp-groups/group-info-panel.tsx": { n: 1, por: "Fundo do celular da clássica; na D4 o celular usa D4Sheet." },
  "components/automations/workflow-canvas.tsx": { n: 1, por: "Editor antigo (legacy-v1), sem rota que o abra." },
  "components/automations/flow-editor.tsx": { n: 1, por: "Editor de demonstração em /automations/editor, sem link no app." },
  "components/crm/glass-modal.tsx": { n: 2, por: "Sem nenhum uso." },
  "components/flow/flow-step-picker-modal.tsx": { n: 2, por: "Sem uso fora da vitrine." },
  "components/onboarding/onboarding-tour.tsx": { n: 2, por: "Sem nenhum uso." },
  "components/pipeline/kanban-board.tsx": { n: 2, por: "O componente KanbanBoard não é montado; do arquivo só se usam os tipos." },
  "components/pipeline/kanban-filters/filter-dropdown.tsx": { n: 1, por: "Sem nenhum uso." },
  "components/pipeline/kanban-filters/saved-filters-menu.tsx": { n: 1, por: "Sem nenhum uso (a D4 usa SavedFiltersButtonD4)." },
  "components/pipeline/kanban-filters/v2/variant-drawer.tsx": { n: 2, por: "Sem nenhum uso." },
  "components/pipeline/kanban-filters/v2/variant-modal-two-col.tsx": { n: 2, por: "Sem nenhum uso." },
  "components/pwa/install-prompt.tsx": { n: 1, por: "Sem nenhum uso." },
  "components/pwa/push-permission-prompt.tsx": { n: 1, por: "Sem nenhum uso." },
  "components/ui/settings-transition.tsx": { n: 2, por: "Sem nenhum uso." },
  "features/keeps/keep-import-tutorial.tsx": { n: 1, por: "O componente não é montado; do arquivo só se usa o endereço do vídeo." },
};

type Achado = { linha: number; tipo: string };

const D4 = /^\(?(d4|isD4|uiD4|d4Active)\b/;
const NAO_D4 = /^\(?!\(?(d4|isD4|uiD4|d4Active)\b/;

/** Sai da função? (`return`, `throw`, ou bloco que termina assim) */
function sai(s: ts.Statement): boolean {
  if (ts.isReturnStatement(s) || ts.isThrowStatement(s)) return true;
  return ts.isBlock(s) && s.statements.length > 0 && sai(s.statements[s.statements.length - 1]!);
}

/** O nó só existe quando a interface é a clássica? */
function soClassica(no: ts.Node, sf: ts.SourceFile): boolean {
  for (let f = no, p = no.parent; p; f = p, p = p.parent) {
    if (ts.isConditionalExpression(p)) {
      const c = p.condition.getText(sf);
      if (D4.test(c) && !c.includes("||") && !c.includes("&&") && f === p.whenFalse) return true;
      if (NAO_D4.test(c) && !c.includes("||") && f === p.whenTrue) return true;
    }
    if (ts.isIfStatement(p)) {
      const c = p.expression.getText(sf);
      if (D4.test(c) && !c.includes("||") && !c.includes("&&") && f === p.elseStatement) return true;
      if (NAO_D4.test(c) && !c.includes("||") && f === p.thenStatement) return true;
    }
    if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && f === p.right && NAO_D4.test(p.left.getText(sf))) return true;
    if (ts.isBlock(p) || ts.isSourceFile(p)) {
      for (const s of p.statements) {
        if (s === f) break;
        if (!ts.isIfStatement(s) || !sai(s.thenStatement)) continue;
        const c = s.expression.getText(sf);
        if (D4.test(c) && !c.includes("&&")) return true;
      }
    }
    const nome = ts.isFunctionDeclaration(p) || ts.isVariableDeclaration(p) ? p.name?.getText(sf) : undefined;
    if (nome && /Classic$/.test(nome)) return true;
  }
  return false;
}

const NATIVAS = new Set(["confirm", "alert", "prompt"]);

export function achados(rel: string, texto: string): Achado[] {
  if (!/dialog|inset-0|inset: 0|confirm|alert|prompt/i.test(texto)) return [];
  const sf = ts.createSourceFile(rel, texto, ts.ScriptTarget.Latest, true, rel.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const locais = new Set<string>();
  const nomes = (n: ts.Node): void => {
    if ((ts.isBindingElement(n) || ts.isVariableDeclaration(n) || ts.isFunctionDeclaration(n) || ts.isParameter(n) || ts.isImportSpecifier(n)) && n.name && ts.isIdentifier(n.name) && NATIVAS.has(n.name.text)) locais.add(n.name.text);
    ts.forEachChild(n, nomes);
  };
  nomes(sf);
  const out: Achado[] = [];
  const poe = (n: ts.Node, tipo: string) => {
    if (!soClassica(n, sf)) out.push({ linha: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, tipo });
  };
  const vai = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      const e = n.expression;
      if (ts.isIdentifier(e) && NATIVAS.has(e.text) && !locais.has(e.text)) poe(n, "caixa do navegador");
      if (ts.isPropertyAccessExpression(e) && /^(window|globalThis)$/.test(e.expression.getText(sf)) && NATIVAS.has(e.name.text)) poe(n, "caixa do navegador");
    }
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const tag = n.tagName.getText(sf);
      if (tag === "AlertDialogContent") poe(n, "AlertDialog");
      for (const a of n.attributes.properties) {
        if (!ts.isJsxAttribute(a) || !a.initializer) continue;
        const nome = a.name.getText(sf);
        const valor = a.initializer.getText(sf);
        if (nome === "role" && /"(alert)?dialog"/.test(valor) && !CAMADAS.has(tag) && tag !== "DialogContent") poe(n, "role=dialog");
        else if (nome === "className" && /\bfixed\b[^"`]*\binset-0\b/.test(valor) && !/pointer-events-none/.test(valor)) poe(n, "tela cheia");
      }
    }
    ts.forEachChild(n, vai);
  };
  vai(sf);
  return out;
}

function arquivos(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) arquivos(f, out);
    else if (/\.tsx?$/.test(e.name) && !/\.(test|spec)\.tsx?$|\.d\.ts$/.test(e.name)) out.push(f);
  }
  return out;
}

describe("janelas da D4 saem das peças comuns", () => {
  const todos = new Map<string, Achado[]>();
  for (const f of arquivos(RAIZ)) {
    const rel = path.relative(RAIZ, f).split(path.sep).join("/");
    if (PECAS.has(rel) || /showcase/.test(rel)) continue;
    const a = achados(rel, readFileSync(f, "utf8"));
    if (a.length) todos.set(rel, a);
  }

  it("nada fora da peça sem motivo escrito", () => {
    const erros = [...todos]
      .filter(([rel, a]) => EXCECOES[rel]?.n !== a.length)
      .map(([rel, a]) => `${rel}: ${a.map((x) => `${x.tipo} na linha ${x.linha}`).join("; ")} (previsto: ${EXCECOES[rel]?.n ?? 0})`);
    expect(erros, "Use Dialog/FormDialog, useConfirm, D4Panel ou D4Sheet; se for exceção de verdade, escreva o motivo.").toEqual([]);
  });

  it("exceção que não existe mais sai da lista", () => {
    expect(Object.keys(EXCECOES).filter((rel) => !todos.has(rel))).toEqual([]);
  });

  it("pega o que deve e perdoa a clássica", () => {
    const n = (t: string) => achados("x.tsx", t).length;
    expect(n(`const A = () => <div role="dialog" />`)).toBe(1);
    expect(n(`const A = () => <div className="fixed inset-0 bg-black/30" />`)).toBe(1);
    expect(n(`const A = () => <AlertDialogContent />`)).toBe(1);
    expect(n(`const f = () => window.confirm("Excluir?")`)).toBe(1);
    expect(n(`const f = () => { if (d4) { abre(); } return confirm("Excluir?") }`)).toBe(1);
    expect(n(`const f = () => { if (d4) return abre(); return confirm("Excluir?") }`)).toBe(0);
    expect(n(`const A = () => d4 ? <Dialog /> : <div role="dialog" />`)).toBe(0);
    expect(n(`const A = () => d4 ? <div role="dialog" /> : <Dialog />`)).toBe(1);
    expect(n(`const A = () => <>{!d4 && <div className="fixed inset-0" />}</>`)).toBe(0);
    expect(n(`function XClassic() { return <div role="dialog" /> }`)).toBe(0);
    expect(n(`const { confirm } = useConfirm(); const f = () => confirm({ title: "x" })`)).toBe(0);
    expect(n(`const A = () => <D4Layer role="dialog" />`)).toBe(0);
  });
});
