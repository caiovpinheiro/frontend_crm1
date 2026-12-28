/** Barra "Alterações não salvas": a falha ao salvar entra no lugar do texto, com os botões à mão. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { D4SaveBar } from "./d4-save-bar";

const noop = () => {};

describe("D4SaveBar", () => {
  it("mostra o aviso de não salvo, Descartar, Salvar e o espaço embaixo", () => {
    const html = renderToStaticMarkup(<D4SaveBar saving={false} onSave={noop} onDiscard={noop} />);
    expect(html).toContain("Alterações não salvas");
    expect(html).toContain("Descartar");
    expect(html).toContain("d4-selbar-gap");
    expect(html).not.toContain('role="alert"');
  });

  it("com erro, avisa dentro da própria barra", () => {
    const html = renderToStaticMarkup(<D4SaveBar saving={false} error="Erro ao salvar." onSave={noop} onDiscard={noop} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Erro ao salvar.");
  });
});
