// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ create: vi.fn(async () => undefined), error: vi.fn() }));

vi.mock("../hooks", () => ({
  useProductOffers: () => ({ data: [] }),
  useOrgUnits: () => ({ data: [{ id: "u1", name: "Centro", active: true }] }),
  useOfferMutations: () => ({
    create: { mutateAsync: h.create, isPending: false },
    remove: { mutate: vi.fn() },
  }),
}));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: h.error } }));
vi.mock("@/components/crm/dropdown-glass", () => ({
  DropdownGlass: ({ onValueChange }: { onValueChange: (v: string) => void }) => (
    <button type="button" onClick={() => onValueChange("u1")}>
      unidade
    </button>
  ),
}));

import { OffersSection } from "../offers-section";

function add(price: string) {
  render(<OffersSection productId="p1" basePrice={1500} />);
  fireEvent.click(screen.getByText("unidade"));
  fireEvent.change(screen.getByPlaceholderText("1.500,00"), { target: { value: price } });
  fireEvent.click(screen.getByText("Add"));
}

describe("Oferta por unidade: preço em reais", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it.each([
    ["18.400", 18400],
    ["18.400,50", 18400.5],
    ["", 1500],
  ])("%j grava %s", async (text, price) => {
    if (text) add(text);
    else {
      render(<OffersSection productId="p1" basePrice={1500} />);
      fireEvent.click(screen.getByText("unidade"));
      fireEvent.click(screen.getByText("Add"));
    }
    await waitFor(() =>
      expect(h.create).toHaveBeenCalledWith({ orgUnitId: "u1", price, discountPct: null }),
    );
  });

  it("valor ilegível avisa e não cai no preço base", () => {
    add("1.2.3");
    expect(h.create).not.toHaveBeenCalled();
    expect(h.error).toHaveBeenCalledWith("Valor inválido. Use o formato 18.400,50.");
  });
});
