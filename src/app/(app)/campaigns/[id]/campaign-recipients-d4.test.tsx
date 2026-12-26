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

import { CampaignRecipientsD4, shortWhen } from "./campaign-recipients-d4";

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
    // selo de status com ícone (sem o ponto)
    expect(screen.getByText("Pendente").closest(".d4-badge")?.querySelector("svg")).toBeTruthy();
    expect(screen.getByText("+55 (11) 98765-0001")).toBeTruthy();
    expect(screen.getByText("Mostrando 2 de 2")).toBeTruthy();
    // quem respondeu: "Ver conversa" desligado (a API não devolve a conversa); os outros abrem o contato
    expect(screen.getByRole("button", { name: "Ver conversa" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("link", { name: "Abrir contato" }).getAttribute("href")).toBe("/contacts/k2");
    // "Responderam" não tem filtro na API
    expect(screen.getByRole("button", { name: /Responderam/ }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Na fila/ }));
    expect(onFilter).toHaveBeenCalledWith("PENDING");
    fireEvent.click(screen.getByRole("button", { name: /Falhas/ }));
    expect(onFilter).toHaveBeenCalledWith("FAILED");
  });

  it("Atualizado no formato curto; ano só se não for o atual", () => {
    const now = new Date(2026, 11, 24);
    expect(shortWhen(new Date(2026, 11, 5, 10, 2).toISOString(), now)).toBe("05/12 10:02");
    expect(shortWhen(new Date(2025, 11, 5, 9, 7).toISOString(), now)).toBe("05/12/2025 09:07");
    expect(shortWhen(null, now)).toBe("—");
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
