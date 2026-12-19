/**
 * Trava contra regressão da base D4 (Entrega 1). Varre `src/**` e compara, por
 * regra, os arquivos que usam peça antiga com a lista em
 * `d4-secondary.guard.json` (ao lado):
 *   - arquivo novo fora da lista falha, com a peça que deve ser usada;
 *   - arquivo da lista que deixou de usar (ou não existe) falha: tirar da lista.
 * Comentários e strings não contam (a análise é pela árvore de sintaxe).
 *
 * Regra "filtros-antigos": filter-columns-modal, filter-popover e filter-sidebar-dialog
 * agora TÊM ramo D4, então importá-los não é problema. Entra na regra o arquivo que:
 *   (a) passa `onApply` de rascunho (qualquer valor que não seja só `setX(false)`) a um
 *       <FilterColumnsModal>/<FilterPopover> e não usa `useLiveFilter` (a D4 ficaria com
 *       "Aplicar" em vez de aplicar na hora); ou
 *   (b) desenha à mão um painel de filtro: elemento com role="dialog" e aria-label que
 *       começa com "Filtro", sem usar `useLiveFilter` nem `D4FilterPanel`.
 * Arquivo que usa `useLiveFilter` (ou só fecha no `onApply`) está resolvido.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const LIST_PATH = path.join(HERE, "d4-secondary.guard.json");

const NATIVE_DIALOGS = new Set(["alert", "confirm", "prompt"]);
/** Peças de filtro que JÁ têm ramo D4 (painel de cartões). Importá-las não é mais "peça antiga". */
const DRAFT_FILTER_ELEMENTS = new Set(["FilterColumnsModal", "FilterPopover"]);
const FIXED_INSET = /\bfixed\s+inset-0\b/;
const PREFILTER = /Filter|filtro|createPortal|<select|confirm|prompt|alert|inset-0/;

type RuleKey = "dialogo-nativo" | "filtros-antigos" | "portal-fixed" | "select-cru";

const RULES: Record<RuleKey, string> = {
  "filtros-antigos":
    "filtro com rascunho + Aplicar sem useLiveFilter (hooks/use-live-filter), ou painel de filtro desenhado à mão. Na D4 o filtro aplica na hora: use useLiveFilter com FilterColumnsModal/FilterSidebarDialog (ramo D4 = D4FilterPanel).",
  "portal-fixed":
    "usa createPortal com 'fixed inset-0' no mesmo arquivo. Para flutuante use D4Layer (d4-layer.tsx); para janela modal use a Janela da base (ui/dialog).",
  "select-cru":
    "usa <select> cru. Use a peça Escolha da D4 (chega na Entrega 2).",
  "dialogo-nativo":
    "usa window.confirm/prompt/alert. Para confirmar use useConfirm (hooks/use-confirm); para avisar use D4Callout ou toastWithUndo (d4-toast.ts).",
};

const RULE_KEYS = Object.keys(RULES) as RuleKey[];

function isExcluded(rel: string): boolean {
  if (/\.(test|spec)\.tsx?$/.test(rel) || rel.endsWith(".d.ts")) return true;
  if (/showcase/i.test(rel)) return true;
  return (
    rel.startsWith("src/features/legacy-v1/") ||
    rel.startsWith("src/components/ui/") ||
    rel.startsWith("src/components/crm/d4/")
  );
}

function walk(dir: string, out: string[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(entry.name)) out.push(full);
  }
}

