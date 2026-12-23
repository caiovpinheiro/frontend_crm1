/** @vitest-environment jsdom */
/**
 * Janelas do campo de mensagem: na nova interface (D4) abrem na Janela da base
 * (`<dialog>`); na clássica seguem no portal antigo (sem `<dialog>`).
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/features/automations-v2/api", () => ({
  fetchAgentAutomations: vi.fn(async () => ({
    items: [
      { id: "a1", name: "Boas-vindas", category: "message", categoryLabel: "Mensagens", stepCount: 2, messagePreview: "Olá!", description: "" },
    ],
  })),
}));
vi.mock("@/features/inbox-v2/api", () => ({
  sendInternalTemplateSequence: vi.fn(),
  createScheduledMessage: vi.fn(),
  uploadAutomationMedia: vi.fn(),
}));
vi.mock("@/features/inbox-v2/hooks", () => ({
  applyOutboundPreviewToInboxCaches: vi.fn(),
  messagesKey: () => ["messages"],
  useCancelAutomation: () => ({ mutate: vi.fn(), isPending: false }),
  contactActiveAutomationsKey: (id: string) => ["active-automations-contact", id],
  contactAutomationHistoryKey: (id: string) => ["automation-history-contact", id],
}));
vi.mock("@/features/inbox-v2/api/conversations", () => ({
  getContactActiveAutomations: vi.fn(async () => ({ items: [] })),
  getContactAutomationHistory: vi.fn(async () => ({ items: [] })),
}));
vi.mock("@/features/automations-v2/hooks", () => ({ useAutomation: () => ({ data: undefined }) }));
vi.mock("@/features/inbox-v2/hooks/use-scheduled-messages", () => ({ scheduledMessagesKey: () => ["sched"] }));
vi.mock("../template-picker-popover", () => ({ WhatsappTemplatePickerModal: () => null }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ isManagerUp: false }) }));

import { AgentAutomationPickerModal } from "../agent-automation-picker-modal";
import { ScheduleDialog } from "../schedule-dialog";
import { SlashCommandMenu, type SlashMenuState } from "@/components/inbox/slash-command-menu";

function wrap(node: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{node}</QueryClientProvider>;
}
const setD4 = (on: boolean) => document.documentElement.classList.toggle("ui-d4", on);

beforeAll(() => {
  // jsdom não tem <dialog>.showModal
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  setD4(false);
});

const slashState = {
  open: true,
  query: "",
  search: "",
  activeIndex: 0,
  isLoading: false,
  automations: { visible: false, isLoading: false, isError: false },
  items: [{ kind: "quick-reply", id: "q1", name: "Saudação", content: "Olá, tudo bem?", shortcut: "oi" }],
} as unknown as SlashMenuState;

describe("janelas do campo de mensagem — D4", () => {
  it("Executar automação abre a janela Automações do contato (protótipo) na Janela da base", async () => {
    setD4(true);
    render(wrap(<AgentAutomationPickerModal open onClose={vi.fn()} conversationId="c1" contactId="p1" contactName="Dra. Helena Prado" />));
    expect(document.querySelector("dialog")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Automações de Dra. Helena Prado", hidden: true })).toBeTruthy();
    const pick = await screen.findByRole("combobox", { name: "Iniciar uma automação para este contato", hidden: true });
    await waitFor(() => expect(pick.textContent).toContain("Boas-vindas"));
  });

  it("Menu \"/\" = janela Respostas rápidas do protótipo: lista como combobox e escolhe pela linha", () => {
    setD4(true);
    const onSelectItem = vi.fn();
    const onSearchKeyDown = vi.fn();
    render(<SlashCommandMenu open state={slashState} onSelectItem={onSelectItem} onSearchKeyDown={onSearchKeyDown} onClose={vi.fn()} />);
    expect(document.querySelector("dialog")).toBeTruthy();
    const box = screen.getByRole("combobox", { name: "Buscar resposta rápida", hidden: true });
    expect(screen.getByText(/Digite/, { selector: "span" })).toBeTruthy();
    expect(box.getAttribute("aria-controls")).toBe("slash-listbox");
    expect(box.getAttribute("aria-activedescendant")).toBe("slash-opt-0");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(onSearchKeyDown).toHaveBeenCalled();
    const opt = screen.getByRole("option", { name: /Saudação/, hidden: true });
    fireEvent.click(opt.querySelector(".d4-qr-main")!);
    expect(onSelectItem).toHaveBeenCalledWith(slashState.items[0]);
  });

  it("Agendar mensagem: Janela com campo obrigatório marcado e botão só liga com dados", () => {
    setD4(true);
    render(wrap(<ScheduleDialog open onClose={vi.fn()} conversationId="c1" />));
    expect(document.querySelector("dialog")).toBeTruthy();
    // Modelo "Agendar reunião": Data e Hora separadas, já em amanhã 09:00; sem texto nem anexo, desligado.
    expect(screen.getByLabelText(/^Data/)).toBeTruthy();
    expect((screen.getByLabelText(/^Hora/) as HTMLInputElement).value).toBe("09:00");
    expect((screen.getByRole("button", { name: "Agendar mensagem", hidden: true }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("janelas do campo de mensagem — clássica idêntica", () => {
  it("não usa <dialog>: portal com fundo escurecido de antes", async () => {
    render(wrap(<AgentAutomationPickerModal open onClose={vi.fn()} conversationId="c1" contactId="p1" />));
    expect(await screen.findByText("Boas-vindas")).toBeTruthy();
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.querySelector(".fixed.inset-0.z-70.bg-black\\/30")).toBeTruthy();
  });

  it("Agendar mensagem mantém o <form> do portal antigo", () => {
    render(wrap(<ScheduleDialog open onClose={vi.fn()} conversationId="c1" />));
    expect(document.querySelector("dialog")).toBeNull();
    expect(screen.getByLabelText("Agendar mensagem").tagName).toBe("FORM");
    expect(screen.getByText("Enviar em")).toBeTruthy();
  });
});
