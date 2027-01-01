/**
 * Trava de menus, seletores, datas, tags e dicas da nova interface (D4). Falha se surgir em tela da D4:
 *   1. `<select>` nativo (use SelectNative, SelectSwitch ou D4Select);
 *   2. campo de data nativo (use DateInput ou DatePicker; a HORA continua nativa);
 *   3. menu ou popover caseiro: portal próprio ou caixa presa ao gatilho (use D4Menu, D4Layer ou D4ChoiceLayer);
 *   4. caixa de tags fora do D4TagPicker;
 *   5. `title` nativo em botão ou link só com ícone (envolva com `<D4Tip>`);
 *   6. botão ou link só com ícone sem dica nenhuma (envolva com `<D4Tip label="…">`, o mesmo texto do `aria-label`).
 *      Caixa de marcar, interruptor e opção de menu não contam; o ⋯ de linha de lista usa `D4Menu` sem `tip`.
 * O que está num ramo só da interface atual (`!d4 && …`, depois de `if (d4) return`, componente `…Classic`) não conta.
 * Exceção nova só com o motivo em uma linha. Se a contagem mudou, ajuste a lista.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");

type Rule = "select" | "data" | "popover" | "tags" | "title" | "semdica";
const USE: Record<Rule, string> = {
  select: "<select> nativo: use SelectNative, SelectSwitch ou D4Select.",
  data: "data nativa: use DateInput (components/ui/date-input.tsx) ou DatePicker.",
  popover: "menu/popover caseiro: use D4Menu, D4Layer ou D4ChoiceLayer (components/crm/d4).",
  tags: "caixa de tags própria: use D4TagPicker (components/crm/d4/d4-tag-picker.tsx).",
  title: "title nativo em botão de ícone: envolva com <D4Tip>.",
  semdica: "botão só com ícone sem dica: envolva com <D4Tip label=…>.",
};

const D4_TEST = /^(d4|d4Ui|isD4|d4Active|variant === "d4")$/;

/** O nó está num ramo que só a interface atual desenha? */
function classicOnly(node: ts.Node, sf: ts.SourceFile): boolean {
  const kind = (e: ts.Expression): 1 | -1 | 0 => {
    const t = e.getText(sf).replace(/[()]/g, "");
    if (D4_TEST.test(t)) return 1;
    return /(^|&& )!(d4|d4Ui|isD4)\b/.test(t) || t === 'variant !== "d4"' ? -1 : 0;
  };
  for (let child = node, p = node.parent; p; child = p, p = p.parent) {
    if (ts.isConditionalExpression(p)) {
      const k = kind(p.condition);
      if ((k === 1 && child === p.whenFalse) || (k === -1 && child === p.whenTrue)) return true;
    }
    if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && child === p.right && kind(p.left) === -1) return true;
    if (ts.isIfStatement(p) && child === p.elseStatement && kind(p.expression) === 1) return true;
    if (ts.isBlock(p)) {
      for (const s of p.statements) {
        if (s === child) break;
        if (!ts.isIfStatement(s) || kind(s.expression) !== 1) continue;
        const last = ts.isBlock(s.thenStatement) ? s.thenStatement.statements.at(-1) : s.thenStatement;
        if (last && ts.isReturnStatement(last)) return true;
      }
    }
    if ((ts.isFunctionDeclaration(p) || ts.isVariableDeclaration(p)) && p.name && /Classic/.test(p.name.getText(sf))) return true;
  }
  return false;
}

/** Só ícone dentro (nada de texto nem peça que possa ter texto). */
function iconOnly(n: ts.Node, sf: ts.SourceFile): boolean {
  if (ts.isJsxText(n)) return !n.text.trim();
  if (ts.isJsxSelfClosingElement(n)) return /^(Icon|svg|path)|Icon$/.test(n.tagName.getText(sf));
  if (ts.isJsxElement(n)) {
    const tag = n.openingElement.tagName.getText(sf);
    if (!/^(span|svg|i)$/.test(tag)) return false;
    return /sr-only|d4-sr\b/.test(n.openingElement.getText(sf)) || n.children.every((c) => iconOnly(c, sf));
  }
  if (ts.isJsxExpression(n)) return !n.expression || iconOnly(n.expression, sf);
  if (ts.isParenthesizedExpression(n)) return iconOnly(n.expression, sf);
  if (ts.isConditionalExpression(n)) return iconOnly(n.whenTrue, sf) && iconOnly(n.whenFalse, sf);
  return n.kind === ts.SyntaxKind.NullKeyword;
}

