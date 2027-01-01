/**
 * Catraca das peças da nova interface (D4): sem a classe `ui-d4` no <html>
 * nada de d4-pieces.css se aplica, e o arquivo não redefine tokens (eles moram
 * em d4-tokens.css, gerado do protótipo).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

/** Peças da D4: o arquivo principal e os blocos por tela (mesmas regras). */
const PIECE_FILES = ["d4-overlays.css", "d4-pieces.css", "d4-lista.css", "d4-choices.css", "d4-filters.css", "d4-period.css", "d4-page.css", "d4-reports.css", "d4-campanha-nova.css", "d4-distribution.css", "d4-ficha.css", "d4-ficha-produtos.css", "d4-campos.css", "d4-filtros-salvos.css", "d4-respostas.css", "d4-automacoes.css", "d4-escala-janelas.css", "d4-bolhas.css", "d4-moldura.css", "d4-contatos.css", "d4-pipeline.css", "d4-agentes.css", "d4-automacoes-f.css", "d4-fluxo-f.css", "d4-demandas.css", "d4-ligacoes.css", "d4-email.css", "d4-email-regras.css", "d4-config-j1.css", "d4-config-j2.css", "d4-config-o1.css", "d4-lote-k1.css", "d4-config-s1.css", "d4-save-bar.css", "d4-config-s2.css", "d4-config-o2.css", "d4-flow-editor.css", "d4-janelas-s3.css", "d4-permissoes.css", "d4-config-s1-mobile.css"];
const css = PIECE_FILES.map((f) =>
  readFileSync(join(__dirname, f), "utf8"),
).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");

/** Vírgula dentro de `:is(a, b)` não separa seletores. */
function splitSelectors(sel: string): string[] {
  let depth = 0;
  const out = [""];
  for (const ch of sel) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) out.push("");
    else out[out.length - 1] += ch;
  }
  return out.map((s) => s.trim());
}

/** Seletores dos blocos de declaração (ignora os cabeçalhos de @media). */
function selectors(): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].replace(/^[\s\S]*@media[^{]*$/, "").trim();
    if (sel) out.push(...splitSelectors(sel));
  }
  return out;
}

