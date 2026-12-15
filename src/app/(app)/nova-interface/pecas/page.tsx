import { notFound } from "next/navigation";

/**
 * Vitrine das peças canônicas da nova interface (D4), K01–K15 da página
 * "Peças sem padrão" do protótipo. Só dados fictícios, sem mocks de preview.
 *
 * Só existe no build com a chave da D4 (`NEXT_PUBLIC_UI_D4_TOGGLE=1`, variante
 * dev do build-and-deploy). A comparação é literal para o bundler resolver em
 * build time: na produção a rota é 404 e o `import()` sai do bundle.
 * Fica fora de `ds-showcase/` porque aquelas rotas dependem da chave dos mocks
 * de preview, desligada no build do DEV.
 */
export default async function NovaInterfacePecasPage() {
  if (process.env.NEXT_PUBLIC_UI_D4_TOGGLE === "1") {
    const { default: ShowcaseClient } = await import("./showcase-client");
    return <ShowcaseClient />;
  }
  notFound();
}
