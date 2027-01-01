/**
 * Trava contra texto de programador na nova interface: dica, aviso ou selo que explica
 * o que falta não cita backend, servidor, API, endpoint nem payload.
 *   - arquivos só da D4 (`*-d4.tsx`, `/d4/`): todo texto;
 *   - arquivos comuns às duas interfaces: só as constantes `*PEND*` e o `why=`.
 * E nenhuma tela traz "Dado pendente": o que o CRM não tem não aparece (decisão do dono, 31/12).
 * Comentário não conta (a leitura é pela árvore de sintaxe). Nome de produto
 * ("Chave de API", "API oficial", "Servidor IMAP") continua valendo.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TECNICO =
  /\b(back-?end|endpoint|payload)\b|\b(o|no|do|pelo) servidor\b|\b(a|da|na|pela) API (ainda|só|não)|ainda não devolve/i;

const PENDENTE = /dados? pendentes?/i;

/** Explicação do que falta: pelo próprio texto, pela constante ou pelo `why=`. */
function pendente(node: ts.Node, text: string): boolean {
  if (PENDENTE.test(text)) return true;
  for (let n: ts.Node | undefined = node.parent; n && !ts.isBlock(n); n = n.parent) {
    if (ts.isVariableDeclaration(n)) return /PEND/.test(n.name.getText());
    if (ts.isJsxAttribute(n)) return n.name.getText() === "why";
  }
  return false;
}

function achados(name: string, source: string): string[] {
  const soD4 = /-d4\.tsx?$|\/d4\//.test(name);
  if (!TECNICO.test(source) && !PENDENTE.test(source)) return [];
  const out: string[] = [];
  const sf = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) || ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      const text = node.text.replace(/\s+/g, " ").trim();
      if (PENDENTE.test(text) || (TECNICO.test(text) && (soD4 || pendente(node, text)))) out.push(`${name}: ${text}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

describe("nova interface sem texto de programador", () => {
  it("reconhece os textos que não podem voltar e deixa passar nome de produto", () => {
    expect(achados("x-d4.tsx", 'const a = <p title="o servidor ainda não tem isto" />;')).toHaveLength(1);
    expect(achados("comum.tsx", 'const X_PENDING = "o perfil não tem cargo no backend";')).toHaveLength(1);
    expect(achados("comum.tsx", 'const t = "Erro no servidor";')).toHaveLength(0);
    expect(achados("comum.tsx", "const a = <b>Dado pendente</b>;")).toHaveLength(1);
    expect(achados("x-d4.tsx", '/* o backend não manda */ const t = "Gerar chave de API";')).toHaveLength(0);
  });

  it("nenhum texto da D4 cita backend, servidor, API, endpoint ou payload", () => {
    const files = (readdirSync(SRC, { recursive: true }) as string[])
      .map((f) => f.split(path.sep).join("/"))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|__tests__\//.test(f));
    expect(files.flatMap((f) => achados(f, readFileSync(path.join(SRC, f), "utf8")))).toEqual([]);
  }, 60_000);
});
