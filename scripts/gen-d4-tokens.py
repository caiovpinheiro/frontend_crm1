"""Gera src/styles/d4-tokens.css a partir dos tokens base do protótipo D4
(repositório bwipo-d4-prototipo, pasta site/).

Uso: python scripts/gen-d4-tokens.py <prototipo>/site src/styles/d4-tokens.css <sha_do_prototipo>
Só variáveis CSS (--*). :root -> :root.ui-d4 ; escuro -> :root.ui-d4.dark, :root.ui-d4.v2-dark.
"""
import re
import sys

site, out_path, sha = sys.argv[1], sys.argv[2], sys.argv[3]
EXCLUDE = {"--font-sans", "--font-mono"}  # produção usa next/font (--font-sans-next)

LIGHT = ":root.ui-d4"
DARK = ":root.ui-d4.dark,\n:root.ui-d4.v2-dark"


def strip_comments(s: str) -> str:
    return re.sub(r"/\*.*?\*/", "", s, flags=re.S)


def map_selector(sel: str) -> str | None:
    parts = [p.strip() for p in sel.split(",")]
    if all(p in (":root",) for p in parts):
        return LIGHT
    if any(p in (".dark", ".v2-dark", ":root[data-theme=dark]") for p in parts):
        return DARK
    return None  # seletor que não é de tema: fora


def decls(body: str) -> list[tuple[str, str]]:
    res = []
    for m in re.finditer(r"(--[\w-]+)\s*:\s*([^;]+);", body):
        name, value = m.group(1), " ".join(m.group(2).split())
        if name not in EXCLUDE:
            res.append((name, value))
    return res


def blocks(css: str):
    """Rende (media|None, seletor, corpo) para blocos de 1 nível e @media."""
    css = strip_comments(css)
    i = 0
    while i < len(css):
        m = re.compile(r"\s*([^{}]+?)\s*\{").match(css, i)
        if not m:
            break
        head = m.group(1).strip()
        j = m.end()
        if head.startswith("@media"):
            depth, k = 1, j
            while depth:
                if css[k] == "{":
                    depth += 1
                elif css[k] == "}":
                    depth -= 1
                k += 1
            inner = css[j : k - 1]
            for _, sel, body in blocks(inner):
                yield head, sel, body
            i = k
        elif head.startswith("@"):
            # @import etc. sem bloco tratado aqui
            k = css.index("}", j) + 1
            i = k
        else:
            k = css.index("}", j)
            yield None, head, css[j:k]
            i = k + 1


def from_file(path: str, text: str | None = None):
    text = text if text is not None else open(path, encoding="utf-8").read()
    # @import solto no topo (sem bloco) atrapalha o parser
    text = re.sub(r"@import\s+url\([^)]*\)[^;]*;", "", text)
    text = re.sub(r"@import\s+[\"'][^\"']*[\"'][^;]*;", "", text)
    for media, sel, body in blocks(text):
        mapped = map_selector(sel)
        d = decls(body)
        if mapped and d:
            yield media, mapped, d


sources = []
sources.append(("base.css", list(from_file(f"{site}/base.css"))))
sources.append(("tokens-novos.css", list(from_file(f"{site}/tokens-novos.css"))))
html = open(f"{site}/proto/d4.html", encoding="utf-8").read()
first_style = re.search(r"<style>(.*?)<\/style>", html, flags=re.S).group(1)
# só o trecho de tokens do núcleo (antes de "═══ Base ═══")
core = first_style.split("/* ═══ Base ═══ */")[0]
sources.append(("proto/d4.html (núcleo)", list(from_file("", core))))

out = []
out.append(
    "/* ══════════════════════════════════════════════════════════════════\n"
    "   Tokens da nova interface (D4 · Cartões vivos) — migração Fase 1.\n"
    "   Valem SÓ com a classe `ui-d4` no <html> (chave em Perfil → Nova interface,\n"
    "   ver src/lib/ui-variant.ts). Sem a classe, nada aqui se aplica.\n"
    "\n"
    "   Gerado do protótipo bwipo-d4-prototipo@" + sha + ", só variáveis CSS, na\n"
    "   ordem em que o protótipo carrega: base.css → tokens-novos.css → núcleo do\n"
    "   d4.html. Fontes ficam de fora (a produção já usa Geist via next/font).\n"
    "   Especificidade: :root.ui-d4 (0,2,0) vence :root/.dark/.v2-dark da produção;\n"
    "   o escuro (0,3,0) vence o claro. Não editar à mão valor de token: corrigir\n"
    "   no protótipo e gerar de novo com scripts/gen-d4-tokens.py.\n"
    "   ══════════════════════════════════════════════════════════════════ */\n"
)
for name, items in sources:
    out.append(f"\n/* ── {name} ── */\n")
    for media, sel, d in items:
        body = "".join(f"  {n}: {v};\n" for n, v in d)
        block = f"{sel} {{\n{body}}}\n"
        if media:
            block = f"{media} {{\n" + "".join(
                "  " + line if line else line for line in block.splitlines(True)
            ) + "}\n"
        out.append(block)

open(out_path, "w", encoding="utf-8", newline="\n").write("".join(out))
n = sum(len(d) for _, items in sources for _, _, d in items)
names = {nm for _, items in sources for _, _, d in items for nm, _ in d}
print(f"declarações: {n}  tokens distintos: {len(names)}")