function scanFile(rel: string, text: string): Set<RuleKey> {
  const found = new Set<RuleKey>();
  if (!PREFILTER.test(text)) return found;

  const sf = ts.createSourceFile(
    rel,
    text,
    ts.ScriptTarget.Latest,
    true,
    rel.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

  const declared = new Set<string>();
  const bareCalls = new Set<string>();
  let draftApply = false;
  let liveFilter = false;
  let d4Panel = false;
  let handDialog = false;
  let portal = false;
  let fixed = false;
  let rawSelect = false;
  let windowDialog = false;

  // `onApply={() => setOpen(false)}` só fecha: não é rascunho.
  const onlyCloses = (init: ts.JsxAttribute["initializer"]): boolean => {
    if (!init || !ts.isJsxExpression(init) || !init.expression) return false;
    const fn = init.expression;
    if (!ts.isArrowFunction(fn)) return false;
    let body: ts.Node = fn.body;
    if (ts.isBlock(body)) {
      if (body.statements.length !== 1 || !ts.isExpressionStatement(body.statements[0])) return false;
      body = body.statements[0].expression;
    }
    return (
      ts.isCallExpression(body) &&
      ts.isIdentifier(body.expression) &&
      /^set[A-Z]/.test(body.expression.text) &&
      body.arguments.length === 1 &&
      body.arguments[0].kind === ts.SyntaxKind.FalseKeyword
    );
  };

  const checkOpening = (el: ts.JsxOpeningElement | ts.JsxSelfClosingElement): void => {
    const attrs = new Map<string, ts.JsxAttribute>();
    for (const attr of el.attributes.properties) {
      if (ts.isJsxAttribute(attr) && ts.isIdentifier(attr.name)) attrs.set(attr.name.text, attr);
    }
    const tag = ts.isIdentifier(el.tagName) ? el.tagName.text : "";
    const apply = attrs.get("onApply");
    if (apply && DRAFT_FILTER_ELEMENTS.has(tag) && !onlyCloses(apply.initializer)) draftApply = true;
    const role = attrs.get("role")?.initializer;
    const label = attrs.get("aria-label")?.initializer;
    if (
      role &&
      ts.isStringLiteral(role) &&
      role.text === "dialog" &&
      label &&
      ts.isStringLiteral(label) &&
      /^filtro/i.test(label.text)
    ) {
      handDialog = true;
    }
  };

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      if (ts.isIdentifier(callee) && NATIVE_DIALOGS.has(callee.text)) bareCalls.add(callee.text);
    } else if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      (node.expression.text === "window" || node.expression.text === "globalThis") &&
      NATIVE_DIALOGS.has(node.name.text)
    ) {
      windowDialog = true;
    } else if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (ts.isIdentifier(node.tagName) && node.tagName.text === "select") rawSelect = true;
      checkOpening(node);
    } else if (ts.isIdentifier(node)) {
      if (node.text === "createPortal") portal = true;
      if (node.text === "useLiveFilter") liveFilter = true;
      if (node.text === "D4FilterPanel") d4Panel = true;
      const parent = node.parent;
      if (
        parent &&
        (ts.isVariableDeclaration(parent) ||
          ts.isBindingElement(parent) ||
          ts.isParameter(parent) ||
          ts.isFunctionDeclaration(parent) ||
          ts.isClassDeclaration(parent) ||
          ts.isImportSpecifier(parent) ||
          ts.isImportClause(parent) ||
          ts.isNamespaceImport(parent)) &&
        parent.name === node
      ) {
        declared.add(node.text);
      }
    } else if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      if (FIXED_INSET.test(node.text)) fixed = true;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  if (!liveFilter && (draftApply || (handDialog && !d4Panel))) found.add("filtros-antigos");
  if (portal && fixed) found.add("portal-fixed");
  if (rawSelect) found.add("select-cru");
  // Chamada global de verdade: nome não declarado no arquivo (ex.: `confirm` de useConfirm não conta).
  if (windowDialog || [...bareCalls].some((name) => !declared.has(name))) found.add("dialogo-nativo");
  return found;
}

function scanRepo(): Record<RuleKey, string[]> {
  const files: string[] = [];
  walk(path.join(ROOT, "src"), files);
  const result = Object.fromEntries(RULE_KEYS.map((key) => [key, [] as string[]])) as Record<RuleKey, string[]>;
  for (const abs of files) {
    const rel = path.relative(ROOT, abs).split(path.sep).join("/");
    if (isExcluded(rel)) continue;
    for (const key of scanFile(rel, readFileSync(abs, "utf8"))) result[key].push(rel);
  }
  for (const key of RULE_KEYS) result[key].sort();
  return result;
}

const lists = JSON.parse(readFileSync(LIST_PATH, "utf8")) as Record<RuleKey, string[]>;

describe("trava contra regressão D4 (peças antigas)", () => {
  it("listas com as quatro regras, em ordem alfabética, sem repetição e com caminhos com /", () => {
    const problems: string[] = [];
    for (const key of RULE_KEYS) {
      const list = lists[key];
      if (!Array.isArray(list)) {
        problems.push(`regra ${key}: falta a lista no d4-secondary.guard.json`);
        continue;
      }
      if (new Set(list).size !== list.length) problems.push(`regra ${key}: caminho repetido na lista`);
      if (JSON.stringify([...list].sort()) !== JSON.stringify(list)) {
        problems.push(`regra ${key}: lista fora de ordem alfabética`);
      }
      for (const rel of list) {
        if (rel.includes("\\")) problems.push(`${rel}: use / no caminho`);
      }
    }
    expect(problems.join("\n")).toBe("");
  });

  it("nenhum arquivo novo usa peça antiga, e nenhum da lista deixou de usar", () => {
    const current = scanRepo();
    const problems: string[] = [];
    for (const key of RULE_KEYS) {
      const allowed = new Set(lists[key] ?? []);
      const now = new Set(current[key]);
      for (const rel of current[key]) {
        if (!allowed.has(rel)) problems.push(`${rel}: ${RULES[key]}`);
      }
      for (const rel of allowed) {
        if (!now.has(rel)) {
          problems.push(
            `${rel}: não usa mais ${key} (ou o arquivo não existe). Tire esta linha de src/styles/d4-secondary.guard.json.`,
          );
        }
      }
    }
    expect(problems.join("\n")).toBe("");
    // Varre o repositório inteiro: com a suíte toda em paralelo passa dos 5 s.
  }, 30_000);
});
