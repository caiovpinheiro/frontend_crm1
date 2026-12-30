/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
      />,
    );
    expect(screen.getByText("Funil de entrega")).toBeTruthy();
    expect(screen.getByText("Falhas por motivo")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Respostas" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Leads qualificados" }).getAttribute("href")).toBe("/campaigns/segments");
    expect(screen.getByText("Template proposta_enviada")).toBeTruthy();
    expect(screen.queryByText("Aprovado")).toBeNull();
    expect(screen.getByRole("button", { name: /Duplicar/ }).hasAttribute("disabled")).toBe(true);
    expect(screen.queryByRole("button", { name: /Mais ações/ })).toBeNull();
    // Um selo só, ao lado do título; os valores ficam com "—".
    const replies = within(screen.getByRole("region", { name: "Respostas" }));
    expect(replies.getAllByText("Dado pendente")).toHaveLength(1);
    expect(replies.getByText("Dado pendente").className).toContain("d4-badge");
    expect(replies.getAllByText("—")).toHaveLength(3);
  });

  it("explica cada motivo de falha, mostra o selo Aprovado e abre a tabela pelo funil", () => {
    render(
      <CampaignDetailD4
        campaign={{ ...campaign, status: "SENDING" } as CampaignDetail}
        stats={{ failureReasons: [{ reason: "Mensagem não pôde ser entregue ao destinatário.", code: 131026, count: 6 }, { reason: "Erro X", code: 999999, count: 1 }] } as never}
        total={304}
        sent={291}
        delivered={284}
        read={226}
        replied={47}
        failed={7}
        busy={false}
        onAction={vi.fn()}
        retry={<button type="button">Reenviar para falhas (7)</button>}
        recipients={<p>tabela de destinatários</p>}
        templateApproved
        tagLabel="—"
      />,
    );
    expect(screen.getByText("Número inválido")).toBeTruthy();
    expect(screen.getByText("Erro X")).toBeTruthy();
    expect(screen.getByText(/O número não existe ou não tem WhatsApp/)).toBeTruthy();
    const order = screen.getAllByRole("button").map((b) => b.textContent);
    expect(order.indexOf("Pausar")).toBeLessThan(order.indexOf("Encerrar envio"));
    expect(screen.getByText(/Motivo sem explicação conhecida/)).toBeTruthy();
    expect(screen.getByText("Aprovado")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Encerrar envio" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reenviar para falhas (7)" })).toBeTruthy();
    // Contatos ficam na página; "Ver dados em tabela" é a tabela do funil.
    expect(screen.getByText("tabela de destinatários")).toBeTruthy();
    expect(screen.getByText("Ver dados em tabela").closest("summary")).toBeTruthy();
    expect(screen.getByRole("table", { name: /Funil de entrega/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Duplicar/ }).hasAttribute("disabled")).toBe(true);
  });

  // Produção (9d527c29, client-page.tsx:226-319): os números do topo filtram os contatos; Responderam não.
  it("as etapas do funil filtram os contatos", () => {
    const onFilter = vi.fn();
    render(
      <CampaignDetailD4 campaign={campaign} total={304} sent={291} delivered={284} read={226} replied={47} failed={13} busy={false} onAction={vi.fn()} retry={null} recipients={null} tagLabel="—" recipientFilter="SENT" onRecipientFilter={onFilter} />,
    );
    for (const name of [/^Público/, /^Enviados/, /^Entregues/, /^Lidos/]) fireEvent.click(screen.getByRole("button", { name }));
    expect(onFilter.mock.calls.map((c) => c[0])).toEqual(["", "SENT", "DELIVERED", "READ"]);
    expect(screen.getByRole("button", { name: /^Enviados/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("button", { name: /^Respostas/ })).toBeNull();
  });

  const early = (over: Partial<CampaignDetail>, onAction = vi.fn()) =>
    render(
      <CampaignDetailD4 campaign={{ ...campaign, totalRecipients: 0, ...over } as CampaignDetail} total={0} sent={0} delivered={0} read={0} replied={0} failed={0} busy={false} onAction={onAction} retry={null} recipients={<p>tabela de destinatários</p>} tagLabel="—" />,
    );

  it("rascunho: explica o estado no lugar do funil zerado, sem botão de editar", () => {
    early({ status: "DRAFT" });
    expect(screen.getByRole("heading", { name: "Esta campanha ainda é um rascunho" })).toBeTruthy();
    expect(screen.queryByText("Funil de entrega")).toBeNull();
    expect(screen.queryByText("tabela de destinatários")).toBeNull();
    expect(screen.queryByText(/0 contatos/)).toBeNull();
    expect(screen.getByRole("button", { name: "Lançar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Editar|Continuar edição/ })).toBeNull();
  });

  it("agendada: mostra quando sai e que dá para cancelar, sem funil", () => {
    early({ status: "SCHEDULED", scheduledAt: "2026-12-30T12:00:00Z" });
    expect(screen.getByRole("heading", { name: /^Agendada para 30\/12 às/ })).toBeTruthy();
    expect(screen.queryByText("Falhas por motivo")).toBeNull();
    expect(screen.getByRole("button", { name: "Cancelar agendamento" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Editar/ })).toBeNull();
  });

  it("enviando: a mesma barra, com quantos faltam; em processamento o total ainda cresce e ela não aparece", () => {
    const at = (status: string) => (
      <CampaignDetailD4 campaign={{ ...campaign, status } as CampaignDetail} total={580} sent={312} delivered={300} read={100} replied={22} failed={7} busy={false} onAction={vi.fn()} retry={null} recipients={null} tagLabel="—" />
    );
    const { rerender } = render(at("SENDING"));
    expect(screen.getByText("319 de 580 processados · faltam 261")).toBeTruthy();
    for (const status of ["PROCESSING", "COMPLETED"]) {
      rerender(at(status));
      expect(screen.queryByText(/processados/)).toBeNull();
    }
  });

  it("pausada: barra de processados com os números do detalhe e Retomar como ação principal", () => {
    const onAction = vi.fn();
    render(
      <CampaignDetailD4 campaign={{ ...campaign, status: "PAUSED" } as CampaignDetail} total={320} sent={145} delivered={140} read={92} replied={18} failed={5} busy={false} onAction={onAction} retry={null} recipients={null} tagLabel="—" />,
    );
    expect(screen.getByText("150 de 320 processados · envio pausado")).toBeTruthy();
    expect(screen.getByRole("img", { name: "47% do envio concluído" })).toBeTruthy();
    const resume = screen.getByRole("button", { name: "Retomar envio" });
    expect(resume.hasAttribute("data-d4-cta")).toBe(true);
    fireEvent.click(resume);
    expect(onAction.mock.calls).toEqual([["resume"]]);
  });
});