export function scan(name: string, text: string): Record<Rule, number> {
  const out: Record<Rule, number> = { select: 0, data: 0, popover: 0, tags: 0, title: 0, semdica: 0 };
  const sf = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hit = (rule: Rule, n: ts.Node) => {
    if (!classicOnly(n, sf)) out[rule]++;
  };
  const visit = (n: ts.Node): void => {
    const open = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null;
    if (open) {
      const tag = open.tagName.getText(sf);
      const attr = (k: string) =>
        open.attributes.properties.find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(sf) === k)?.initializer?.getText(sf) ?? "";
      if (tag === "select") hit("select", n);
      if (/input/i.test(tag) && tag !== "DateInput" && /"(date|datetime-local|month|week)"/.test(attr("type"))) hit("data", n);
      const cls = attr("className");
      if (/\babsolute\b/.test(cls) && /\b(top-full|bottom-full|top-\[calc\(100%|mt-1)/.test(cls) && /shadow/.test(cls)) hit("popover", n);
      if (/^(Dropdown|Popover|Select|ContextMenu|HoverCard)Primitive\.Content$/.test(tag)) hit("popover", n);
      if (tag === "D4OptionList" && /tags?"/i.test(attr("label"))) hit("tags", n);
      // `<span class="d4-btn">` é o desenho do botão dentro do gatilho de um menu.
      if ((/^(button|a|Link)$/.test(tag) || (tag === "span" && /\bd4-btn\b/.test(cls))) && attr("title") && ts.isJsxElement(n) && n.children.length && n.children.every((c) => iconOnly(c, sf))) {
        const parent = ts.isJsxElement(n.parent) ? n.parent.openingElement.tagName.getText(sf) : "";
        if (!/Tip/.test(parent)) hit("title", n);
      }
    }
    if (open && ts.isJsxElement(n) && /^(button|a|Link|ButtonGlass)$/.test(open.tagName.getText(sf))) {
      const has = (k: string) => open.attributes.properties.some((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === k);
      const role = open.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === "role")?.getText(sf) ?? "";
      const inTip = ts.isJsxElement(n.parent) && /Tip|Tooltip/.test(n.parent.openingElement.tagName.getText(sf));
      const icons = n.children.some((c) => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c) || (ts.isJsxExpression(c) && c.expression)) && n.children.every((c) => iconOnly(c, sf));
      if (icons && !inTip && !has("title") && !has("data-auto-tip") && !/checkbox|switch|radio|menuitem|option/.test(role)) hit("semdica", n);
    }
    if (ts.isCallExpression(n) && /(^|\.)createPortal$/.test(n.expression.getText(sf))) hit("popover", n);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Vitrine interna, painel da administração e testes não são telas da D4. */
const OUTSIDE = /\/showcase\/|\/ds-showcase\/|\(admin\)\/|\/test-utils\//;

/** `arquivo`: [regra, quantos, motivo]. */
const EXCEPTIONS = JSON.parse(readFileSync(path.join(HERE, "d4-menus.guard.json"), "utf8")) as Record<string, Partial<Record<Rule, [number, string]>>>;

describe("menus, seletores, datas, tags e dicas da D4", () => {
  it("nada fora da peça", () => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const file of walk(path.join(ROOT, "src"))) {
      const rel = path.relative(ROOT, file).split(path.sep).join("/");
      if (OUTSIDE.test(rel)) continue;
      const found = scan(file, readFileSync(file, "utf8"));
      for (const rule of Object.keys(USE) as Rule[]) {
        const allowed = EXCEPTIONS[rel]?.[rule]?.[0] ?? 0;
        if (allowed) seen.add(`${rel} ${rule}`);
        if (found[rule] > allowed) problems.push(`${rel}: ${found[rule]} (permitido ${allowed}). ${USE[rule]}`);
        if (found[rule] < allowed) problems.push(`${rel}: agora ${found[rule]} em "${rule}"; baixe a contagem de ${allowed} em src/styles/d4-menus.guard.json.`);
      }
    }
    for (const [rel, rules] of Object.entries(EXCEPTIONS)) {
      for (const [rule, entry] of Object.entries(rules)) {
        if (!entry[1]?.trim()) problems.push(`${rel}: exceção de "${rule}" sem motivo.`);
        if (!seen.has(`${rel} ${rule}`)) problems.push(`${rel}: exceção de "${rule}" para arquivo que não existe mais.`);
      }
    }
    expect(problems.join("\n")).toBe("");
  }, 60_000);

  it("reconhece cada caso e perdoa o ramo da interface atual", () => {
    const tela = (jsx: string) => `export function T() { const d4 = useUiD4Active(); return <div>${jsx}</div>; }`;
    expect(scan("a.tsx", tela("<select />")).select).toBe(1);
    expect(scan("a.tsx", tela("{!d4 && <select />}")).select).toBe(0);
    expect(scan("a.tsx", tela("{d4 ? <X /> : <select />}")).select).toBe(0);
    expect(scan("a.tsx", tela('<D4Input type="date" />')).data).toBe(1);
    expect(scan("a.tsx", tela('<DateInput type="date" /><input type="time" />')).data).toBe(0);
    expect(scan("a.tsx", tela('<div className="absolute top-full shadow-lg" />')).popover).toBe(1);
    expect(scan("a.tsx", tela("{createPortal(<i />, document.body)}")).popover).toBe(1);
    expect(scan("a.tsx", tela("<PopoverPrimitive.Content />")).popover).toBe(1);
    expect(scan("a.tsx", tela('<D4OptionList label="Tags" />')).tags).toBe(1);
    expect(scan("a.tsx", tela('<button title="Editar"><IconPencil /></button>')).title).toBe(1);
    expect(scan("a.tsx", tela('<D4Tip><button title="Editar"><IconPencil /></button></D4Tip>')).title).toBe(0);
    expect(scan("a.tsx", tela('<button title="Editar">Editar</button>')).title).toBe(0);
    expect(scan("a.tsx", tela('<button aria-label="Editar"><IconPencil /></button>')).semdica).toBe(1);
    expect(scan("a.tsx", tela('<D4Tip label="Editar"><button aria-label="Editar"><IconPencil /></button></D4Tip>')).semdica).toBe(0);
    expect(scan("a.tsx", tela('<button role="checkbox" aria-label="Concluída"><IconCheck /></button>')).semdica).toBe(0);
    expect(scan("a.tsx", tela('<button aria-label="Editar">Editar</button>')).semdica).toBe(0);
    expect(scan("a.tsx", "function T() { if (d4) { return <X />; } return <select />; }").select).toBe(0);
  });
});
