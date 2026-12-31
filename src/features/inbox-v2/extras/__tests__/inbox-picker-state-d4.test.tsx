/** @vitest-environment jsdom */
import { readFileSync } from "node:fs";
import path from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { InboxPickerStateD4 } from "../inbox-picker-d4";

afterEach(cleanup);

it("Tentar de novo: chama a busca outra vez e tem 44 px no toque", () => {
  const onRetry = vi.fn();
  render(<InboxPickerStateD4 error="Não deu para carregar" onRetry={onRetry} />);
  const b = screen.getByRole("button", { name: "Tentar de novo" });
  fireEvent.click(b);
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(b.classList.contains("d4-btn-touch")).toBe(true);
  const css = readFileSync(path.resolve(process.cwd(), "src/styles/d4-controles.css"), "utf8");
  expect(css).toMatch(/@media \(max-width: 760px\), \(pointer: coarse\) \{ \.ui-d4 \.d4-btn\.d4-btn-touch \{ min-height: 44px; \} \}/);
});
