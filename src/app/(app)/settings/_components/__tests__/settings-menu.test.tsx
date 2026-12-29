import { describe, expect, it, vi } from "vitest";

const redirect = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  redirect,
}));

import AiSettingsPage from "@/app/(app)/settings/ai/page";
import { filterSettingsNav, type Viewer } from "@/lib/nav-visibility";
import { UserRole } from "@/lib/prisma-enum-types";
import { SETTINGS_NAV, SETTINGS_PERSONAL } from "@/lib/settings-nav";

import { buildSettingsNavD4, settingsSectionFor } from "../settings-nav-d4";

const admin: Viewer = { role: UserRole.ADMIN, isSuperAdmin: false, permissions: [] };
const member = (permissions: string[]): Viewer => ({
  role: UserRole.MEMBER,
  isSuperAdmin: false,
  permissions,
});

const classic = (viewer: Viewer) => [...SETTINGS_PERSONAL, ...filterSettingsNav(SETTINGS_NAV, viewer).flatMap((g) => g.items)];
const d4 = (viewer: Viewer) => buildSettingsNavD4(viewer).flatMap((g) => g.items);

describe("menu de Configurações", () => {
  it("Unidades aparece no menu novo (grupo Organização) com org_unit:view", () => {
    const org = buildSettingsNavD4(member(["org_unit:view"])).find((g) => g.id === "organizacao")!;
    expect(org.items.find((i) => i.id === "unidades")).toMatchObject({
      label: "Unidades",
      href: "/settings/unidades",
    });
    expect(settingsSectionFor("/settings/unidades")).toEqual({ group: "Organização", label: "Unidades" });
  });

  it("Unidades some sem a permissão", () => {
    expect(d4(member([])).some((i) => i.id === "unidades")).toBe(false);
    expect(d4({ ...member(["settings:team"]), role: UserRole.MANAGER }).some((i) => i.id === "unidades")).toBe(false);
  });

  it("o menu clássico não ganha Unidades", () => {
    expect(classic(admin).some((i) => i.href === "/settings/unidades")).toBe(false);
  });

  it("Configuração de IA não está em nenhum dos dois menus", () => {
    for (const items of [classic(admin), d4(admin)]) {
      expect(items.some((i) => i.href === "/settings/ai")).toBe(false);
      expect(items.some((i) => i.label === "Configuração de IA")).toBe(false);
    }
  });

  it("/settings/ai leva a Agentes de IA", () => {
    AiSettingsPage();
    expect(redirect).toHaveBeenCalledWith("/ai-agents-v2");
  });
});
