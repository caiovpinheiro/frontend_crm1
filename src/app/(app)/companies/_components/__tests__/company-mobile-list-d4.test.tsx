/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CompanyListItemDto } from "@/features/directory-v2/api";

import { CompanyMobileListD4 } from "../company-mobile-list-d4";

afterEach(cleanup);

const company = { id: "cp-1", number: 7, name: "Acme Tech", industry: "Software", size: "12.345.678/0001-90", _count: { contacts: 1240 } } as CompanyListItemDto;

describe("Empresas em lista no celular (nova interface)", () => {
  it("mostra nome, segmento e contatos, marca a linha e abre a edição", () => {
    const onToggleOne = vi.fn();
    const onEdit = vi.fn();
    render(
      <CompanyMobileListD4 items={[company]} selected={new Set()} allChecked={false} someChecked={false} onToggleAll={vi.fn()} onToggleOne={onToggleOne} onEdit={onEdit} />,
    );
    expect(screen.getByText("#7 · Software")).toBeTruthy();
    expect(screen.getByText("1.240")).toBeTruthy();
    expect(screen.getByText("—").getAttribute("title")).toMatch(/Dado pendente/);
    expect(screen.getByText("Dado pendente")).toBeTruthy();
    expect(screen.queryByText(/12\.345/)).toBeNull();
    fireEvent.click(screen.getByLabelText("Selecionar Acme Tech"));
    expect(onToggleOne).toHaveBeenCalledWith("cp-1");
    fireEvent.click(screen.getByTitle("Acme Tech"));
    expect(onEdit).toHaveBeenCalledWith(company);
  });
});
