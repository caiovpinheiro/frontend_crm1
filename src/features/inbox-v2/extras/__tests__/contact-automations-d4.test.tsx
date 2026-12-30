/** @vitest-environment jsdom */
/**
 * Janela "Automações de {contato}" (D4): seções do protótipo com dado das rotas
 * reais, Interromper com confirmação e Iniciar pela mesma chamada de antes.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const mutate = vi.fn();
const state = {
  active: [] as unknown[],
  history: [] as unknown[],
};
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/features/automations-v2/api", () => ({
  fetchAgentAutomations: vi.fn(async () => ({
    items: [
      { id: "a1", name: "Boas-vindas", category: "message", categoryLabel: "Mensagens", stepCount: 2, messagePreview: null, description: null },
      { id: "a2", name: "Proposta", category: "message", categoryLabel: "Mensagens", stepCount: 3, messagePreview: null, description: null },
    ],
    total: 2,
  })),
}));
vi.mock("@/features/automations-v2/hooks", () => ({
  useAutomation: () => ({ data: { steps: [{ type: "send_whatsapp_message" }, { type: "wait_for_reply" }, { type: "move_stage" }] } }),
}));
vi.mock("@/features/inbox-v2/api/conversations", () => ({
  getContactActiveAutomations: vi.fn(async () => ({ items: state.active })),
  getContactAutomationHistory: vi.fn(async () => ({ items: state.history })),
}));
vi.mock("@/features/inbox-v2/hooks", () => ({
  useCancelAutomation: () => ({ mutate, isPending: false }),
  contactActiveAutomationsKey: (id: string) => ["active-automations-contact", id],
  contactAutomationHistoryKey: (id: string) => ["automation-history-contact", id],
}));

import { toast } from "sonner";
import { AgentAutomationPickerModal } from "../agent-automation-picker-modal";
import {
  ContactAutomationsDialogD4,
  currentStepPosition,
  durationText,
  waitText,
  whenText,
} from "../contact-automations-d4";

function wrap(node: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{node}</QueryClientProvider>;
}

beforeAll(() => {
  document.documentElement.classList.add("ui-d4");
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  state.active = [];
  state.history = [];
  mutate.mockReset();
});

const now = new Date(2026, 11, 22, 14, 30).getTime();

describe("textos do protótipo", () => {
  it("prazo, quando e duração", () => {
    expect(waitText(new Date(now + 72 * 60_000).toISOString(), now)).toBe("expira em 1 h 12 min");
    expect(waitText(new Date(now + 18 * 60_000).toISOString(), now)).toBe("expira em 18 min");
    expect(waitText(new Date(now + (27 * 60 + 10) * 60_000).toISOString(), now)).toBe("expira em 1 d 3 h");
    expect(whenText(new Date(2026, 11, 22, 14, 2).toISOString(), now)).toBe("Hoje às 14:02");
    expect(whenText(new Date(2026, 11, 21, 18, 40).toISOString(), now)).toBe("Ontem às 18:40");
    expect(whenText(new Date(2026, 11, 2, 10, 15).toISOString(), now)).toBe("02/12 às 10:15");
    expect(durationText("2026-12-21T18:38:00Z", "2026-12-21T18:40:00Z")).toBe("2 min");
    expect(durationText("2026-11-29T10:15:00Z", "2026-12-02T10:15:00Z")).toBe("3 dias");
  });

  it("passo atual só quando um único passo casa com o rótulo do servidor", () => {
    const t = ["send_whatsapp_message", "wait_for_reply", "move_stage"];
    expect(currentStepPosition(t, "Aguardando resposta do lead", null)).toBe(2);
    expect(currentStepPosition(t, "Movendo estágio", null)).toBe(3);
    expect(currentStepPosition(t, "Aguardando resposta do lead", "2026-12-22T18:00:00Z")).toBeNull();
    expect(currentStepPosition(t, null, null)).toBeNull();
  });
});

describe("ContactAutomationsDialogD4", () => {
  const run = vi.fn(async () => ({ automationName: "Proposta" }));
  const open = () =>
    render(
      wrap(
        <ContactAutomationsDialogD4
          open
          onClose={vi.fn()}
          contactId="p1"
          contactName="Dra. Helena Prado"
          conversationId="c1"
          dealId="d1"
          runRequest={run}
        />,
      ),
    );

  it("título, rodando agora com passos, iniciar e histórico", async () => {
    state.active = [
      { contextId: "x1", automationId: "a1", name: "Boas-vindas", status: "RUNNING", stepLabel: "Aguardando resposta do lead", timeoutAt: null, updatedAt: new Date().toISOString() },
    ];
    state.history = [
      { contextId: "h1", automationId: "a3", name: "Pesquisa NPS", status: "COMPLETED", startedAt: "2026-12-21T18:38:00Z", finishedAt: "2026-12-21T18:40:00Z" },
      { contextId: "h2", automationId: "a4", name: "Escolhe o SDR", status: "TIMED_OUT", startedAt: "2026-11-29T10:15:00Z", finishedAt: "2026-12-02T10:15:00Z" },
    ];
    open();
    expect(screen.getByRole("heading", { name: "Automações de Dra. Helena Prado", hidden: true })).toBeTruthy();
    await screen.findByText("Rodando");
    await screen.findByText("Concluída");
    expect(screen.getByRole("heading", { name: /Rodando agora/, hidden: true }).textContent).toContain("1");
    expect(screen.getByText("Rodando")).toBeTruthy();
    expect(screen.getByText(/Passo 2 de 3: Aguardando resposta do lead/)).toBeTruthy();
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain("Agora:");
    expect(screen.getByText("Concluída")).toBeTruthy();
    expect(screen.getByText("Expirou")).toBeTruthy();
    // a que já roda não aparece no seletor
    const pick = await screen.findByRole("combobox", { name: "Iniciar uma automação para este contato", hidden: true });
    await waitFor(() => expect(pick.textContent).toContain("Proposta"));
    fireEvent.click(pick);
    expect(screen.getByRole("option", { name: "Proposta", hidden: true })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Boas-vindas", hidden: true })).toBeNull();
    expect(screen.getByText("Só aparecem automações ativas que ainda não rodam para este contato.")).toBeTruthy();
    // Pausar e Reexecutar: presentes, desabilitados
    expect(screen.getByRole("button", { name: "Pausar", hidden: true }).getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("button", { name: "Reexecutar", hidden: true }).getAttribute("aria-disabled")).toBe("true");
    // A dica aponta para o Histórico, que vem depois do cartão na janela.
    const again = screen.getByRole("button", { name: "Reexecutar", hidden: true });
    expect(again.getAttribute("title")).toBe("Para reexecutar, use o Histórico, abaixo.");
    const past = screen.getByRole("heading", { name: "Histórico", hidden: true });
    expect(again.compareDocumentPosition(past) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pausar", hidden: true }).getAttribute("title")).not.toBe(again.getAttribute("title"));
    expect(screen.getByRole("link", { name: "Editar", hidden: true }).getAttribute("href")).toBe("/automations/a1");
  });

  it("Interromper pede confirmação antes de chamar a rota", async () => {
    state.active = [
      { contextId: "x1", automationId: "a1", name: "Boas-vindas", status: "RUNNING", stepLabel: null, timeoutAt: null, updatedAt: new Date().toISOString() },
    ];
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Interromper", hidden: true }));
    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByText("Interromper para este contato? Os passos seguintes não rodam.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Manter", hidden: true }));
    expect(screen.queryByText("Interromper para este contato? Os passos seguintes não rodam.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Interromper", hidden: true }));
    fireEvent.click(screen.getByRole("button", { name: "Interromper", hidden: true }));
    expect(mutate).toHaveBeenCalledWith("x1", expect.anything());
  });

  it("sem nenhuma rodando: estado vazio do protótipo e Iniciar pela mesma chamada", async () => {
    open();
    expect(await screen.findByText("Nenhuma automação rodando")).toBeTruthy();
    expect(await screen.findByText("Nenhuma automação terminou para este contato ainda.")).toBeTruthy();
    const pick = await screen.findByRole("combobox", { name: "Iniciar uma automação para este contato", hidden: true });
    await waitFor(() => expect(pick.textContent).toContain("Boas-vindas"));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar", hidden: true }));
    await waitFor(() => expect(run).toHaveBeenCalledWith("a1", { contactId: "p1", conversationId: "c1", dealId: "d1" }));
  });

  // Produção (9d527c29, active-bots-button.tsx:247-267): um clique na automação que não está rodando.
  it("Reexecutar: um clique no Histórico dispara com o mesmo corpo da produção", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ automationName: "Pesquisa NPS" })));
    vi.stubGlobal("fetch", fetchMock);
    state.active = [
      { contextId: "x1", automationId: "a1", name: "Boas-vindas", status: "RUNNING", stepLabel: null, timeoutAt: null, updatedAt: new Date().toISOString() },
    ];
    state.history = [
      { contextId: "h0", automationId: "a1", name: "Boas-vindas", status: "COMPLETED", startedAt: "2026-12-20T10:00:00Z", finishedAt: "2026-12-20T10:01:00Z" },
      { contextId: "h1", automationId: "a3", name: "Pesquisa NPS", status: "COMPLETED", startedAt: "2026-12-10T18:38:00Z", finishedAt: "2026-12-10T18:40:00Z" },
      { contextId: "h2", automationId: "a3", name: "Pesquisa NPS", status: "TIMED_OUT", startedAt: "2026-12-21T18:38:00Z", finishedAt: "2026-12-21T18:40:00Z" },
    ];
    render(wrap(<AgentAutomationPickerModal open onClose={vi.fn()} contactId="p1" conversationId="c1" dealId="d1" />));
    // Só a execução mais recente de quem não está rodando.
    const again = await screen.findAllByRole("button", { name: /^Reexecutar ./, hidden: true });
    expect(again.map((b) => b.getAttribute("aria-label"))).toEqual(["Reexecutar Pesquisa NPS"]);
    expect(again[0].closest("li")?.textContent).toContain("Expirou");
    fireEvent.click(again[0]);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/automations\/a3\/run$/);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ contactId: "p1", conversationId: "c1", dealId: "d1" });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Automação disparada: Pesquisa NPS"));
    vi.unstubAllGlobals();
  });
});
