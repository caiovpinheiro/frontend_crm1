/** @vitest-environment jsdom */
/** Empresas (D4) sem resultado: com só o segmento escolhido fala em filtros; com texto digitado, em busca. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/companies",
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "authenticated" }) }))
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }))
vi.mock("@/features/directory-v2/use-directory-omnisearch", () => ({
  useCompaniesOmnisearch: () => ({ items: [], isLoading: false, waitingDebounce: false, query: "" }),
  useContactsOmnisearch: () => ({ items: [], isLoading: false, waitingDebounce: false, query: "" }),
}))
vi.mock("@/features/directory-v2/hooks", async (original) => ({
  ...(await original<typeof import("@/features/directory-v2/hooks")>()),
  useCompanies: () => ({ data: { items: [], total: 0 }, isLoading: false, error: null, refetch: vi.fn() }),
  useCompanyStats: () => ({ data: undefined }),
  useCompanyFacets: () => ({ data: undefined }),
}))

import CompaniesPage from "../client-page"

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("segmento sem busca fala em filtros; com busca digitada continua falando em busca", async () => {
  render(<QueryClientProvider client={new QueryClient()}><CompaniesPage /></QueryClientProvider>)
  expect(screen.getByText("Nenhuma empresa ainda")).toBeTruthy()

  fireEvent.click(screen.getAllByRole("button", { name: /^Sem e-mail/ })[0])
  expect(screen.getByText("Nenhuma empresa neste segmento")).toBeTruthy()
  expect(screen.getByText("Limpe os filtros para ver todas as empresas.")).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Limpar busca" })).toBeNull()

  fireEvent.change(screen.getAllByPlaceholderText("Buscar por nome, segmento ou cidade")[0], { target: { value: "Xis" } })
  await act(async () => { await new Promise((r) => setTimeout(r, 600)) })
  expect(screen.getByText("Nenhuma empresa para “Xis”")).toBeTruthy()
  expect(screen.getByText("Confira a grafia ou limpe a busca.")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Limpar busca" }))
  await act(async () => { await new Promise((r) => setTimeout(r, 600)) })
  expect(screen.getByText("Nenhuma empresa ainda")).toBeTruthy()

  fireEvent.click(screen.getAllByRole("button", { name: /^Sem e-mail/ })[0])
  fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }))
  expect(screen.getByText("Nenhuma empresa ainda")).toBeTruthy()
})
