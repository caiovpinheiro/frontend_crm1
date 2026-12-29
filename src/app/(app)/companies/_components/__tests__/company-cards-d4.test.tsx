/** @vitest-environment jsdom */
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CompanyListItemDto } from "@/features/directory-v2/api";

import { CompanyCardsD4 } from "../company-cards-d4";

afterEach(cleanup);

describe("cartão de empresa (nova interface)", () => {
  it("não mostra o CNPJ (guardado em `size`) como número de pessoas", () => {
    const company = {
      id: "cp-1",
      number: 1,
      name: "Acme Tech",
      size: "12.345.678/0001-90",
      industry: "Software",
      city: "Curitiba",
      state: "PR",
      _count: { contacts: 14 },
    } as CompanyListItemDto;
    const { container } = render(
      <CompanyCardsD4 items={[company]} selected={new Set()} onToggleOne={vi.fn()} onEdit={vi.fn()} />,
    );
    expect(container.textContent).not.toContain("12.345.678");
    expect(container.textContent).not.toContain("pessoas");
    const porte = screen.getByText("Porte").closest("li")!;
    expect(within(porte).getByText("Dado pendente").getAttribute("data-d4-tone")).toBe("warning");
  });
});
