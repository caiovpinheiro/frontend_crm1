/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ state: { data: undefined as unknown, isLoading: false, isError: false, refetch: vi.fn() } }));

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/features/campaigns/hooks", () => ({ useCampaignRecipients: () => h.state }));
vi.mock("@/features/campaigns/api", () => ({ fetchAllRecipients: vi.fn() }));

import { CampaignRecipientsD4 } from "./campaign-recipients-d4";

const counts = { total: 2, delivered: 1, pending: 1, failed: 0, sent: 0, read: 0 };
function view(onFilterChange = vi.fn()) {
  return render(
    <CampaignRecipientsD4 campaignId="c1" campaignName="Black Friday" filter="" onFilterChange={onFilterChange} page={1} onPageChange={vi.fn()} enabled counts={counts} />,
  );
}

afterEach(() => {
  cleanup();
  h.state = { data: undefined, isLoading: false, isError: false, refetch: vi.fn() };
});

describe("Destinatários da campanha (D4)", () => {
  it("lista contato, telefone e status, com link para o lead", () => {
    h.state.data = {
      items: [
        { id: "r1", status: "DELIVERED", contact: { id: "k1", name: "Marina Alves", phone: "+5511987650001" }, repliedAt: "2026-12-01T10:00:00Z", error: null, sentAt: null },
        { id: "r2", status: "PENDING", contact: { id: "k2", name: "Carlos Mendes", phone: null }, repliedAt: null, error: null, sentAt: null },
      ],
      total: 2,
      totalPages: 1,
    };
    const onFilter = vi.fn();
    view(onFilter);
    expect(screen.getByRole("link", { name: "Marina Alves" }).getAttribute("href")).toBe("/contacts/k1");
    expect(screen.getByText("Respondeu")).toBeTruthy();
    expect(screen.getByText("+5511987650001")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Pendente/ }));
    expect(onFilter).toHaveBeenCalled();
  });

  it("vazio e erro têm texto próprio", () => {
    h.state.data = { items: [], total: 0, totalPages: 1 };
    view();
    expect(screen.getByText("Nenhum contato com esse status.")).toBeTruthy();
    cleanup();
    h.state = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() };
    view();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(h.state.refetch).toHaveBeenCalled();
  });
});
