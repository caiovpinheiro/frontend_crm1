/** @vitest-environment jsdom */
/** Item aceso no menu de Configurações da nova interface: caminho e âncora. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ path: "/settings/notifications" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
vi.mock("next/link", () => ({
  default: ({ onClick, ...p }: React.ComponentProps<"a">) => (
    <a
      {...p}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
      }}
    />
  ),
}));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: "ADMIN", isSuperAdmin: false }) }));
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: [] } }) }));

import { SettingsNavD4 } from "../settings-nav-d4";

beforeEach(() => {
  nav.path = "/settings/notifications";
  window.history.replaceState(null, "", "/settings/notifications");
});
afterEach(cleanup);
const lit = () => [...document.querySelectorAll('[aria-current="page"] .d4-setnav-t')].map((e) => e.textContent);

it("sem âncora acende Notificações; com a âncora, só Alertas do inbox", () => {
  render(<SettingsNavD4 />);
  expect(lit()).toEqual(["Notificações"]);
  act(() => {
    window.history.replaceState(null, "", "/settings/notifications#alertas-do-inbox");
    window.dispatchEvent(new Event("hashchange"));
  });
  expect(lit()).toEqual(["Alertas do inbox"]);
  act(() => {
    window.history.replaceState(null, "", "/settings/notifications#outra");
    window.dispatchEvent(new Event("hashchange"));
  });
  expect(lit()).toEqual(["Notificações"]);
});

it("abrir direto no cartão e clicar no menu também valem", () => {
  window.history.replaceState(null, "", "/settings/notifications#alertas-do-inbox");
  render(<SettingsNavD4 />);
  expect(lit()).toEqual(["Alertas do inbox"]);
  fireEvent.click(screen.getByRole("link", { name: /^Notificações/ }));
  expect(lit()).toEqual(["Notificações"]);
  fireEvent.click(screen.getByRole("link", { name: /^Alertas do inbox/ }));
  expect(lit()).toEqual(["Alertas do inbox"]);
});

it("Aparência tem rota própria e Motivos de perda fecha o grupo Vendas", () => {
  nav.path = "/settings/appearance";
  render(<SettingsNavD4 />);
  expect(lit()).toEqual(["Aparência"]);
  const vendas = screen.getByRole("group", { name: "Vendas" });
  expect([...vendas.querySelectorAll(".d4-setnav-t")].at(-1)?.textContent).toBe("Motivos de perda");
});
