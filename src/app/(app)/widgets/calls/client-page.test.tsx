/** @vitest-environment jsdom */
/** O CRM não disca, não filtra por gravação nem por atendente aqui: nada disso aparece na tela de Ligações. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { UI_D4_CLASS } from "@/lib/ui-variant";

vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: null }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/widgets/calls", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/features/softphone/hooks/use-calls-widget", () => ({ useCallsWidget: () => ({ enabled: true, isLoading: false }) }));
vi.mock("@/features/softphone/api/extensions", () => ({ syncCalls: vi.fn().mockResolvedValue({ created: 0, updated: 0 }) }));
vi.mock("@/features/softphone/components/call-history-timeline", () => ({ CallHistoryTimeline: () => null }));
vi.mock("@/features/softphone/components/calls-search-filter-bar", () => ({ CallsSearchFilterBar: () => null }));
vi.mock("@/features/softphone/components/calls-d4", () => ({
  CALLS_SEGMENTS: [{ id: "all", label: "Todas" }],
  CallsSearchD4: () => null,
  CallsStatusSelectD4: () => null,
  CallsSubtitleD4: () => null,
  CallsToolbarD4: () => null,
  segmentOf: () => "all",
}));

import CallsClientPage from "./client-page";

const page = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CallsClientPage navRail={<nav />} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove(UI_D4_CLASS);
  vi.unstubAllGlobals();
});

const semPendencias = () => {
  for (const t of ["Discar", "Só com gravação", "Filtrar por atendente", "Dado pendente"]) expect(screen.queryByText(t)).toBeNull();
};

it("nova interface no computador: sem Discar nem filtros que não existem; Sincronizar e Configurações ficam", () => {
  document.documentElement.classList.add(UI_D4_CLASS);
  page();
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de ligações" }));
  semPendencias();
  // Sincronizar virou o atualizar do cabeçalho; as configurações seguem no ⋯.
  expect(screen.getByRole("button", { name: "Sincronizar com a Api4com" }).closest(".d4-ph-do")).toBeTruthy();
  expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Configurações do softphone"]);
});

it("nova interface no celular: sem Discar; Período, Sincronizar e Configurações no ⋯", () => {
  document.documentElement.classList.add(UI_D4_CLASS);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  page();
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de ligações" }));
  semPendencias();
  for (const n of [/Período/, /Sincroniz/, /Configurações do softphone/]) expect(screen.getByRole("menuitem", { name: n })).toBeTruthy();
});

it("clássica: sem Discar e sem selo, como na produção", () => {
  page();
  expect(screen.getByText("Sincronizar")).toBeTruthy();
  expect(screen.queryByText("Discar")).toBeNull();
  expect(screen.queryByText("Dado pendente")).toBeNull();
});
