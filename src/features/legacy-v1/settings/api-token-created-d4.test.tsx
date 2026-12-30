// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ApiTokenCreateDialogD4 } from "./api-tokens-d4";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

it("chave criada: campo só de leitura, com foco e todo selecionado", () => {
  document.documentElement.classList.add("ui-d4");
  const value = "chave-simulada";
  const noop = vi.fn();
  render(
    <ApiTokenCreateDialogD4
      open
      busy={false}
      name=""
      expiry=""
      createdToken={value}
      copied={false}
      errorText={null}
      onName={noop}
      onExpiry={noop}
      onSubmit={noop}
      onCopy={noop}
      onClose={noop}
    />,
  );
  const input = screen.getByLabelText<HTMLInputElement>("Chave de API");
  expect(input.readOnly).toBe(true);
  expect(document.activeElement).toBe(input);
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, value.length]);
});
