/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  role: "MEMBER" as string | null,
  isSuperAdmin: false,
  permissions: undefined as string[] | undefined,
}));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: h.role, isSuperAdmin: h.isSuperAdmin }) }));
vi.mock("@/hooks/use-my-permissions", () => ({
  useMyPermissions: () => ({ data: h.permissions ? { permissions: h.permissions } : undefined }),
}));

import { D4SeeIn, D4SeeInNav } from "./d4-see-in";

beforeEach(() => {
  h.role = "MEMBER";
  h.isSuperAdmin = false;
  h.permissions = [];
});
afterEach(cleanup);

describe("D4SeeIn", () => {
  it("sem destino é só o texto; com href é link; com onSelect é botão", () => {
    const { container, rerender } = render(<D4SeeIn screen="Departamentos" />);
    expect(container.textContent).toBe("Veja em Departamentos");
    expect(container.querySelector("a, button")).toBeNull();

    rerender(<D4SeeIn screen="Destinatários" href="#lista" />);
    expect(screen.getByRole("link", { name: "Destinatários" }).getAttribute("href")).toBe("#lista");

    const onSelect = vi.fn();
    rerender(<D4SeeIn screen="Departamentos" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "Departamentos" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("D4SeeInNav: atalho só para quem vê a tela no menu", () => {
  it.each([
    ["automations", "Automações", "/automations", "nav:automations"],
    ["distribution", "Distribuição", "/widgets/distribution", "nav:distribution"],
    ["contacts", "Contatos", "/contacts", "nav:contacts"],
  ] as const)("%s", (to, title, href, key) => {
    const { container, rerender } = render(<D4SeeInNav to={to} />);
    expect(container.textContent).toBe(`Veja em ${title}`);
    expect(screen.queryByRole("link")).toBeNull();
    h.permissions = [key];
    rerender(<D4SeeInNav to={to} newTab />);
    const link = screen.getByRole("link", { name: title });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("templates do WhatsApp: gestor e administrador, como no menu de Configurações", () => {
    const { rerender } = render(<D4SeeInNav to="whatsapp-templates" />);
    expect(screen.queryByRole("link")).toBeNull();
    h.role = "MANAGER";
    rerender(<D4SeeInNav to="whatsapp-templates" />);
    expect(screen.getByRole("link", { name: "Templates do WhatsApp" }).getAttribute("href")).toBe("/settings/whatsapp-templates");
  });
});
