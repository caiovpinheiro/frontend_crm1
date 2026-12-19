/** @vitest-environment jsdom */
/** Peças de filter-popover — interface CLÁSSICA: fixa o HTML e o comportamento de antes do ramo D4. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }))

import { FilterCheckRow, FilterChip, FilterModalShell, FilterRadioRow, FilterSegmentedTablist } from "./filter-popover"

afterEach(() => cleanup())
const nada = () => {}

describe("peças de filtro (clássica)", () => {
  it("HTML das etiquetas, linhas e abas", () => {
    render(
      <div>
        <FilterChip selected={false} onClick={nada}>a</FilterChip>
        <FilterChip selected onClick={nada} count={2}>b</FilterChip>
        <FilterChip selected={false} onClick={nada} tone="fill" dotColor="#ff0000" count={0}>c</FilterChip>
        <FilterChip selected onClick={nada} tone="fill" dotColor="#ff0000">d</FilterChip>
        <FilterChip selected onClick={nada} dot="bg-primary">e</FilterChip>
        <FilterRadioRow selected onClick={nada} trailing={<b>1</b>}>f</FilterRadioRow>
        <FilterRadioRow selected={false} onClick={nada}>g</FilterRadioRow>
        <FilterCheckRow checked onClick={nada} trailing={<b>2</b>}>h</FilterCheckRow>
        <FilterCheckRow checked={false} onClick={nada}>i</FilterCheckRow>
        <FilterSegmentedTablist tabs={[{ id: "x", label: "X", badge: 2 }, { id: "y", label: "Y", icon: <i /> }]} value="x" onChange={nada} />
      </div>,
    )
    expect(document.body.innerHTML).toMatchSnapshot()
  })
  it("HTML da janela FilterModalShell, estreita e larga", () => {
    const p = { onClose: nada, onClear: nada, onApply: nada }
    render(<FilterModalShell {...p} count={1} labelledBy="Filtros do funil"><p>corpo</p></FilterModalShell>)
    expect(document.body.innerHTML).toMatchSnapshot()
    cleanup()
    render(<FilterModalShell {...p} wide clearDisabled extraFooter={<button>Salvar filtro</button>}><p>corpo</p></FilterModalShell>)
    expect(document.body.innerHTML).toMatchSnapshot()
  })
  it("FilterModalShell: botões, Esc, fundo e portalRef", () => {
    const f = { onClose: vi.fn(), onClear: vi.fn(), onApply: vi.fn(), portalRef: vi.fn() }
    render(<FilterModalShell {...f}><p>corpo</p></FilterModalShell>)
    expect(f.portalRef).toHaveBeenCalledWith(screen.getByRole("dialog"))
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }))
    expect(f.onClear).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }))
    expect(f.onApply).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }))
    fireEvent.keyDown(document, { key: "Escape" })
    fireEvent.mouseDown(document.querySelector('[aria-hidden="true"].absolute')!)
    expect(f.onClose).toHaveBeenCalledTimes(3)
  })
})
