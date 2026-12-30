/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { BoardNoResultsD4, boardHasNoResults } from "./board-no-results-d4";

afterEach(cleanup);
const base = { filtering: true, pending: false, failed: false, columnCount: 4, total: 0 };

it("só com filtro aplicado, resposta pronta, sem erro e zero negócios", () => {
  expect(boardHasNoResults(base)).toBe(true);
  expect(boardHasNoResults({ ...base, filtering: false })).toBe(false);
  expect(boardHasNoResults({ ...base, pending: true })).toBe(false);
  expect(boardHasNoResults({ ...base, failed: true })).toBe(false);
  expect(boardHasNoResults({ ...base, columnCount: 0 })).toBe(false);
  expect(boardHasNoResults({ ...base, total: 1 })).toBe(false);
});

it("mostra o aviso e limpa pela ação recebida", () => {
  const onClear = vi.fn();
  render(<BoardNoResultsD4 onClear={onClear} />);
  expect(screen.getByRole("heading").textContent).toBe("Nenhum negócio com esses filtros");
  fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
  expect(onClear).toHaveBeenCalledTimes(1);
});
