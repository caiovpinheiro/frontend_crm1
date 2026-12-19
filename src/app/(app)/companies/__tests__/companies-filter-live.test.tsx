/** @vitest-environment jsdom */
/** Filtro de Empresas: na D4 cada clique aplica o MESMO valor que o botão "Aplicar" da clássica. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { useState, type ComponentProps } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ d4: true }))
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/companies",
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "authenticated" }) }))
vi.mock("@/features/directory-v2/use-directory-omnisearch", () => ({
  useCompaniesOmnisearch: () => ({ items: [], isLoading: false, waitingDebounce: false, query: "" }),
  useContactsOmnisearch: () => ({ items: [], isLoading: false, waitingDebounce: false, query: "" }),
}))

import { CompaniesSearchFilterBar } from "../client-page"

type Props = ComponentProps<typeof CompaniesSearchFilterBar>
type Next = Parameters<Props["onApply"]>[0]
const facets = { states: ["SP", "RJ"], cities: ["Santos"], industries: ["Saúde"] } as unknown as Props["facets"]

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", "") }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open") }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 40)) })

function monta(d4: boolean) {
  h.d4 = d4
  const onApply = vi.fn<(n: Next) => void>()
  const onClear = vi.fn()
  function Host() {
    const [f, setF] = useState<Next>({ sortBy: "createdAt", sortOrder: "desc", state: "", city: "", industry: "" })
    const count = (f.state ? 1 : 0) + (f.city ? 1 : 0) + (f.industry ? 1 : 0)
    return (
      <CompaniesSearchFilterBar
        search="" onSearch={() => {}} facets={facets}
        sortBy={f.sortBy} sortOrder={f.sortOrder}
        stateFilter={f.state} cityFilter={f.city} industryFilter={f.industry}
        activeCount={count}
        onClear={() => { onClear(); setF((p) => ({ ...p, state: "", city: "", industry: "" })) }}
        onApply={(n) => { onApply(n); setF(n) }}
      />
    )
  }
  render(<Host />)
  return { onApply, onClear }
}
const abre = async () => {
  fireEvent.click(screen.getByRole("button", { name: /Filtros|Filtrar/ }))
  await tick()
}
const etiqueta = (n: RegExp) => screen.getByRole("button", { name: n })

describe("filtro de Empresas", () => {
  it("clássica: nada aplica antes do botão; D4: aplica na hora com o mesmo valor", async () => {
    const c = monta(false)
    await abre()
    fireEvent.click(etiqueta(/^SP$/))
    fireEvent.click(etiqueta(/^Santos$/))
    expect(c.onApply).not.toHaveBeenCalled()
    fireEvent.click(etiqueta(/^Aplicar filtros/))
    expect(c.onApply).toHaveBeenCalledTimes(1)
    const doBotao = c.onApply.mock.calls[0][0]
    cleanup()

    const d = monta(true)
    await abre()
    fireEvent.click(etiqueta(/^SP$/))
    expect(d.onApply).toHaveBeenCalledTimes(1)
    fireEvent.click(etiqueta(/^Santos$/))
    await tick()
    expect(d.onApply).toHaveBeenCalledTimes(2)
    expect(d.onApply.mock.calls[1][0]).toEqual(doBotao)
    expect(screen.getByRole("dialog")).toBeTruthy()
    fireEvent.click(etiqueta(/^Concluir/))
    await tick()
    expect(d.onApply).toHaveBeenCalledTimes(2)
  })

  it("D4: Limpar tudo zera uma vez e o contador acompanha", async () => {
    const d = monta(true)
    await abre()
    fireEvent.click(etiqueta(/^SP$/))
    await tick()
    expect(within(screen.getByRole("dialog")).getByRole("status").textContent).toBe("1 filtro ativo")
    fireEvent.click(etiqueta(/^Limpar tudo/))
    await tick()
    expect(d.onClear).toHaveBeenCalledTimes(1)
    expect(d.onApply).toHaveBeenCalledTimes(1)
    expect(within(screen.getByRole("dialog")).getByRole("status").textContent).toBe("Nenhum filtro ativo")
  })
})
