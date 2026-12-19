import type { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Interfaces secundárias — Showcase",
  description: "Catálogo das peças da nova interface: camada, janela, confirmação, painel, menu, campos, estados e passos.",
}

/**
 * Tela só de desenvolvimento/preview, com o mesmo acesso de `/showcase`: o
 * `import()` fica dentro do `if` com a chave de build para o bundler descartar
 * o ramo (e os dados de exemplo) na produção.
 */
export default async function InterfacesShowcaseRoute() {
  if (process.env.NEXT_PUBLIC_PREVIEW_MOCKS_BUNDLED === "true") {
    const { default: ClientPage } = await import("./client-page")
    return <ClientPage />
  }
  notFound()
}
