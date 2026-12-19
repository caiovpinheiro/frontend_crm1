/** @vitest-environment jsdom */
/** FilterSidebarDialog — interface CLÁSSICA: fixa o HTML e o comportamento de antes do ramo D4. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }))

import { FilterSidebarDialog, type FilterSidebarGroup } from "./filter-sidebar-dialog"

afterEach(() => cleanup())
const Ico = ({ className }: { className?: string }) => <i className={className} />
const groups: FilterSidebarGroup[] = [
  { id: "a", label: "Status", hint: "Dica A", icon: Ico, count: 2, body: <p>corpo A</p> },
  { id: "b", label: "Dono", hint: "Dica B", icon: Ico, count: 0, body: <p>corpo B</p> },
]
const fns = () => ({ onClose: vi.fn(), onClear: vi.fn() })

describe("FilterSidebarDialog (clássica)", () => {
  it("HTML e troca de tópico", () => {
    render(<FilterSidebarDialog open {...fns()} clearDisabled={false} groups={groups} ariaLabel="Filtros do painel" />)
    expect(document.body.innerHTML).toMatchSnapshot()
    fireEvent.click(screen.getByRole("button", { name: /Dono/ }))
    expect(screen.queryByText("corpo A")).toBeNull()
    expect(screen.getByText("corpo B")).toBeTruthy()
  })
  it("fechado ou sem grupos não mostra nada", () => {
    render(<FilterSidebarDialog open={false} {...fns()} clearDisabled groups={groups} />)
    render(<FilterSidebarDialog open {...fns()} clearDisabled groups={[]} />)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })
  it("Limpar, Aplicar (só fecha), X, Esc e fundo", () => {
    const f = fns()
    render(<FilterSidebarDialog open {...f} clearDisabled={false} groups={groups} />)
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }))
    expect(f.onClear).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }))
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }))
    fireEvent.keyDown(document, { key: "Escape" })
    fireEvent.mouseDown(document.querySelector('[aria-hidden="true"].absolute')!)
    expect(f.onClose).toHaveBeenCalledTimes(4)
  })
})
