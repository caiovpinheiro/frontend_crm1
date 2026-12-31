/** @vitest-environment jsdom */
/** Convites pendentes na nova interface: à vista e desligado, sem buscar nem reenviar, como na produção. */
import { readFileSync } from "node:fs";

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

it("computador: a coluna Usuário tem a maior parte e nada nela é cortado", () => {
  const css = readFileSync(`${process.cwd()}/src/styles/d4-config-j1.css`, "utf8");
  const bloco = css.slice(css.indexOf("/* Computador: a coluna Usuário")).split("\n}\n")[0];
  expect(bloco).toContain("@media (min-width: 768px) {");
  expect(bloco).toContain(".ui-d4 .d4-cj-users .d4-stbl-main { width: 42%; }");
  expect(bloco).toContain(".ui-d4 .d4-cj-users .d4-team-name, .ui-d4 .d4-cj-users .d4-team-mail { overflow: visible; white-space: normal; overflow-wrap: anywhere; }");
  // Os avisos descem para baixo do rótulo; o rótulo continua primeiro na célula.
  expect(bloco).toContain(".ui-d4 .d4-cj-users .d4-cj-thn { display: block; margin-bottom: 2px; }");
  // Tabela estreita: as colunas saem na ordem do protótipo.
  expect(css).toContain("@container d4cjusers (max-width: 939px) { .ui-d4 .d4-cj-users .d4-cj-hide-md { display: none; } }");
  expect(css).toContain("@container d4cjusers (max-width: 799px) { .ui-d4 .d4-cj-users .d4-cj-hide-sm { display: none; } }");
});
