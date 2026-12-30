/** @vitest-environment jsdom */
/**
 * Lupa do cabeçalho do Dashboard na nova interface: abre a paleta "Buscar ou ir para"
 * (a mesma `D4Cmdk` da Inbox, Contatos e Empresas) e o Esc devolve o foco à lupa.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/lib/page-mock-mode", () => ({
  isPageMockMode: () => false,
  shouldAutoDemoEmpty: () => false,
}));
vi.mock("@/lib/preview-mode", () => ({ isPreviewMode: () => false }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({
    status: "authenticated",
    data: { user: { id: "u1", organizationId: "o1", role: "ADMIN" } },
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: () => undefined, push: () => undefined, prefetch: () => undefined }),
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/features/sidebar/hooks", () => ({ useSidebarPreferences: () => ({ data: undefined }) }));
vi.mock("@/hooks/use-my-permissions", () => ({
  useMyPermissions: () => ({ data: { permissions: ["nav:dashboard", "nav:inbox"] } }),
}));
vi.mock("@/features/widgets/hooks", () => ({ useActiveWidgetSlugs: () => ({ data: undefined }) }));
vi.mock("@/hooks/use-theme-v2", () => ({ useThemeV2: () => ({ theme: "light", toggle: vi.fn() }) }));

import DashboardV2ClientPage from "@/app/(app)/dashboard/_v2-client";
import { resetDashboardRemoteForTests } from "@/features/dashboard-v2/dashboard-persist";
import { resetServiceAvailabilityForTests } from "@/features/dashboard-v2/service-availability";

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  resetDashboardRemoteForTests();
  resetServiceAvailabilityForTests();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/dashboard");
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("min-width: 1024px"),
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/pipelines")) return json([]);
      if (url.includes("/api/users") || url.includes("/api/settings/departments")) return json([]);
      return json({});
    }),
  );
});

afterEach(() => {
  cleanup();
  resetDashboardRemoteForTests();
  resetServiceAvailabilityForTests();
  vi.unstubAllGlobals();
});

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  render(<DashboardV2ClientPage navRail={<div />} />, { wrapper });
}

const paleta = () => screen.queryByRole("dialog", { name: "Buscar ou ir para" });

describe("Dashboard D4: lupa do cabeçalho", () => {
  it("um clique abre a paleta e o Esc fecha e devolve o foco à lupa", async () => {
    mount();
    const lupa = await screen.findByRole("button", { name: "Buscar ou ir para" });
    expect((lupa as HTMLButtonElement).disabled).toBe(false);
    expect(lupa.hasAttribute("title")).toBe(false);
    expect(screen.queryByRole("button", { name: "Busca global" })).toBeNull();

    lupa.focus();
    fireEvent.click(lupa);
    expect(paleta()).not.toBeNull();
    expect(lupa.getAttribute("aria-expanded")).toBe("true");
    const campo = screen.getByRole("combobox", { name: /Buscar contatos/ });
    expect(document.activeElement).toBe(campo);

    fireEvent.keyDown(campo, { key: "Escape" });
    expect(paleta()).toBeNull();
    await act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    expect(document.activeElement).toBe(lupa);
  });
});

describe("Dashboard D4 no celular", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: /max-width: 76[07]px/.test(query),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }));
  });

  it("Adicionar card e Organizar ficam no menu ⋯; organizando, aparece Concluir", async () => {
    mount();
    const more = await screen.findByRole("button", { name: "Mais ações do dashboard" });
    expect(screen.queryByRole("button", { name: "Organizar" })).toBeNull();
    fireEvent.click(more);
    expect(screen.getByRole("menuitem", { name: "Adicionar card" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Organizar" }));
    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    expect(screen.getByRole("button", { name: "Mais ações do dashboard" })).toBeTruthy();
  });

  it("Atendimentos: o relógio sai do cabeçalho e fica dentro de Filtrar", async () => {
    mount();
    fireEvent.click(await screen.findByRole("tab", { name: "Atendimentos" }));
    expect(screen.queryByRole("group", { name: "Relógio dos tempos" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filtrar" }));
    // `<dialog>` simulado no jsdom fica fora da árvore acessível: busca pelo texto.
    fireEvent.click(screen.getByText("Corrido"));
    expect(document.querySelector(".d4-dz-head")!.textContent).toContain("relógio corrido");
  });
});
