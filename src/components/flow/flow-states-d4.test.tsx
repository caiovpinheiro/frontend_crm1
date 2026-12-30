/** @vitest-environment jsdom */
/** Vazio e erro do editor de fluxo (D4): textos do protótipo d4-fx.js (emptyHtml) e estado de erro. */
import { render, screen, cleanup } from "@testing-library/react"
import { ReactFlowProvider } from "@xyflow/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { FlowOverlaysD4, FlowPlaceholderD4 } from "./flow-editor-d4"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

afterEach(cleanup)

describe("Editor de fluxo (D4): estados", () => {
  it("vazio: mesmo título e texto do protótipo", () => {
    render(
      <ReactFlowProvider>
        <FlowOverlaysD4 empty onFit={() => {}} />
      </ReactFlowProvider>,
    )
    expect(screen.getByText("Esta automação ainda não tem passos")).toBeTruthy()
    expect(
      screen.getByText(
        "Arraste um bloco da paleta à esquerda, ou puxe uma conexão do gatilho, para criar o primeiro passo do fluxo.",
      ),
    ).toBeTruthy()
  })

  it("erro: título, mensagem e Tentar de novo", () => {
    render(<FlowPlaceholderD4 state="error" message="Falha de rede" onRetry={() => {}} />)
    expect(screen.getByText("Não foi possível abrir o fluxo")).toBeTruthy()
    expect(screen.getByText("Falha de rede")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy()
  })

  it("não encontrada: leva de volta à lista, sem Tentar de novo", () => {
    render(<FlowPlaceholderD4 state="error" notFound message="Automação não encontrada." onRetry={() => {}} />)
    expect(screen.getByText("Automação não encontrada")).toBeTruthy()
    expect(screen.getByText("Volte à lista para escolher outra automação.")).toBeTruthy()
    expect(screen.getByRole("link", { name: "Voltar a Automações" }).getAttribute("href")).toBe("/automations")
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull()
  })

  it("carregando: título do cabeçalho", () => {
    render(<FlowPlaceholderD4 state="loading" />)
    expect(screen.getByText("Carregando fluxo…")).toBeTruthy()
  })
})
