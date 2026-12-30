// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import RegisterPage from "../page";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

const links = () => screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]);

it("mesmos textos e links nas duas interfaces; na nova, com a moldura da tela Entrar", () => {
  const { container } = render(<RegisterPage />);
  // Clássica: a tela de sempre, sem nada em volta.
  expect(container.firstElementChild?.className).toBe(
    "rounded-2xl border border-border bg-background p-8 text-center shadow-sm",
  );
  expect(screen.queryByAltText("Bwipo")).toBeNull();
  const classic = links();
  const text = container.textContent ?? "";
  cleanup();

  document.documentElement.classList.add("ui-d4");
  const d4 = render(<RegisterPage />);
  expect(screen.getByAltText("Bwipo")).toBeTruthy();
  expect(links()).toEqual(classic);
  expect(d4.container.textContent).toContain(text);
  expect(document.querySelector("input, form")).toBeNull();
});
