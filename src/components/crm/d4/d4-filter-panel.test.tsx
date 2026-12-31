/** @vitest-environment jsdom */
/** Painel de filtros da D4: base, ramos D4 das peças antigas e `useLiveFilter`. */
import { readdirSync, readFileSync } from "node:fs"

import { act, cleanup, fireEvent, render, renderHook, screen, within } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ d4: true }))
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }))

import { D4FilterPanel } from "@/components/crm/d4/d4-filter-panel"
import { FilterCategoryColumn, FilterColumnsModal } from "@/components/crm/filter-columns-modal"
import { FilterCheckRow, FilterChip, FilterModalShell, FilterRadioRow } from "@/components/crm/filter-popover"
import { FilterSidebarDialog } from "@/components/crm/filter-sidebar-dialog"
import { useLiveFilter } from "@/hooks/use-live-filter"

beforeEach(() => {
  h.d4 = true
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", "") }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open") }
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 40)) })
const fns = () => ({ onClose: vi.fn(), onClear: vi.fn(), onApply: vi.fn() })

describe("painel de filtros (D4)", () => {
  it("janela com nome, contador, grupos, rodapé; Esc fecha e o foco volta", async () => {
    function Host() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Filtrar</button>
          <FilterColumnsModal open={open} onClose={() => setOpen(false)} onApply={() => setOpen(false)} onClear={() => {}} count={2} labelledBy="Filtros de teste">
            <FilterCategoryColumn title="Status" hint="Dica" count={1}>
              <FilterChip selected onClick={() => {}}>Ativo</FilterChip>
            </FilterCategoryColumn>
          </FilterColumnsModal>
        </>
      )
    }
    render(<Host />)
    const gatilho = screen.getByText("Filtrar")
    gatilho.focus()
    fireEvent.click(gatilho)
    await tick()
    const dlg = screen.getByRole("dialog", { name: "Filtros de teste" })
    expect(within(dlg).getByRole("status").textContent).toBe("2 filtros ativos")
    expect(within(dlg).getByRole("group", { name: "Status" }).dataset.on).toBe("true")
    expect(document.activeElement).toBe(within(dlg).getByRole("button", { name: "Ativo" }))
    expect(within(dlg).queryByRole("button", { name: /Cancelar|Aplicar/ })).toBeNull()
    fireEvent.keyDown(document.activeElement!, { key: "Escape" })
    await tick()
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(document.activeElement).toBe(gatilho)
  })

  it("Limpar tudo desligado sem filtro; Concluir chama onApply; Limpar do grupo segura o foco no cartão", async () => {
    const f = fns()
    const limpaGrupo = vi.fn()
    const ui = (count: number) => (
      <FilterColumnsModal open {...f} count={count} clearDisabled={count === 0}>
        <FilterCategoryColumn title="Tags" count={count} onClear={limpaGrupo}><p>x</p></FilterCategoryColumn>
      </FilterColumnsModal>
    )
    const { rerender } = render(ui(0))
    await tick()
    const tudo = screen.getByRole("button", { name: "Limpar tudo" })
    expect(tudo.getAttribute("aria-disabled")).toBe("true")
    expect(screen.getByRole("status").textContent).toBe("Nenhum filtro ativo")
    expect(screen.queryByRole("button", { name: "Limpar Tags" })).toBeNull()
    fireEvent.click(tudo)
    expect(f.onClear).not.toHaveBeenCalled()
    rerender(ui(1))
    expect(screen.getByRole("status").textContent).toBe("1 filtro ativo")
    fireEvent.click(screen.getByRole("button", { name: "Limpar Tags" }))
    expect(limpaGrupo).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "Tags" }))
    fireEvent.click(tudo)
    expect(f.onClear).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Concluir" }))
    expect(f.onApply).toHaveBeenCalledTimes(1)
    expect(f.onClose).not.toHaveBeenCalled()
  })

  it("sem caixa e contagem no subtítulo só para quem pede; o padrão continua com caixa e rodapé", async () => {
    const f = fns()
    const ui = (on: boolean) => (
      <FilterColumnsModal open {...f} count={0} countInSubtitle={on}>
        <FilterCategoryColumn title="Tags" plain={on}><p>x</p></FilterCategoryColumn>
      </FilterColumnsModal>
    )
    const { rerender } = render(ui(true))
    await tick()
    expect(screen.getByRole("group", { name: "Tags" }).className).toBe("d4-fp-card d4-fp-plain")
    const status = screen.getAllByText("Nenhum filtro ativo")
    expect(status).toHaveLength(1)
    expect(status[0].closest('[data-d4-part="dlg-head"]')).toBeTruthy()
    rerender(ui(false))
    expect(screen.getByRole("group", { name: "Tags" }).className).toBe("d4-fp-card")
    expect(screen.getByText("Cada escolha já vale na lista.")).toBeTruthy()
    expect(screen.getByText("Nenhum filtro ativo").closest('[data-d4-part="dlg-foot"]')).toBeTruthy()
  })

  it("das telas, só Contatos pede grupo sem caixa e contagem no subtítulo; por tópicos, só o Dashboard", async () => {
    const files = (readdirSync("src", { recursive: true }) as string[]).filter((p) => p.endsWith(".tsx") && !p.endsWith(".test.tsx"))
    const uses = (re: RegExp) => files.filter((p) => re.test(readFileSync(`src/${p}`, "utf8")))
    expect(uses(/<FilterCategoryColumn\s+plain\b/)).toEqual(["app/(app)/contacts/client-page.tsx"])
    expect(uses(/^\s+countInSubtitle$/m)).toEqual(["app/(app)/contacts/client-page.tsx"])
    expect(uses(/<FilterSidebarDialog[\s\S]*?\sstacked=\{\{/)).toEqual(["features/dashboard-v2/components/dashboard-filters.tsx"])
    const g = { id: "A", label: "A", hint: "", icon: () => <i />, count: 0, body: <p>a</p> }
    const base = { open: true, onClose: vi.fn(), onClear: vi.fn(), clearDisabled: true, groups: [g] }
    const { rerender } = render(<FilterSidebarDialog {...base} />)
    await tick()
    expect(screen.getByRole("group", { name: "A" }).className).toBe("d4-fp-card")
    rerender(<FilterSidebarDialog {...base} stacked={{ subtitle: "Negócios", search: { value: "", onChange: vi.fn() } }} />)
    expect(screen.getByRole("group", { name: "A" }).className).toBe("d4-fp-card d4-fp-plain")
  })

  it("abre em janela; folha lateral só para quem pede (Contatos)", async () => {
    const painel = () => screen.getByRole("dialog").querySelector('[data-d4-part="dlg-panel"]')!
    const ui = (sheet?: boolean) => <FilterColumnsModal open {...fns()} count={0} sheet={sheet}><FilterCategoryColumn title="A"><p>x</p></FilterCategoryColumn></FilterColumnsModal>
    const { rerender } = render(ui())
    await tick()
    expect(painel().classList.contains("d4-fp-sheet")).toBe(false)
    rerender(ui(true))
    expect(painel().classList.contains("d4-fp-sheet")).toBe(true)
    const raiz = `${process.cwd()}/src`
    const telas = (readdirSync(raiz, { recursive: true }) as string[]).filter(
      (f) => f.endsWith(".tsx") && !f.includes(".test.") && /<FilterColumnsModal[^>]*?\n\s+sheet\n/.test(readFileSync(`${raiz}/${f}`, "utf8").replace(/=>/g, "")),
    )
    expect(telas).toEqual(["app/(app)/contacts/client-page.tsx"])
  })

  it("tópicos viram cartões, todos à vista", async () => {
    const onClose = vi.fn()
    const g = (id: string, count: number) => ({ id, label: id, hint: "dica", icon: () => <i />, count, body: <p>corpo {id}</p> })
    render(<FilterSidebarDialog open onClose={onClose} onClear={vi.fn()} clearDisabled={false} groups={[g("A", 2), g("B", 0)]} ariaLabel="Filtros do painel" />)
    await tick()
    expect(screen.getByText("corpo A")).toBeTruthy()
    expect(screen.getByText("corpo B")).toBeTruthy()
    expect(screen.getByRole("status").textContent).toBe("2 filtros ativos")
    fireEvent.click(screen.getByRole("button", { name: "Concluir" }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("marcado nunca é só cor: papel certo e ✓", () => {
    render(
      <>
        <FilterChip selected onClick={() => {}} count={3} tone="fill">Um</FilterChip>
        <FilterChip selected={false} onClick={() => {}}>Dois</FilterChip>
        <FilterCheckRow checked onClick={() => {}}>Três</FilterCheckRow>
        <FilterRadioRow selected onClick={() => {}}>Quatro</FilterRadioRow>
      </>,
    )
    const um = screen.getByRole("button", { name: /Um/ })
    expect(um.getAttribute("aria-pressed")).toBe("true")
    expect(um.querySelector("svg")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Dois" }).querySelector("svg")).toBeNull()
    expect(screen.getByRole("checkbox", { name: "Três" }).getAttribute("aria-checked")).toBe("true")
    expect(screen.getByRole("radio", { name: "Quatro" }).getAttribute("aria-checked")).toBe("true")
  })

  it("FilterModalShell mantém miolo, botão extra e portalRef", async () => {
    const f = fns()
    const portalRef = vi.fn()
    render(<FilterModalShell {...f} wide count={1} labelledBy="Filtros do funil" portalRef={portalRef} extraFooter={<button>Salvar filtro</button>}><p>miolo</p></FilterModalShell>)
    await tick()
    expect(portalRef).toHaveBeenCalledWith(screen.getByRole("dialog", { name: "Filtros do funil" }))
    expect(screen.getByText("miolo")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Salvar filtro" })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Concluir" }))
    expect(f.onApply).toHaveBeenCalledTimes(1)
  })
})

/** O rodapé é um só: "Limpar tudo" · (Salvar filtro) · ação. No celular, na mesma linha, salvo nas telas que o protótipo empilha. */
describe("rodapé de Filtrar, igual em todas as telas", () => {
  const RAIZ = `${process.cwd()}/src`
  const PECAS = /^components\/crm\/(d4\/d4-filter-panel|filter-columns-modal|filter-sidebar-dialog|filter-popover)\.tsx$/
  /** [tela, janela, texto da abertura da tag] de todas as telas com Filtrar. */
  const usos = (readdirSync(RAIZ, { recursive: true }) as string[])
    .filter((f) => f.endsWith(".tsx") && !f.includes(".test.") && !f.includes("/showcase/") && !PECAS.test(f))
    .flatMap((f) => {
      const texto = readFileSync(`${RAIZ}/${f}`, "utf8")
      return [...texto.matchAll(/<(D4FilterPanel|FilterColumnsModal|FilterSidebarDialog|FilterModalShell)\n([\s\S]*?)\n\s*\/?>\n/g)].map((m) => [f, m[2], texto] as const)
    })
  const telas = (re: RegExp) => usos.filter(([, tag]) => re.test(tag)).map(([f]) => f).sort()
  const botoes = () => [...screen.getByRole("dialog").querySelectorAll('[data-d4-part="dlg-foot"] > button')].map((b) => b.textContent)
  const painel = () => screen.getByRole("dialog").querySelector('[data-d4-part="dlg-panel"]')!

  it("mesmos botões, na mesma ordem, em qualquer variante", async () => {
    const p = { open: true, onClose: vi.fn(), onClear: vi.fn(), count: 1, children: <p>x</p> }
    const { rerender } = render(<D4FilterPanel {...p} />)
    await tick()
    for (const v of [{}, { stacked: true }, { sheet: true, countInSubtitle: true }, { criteriaFoot: { one: "a", many: "b", none: "c" }, windowed: true }, { funnelFoot: {} }]) {
      rerender(<D4FilterPanel {...p} {...v} />)
      expect(botoes()).toEqual(["Limpar tudo", "Concluir"])
      expect(painel().classList.contains("d4-fp-pile"), JSON.stringify(v)).toBe(Object.keys(v).length > 0)
    }
    rerender(<D4FilterPanel {...p} funnelFoot={{}} extraFooter={<button>Salvar filtro</button>} />)
    expect(botoes()).toEqual(["Limpar tudo", "Salvar filtro", "Concluir"])
    rerender(<D4FilterPanel {...p} needsApply />)
    expect(botoes()).toEqual(["Limpar tudo", "Aplicar"])
  })

  it("só as telas do protótipo empilham; tela nova cai na mesma linha", () => {
    expect(usos.length).toBeGreaterThanOrEqual(16)
    expect(telas(/^\s*(stacked|sheet|criteriaFoot|funnelFoot)\b/m)).toEqual([
      "app/(app)/contacts/client-page.tsx",
      "components/pipeline/kanban-filters/v2/variant-modal-three-col.tsx",
      "features/dashboard-v2/components/dashboard-filters.tsx",
      "features/inbox-v2/extras/filter-panel.tsx",
    ])
  })

  it('"Aplicar" só na tela que guarda a escolha até o botão', () => {
    expect(telas(/^\s*needsApply$/m)).toEqual(["app/(app)/widgets/distribution/distribution-logs-list.tsx"])
    // Quem manda o rascunho no botão sem `useLiveFilter` precisa de `needsApply`.
    for (const [f, tag, texto] of usos) {
      const guarda = /function handleApply\(\) \{\s*onApply\(draft\)/.test(texto) && !/useLiveFilter\(/.test(texto)
      expect(/^\s*needsApply$/m.test(tag), f).toBe(guarda)
    }
  })

  it("celular: a linha é dividida por igual e só `d4-fp-pile` a quebra", () => {
    const css = readFileSync(`${RAIZ}/styles/d4-filters.css`, "utf8")
    const regras = css.split("\n").filter((l) => /d4-fp-foot[^{]*> button/.test(l)).map((l) => l.trim())
    const pe = ".d4-fp-foot.d4-fp-foot.d4-fp-foot > button"
    expect(regras).toEqual([
      `.ui-d4 .d4-fp ${pe} { flex: 1 1 0; width: auto; min-width: 0; padding-inline: 12px; }`,
      `.ui-d4 .d4-fp-pile ${pe}:last-child { order: 1; flex: 1 1 100%; }`,
      `.ui-d4 .d4-fp-pile ${pe}:not(:last-child) { order: 2; }`,
    ])
  })
})

describe("useLiveFilter", () => {
  type F = { ids: string[]; min: string; max: string }
  const inicial: F = { ids: [], min: "", max: "" }
  const isValid = (f: F) => !f.min || !f.max || Number(f.min) <= Number(f.max)
  const usa = (onApply: (f: F) => void) =>
    renderHook(() => {
      const [draft, setDraft] = useState(inicial)
      return { draft, ...useLiveFilter({ draft, setDraft, onApply, isValid }) }
    })
  const liga = (id: string) => (p: F) => ({ ...p, ids: [...p.ids, id] })

  it("clássica: só muda o rascunho", () => {
    h.d4 = false
    const onApply = vi.fn()
    const { result } = usa(onApply)
    act(() => { result.current.change(liga("a")); result.current.change(liga("b")) })
    expect(result.current.draft.ids).toEqual(["a", "b"])
    expect(onApply).not.toHaveBeenCalled()
  })

  it("D4: uma chamada por clique, somando cliques do mesmo quadro", () => {
    const onApply = vi.fn()
    const { result } = usa(onApply)
    act(() => { result.current.change(liga("a")); result.current.change(liga("b")) })
    expect(onApply.mock.calls.map(([f]) => f.ids)).toEqual([["a"], ["a", "b"]])
    expect(result.current.draft.ids).toEqual(["a", "b"])
  })

  it("D4: digitação espera 300 ms; clique no meio leva o texto junto e não repete", () => {
    vi.useFakeTimers()
    const onApply = vi.fn()
    const { result } = usa(onApply)
    act(() => result.current.change((p) => ({ ...p, min: "1" }), { typing: true }))
    act(() => result.current.change((p) => ({ ...p, min: "12" }), { typing: true }))
    expect(onApply).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(300) })
    expect(onApply).toHaveBeenCalledExactlyOnceWith({ ids: [], min: "12", max: "" })
    act(() => result.current.change((p) => ({ ...p, min: "15" }), { typing: true }))
    act(() => result.current.change(liga("a")))
    act(() => { vi.advanceTimersByTime(1000) })
    expect(onApply).toHaveBeenCalledTimes(2)
    expect(onApply).toHaveBeenLastCalledWith({ ids: ["a"], min: "15", max: "" })
  })

  it("D4: mínimo maior que máximo fica no rascunho; cancelar e sair derrubam a espera", () => {
    vi.useFakeTimers()
    const onApply = vi.fn()
    const { result, unmount } = usa(onApply)
    act(() => result.current.change((p) => ({ ...p, min: "9", max: "5" }), { typing: true }))
    expect(result.current.draft.min).toBe("9")
    act(() => { vi.advanceTimersByTime(1000) })
    act(() => result.current.change((p) => ({ ...p, max: "10" }), { typing: true }))
    act(() => result.current.cancel())
    act(() => { vi.advanceTimersByTime(1000) })
    act(() => result.current.change((p) => ({ ...p, max: "11" }), { typing: true }))
    unmount()
    vi.advanceTimersByTime(1000)
    expect(onApply).not.toHaveBeenCalled()
  })
})
