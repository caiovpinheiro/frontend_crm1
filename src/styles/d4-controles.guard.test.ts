/**
 * Trava dos botões e campos da nova interface (D4). Falha quando surge:
 *   1. três pontos em pé fora dos lugares em que o protótipo os usa;
 *   2. caixa/rádio (`<input type=checkbox|radio>`) sem a pele `d4-check`/`d4-radio`;
 *   3. interruptor sem a pele `d4-sw` (peça `D4Switch`);
 *   4. `<button>` sem classe da D4 ou pintado à mão;
 *   5. controle da interface clássica (`ui/button`, `ui/input`…) importado por arquivo só da D4;
 *   6. campo de 32 px (`compact`) fora de tabela.
 * 2 a 5 valem para os arquivos só da D4 (`*-d4*.tsx`, `d4/`, `d4-*.tsx`); nos que servem às duas
 * interfaces quem troca a pele são as peças de `d4-controls-switch.tsx` e `d4-controles.css`.
 * Exceção só com motivo, uma linha cada. Exceção que deixou de existir também falha.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "..");

const PONTOS_EM_PE: Record<string, string> = {
  "app/(app)/ai-agents-v2/agents-list-d4.tsx": "cartão de agente: em pé no protótipo (d4-ag.js:446); na tabela são deitados",
  "features/dashboard-v2/components/sortable-widget-grid.tsx": "barra do modo Organizar: em pé no protótipo (d4-dash.js:549)",
  "components/flow/whatsapp-phone-ui.tsx": "prévia que imita o WhatsApp",
  "components/flow/whatsapp-customer-preview.tsx": "prévia que imita o WhatsApp",
  "components/crm/chat-area.tsx": "só na clássica; a nova usa o D4Menu da conversa",
  "features/inbox-v2/extras/conversation-actions-menu.tsx": "só na clássica; a nova usa o D4Menu da conversa",
  "app/(app)/pipeline/_v2-client.tsx": "só na clássica; a nova usa o cartão D4 do funil",
  "features/team-chat/sidebar.tsx": "só na clássica; a nova usa team-chat-d4",
  "components/analytics/revenue-chart.tsx": "só na clássica; a nova usa analytics-widgets-d4",
  "components/automations/step-channel-picker.tsx": "menu sem uso em nenhuma tela",
  "components/crm/deal-details-panel.tsx": "sem uso em nenhuma tela",
  "components/crm/activities/activity-row.tsx": "sem uso em nenhuma tela",
};
const CAIXAS: Record<string, string> = {
  "components/crm/d4/d4-template-list.tsx": "d4-sr: rádio invisível, a linha inteira do template é a opção",
  "app/(app)/bwipo-keeps/keeps-d4.tsx": "d4-kp-check: item da nota, caixa do protótipo de Keeps",
  "features/keeps/keep-editor-dialog-d4.tsx": "d4-kn-check: item da nota, caixa do protótipo de Keeps",
  "app/(app)/campaigns/new/new-campaign-d4-steps.tsx": "d4-cn-radio: rádio desenhado no cartão de opção",
  "app/(app)/contacts/_components/duplicate-merge-d4.tsx": "rádio da comparação de contatos: tamanho vem da regra geral",
  "app/(app)/demands/new-demand-dialog-d4.tsx": "rádio dentro do cartão de opção: tamanho vem da regra geral",
  "app/(app)/settings/appearance/appearance-d4.tsx": "d4-ap-in: rádio invisível sobre o cartão de tema",
  "app/(app)/settings/pipeline/add-trigger-dialog-d4.tsx": "rádio dentro do cartão de opção: tamanho vem da regra geral",
  "app/(app)/widgets/distribution/d4/dlg-add-participants.tsx": "d4-dist-radio: rádio da distribuição, 20 px",
  "components/channels/channel-choice-d4.tsx": "d4-cj-opt-in: rádio invisível sobre o cartão de opção",
  "components/crm/conversation-card-d4.tsx": "caixa invisível: a pele está no rótulo do cartão",
  "components/crm/d4/d4-config-j2.tsx": "d4-j2-color-in: rádio invisível sobre a amostra de cor",
  "components/crm/d4/d4-field-controls.tsx": "é a própria peça (D4Checkbox)",
  "components/crm/deal-card-d4.tsx": "caixa invisível: a pele está no rótulo do cartão",
  "features/email-v2/components/email-d4.tsx": "caixa invisível: a pele está no rótulo da linha",
  "features/inbox-v2/extras/transfer-dialog-d4.tsx": "opção ainda sem dado, desligada: tamanho vem da regra geral",
  "features/pipeline-v2/deals-import-export-d4.tsx": "rádio dentro do cartão de opção: tamanho vem da regra geral",
  "features/pipeline-v2/extras/deal-notes-d4.tsx": "opção ainda sem dado, desligada: tamanho vem da regra geral",
  "features/pipeline-v2/extras/pipeline-bar-tools-d4.tsx": "caixa só para leitor de tela: a pele está na linha",
};
const INTERRUPTORES: Record<string, string> = {};
const BOTOES: Record<string, string> = {
  "app/(app)/ai-agents-v2/[id]/compare-d4.tsx": "linha inteira da lista de conversas",
  "app/(app)/ai-agents-v2/[id]/feedback-d4.tsx": "linha inteira da lista de conversas",
  "app/(app)/inbox/_components/inbox-ficha-d4.tsx": "etapa na linha da ficha: pele em d4-ficha",
  "app/(app)/pipeline/list/list-status-tabs-d4.tsx": "aba: pele por data-d4-part=\"tab\"",
  "components/crm/d4/d4-ficha.tsx": "abas e seções da ficha: pele no contêiner",
  "components/crm/d4/d4-message-preview.tsx": "botões da prévia que imita o WhatsApp",
  "components/crm/d4/d4-notice.tsx": "botões do aviso: pele por data-button/data-close-button",
  "components/crm/d4/d4-settings.tsx": "título de coluna que ordena: pele em d4-lista",
  "components/crm/deal-lost-reason-field-d4.tsx": "valor de campo da ficha que abre a escolha: pele em d4-ficha",
  "components/crm/deal-slots-d4.tsx": "valor de campo da ficha que abre a escolha: pele em d4-ficha",
  "features/email-v2/components/compose-d4.tsx": "x do endereço dentro da etiqueta",
  "features/inbox-v2/extras/inbox-picker-d4.tsx": "linha de opção (canal, modelo) do seletor da conversa",
  "features/inbox-v2/extras/quick-reply-button-d4.tsx": "botão do compositor: pele no contêiner de ferramentas",
  "features/legacy-v1/analytics-widgets-d4.tsx": "item da legenda do gráfico",
  "features/pipeline-v2/extras/deal-tags-draft-d4.tsx": "gatilho em volta da etiqueta que já tem pele",
};
const IMPORTS: Record<string, string> = {
  "components/crm/d4/d4-controls-switch.tsx": "é a peça que troca entre as duas interfaces",
  "app/(app)/ai-agents-v2/[id]/context-fields-d4.tsx": "ui/select: seletor, lote de menus",
  "app/(app)/ai-agents-v2/[id]/rules-d4.tsx": "ui/select: seletor, lote de menus",
  "app/(app)/companies/_components/company-cards-d4.tsx": "CheckboxGlass já tem 20 px na D4 (d4-controles.css)",
  "app/(app)/companies/_components/company-mobile-list-d4.tsx": "CheckboxGlass já tem 20 px na D4 (d4-controles.css)",
  "app/(app)/demands/new-demand-dialog-d4.tsx": "botões do rodapé da janela: pele em d4-overlays",
  "app/(app)/job-openings/job-openings-d4.tsx": "botões do rodapé da janela: pele em d4-overlays",
};
const COMPACTOS: Record<string, string> = {
  "features/distribution/inline-queue-limit.tsx": "limite de fila dentro da tabela Equipe",
};

function arquivos(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!/^(\(admin\)|__tests__|showcase)$/.test(e.name)) arquivos(full, out);
    } else if (/\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name)) out.push(full);
  }
  return out;
}
const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/");
const TELAS = ["app", "features", "components"].flatMap((d) => arquivos(path.join(SRC, d))).map((f) => ({ nome: rel(f), texto: readFileSync(f, "utf8") }));
const SO_D4 = TELAS.filter(({ nome }) => /-d4[^/]*\.tsx$|\/d4\/|\/d4-[^/]*\.tsx$/.test(nome));

type Achados = { pontos: number; caixas: number; interruptores: number; botoes: number; compactos: number };
const EM_PE = /^(IconDotsVertical|MoreVertical|EllipsisVertical)$/;
const PINTADO = /(?<![\w-])(bg-|rounded|border-|size-\d|h-\d)/;

/** Varre o JSX: atributos do elemento, não texto solto. */
export function varre(nome: string, texto: string): Achados {
  const a: Achados = { pontos: 0, caixas: 0, interruptores: 0, botoes: 0, compactos: 0 };
  const sf = ts.createSourceFile(nome, texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visita = (no: ts.Node) => {
    if (ts.isIdentifier(no) && EM_PE.test(no.text) && !ts.isImportSpecifier(no.parent)) a.pontos++;
    if (ts.isJsxOpeningElement(no) || ts.isJsxSelfClosingElement(no)) {
      const tag = no.tagName.getText();
      const at = (n: string) => no.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === n)?.getText() ?? "";
      const classe = at("className");
      if (tag === "input" && /checkbox|radio/.test(at("type")) && !/d4-check|d4-radio/.test(classe)) a.caixas++;
      if (tag === "button" && at("role").includes("switch") && !/(?<![\w-])d4-sw(?![\w-])/.test(classe)) a.interruptores++;
      if (tag === "button" && (!classe.includes("d4-") || PINTADO.test(classe))) a.botoes++;
      if (tag === "D4Input" && at("compact")) a.compactos++;
    }
    if (ts.isPropertyAssignment(no) && no.name.getText() === "compact" && no.initializer.kind === ts.SyntaxKind.TrueKeyword) a.compactos++;
    ts.forEachChild(no, visita);
  };
  visita(sf);
  return a;
}
const importaClassica = (t: string) => /from "@\/components\/(ui\/(button|input|textarea|label|skeleton|checkbox|switch|select)|crm\/(switch-glass|checkbox-glass|input-glass))"/.test(t);

