/** @vitest-environment jsdom */
/** Unidade do negócio: clássica mantém o <select> do navegador; D4 usa a peça Escolha. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: false }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { DealOrgUnitSection } from "../deal-org-unit-section";

function abrir() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DealOrgUnitSection dealId="d1" currentUnitId="u2" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ items: [{ id: "u1", name: "Centro" }, { id: "u2", name: "Norte" }] }) })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DealOrgUnitSection", () => {
  it("clássica: <select> do navegador com as unidades", async () => {
    ui.d4 = false;
    abrir();
    await waitFor(() => expect(document.querySelectorAll("option").length).toBe(3));
    expect(document.querySelector("select")?.value).toBe("u2");
  });

  it("D4: sem <select>; mostra a unidade atual na peça Escolha", async () => {
    ui.d4 = true;
    abrir();
    const box = await screen.findByRole("combobox", { name: "Unidade" });
    expect(document.querySelector("select")).toBeNull();
    await waitFor(() => expect(box.textContent).toContain("Norte"));
  });
});
