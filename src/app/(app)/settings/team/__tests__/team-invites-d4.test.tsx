/** @vitest-environment jsdom */
/** Convites pendentes na nova interface: à vista e desligado, sem buscar nem reenviar, como na produção. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { TeamUsersD4 } from "../team-users-d4";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("Reenviar fica desligado, com o selo, e não chama nada", () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const props = {
    rows: [{ id: "u1", name: "Bia", email: "bia@exemplo.test" }],
    totalUsers: 1,
    adminCount: 1,
    isAdmin: true,
    hasFilters: false,
    selected: new Set<string>(),
    dirFor: () => null,
    roleLabel: () => "Administrador",
    isAdminUser: () => true,
  };
  render(<TeamUsersD4 {...(props as unknown as ComponentProps<typeof TeamUsersD4>)} />);
  const button = screen.getByRole("button", { name: "Reenviar", hidden: true });
  expect(button.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(button);
  expect(button.closest("tr")!.querySelector(".d4-badge")!.textContent).toBe("Dado pendente");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("Equipe: leva a Departamentos só para quem pode abrir a aba", () => {
  const onOpenDepartments = vi.fn();
  const props = {
    rows: [{ id: "u1", name: "Bia", email: "bia@exemplo.test" }],
    totalUsers: 1,
    adminCount: 1,
    isAdmin: false,
    hasFilters: false,
    selected: new Set<string>(),
    dirFor: () => null,
    roleLabel: () => "Membro",
    isAdminUser: () => false,
  } as unknown as ComponentProps<typeof TeamUsersD4>;
  const { rerender } = render(<TeamUsersD4 {...props} />);
  expect(screen.getByRole("columnheader", { name: /Equipe/ }).textContent).toBe("Equipe Veja em Departamentos");
  expect(screen.queryByRole("button", { name: "Departamentos" })).toBeNull();
  rerender(<TeamUsersD4 {...props} onOpenDepartments={onOpenDepartments} />);
  fireEvent.click(screen.getByRole("button", { name: "Departamentos" }));
  expect(onOpenDepartments).toHaveBeenCalledTimes(1);
});
