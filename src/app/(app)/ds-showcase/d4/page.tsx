import { notFound } from "next/navigation";

import { isUiD4ToggleEnabled } from "@/lib/ui-variant";

/**
 * Vitrine das peças canônicas da nova interface (D4), K01–K15 da página
 * "Peças sem padrão" do protótipo. Só existe no build com a chave da D4
 * (`NEXT_PUBLIC_UI_D4_TOGGLE=1`, variante dev); na produção é 404 e o
 * `import()` dentro do `if` deixa o código fora do bundle.
 */
export default async function DsD4ShowcasePage() {
  if (isUiD4ToggleEnabled()) {
    const { default: ShowcaseClient } = await import("./showcase-client");
    return <ShowcaseClient />;
  }
  notFound();
}
