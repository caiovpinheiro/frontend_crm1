// @vitest-environment jsdom
/**
 * A biometria fica no Perfil só para quem não abre Segurança: a guarda é a do menu
 * (`buildSettingsNavD4`), sem regra nova.
 */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const who = { role: "MEMBER" as string | null, isSuperAdmin: false, perms: [] as string[] };
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: who.role, isSuperAdmin: who.isSuperAdmin }) }));
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: who.perms } }) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/settings/profile", useRouter: () => ({ push: vi.fn() }) }));

import { useCanOpenSecurityD4 } from "../settings-nav-d4";

const can = (role: string | null, perms: string[], isSuperAdmin = false) => {
  Object.assign(who, { role, perms, isSuperAdmin });
  return renderHook(() => useCanOpenSecurityD4()).result.current;
};

describe("useCanOpenSecurityD4", () => {
  it("administrador abre Segurança", () => expect(can("ADMIN", [])).toBe(true));
  it("super admin abre Segurança", () => expect(can("MEMBER", [], true)).toBe(true));
  it("quem tem settings:security abre", () => expect(can("MEMBER", ["settings:security"])).toBe(true));
  it("atendente sem a permissão não abre", () => expect(can("MEMBER", ["deals:view"])).toBe(false));
  it("gerente sem a permissão não abre", () => expect(can("MANAGER", [])).toBe(false));
});
