/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ summary: vi.fn(), tag: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: api.push }) }));
vi.mock("@/features/campaigns/api", () => ({
  fetchCampaignRetrySummary: api.summary,
  createCampaignRetryTag: api.tag,
}));

import { CampaignRetryButton } from "@/features/campaigns/campaign-retry-dialog";

import { campaignCancelConfirm } from "./campaign-cancel-confirm-d4";

const SUMMARY = {
  campaign: { id: "c1", name: "Promo", status: "COMPLETED" },
  canRetry: true,
  tagName: "ERRO · Promo · 29/12",
  retryableCount: 3,
  blockedCount: 10,
  reasons: [
    { reason: "Falha temporária", code: 131000, action: null, count: 3, retryable: true },
    { reason: "Número sem WhatsApp", code: 131026, action: null, count: 6, retryable: false },
    { reason: "Opt-out", code: 131050, action: null, count: 4, retryable: false },
  ],
};

function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CampaignRetryButton campaignId="c1" d4Label="Reenviar para falhas" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.summary.mockReset();
  api.tag.mockReset();
  api.push.mockReset();
  api.summary.mockResolvedValue(SUMMARY);
  api.tag.mockResolvedValue({ tagId: "t1", tagName: SUMMARY.tagName, tagged: 3, blocked: 10 });
});
afterEach(cleanup);

describe("Reenviar para falhas (D4)", () => {
  it("sem o dado do servidor o botão não mostra número nem chama nada", () => {
    open();
    expect(screen.getByRole("button", { name: "Reenviar para falhas" })).toBeTruthy();
    expect(api.summary).not.toHaveBeenCalled();
  });

  it("a janela diz quantos dá para reenviar, e o botão passa a mostrar esse número, não o total de falhas", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Reenviar para falhas" }));
    expect(await screen.findByText("Reenviar para 3 contatos?")).toBeTruthy();
    expect(api.summary).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Número inválido")).toBeTruthy();
    expect(screen.getAllByText(/ficam de fora/)).toHaveLength(2);
    expect(screen.getByText("Reenviar para falhas (3)")).toBeTruthy();
    expect(screen.queryByText(/\(13\)/)).toBeNull();
  });

  it("confirmar faz a mesma ação de antes: aplica a tag uma vez e abre a nova campanha", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Reenviar para falhas" }));
    await screen.findByText("Reenviar para 3 contatos?");
    fireEvent.click(screen.getByText("Aplicar tag e criar campanha"));
    await waitFor(() => expect(api.push).toHaveBeenCalledTimes(1));
    expect(api.tag).toHaveBeenCalledTimes(1);
    expect(api.push.mock.calls[0][0]).toBe("/campaigns/new?retryOf=c1&retryTagId=t1&retryName=Promo");
  });
});

describe("Encerrar campanha (D4)", () => {
  it("diz quantos deixam de receber, as já enviadas e sugere Pausar só durante o envio", () => {
    const sending = campaignCancelConfirm({ name: "Promo", status: "SENDING", pending: 172, sent: 271 });
    expect(sending.title).toBe("Encerrar o envio?");
    expect(sending.consequences).toEqual([
      "172 contatos da fila não vão receber a mensagem.",
      "As 271 mensagens já enviadas não são canceladas.",
      "Não dá para retomar. Para enviar ao restante, crie outra campanha.",
    ]);
    expect(sending.extra).toBeTruthy();
    const scheduled = campaignCancelConfirm({ name: "Promo", status: "SCHEDULED", pending: 1, sent: 0 });
    expect(scheduled.title).toBe("Cancelar o agendamento?");
    expect(scheduled.consequences?.[0]).toBe("1 contato da fila não vai receber a mensagem.");
    expect(scheduled.extra).toBeUndefined();
  });
});
