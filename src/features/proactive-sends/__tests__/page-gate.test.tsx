/** @vitest-environment jsdom */
/** A página /settings/proactive-sends só mostra o painel a quem tem `settings:proactive_sends`. */
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  role: "MEMBER" as string,
  isSuperAdmin: false,
  perms: [] as string[],
}));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: h.role, isSuperAdmin: h.isSuperAdmin }) }));
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: h.perms }, isLoading: false }) }));
vi.mock("@/app/(app)/settings/_v2-shell", () => ({
  SETTINGS_HUB_BACK: { href: "/settings", label: "Configurações" },
  SettingsV2Shell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/features/proactive-sends/components/proactive-sends-panel", () => ({ ProactiveSendsPanel: () => <div>painel</div> }));
vi.mock("@/components/crm/app-loading", () => ({ AppLoading: () => <div>carregando</div> }));

import ProactiveSendsClientPage from "@/app/(app)/settings/proactive-sends/client-page";

afterEach(() => cleanup());

describe("trava da página", () => {
  it("sem a permissão: mensagem de acesso negado, sem painel (URL direta)", () => {
    h.role = "MANAGER";
    h.perms = ["settings:security"];
    render(<ProactiveSendsClientPage />);
    expect(screen.getByRole("alert").textContent).toMatch(/não tem permissão/);
    expect(screen.queryByText("painel")).toBeNull();
  });

  it("com a permissão: painel", () => {
    h.role = "MEMBER";
    h.perms = ["settings:proactive_sends"];
    render(<ProactiveSendsClientPage />);
    expect(screen.getByText("painel")).toBeTruthy();
  });
});
