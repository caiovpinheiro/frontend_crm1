/** @vitest-environment jsdom */
/** Salvar a pessoa: a consulta da aba Cobertura só fica velha quando mudou o que ela mostra; nenhuma chamada a mais. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@/lib/page-mock-mode", () => ({ isPageMockMode: () => false }));

import { DISTRIBUTION_RESPONSIBLES_KEY, useUpdateResponsible } from "../hooks";

const run = async (input: Record<string, unknown>) => {
  h.fetch.mockReset().mockResolvedValue(new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", h.fetch);
  const qc = new QueryClient();
  qc.setQueryData(DISTRIBUTION_RESPONSIBLES_KEY, { responsibles: [{ userId: "u1", visibleInCoverage: true, schedule: { weekdays: [1, 2] } }] });
  qc.setQueryData(["agents-coverage"], []);
  const { result } = renderHook(() => useUpdateResponsible(), {
    wrapper: ({ children }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>,
  });
  await act(() => result.current.mutateAsync({ userId: "u1", input }));
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(h.fetch).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
  return qc.getQueryState(["agents-coverage"])!.isInvalidated;
};

it("na clássica, salvar a pessoa nunca refaz a consulta da Cobertura", async () => {
  document.documentElement.classList.remove("ui-d4");
  expect(await run({ schedule: { weekdays: [1, 2, 3] } })).toBe(false);
  expect(await run({ visibleInCoverage: false })).toBe(false);
});

it("corpo de sempre não mexe na Cobertura; dia ou chave mudados, sim", async () => {
  document.documentElement.classList.add("ui-d4");
  expect(await run({ paused: true, schedule: { weekdays: [1, 2] } })).toBe(false);
  expect(await run({ schedule: { weekdays: [1, 2, 3] } })).toBe(true);
  expect(await run({ visibleInCoverage: false })).toBe(true);
});