function confere(achados: string[], excecoes: Record<string, string>, ajuda: string) {
  expect(achados.filter((a) => !(a in excecoes)), `${ajuda}\nSe for mesmo outra coisa, registre a exceção com o motivo em d4-controles.guard.test.ts.`).toEqual([]);
  expect(Object.keys(excecoes).filter((k) => !achados.includes(k)), "Exceção que não existe mais: tire da lista.").toEqual([]);
  for (const k of Object.keys(excecoes)) expect(excecoes[k].length, `motivo de ${k}`).toBeGreaterThan(10);
}
const com = (lista: typeof TELAS, campo: keyof Achados) => lista.filter(({ nome, texto }) => varre(nome, texto)[campo] > 0).map((f) => f.nome);

describe("botões e campos da D4: uma peça só", () => {
  it("menu de três pontos é deitado", () => {
    const uso = TELAS.filter(({ texto }) => /DotsVertical|MoreVertical|EllipsisVertical/.test(texto));
    confere(com(uso, "pontos"), PONTOS_EM_PE, "Use IconDots (o D4Menu já vem com ele).");
    expect(readFileSync(path.join(SRC, "components/crm/d4/d4-menu.tsx"), "utf8")).toContain("icon: TriggerIcon = IconDots,");
  });
  it("caixa e rádio com a pele da peça", () => confere(com(SO_D4, "caixas"), CAIXAS, "Use D4Checkbox ou a classe d4-check."));
  it("interruptor é o D4Switch", () => confere(com(SO_D4, "interruptores"), INTERRUPTORES, "Use D4Switch (d4-field-controls)."));
  it("botão com classe da D4, sem pintura à mão", () => confere(com(SO_D4, "botoes"), BOTOES, "Use className=\"d4-btn\" (com d4-btn-primary/-field ou data-variant)."));
  it("arquivo só da D4 não usa controle da clássica", () =>
    confere(SO_D4.filter((f) => importaClassica(f.texto)).map((f) => f.nome), IMPORTS, "Use as peças de components/crm/d4 (ou *Switch de d4-controls-switch)."));
  it("campo de 32 px só dentro de tabela", () => confere(com(TELAS.filter((f) => f.texto.includes("D4Input")), "compactos"), COMPACTOS, "Em formulário e janela o campo tem 40 px: tire `compact`."));

  it("adicionar canal, chat do site e editor trocam a pele pelas peças", () => {
    const fora = TELAS.filter((f) => f.nome.startsWith("components/channels/") && !f.nome.endsWith("whatsapp-qr-modal.tsx") && /from "@\/components\/ui\/(button|input|textarea|label|select)"/.test(f.texto)).map((f) => f.nome);
    // whatsapp-qr-modal: a nova interface sai antes por WhatsappQrD4.
    expect(fora, "Importe de @/components/crm/d4/d4-controls-switch.").toEqual([]);
  });

  it("medidas gerais: caixa e rádio de 20 px, campo de vidro de 40 px, selo Dado pendente único", () => {
    const css = readFileSync(path.join(HERE, "d4-controles.css"), "utf8");
    expect(css).toMatch(/type="checkbox"[\s\S]*?width: 20px; height: 20px/);
    expect(css).toMatch(/data-d4-part="ginput"[^}]*height: var\(--d-control\)/);
    const soltos = readdirSync(HERE).filter((f) => /^d4-.*\.css$/.test(f) && f !== "d4-controles.css" && /\.d4-pend(?![\w-])/.test(readFileSync(path.join(HERE, f), "utf8")));
    expect(soltos, "O tamanho do selo mora em d4-controles.css.").toEqual([]);
  });

  it("todo selo Dado pendente tem a classe do tamanho único", () => {
    const fora = TELAS.filter((f) => [...f.texto.matchAll(/<(?:D4Badge|span)\b([^<]*)>\s*(?:<span>)?Dado pendente\s*</g)].some((m) => !/d4-pend|d4-cj-navpend/.test(m[1]))).map((f) => f.nome);
    expect(fora, "Use D4PendingBadge (ou acrescente a classe d4-pend).").toEqual([]);
  });

  it("a varredura pega os casos", () => {
    const v = varre("x.tsx", '<><button><IconDotsVertical /></button><input type="checkbox" /><button role="switch" className="d4-btn" /><button className="d4-btn bg-card" /><D4Input compact /></>');
    expect(v).toEqual({ pontos: 1, caixas: 1, interruptores: 1, botoes: 2, compactos: 1 });
    expect(varre("y.tsx", '<><button className="d4-btn" /><input type="checkbox" className="d4-check" /><button role="switch" className="d4-sw" /></>')).toEqual({ pontos: 0, caixas: 0, interruptores: 0, botoes: 0, compactos: 0 });
  });
});
