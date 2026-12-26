/** @vitest-environment jsdom */
/** Filtro da Inbox: na D4 cada clique aplica o MESMO valor que o "Aplicar filtros" da clássica; aba e busca de tags ficam. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

const h = vi.hoisted(() => ({ d4: true }))
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }))
vi.mock("@/hooks/use-media-query", () => ({ useIsDesktop: () => true, useIsMobile: () => false }))
vi.mock("@/hooks/use-contact-sources", () => ({ useContactSources: () => ({ data: [] }) }))
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: undefined }) }))
vi.mock("@/features/shared/queries/pipelines", () => ({ usePipelinesQuery: () => ({ data: [] }) }))
vi.mock("@/features/inbox-v2/hooks", () => ({ useTeamUsers: () => ({ data: [] }) }))
vi.mock("@/features/inbox-v2/api", () => ({
  listTags: async () => [
    { id: "t1", name: "VIP", color: "#ff0000" },
    { id: "t2", name: "Retorno", color: null },
  ],
  listInboxFilterChannels: async () => [],
  findCurrentInboxConversationForContact: async () => null,
}))

import { InboxFilterButton } from "../filter-panel"
import type { InboxFilters } from "@/features/inbox-v2/api"

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", "") }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open") }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 60)) })

function monta(d4: boolean) {
  h.d4 = d4
  const onChange = vi.fn<(f: InboxFilters) => void>()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  function Host() {
    const [f, setF] = useState<InboxFilters>({})
    return (
      <InboxFilterButton value={f} onChange={(n) => { onChange(n); setF(n) }} open onOpenChange={() => {}} hideTrigger />
    )
  }
  render(<QueryClientProvider client={client}><Host /></QueryClientProvider>)
  return onChange
}
const abre = () => tick()

describe("filtro da Inbox", () => {
  it("clássica só aplica no botão; D4 aplica na hora, com o mesmo valor", async () => {
    const c = monta(false)
    await abre()
    fireEvent.click(screen.getByRole("button", { name: /^Mais antigas/ }))
    fireEvent.click(screen.getByRole("button", { name: /^Agente$/ }))
    expect(c).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: /Aplicar filtros/ }))
    expect(c).toHaveBeenCalledTimes(1)
    const doBotao = c.mock.calls[0][0]
    cleanup()

    const d = monta(true)
    await abre()
    fireEvent.click(screen.getByRole("radio", { name: /^Mais antigas/ }))
    expect(d).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: /^Agente$/ }))
    expect(d).toHaveBeenCalledTimes(2)
    expect(d.mock.calls[1][0]).toEqual(doBotao)
    expect(screen.getByRole("dialog")).toBeTruthy()
  })

  // O rodapé conta os critérios (sem total de conversas aqui: não se inventa); a coluna de tags tem o próprio status ("N selecionadas").
  const rodape = (dialog: HTMLElement) =>
    within(dialog).getAllByRole("status").find((el) => /critério/.test(el.textContent ?? ""))?.textContent

  it("D4: a busca de tags fica depois de aplicar; Limpar tudo aplica o vazio; ordenar não conta", async () => {
    const d = monta(true)
    await abre()
    const busca = (await screen.findByPlaceholderText("Localizar tags…")) as HTMLInputElement
    fireEvent.change(busca, { target: { value: "vi" } })
    fireEvent.click(await screen.findByRole("button", { name: /^VIP/ }))
    await tick()
    expect(d).toHaveBeenCalledTimes(1)
    expect((screen.getByPlaceholderText("Localizar tags…") as HTMLInputElement).value).toBe("vi")
    const dialog = screen.getByRole("dialog")
    expect(rodape(dialog)).toBe("1 critério")
    fireEvent.click(screen.getByRole("radio", { name: /^Mais antigas/ }))
    await tick()
    expect(rodape(dialog)).toBe("1 critério")
    fireEvent.click(screen.getByRole("button", { name: /^Limpar tudo/ }))
    await tick()
    expect(d).toHaveBeenCalledTimes(3)
    expect(d.mock.calls[2][0]).toEqual({})
    expect(rodape(dialog)).toBe("0 critérios")
  })
})
