/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CampaignDetail } from "@/features/campaigns/types";

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import { CampaignDetailD4 } from "./campaign-detail-d4";

const campaign = {
  id: "c1",
  name: "Proposta de fim de ano",
  type: "TEMPLATE",
  status: "COMPLETED",
  templateName: "proposta_enviada",
  totalRecipients: 304,
  sentCount: 291,
  deliveredCount: 284,
  readCount: 226,
  repliedCount: 47,
  failedCount: 13,
  sendRate: 5,
  createdAt: "2026-12-05T10:00:00Z",
  channel: { id: "ch", name: "WhatsApp", provider: "META" },
  segment: { id: "s", name: "Leads qualificados" },
} as unknown as CampaignDetail;

afterEach(cleanup);

describe("Detalhe da campanha (D4)", () => {
  it("mostra os blocos do protótipo e marca o que a API não devolve", () => {
    render(
      <CampaignDetailD4
        campaign={campaign}
        total={304}
        sent={291}
        delivered={284}
        read={226}
        replied={47}
        failed={13}
        busy={false}
        onAction={vi.fn()}
        retry={null}
        recipients={null}
        tagLabel="—"
        meta={[]}
      />,
    );
    expect(screen.getByText("Funil de entrega")).toBeTruthy();
    expect(screen.getByText("Falhas por motivo")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Respostas" })).toBeTruthy();
    expect(screen.getByText("Leads qualificados · 304 contatos")).toBeTruthy();
    expect(screen.getByText("Template proposta_enviada")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Duplicar/ }).hasAttribute("disabled")).toBe(true);
    expect(screen.getAllByText("Dado pendente").length).toBeGreaterThanOrEqual(3);
  });
});
