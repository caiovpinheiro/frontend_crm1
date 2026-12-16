/**
 * Regressão do React #418 no Pipeline: com `?deal=` o board é renderizado no
 * servidor; a busca e a ordenação iniciais precisam sair da URL também lá,
 * senão o servidor desenha busca vazia e o navegador a da URL (mismatch).
 *
 * Ambiente node do vitest = sem `window`, como na renderização do servidor.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

let params = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useSearchParams: () => params,
}));

import { usePipelineSearchSort } from "../use-pipeline-search-sort";

function Probe() {
  const { search, sortKey } = usePipelineSearchSort();
  return (
    <output>
      {search}|{sortKey}
    </output>
  );
}

describe("usePipelineSearchSort na renderização do servidor", () => {
  it("usa ?q= e ?sort= da URL (igual ao navegador)", () => {
    expect(typeof window).toBe("undefined");
    params = new URLSearchParams("q=44690752&sort=name_az&deal=49330");
    expect(renderToStaticMarkup(<Probe />)).toBe("<output>44690752|name_az</output>");
  });

  it("sem parâmetros: busca vazia e ordenação padrão", () => {
    params = new URLSearchParams("deal=49330");
    expect(renderToStaticMarkup(<Probe />)).toBe("<output>|default</output>");
  });

  it("ordenação inválida na URL cai no padrão", () => {
    params = new URLSearchParams("sort=qualquer");
    expect(renderToStaticMarkup(<Probe />)).toBe("<output>|default</output>");
  });
});
