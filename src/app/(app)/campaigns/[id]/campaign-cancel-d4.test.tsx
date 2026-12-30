/** @vitest-environment jsdom */
/** Encerrar campanha: uma confirmação na D4, nenhuma na clássica, e a mesma chamada nas duas. */
import { act, cleanup, fireEvent, queries, render, screen, within, type BoundFunctions } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true, status: "SENDING", mutate: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("next/navigation", () => ({ useParams: () => ({ id: "c1" }), useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated" }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
vi.mock("@/components/crm/d4/d4-cmdk", () => ({ D4Cmdk: () => null }));
vi.mock("./campaign-recipients-d4", () => ({ CampaignRecipientsD4: () => null }));
vi.mock("@/features/campaigns/campaign-recipients-report", () => ({ CampaignRecipientsReport: () => null }));
vi.mock("@/features/campaigns/campaign-retry-dialog", () => ({ CampaignRetryButton: () => null }));
vi.mock("@/features/campaigns/hooks", () => ({
  useAudienceOptions: () => ({ data: { tags: [] } }),
  useCampaign: () => ({
    isLoading: false,
    data: { id: "c1", name: "Boas-vindas", type: "TEXT", status: h.status, totalRecipients: 10, sentCount: 4, deliveredCount: 4, readCount: 1, failedCount: 1, sendRate: 5, createdAt: "2026-12-05T10:00:00Z", scheduledAt: "2026-12-30T12:00:00Z" },
  }),
  useCampaignStats: () => ({ data: undefined }),
  useCampaignActions: () => ({ mutate: h.mutate, isPending: false }),
  useTemplates: () => ({ data: [] }),
}));

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import CampaignDetailClientPage from "./client-page";

// jsdom não tem showModal/close.
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  h.d4 = true;
  h.mutate.mockClear();
});
afterEach(cleanup);

const ask = async (status: string, button: string): Promise<BoundFunctions<typeof queries>> => {
  h.status = status;
  render(<CampaignDetailClientPage />);
  fireEvent.click(screen.getByRole("button", { name: button }));
  return within(await screen.findByRole("alertdialog"));
};
const items = (d: BoundFunctions<typeof queries>) => d.getAllByRole("listitem").map((li) => li.textContent);

describe("Encerrar campanha", () => {
  it("enviando: explica, sugere Pausar e só chama depois de confirmar, uma vez", async () => {
    const d = await ask("SENDING", "Encerrar envio");
    expect(d.getByRole("heading", { name: "Encerrar o envio?" })).toBeTruthy();
    expect(items(d)).toHaveLength(3);
    expect(d.getByText(/use Pausar/)).toBeTruthy();
    expect(h.mutate).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(d.getByRole("button", { name: "Encerrar envio" })));
    expect(h.mutate.mock.calls.map((c) => c[0])).toEqual([{ id: "c1", action: "cancel" }]);
  });

  it.each([
    ["SENDING", "Os contatos que ainda estão na fila não vão receber a mensagem."],
    ["PAUSED", "Os contatos que ainda estão na fila não vão receber a mensagem."],
    ["PROCESSING", "O envio é interrompido. Alguns contatos ainda podem receber."],
  ])("%s: a primeira frase diz o que o servidor garante", async (status, phrase) => {
    const list = items(await ask(status, "Encerrar envio"));
    expect(list[0]).toBe(phrase);
    expect(list).toHaveLength(3);
  });

  it("voltar atrás não chama nada", async () => {
    const d = await ask("SENDING", "Encerrar envio");
    await act(async () => fireEvent.click(d.getByRole("button", { name: "Continuar enviando" })));
    expect(h.mutate).not.toHaveBeenCalled();
  });

  it.each(["PAUSED", "PROCESSING"])("%s: sem a dica de Pausar", async (status) => {
    expect((await ask(status, "Encerrar envio")).queryByText(/use Pausar/)).toBeNull();
  });

  it.each([
    ["DRAFT", "Cancelar campanha", "Cancelar a campanha?"],
    ["SCHEDULED", "Cancelar agendamento", "Cancelar o agendamento?"],
  ])("%s: não fala em envio em andamento", async (status, button, title) => {
    const d = await ask(status, button);
    expect(d.getByRole("heading", { name: title })).toBeTruthy();
    expect(items(d).join(" ")).not.toMatch(/fila|já enviadas/);
    await act(async () => fireEvent.click(d.getByRole("button", { name: button })));
    expect(h.mutate.mock.calls.map((c) => c[0])).toEqual([{ id: "c1", action: "cancel" }]);
  });

  it("clássica: chama direto, sem confirmação, como na produção", () => {
    h.d4 = false;
    h.status = "SENDING";
    render(<CampaignDetailClientPage />);
    fireEvent.click(screen.getByRole("button", { name: /Encerrar/ }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(h.mutate.mock.calls.map((c) => c[0])).toEqual([{ id: "c1", action: "cancel" }]);
  });
});
