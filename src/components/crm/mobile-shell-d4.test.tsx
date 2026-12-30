/** @vitest-environment jsdom */
/** Barra do topo do celular (D4): a lupa do protótipo (.mtop) abre a paleta e o foco volta para ela. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/inbox" }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { name: "Ana Souza" } }, status: "authenticated" }) }));
vi.mock("@/components/crm/agent-status", () => ({ AgentStatusPopup: () => null, useAgentStatusAutoPrompt: () => {} }));
vi.mock("@/components/crm/agent-status-context", () => ({ useSharedAgentStatus: () => ({ status: "ONLINE", setStatus: vi.fn() }) }));
vi.mock("@/components/crm/mobile-more-sheet", () => ({ MobileMoreSheet: () => null }));
vi.mock("@/components/crm/org-switcher-dialog", () => ({ OrgSwitcherDialog: () => null }));
vi.mock("@/components/layout/nav-message-alerts", () => ({ useNavMessageAlerts: () => ({}), navAlertForHref: () => ({ count: 0 }) }));
vi.mock("@/hooks/use-organization", () => ({ useOrganization: () => ({ data: { name: "Clínica Sorriso" } }) }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: "MEMBER", isSuperAdmin: false, isManagerUp: false, ready: true }) }));
vi.mock("@/features/sidebar/hooks", () => ({ useSidebarPreferences: () => ({ data: undefined }) }));
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: ["nav:inbox"] } }) }));
vi.mock("@/features/widgets/hooks", () => ({ useActiveWidgetSlugs: () => ({ data: undefined }) }));
vi.mock("@/hooks/use-theme-v2", () => ({ useThemeV2: () => ({ theme: "light", toggle: vi.fn() }) }));

import { MobileShellD4 } from "./mobile-shell-d4";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => {
  cleanup();
});

describe("MobileShellD4", () => {
  it("lupa no topo, antes do sino e do perfil, abre a paleta; Esc fecha e devolve o foco à lupa", async () => {
    render(<QueryClientProvider client={new QueryClient()}><MobileShellD4 /></QueryClientProvider>);
    const top = document.querySelector("header.d4-mtop")!;
    const lupa = screen.getByRole("button", { name: "Buscar ou ir para" });
    expect(top.contains(lupa)).toBe(true);
    // Lote G: lupa, sino (notificações) e perfil, nesta ordem.
    const sino = lupa.nextElementSibling as HTMLElement | null;
    expect(sino?.getAttribute("aria-label")).toMatch(/^Notificações/);
    expect(sino?.nextElementSibling?.className).toContain("d4-mtop-me");
    lupa.focus();
    fireEvent.click(lupa);
    expect(screen.getByRole("dialog", { name: "Buscar ou ir para" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Buscar ou ir para" })).toBeNull();
    await act(async () => { await new Promise((r) => requestAnimationFrame(() => r(null))); });
    expect(document.activeElement).toBe(lupa);
  });

  it("plano da empresa sem dado: '—' com selo; Mais só escurece o fundo e Criar continua com desfoque", () => {
    render(<QueryClientProvider client={new QueryClient()}><MobileShellD4 /></QueryClientProvider>);
    const plan = document.querySelector(".d4-mtop-plan")!;
    expect(plan.textContent).toBe("— Dado pendente");
    expect(plan.querySelector(".d4-badge")?.getAttribute("title")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mais" }));
    expect(document.querySelector(".d4-sheet-wrap")!.hasAttribute("data-nav")).toBe(true);
    cleanup();
    render(<QueryClientProvider client={new QueryClient()}><MobileShellD4 /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Criar" }));
    expect(document.querySelector(".d4-sheet-wrap")!.hasAttribute("data-nav")).toBe(false);
  });
});
