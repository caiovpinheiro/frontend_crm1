/** @vitest-environment jsdom */
/** Aparência na nova interface: o tema usa a mesma troca do menu do perfil; a clássica volta ao Perfil. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true, theme: "light", toggle: vi.fn(), replace: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/hooks/use-theme-v2", () => ({ useThemeV2: () => ({ theme: h.theme, toggle: h.toggle }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: h.replace }) }));
vi.mock("../../_v2-shell", () => ({ SETTINGS_HUB_BACK: {}, SettingsV2Shell: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

import Page from "../client-page";

beforeEach(() => {
  h.d4 = true;
  h.theme = "light";
  h.toggle.mockReset();
  h.replace.mockReset();
});
afterEach(cleanup);
const radio = (name: RegExp) => screen.getByRole("radio", { name }) as HTMLInputElement;

it("Escuro troca o tema uma vez; o tema já em uso não chama nada", () => {
  render(<Page />);
  expect(radio(/^Claro/).checked).toBe(true);
  fireEvent.click(radio(/^Claro/));
  expect(h.toggle).not.toHaveBeenCalled();
  fireEvent.click(radio(/^Escuro/));
  expect(h.toggle).toHaveBeenCalledTimes(1);
  expect(h.replace).not.toHaveBeenCalled();
});

it("Automático, densidade e movimento: à vista, desligados e com selo", () => {
  render(<Page />);
  for (const n of [/^Automático/, /^Confortável/, /^Compacta/]) {
    expect(radio(n).disabled).toBe(true);
    expect(radio(n).checked).toBe(false);
  }
  expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getAllByText("Dado pendente")).toHaveLength(4);
});

it("na clássica leva ao Perfil e não mostra a tela", () => {
  h.d4 = false;
  render(<Page />);
  expect(h.replace).toHaveBeenCalledWith("/settings/profile");
  expect(screen.queryByText("Tema")).toBeNull();
});

it("na clássica não desenha nada (a moldura não pisca) e vai para o Perfil", () => {
  h.d4 = false;
  document.documentElement.classList.remove("ui-d4");
  const { container } = render(<Page />);
  expect(container.innerHTML).toBe("");
  expect(h.replace).toHaveBeenCalledWith("/settings/profile");
});