describe("d4-pieces.css", () => {
  it("celular: alvos de toque divididos pela escala, só até 767px", () => {
    const mobile = (file: string, rule: string) => {
      const at = file.indexOf(rule);
      expect(at, rule).toBeGreaterThan(-1);
      expect(file.lastIndexOf("@media (max-width: 767px) {", at), rule).toBeGreaterThan(file.lastIndexOf("\n}", at));
    };
    mobile(css, ".ui-d4 .d4-mv-o { min-height: calc(34px / var(--d-scale, 1)); }");
    mobile(css, ".ui-d4 .d4-mv-won, .ui-d4 .d4-mv-lost { height: calc(34px / var(--d-scale, 1)); }");
    mobile(css, ".ui-d4 .d4-msg-emo { flex: none; width: max(34px, calc(32px / var(--d-scale, 1)));");
    mobile(css, ".ui-d4 .d4-own-seg { height: calc(28px / var(--d-scale, 1) + 8px); }");
    mobile(css, ".ui-d4 .d4-scope-seg { height: calc(28px / var(--d-scale, 1) + 8px); }");
  });

  it("todo seletor depende da classe ui-d4", () => {
    const sels = selectors();
    expect(sels.length).toBeGreaterThan(20);
    const fora = sels.filter((s) => !s.startsWith(`.${UI_D4_CLASS} `));
    expect(fora).toEqual([]);
  });

  it("só estiliza classes e atributos próprios da D4", () => {
    const alvo = selectors().map((s) => s.slice(UI_D4_CLASS.length + 2));
    const fora = alvo.filter((s) => !/^(a|button)?\.d4-|^\[data-d4-/.test(s));
    expect(fora).toEqual([]);
  });

  it("pílula de data fixa da Inbox tem faixa de fundo (não atravessa o 1º item)", () => {
    const m = css.match(
      /\.ui-d4 \.d4-ix-thread > \[data-sticky-day-bar\] > div::before\s*\{([^}]*)\}/,
    );
    expect(m).not.toBeNull();
    expect(m![1]).toMatch(/z-index:\s*-1/);
    // A faixa tem a cor do fundo da página (--d-canvas).
    expect(m![1]).toMatch(/var\(--d-canvas\)/);
  });

  it("contorno de foco do campo de mensagem: nenhum contêiner entre ele e a página recorta", () => {
    const m = css.match(/([^{}]*\.d4-ix-page,[^{}]*)\{ overflow: visible; \}/);
    expect(m).not.toBeNull();
    for (const alvo of [
      '.ui-d4 [data-d4-part="sbody"]:has(> .d4-ix-page)', // Bwipo Chat e Grupos WhatsApp
      '.ui-d4 .d4-ix[data-aside="true"] > :nth-child(3)', // lateral da Inbox
      ".ui-d4 .d4-dws-c > div:has(> .d4-ix-conv)", // detalhe do negócio
      ".ui-d4 .d4-fl-host[data-fl-deal] .d4-fl-chat", // Flow
    ]) expect(m![1]).toContain(alvo);
    // Flow: o painel fechado fica fora da grade, então na horizontal ela continua recortando.
    expect(css).toMatch(/\.d4-fl-host\[data-fl-deal\] \.d4-fl-main \{ overflow-x: clip; \}/);
  });

  it("não redefine tokens fora do prefixo --d4-", () => {
    const decl = [...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
    expect(decl.filter((d) => !d.startsWith("--d4-"))).toEqual([]);
  });

  it("Kanban: as tags do card encolhem com reticências e não passam da borda", () => {
    expect(css).toMatch(/\.d4-deal > \.d4-tags \.d4-tag \{ display: block; flex: 0 1 auto; min-width: 0;/);
  });

  it("Kanban denso: colunas dividem a largura até 340px e não espremem o card (mínimo 264px)", () => {
    expect(css).toMatch(/\.ui-d4 \.d4-col \{ flex: 1 1 0; width: auto; min-width: 264px; max-width: 340px;/);
    expect(css).not.toMatch(/min-width: 296px/);
  });

  it("coluna do Kanban: '22% do valor do funil' inteiro; só a coluna estreita (até 250px) fica com '22%' (protótipo)", () => {
    expect(css).not.toMatch(/\n\.ui-d4 \.d4-col-sum-x \{/);
    expect(css).toMatch(/@container kcol \(max-width: 250px\) \{\s*\.ui-d4 \.d4-col-sum-x, \.ui-d4 \.d4-deal-num, \.ui-d4 \.d4-deal-prod \{ position: absolute;/);
  });

  it("card do Kanban: linha 'Próxima ação' com altura própria e desligável em Campos do card", () => {
    expect(css).toMatch(/\.ui-d4 \.d4-deal > \.d4-kc-next \{[^}]*height: var\(--d4-kc-next\)/);
    expect(css).toMatch(/\[data-d4-kc-off~="next"\] \.d4-kc-next/);
  });

  it("card no quadro: altura mínima = soma das linhas ligadas em Campos do card (protótipo), sem zerar ao desligar uma", () => {
    expect(css).toMatch(/\.ui-d4 \.d4-board \.d4-deal \{\s*min-height: calc\(2 \* var\(--d4-kc-pad\) \+ var\(--d4-kc-top\)/);
    expect(css).toMatch(/var\(--d4-kc-on-next, 1\) \* \(var\(--d4-kc-next\) \+ var\(--d4-kc-gap\)\)/);
    expect(css).toMatch(/\.ui-d4 \[data-d4-kc-off~="next"\] \{ --d4-kc-on-next: 0; \}/);
    expect(css).not.toMatch(/\[data-d4-kc-off\] \.d4-deal \{ min-height: 0; \}/);
  });

  it("Kanban: cartão fora da tela não é calculado, menos o que passa da altura mínima", () => {
    // Fora da tela a altura vem só do min-height: o cartão com "Campos do card" é mais alto e não pode entrar.
    const regras = [...css.matchAll(/([^{}]+)\{([^{}]*content-visibility[^{}]*)\}/g)]
      .filter((m) => m[1].includes(".d4-deal"))
      .map((m) => `${m[1].trim()} {${m[2]}}`);
    expect(regras).toEqual([".ui-d4 .d4-board .d4-deal:not(:has(> .d4-kc-flds)) { content-visibility: auto; }"]);
  });

  it("cabeçalho padrão: filtros, visões e ação principal só perdem o texto no passo de aperto de cada um, e ele segue no leitor", () => {
    const passo = (n: number, alvo: string) =>
      expect(css).toMatch(new RegExp(`\\.ui-d4 \\.d4-std\\[data-d4-tight~="${n}"\\] ${alvo} > span[^{}]*\\{ position: absolute; width: 1px;`));
    passo(1, "\\.d4-ph-find \\.d4-per-trigger");
    passo(1, "\\.d4-ph-find \\.d4-fbtn");
    passo(2, "\\.d4-ph-modes \\.d4-seg-item:has\\(> svg\\)");
    passo(3, "\\.d4-ph-do > \\.d4-btn-primary");
    expect(css).toMatch(/\.ui-d4 \.d4-std \.d4-psum-i\[data-off\] \{ position: absolute;/);
  });

  it("lista com seleção: \"Selecionar todos\" tem coluna própria, então a caixa nunca cobre o nome da coluna", () => {
    for (const f of ["contacts", "companies"]) {
      const tela = readFileSync(join(__dirname, `../app/(app)/${f}/client-page.tsx`), "utf8");
      expect(tela, f).toMatch(/"36px"/);
      expect(tela, f).toMatch(/"d4-stbl-ck"/);
    }
    // a caixa fica no fluxo da grade: só no celular vai para o canto do cartão
    const antesDoCelular = css.slice(css.indexOf(".ui-d4 .d4-stbl-ck {"), css.indexOf(".ui-d4 .d4-stbl-wrap { overflow-x: visible; }"));
    expect(antesDoCelular).not.toMatch(/\.d4-stbl-ck[^{}]*\{[^}]*position: absolute/);
  });

  it("celular: a regra que esconde o nome do segmento não pesa mais que a das telas que o mostram (Tarefas, Dashboard, Empresas)", () => {
    expect(css).toMatch(/\.ui-d4 \.d4-seg-item:where\(:has\(> svg\)\) > span \{ position: absolute;/);
    expect(css).not.toMatch(/\.ui-d4 \.d4-seg-item:has\(> svg\) > span/);
    expect(css).toMatch(/\.ui-d4 \.d4-tk-views > \.d4-seg-item > span \{ position: static;/);
  });

  it("cabeçalho padrão: nenhuma tela arruma o computador por conta própria", () => {
    expect(css).not.toMatch(/\.d4-lview|\.d4-psum-x|\.d4-pipe-list|\.d4-lst-sv/);
  });

  it("cabeçalho da conversa com a IA atendendo: os botões perdem o texto antes de o nome do contato sumir", () => {
    const bloco = (max: number) => css.match(new RegExp(`@container d4conv \\(max-width: ${max}px\\) \\{\\s*((?:[^{}]+\\{[^{}]*\\}\\s*)*)\\}`))?.[1] ?? "";
    // A 1440 com a lateral aberta a conversa tem 656px: Assumir, Encerrar e o responsável já estão só com o ícone.
    expect(bloco(1080)).toMatch(/\.d4-ix-take \{ width: 36px;/);
    expect(bloco(1080)).toMatch(/\.d4-ix-take > span \{ position: absolute;/);
    expect(bloco(840)).toMatch(/\.d4-ix-take ~ \.d4-ix-resolve \{ width: 36px;/);
    expect(bloco(780)).toMatch(/:has\(> \.d4-ix-take\) \.d4-ix-own-n \{ position: absolute;/);
    expect(bloco(560)).toMatch(/\.d4-ix-take ~ \.d4-ix-side \{ width: 36px;/);
    // Some da tela, não do leitor.
    expect(bloco(1080) + bloco(840) + bloco(780) + bloco(560)).not.toMatch(/display: none/);
  });

  it("textos do cabeçalho da conversa e das tags encurtam com reticências, nunca no meio da palavra", () => {
    expect(css).toMatch(/@container d4who \(max-width: 370px\) \{\s*[^}]*> \.d4-ix-num \{ position: absolute;/);
    expect(css).toMatch(/@container d4who \(max-width: 230px\) \{\s*[^}]*> \.d4-channel-chip \{ width: 24px;/);
    expect(css).toMatch(/\.d4-tag:not\(:has\(> \*\)\) \{ display: inline-block;/);
  });
});
