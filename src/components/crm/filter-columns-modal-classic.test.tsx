/** @vitest-environment jsdom */
/** FilterColumnsModal — interface CLÁSSICA: fixa o HTML e o comportamento de antes do ramo D4. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }))

import { FilterCategoryColumn, FilterColumnsModal } from "./filter-columns-modal"
import { FilterChip } from "./filter-popover"

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const fns = () => ({ onClose: vi.fn(), onClear: vi.fn(), onApply: vi.fn() })
const ui = (f: ReturnType<typeof fns>, over: Partial<React.ComponentProps<typeof FilterColumnsModal>> = {}) => (
  <FilterColumnsModal open count={2} labelledBy="Filtros de teste" {...f} {...over}>
    <>
      <FilterCategoryColumn title="Status" hint="Dica" icon={<i />}>
        <FilterChip tone="fill" selected onClick={() => {}} count={3}>Ativo</FilterChip>
      </FilterCategoryColumn>
      <FilterCategoryColumn title="Outro" stacked className="extra"><p>corpo</p></FilterCategoryColumn>
    </>
  </FilterColumnsModal>
)

describe("FilterColumnsModal (clássica)", () => {
  it("HTML: duas colunas, com dica e ícone", () => {
    render(ui(fns()))
    expect(document.body.innerHTML).toMatchSnapshot()
  })
  it("HTML: largo, uma coluna, sem filtro", () => {
    render(ui(fns(), { wide: true, count: 0, clearDisabled: true, description: "", title: "Tabulações" }))
    expect(document.body.innerHTML).toMatchSnapshot()
  })
  it("fechado não põe nada na página", () => {
    render(ui(fns(), { open: false }))
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })
  it("botões: Limpar, Aplicar, Cancelar, X, Esc e fundo", () => {
    const f = fns()
    render(ui(f))
    expect(document.body.style.overflow).toBe("hidden")
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }))
    expect(f.onClear).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }))
    expect(f.onApply).toHaveBeenCalledTimes(1)
    expect(f.onClose).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }))
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }))
    fireEvent.keyDown(document, { key: "Escape" })
    fireEvent.mouseDown(document.querySelector('[aria-hidden="true"].absolute')!)
    expect(f.onClose).toHaveBeenCalledTimes(4)
  })
})
