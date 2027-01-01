/** @vitest-environment jsdom */
/** Filtro de Contatos: na D4 cada clique aplica o MESMO valor que o botão "Aplicar" da clássica. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { useState, type ComponentProps } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ d4: true }))
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/contacts",
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "authenticated" }) }))
vi.mock("@/features/directory-v2/use-directory-omnisearch", () => ({
  useContactsOmnisearch: () => ({ items: [], isLoading: false, waitingDebounce: false, query: "" }),
}))

import { ContactsSearchFilterBar } from "../client-page"

type Props = ComponentProps<typeof ContactsSearchFilterBar>
type Next = Parameters<Props["onApply"]>[0]
const tags = [
  { id: "t1", name: "VIP", color: "#ff0000", contactCount: 3 },
  { id: "t2", name: "Retorno", color: null, contactCount: 1 },
] as unknown as Props["tags"]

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
    const [f, setF] = useState<Next>({ sortBy: "createdAt", sortOrder: "desc", tagIds: [] })
    return (
      <ContactsSearchFilterBar
        search="" onSearch={() => {}} tags={tags} {...f} activeCount={f.tagIds.length}
        onClear={() => { onClear(); setF((p) => ({ ...p, tagIds: [] })) }}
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
const estado = () => within(screen.getByRole("dialog")).getByRole("status")
const etiqueta = (n: RegExp) => screen.getByRole("button", { name: n })

describe("filtro de Contatos", () => {
  it("clássica: nada aplica antes do botão; D4: aplica na hora com o mesmo valor", async () => {
    const c = monta(false)
    await abre()
    fireEvent.click(etiqueta(/^VIP/))
    fireEvent.click(etiqueta(/^Nome \(A/))
    expect(c.onApply).not.toHaveBeenCalled()
    fireEvent.click(etiqueta(/^Aplicar filtros/))
    expect(c.onApply).toHaveBeenCalledTimes(1)
    const doBotao = c.onApply.mock.calls[0][0]
    cleanup()

    const d = monta(true)
    await abre()
    fireEvent.click(etiqueta(/^VIP/))
    expect(d.onApply).toHaveBeenCalledExactlyOnceWith({ sortBy: "createdAt", sortOrder: "desc", tagIds: ["t1"] })
    fireEvent.click(etiqueta(/^Nome \(A/))
    await tick()
    expect(d.onApply).toHaveBeenCalledTimes(2)
    expect(d.onApply.mock.calls[1][0]).toEqual(doBotao)
    expect(screen.getByRole("dialog")).toBeTruthy()
    fireEvent.click(etiqueta(/^Concluir/))
    await tick()
    expect(d.onApply).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("D4: a busca de tags fica ao marcar; Limpar tudo zera sem reaplicar", async () => {
    const d = monta(true)
    await abre()
    const busca = screen.getByPlaceholderText("Localizar tags...") as HTMLInputElement
    fireEvent.change(busca, { target: { value: "vi" } })
    fireEvent.click(etiqueta(/^VIP/))
    await tick()
    expect(busca.value).toBe("vi")
    expect(estado().textContent).toBe("1 filtro ativo")
    // A API de contatos não filtra por canal, valor nem ação vencida.
    expect(screen.queryByText(/Canal de origem|Valor mínimo|Só atrasados|Dado pendente/)).toBeNull()
    expect(etiqueta(/^Sem responsável/)).toBeTruthy()
    fireEvent.click(etiqueta(/^Limpar tudo/))
    await tick()
    expect(d.onClear).toHaveBeenCalledTimes(1)
    expect(d.onApply).toHaveBeenCalledTimes(1)
    expect(estado().textContent).toBe("Nenhum filtro ativo")
    expect(etiqueta(/^VIP/).getAttribute("aria-pressed")).toBe("false")
  })
})
