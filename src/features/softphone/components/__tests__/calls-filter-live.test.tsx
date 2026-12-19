/** @vitest-environment jsdom */
/** Filtro de ligações: na D4 cada clique aplica o MESMO valor que o "Aplicar" da clássica (período fica de fora). */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ d4: true }))
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }))

import { CallsSearchFilterBar, type CallsFilterState } from "../calls-search-filter-bar"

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
  const onChange = vi.fn<(f: CallsFilterState) => void>()
  function Host() {
    const [f, setF] = useState<CallsFilterState>({ dateFrom: "2026-01-01", dateTo: "2026-01-31" })
    return (
      <CallsSearchFilterBar
        search="" onSearch={() => {}} filters={f}
        onFiltersChange={(n) => { onChange(n); setF(n) }}
      />
    )
  }
  render(<Host />)
  return onChange
}
const abre = async () => {
  fireEvent.click(screen.getByRole("button", { name: /Filtros|Filtrar/ }))
  await tick()
}
const etiqueta = (n: RegExp) => screen.getByRole("button", { name: n })

describe("filtro de ligações", () => {
  it("clássica só aplica no botão; D4 aplica na hora com o mesmo valor e Limpar tudo aplica o vazio", async () => {
    const c = monta(false)
    await abre()
    fireEvent.click(etiqueta(/^Recebidas/))
    fireEvent.click(etiqueta(/^Perdidas/))
    expect(c).not.toHaveBeenCalled()
    fireEvent.click(etiqueta(/^Aplicar filtros/))
    expect(c).toHaveBeenCalledTimes(1)
    const doBotao = c.mock.calls[0][0]
    cleanup()

    const d = monta(true)
    await abre()
    fireEvent.click(etiqueta(/^Recebidas/))
    expect(d).toHaveBeenCalledTimes(1)
    fireEvent.click(etiqueta(/^Perdidas/))
    expect(d).toHaveBeenCalledTimes(2)
    expect(d.mock.calls[1][0]).toEqual(doBotao)
    // a linha de etiquetas do cabeçalho também tem "Limpar tudo"; aqui é o do painel (o último)
    fireEvent.click(screen.getAllByRole("button", { name: /^Limpar tudo/ }).at(-1)!)
    await tick()
    expect(d).toHaveBeenCalledTimes(3)
    expect(d.mock.calls[2][0]).toEqual({ direction: undefined, status: undefined, dateFrom: "2026-01-01", dateTo: "2026-01-31" })
  })
})
