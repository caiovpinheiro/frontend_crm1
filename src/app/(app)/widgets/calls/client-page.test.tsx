/** @vitest-environment jsdom */
/** "Discar" na tela de Ligações: desligado e com o selo na nova interface; a clássica não tem o botão. */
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
  CALLS_PENDING: "Dado pendente",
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

it("nova interface no computador: Discar desligado com a explicação, e o Dado pendente dele no ⋯", () => {
  document.documentElement.classList.add(UI_D4_CLASS);
  page();
  const dial = screen.getByRole<HTMLButtonElement>("button", { name: "Discar" });
  expect(dial.disabled).toBe(true);
  expect(dial.title).toMatch(/Ainda não é possível discar/);
  expect(screen.queryByText("Dado pendente")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Mais ações de ligações" }));
  const item = screen.getByRole("menuitem", { name: /Discar/ });
  expect((item as HTMLButtonElement).disabled).toBe(true);
  expect(item.textContent).toContain("Dado pendente");
  // Sincronizar virou o atualizar do cabeçalho; as configurações seguem no ⋯.
  expect(screen.getByRole("button", { name: "Sincronizar com a Api4com" }).closest(".d4-ph-do")).toBeTruthy();
  expect(screen.getByRole("menuitem", { name: /Configurações do softphone/ })).toBeTruthy();
});

it("nova interface no celular: Discar desligado, com o selo ao lado e a explicação nos dois", () => {
  document.documentElement.classList.add(UI_D4_CLASS);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("760"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  page();
  const dial = screen.getByRole<HTMLButtonElement>("button", { name: "Discar" });
  const badge = screen.getByText("Dado pendente");
  expect(dial.disabled).toBe(true);
  expect(badge.nextElementSibling).toBe(dial);
  expect(dial.title).toMatch(/Ainda não é possível discar/);
  expect(badge.title).toBe(dial.title);
  fireEvent.click(dial);
  expect(document.querySelector("dialog")).toBeNull();
});

it("clássica: sem Discar e sem selo, como na produção", () => {
  page();
  expect(screen.getByText("Sincronizar")).toBeTruthy();
  expect(screen.queryByText("Discar")).toBeNull();
  expect(screen.queryByText("Dado pendente")).toBeNull();
});
