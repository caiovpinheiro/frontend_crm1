/**
 * Trava dos templates de mensagem na nova interface (D4). Há UMA peça para cada função:
 * etiqueta de variável, balão de prévia, linha de variável (`d4-template.tsx`) e linha/lista de
 * escolha (`d4-template-list.tsx`), com o CSS em `d4-template.css`. Falha quando surge:
 *   1. balão `d4-bub` montado à mão fora da peça e das conversas de verdade;
 *   2. linha de escolha de template montada à mão;
 *   3. tela que busca templates aprovados e não usa a lista única;
 *   4. CSS com balão, etiqueta de variável ou linha de variável próprios;
 *   5. CSS de tela que redesenha as peças.
 * Exceção só com motivo, uma linha cada. Exceção que deixou de existir também falha.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "..");
const PECA = "components/crm/d4/d4-template.tsx";
const LISTA = "components/crm/d4/d4-template-list.tsx";

const BALOES: Record<string, string> = {
  "components/crm/message-bubble.tsx": "mensagem de verdade na conversa do Inbox",
  "components/crm/message-bubble/variants.tsx": "mensagem de verdade na conversa do Inbox (formulário e pedido do catálogo)",
  "features/team-chat/message-list.tsx": "mensagem de verdade no chat da equipe",
  "app/(app)/grupos-whatsapp/grupos-whatsapp-d4.tsx": "mensagem de verdade nos grupos do WhatsApp",
};
const FONTES: Record<string, string> = {
  "app/(app)/settings/message-models/wa-templates-list-d4.tsx": "cadastro de templates: cartões com status e ações, não é escolha",
  "features/inbox-v2/extras/composer-menu.tsx": "a escolha é CallPermissionTemplateDialog, com a lista única",
  "components/inbox/whatsapp-call-chip.tsx": "a escolha é CallPermissionTemplateDialog, com a lista única",
  "features/legacy-v1/settings/whatsapp-templates.tsx": "só na clássica; a nova usa WaTemplatesListD4 (cartões de cadastro)",
  "components/inbox/slash-command-menu.tsx": 'menu "/": mistura respostas, modelos e templates na janela Respostas rápidas (D4QrItem)',
  "components/automations/nodes.tsx": "cartão do fluxo: mostra o template já escolhido, não escolhe",
  "components/automations/inline-editor.tsx": "a escolha na nova é TemplateStepPickerD4 (template-step-d4.tsx)",
  "components/flow/flow-node.tsx": "cartão do fluxo: mostra o template já escolhido, não escolhe",
  "components/flow/flow-simulator.tsx": "simulador do fluxo no aparelho",
  "components/flow/whatsapp-customer-preview.tsx": "simulador do fluxo no aparelho",
};
const CSS_PROPRIO: Record<string, string> = {
  ".d4-ag-bub": "conversa simulada com o agente de IA",
  ".d4-ag-bubble": "conversa simulada com o agente de IA",
  ".d4-ag-var": "variáveis do texto do agente de IA: botões de inserir",
  ".d4-cm-bub": "mensagem de verdade no chat da equipe",
  ".d4-em-sk-bubble": "esqueleto de carregamento da conversa",
  ".d4-s1-bub": "aviso de fora do horário: não é template",
  ".d4-wa-bub": "simulador do fluxo no aparelho",
};

function arquivos(dir: string, fim: RegExp, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!/^(\(admin\)|__tests__|showcase)$/.test(e.name)) arquivos(full, fim, out);
    } else if (fim.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(full);
  }
  return out;
}
const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/");
const semComentario = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const TELAS = ["app", "features", "components"]
  .flatMap((d) => arquivos(path.join(SRC, d), /\.tsx$/))
  .map((f) => ({ nome: rel(f), texto: semComentario(readFileSync(f, "utf8")) }));
const CSS = arquivos(path.join(SRC, "styles"), /\.css$/).map((f) => ({ nome: rel(f), texto: semComentario(readFileSync(f, "utf8")) }));

/** Balão de mensagem montado na própria tela. */
export const balaoFora = (texto: string) => /["'`\s]d4-bub(?=["'`\s])/.test(texto);
/** Linha de escolha montada na própria tela. */
export const linhaFora = (texto: string) => /["'`\s]d4-(?:jan-tplrow|cn-tpl[\w-]*)(?=["'`\s])/.test(texto);
/** Busca templates da Meta, mas não usa a lista única. */
export const fonteFora = (texto: string) =>
  /\b(?:listAgentEnabledTemplates|useStepTemplateCatalog|useTemplateOptions|fetchCallPermissionTemplates)\b|\/api\/whatsapp-template|\btemplates\.items\b/.test(texto) &&
  !/<D4TemplateOption\b/.test(texto);

const seletores = (css: string) =>
  [...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)].flatMap((m) => m[1].split(",").map((s) => ({ sel: s.trim().replace(/\s+/g, " "), corpo: m[2] })));
/** Classe própria de balão, etiqueta ou linha de variável com desenho (fundo, letra ou grade). */
export function classesProprias(css: string): string[] {
  const out = new Set<string>();
  for (const { sel, corpo } of seletores(css)) {
    const alvo = /(\.d4-[a-z0-9-]*-(?:bub|bubble|bubvar|var|varrow|tplvar|tplprev))(?:[.:[][^\s>+~]*)?$/.exec(sel)?.[1];
    if (alvo && /(?:^|;)\s*(?:background(?:-color)?|font|padding|grid-template-columns)\s*:/.test(corpo)) out.add(alvo);
  }
  return [...out];
}
/** Tela que redesenha uma peça de template (posição e altura da lista pode). */
export const redesenha = (css: string) =>
  seletores(css)
    .filter((r) => /\.d4-(?:var|tpl-(?:bub|stage|name|text|foot|media|varrow|vartag))(?![\w-])[^\s>+~]*$/.test(r.sel))
    .filter((r) => /(?:^|;)\s*(?:background(?:-color)?|color|font(?:-size)?|padding|border[\w-]*|box-shadow|grid-template-columns)\s*:/.test(r.corpo))
    .map((r) => r.sel);

function confere(achados: string[], excecoes: Record<string, string>) {
  expect(achados.filter((a) => !(a in excecoes)), "use a peça única de template ou justifique a exceção").toEqual([]);
  expect(Object.keys(excecoes).filter((e) => !achados.includes(e)), "exceção que não existe mais: apague").toEqual([]);
}

describe("template de mensagem: uma peça por função", () => {
  it("balão de prévia só em d4-template.tsx", () => {
    confere(TELAS.filter((t) => t.nome !== PECA && balaoFora(t.texto)).map((t) => t.nome), BALOES);
  });
  it("linha de escolha só em d4-template-list.tsx", () => {
    confere(TELAS.filter((t) => t.nome !== LISTA && linhaFora(t.texto)).map((t) => t.nome), {});
  });
  it("quem busca template da Meta usa a lista única", () => {
    confere(TELAS.filter((t) => fonteFora(t.texto)).map((t) => t.nome), FONTES);
  });
  it("sem balão, etiqueta ou linha de variável próprios no CSS", () => {
    const achados = CSS.filter((c) => !c.nome.endsWith("/d4-template.css")).flatMap((c) => classesProprias(c.texto));
    confere([...new Set(achados)], CSS_PROPRIO);
  });
  it("nenhuma tela redesenha as peças", () => {
    confere(CSS.filter((c) => !c.nome.endsWith("/d4-template.css")).flatMap((c) => redesenha(c.texto)), {});
  });

  it("a trava pega os casos que existiam antes", () => {
    expect(balaoFora('<div className="d4-bub d4-cn-bub" data-dir="out">')).toBe(true);
    expect(linhaFora('<div className="d4-jan-tplrow">')).toBe(true);
    expect(fonteFora("const q = listAgentEnabledTemplates(id); <Opt title={t.name} />")).toBe(true);
    expect(classesProprias(".ui-d4 .d4-jan-bubble { background: white; } .ui-d4 .d4-tplp-var { font: x; } .ui-d4 .d4-j2-varrow { grid-template-columns: 1fr; }")).toEqual([
      ".d4-jan-bubble",
      ".d4-tplp-var",
      ".d4-j2-varrow",
    ]);
    expect(redesenha(".ui-d4 .d4-cn-preview .d4-var { color: red; }")).toEqual([".ui-d4 .d4-cn-preview .d4-var"]);
  });
});
