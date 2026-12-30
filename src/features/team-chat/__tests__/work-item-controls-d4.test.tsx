/** @vitest-environment jsdom */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

const deleteTeamChatWorkItem = vi.fn();
vi.mock("../api", () => ({
  addWorkItemEntry: vi.fn(),
  createTeamChatWorkItem: vi.fn(),
  deleteTeamChatWorkItem: (...a: unknown[]) => deleteTeamChatWorkItem(...a),
  deleteWorkItemEntry: vi.fn(),
  messageToChecklist: vi.fn(),
  searchTeamChatRecords: vi.fn(),
  updateTeamChatWorkItem: vi.fn(),
  updateWorkItemEntry: vi.fn(),
}));
vi.mock("../hooks", () => ({
  useTeamChatColleagues: () => ({
    data: {
      colleagues: [
        { id: "u-rc", name: "Rafael Costa", avatarUrl: null },
        { id: "u-bn", name: "Beatriz Nogueira", avatarUrl: null },
      ],
    },
    isLoading: false,
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { TooltipProvider } from "@/components/ui/tooltip";

import { TopicAssigneePicker } from "../topic-assignee";
import { WorkItemDeadlineField, WorkItemManageButtons, dateKeyToDueAt } from "../work-item-dialogs";
import type { WorkItem } from "../types";

const item: WorkItem = {
  id: "wi1",
  type: "checklist",
  title: "Implantação Clínica Sorriso",
  originType: "room",
  originId: "r1",
  roomId: "r1",
  visibility: "room",
  createdById: "me",
  createdByName: "Eu",
  startsAt: null,
  endsAt: null,
  callUrl: null,
  recurrenceKey: null,
  participantIds: [],
  createdAt: "2026-12-26T12:00:00Z",
  done: 0,
  total: 0,
  crmCard: null,
  originLabel: null,
  entries: [],
} as unknown as WorkItem;

const wait = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });

beforeAll(() => {
  if (!("ResizeObserver" in globalThis)) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
});

beforeEach(() => {
  deleteTeamChatWorkItem.mockReset();
  document.documentElement.classList.add("ui-d4");
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); };
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

describe("Bwipo Chat D4 — prazo, responsável e ações do cartão", () => {
  it("prazo: botão D4 abre o calendário; escolher um dia grava o mesmo ISO da clássica e Limpar zera", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<WorkItemDeadlineField variant="d4" value={null} onChange={onChange} />);
    const trigger = screen.getByRole("button", { name: "Definir prazo" });
    expect(trigger.className).toContain("d4-wi-date");
    fireEvent.click(trigger);
    await wait();
    const cal = screen.getByRole("dialog", { name: "Prazo" });
    const day = cal.querySelector<HTMLElement>("[data-iso]")!;
    fireEvent.click(day);
    expect(onChange).toHaveBeenCalledWith(dateKeyToDueAt(day.dataset.iso!));
    expect(screen.queryByRole("dialog", { name: "Prazo" })).toBeNull();

    onChange.mockReset();
    rerender(<WorkItemDeadlineField variant="d4" value={dateKeyToDueAt("2026-12-26")} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Prazo: 26/12/2026" }));
    await wait();
    fireEvent.click(within(screen.getByRole("dialog", { name: "Prazo" })).getByRole("button", { name: "Limpar" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("responsável: lista D4 com busca, colegas e Sem responsável", async () => {
    const onChange = vi.fn();
    render(<TopicAssigneePicker variant="d4" assigneeId={null} assigneeName={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Definir responsável" }));
    await wait();
    const layer = screen.getByRole("region", { name: "Responsável do tópico" });
    expect(within(layer).getByPlaceholderText("Buscar no sistema")).toBeTruthy();
    fireEvent.click(within(layer).getByRole("option", { name: /Rafael Costa/ }));
    expect(onChange).toHaveBeenCalledWith({ id: "u-rc", name: "Rafael Costa" });

    cleanup();
    onChange.mockReset();
    render(<TopicAssigneePicker variant="d4" assigneeId="u-bn" assigneeName="Beatriz Nogueira" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Responsável: Beatriz Nogueira" }));
    await wait();
    fireEvent.click(within(screen.getByRole("region", { name: "Responsável do tópico" })).getByRole("option", { name: /Sem responsável/ }));
    expect(onChange).toHaveBeenCalledWith({ id: null, name: null });
  });

  it("ações: ⋯ com Editar e Excluir; excluir confirma com ícone e X, e chama a mesma API", async () => {
    deleteTeamChatWorkItem.mockResolvedValue(undefined);
    const onDeleted = vi.fn();
    render(<WorkItemManageButtons variant="d4" item={item} onDeleted={onDeleted} />);
    expect(screen.queryByRole("button", { name: "Excluir checklist" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: `Mais ações: ${item.title}` }));
    await wait();
    expect(screen.getByRole("menuitem", { name: "Editar checklist" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Excluir checklist" }));
    await wait();
    const dlg = screen.getByRole("alertdialog", { name: "Excluir checklist?" });
    expect(dlg.querySelector('[data-d4-part="confirm-ic"]')).not.toBeNull();
    expect(within(dlg).getByRole("button", { name: "Fechar" })).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(dlg).getByRole("button", { name: "Excluir" }));
    });
    expect(deleteTeamChatWorkItem).toHaveBeenCalledWith("wi1");
    expect(onDeleted).toHaveBeenCalledWith("wi1");
  });

  it("editar: janela sem ícone, campos com nome e prazo/responsável em D4", async () => {
    render(<WorkItemManageButtons variant="d4" item={{ ...item, entries: [{ id: "e1", text: "Enviar contrato", assigneeId: null, assigneeName: null, dueAt: null, status: "open", sortOrder: 0, completedAt: null }] } as WorkItem} />);
    fireEvent.click(screen.getByRole("button", { name: `Mais ações: ${item.title}` }));
    await wait();
    fireEvent.click(screen.getByRole("menuitem", { name: "Editar checklist" }));
    await wait();
    const dlg = screen.getByRole("dialog", { name: "Editar checklist" });
    expect(dlg.querySelector('[data-d4-part="dlg-ic"]')).toBeNull();
    expect(within(dlg).getByRole("textbox", { name: "Título" })).toBeTruthy();
    expect(within(dlg).getByRole("textbox", { name: "Tópico 1" })).toBeTruthy();
    expect(within(dlg).getByRole("button", { name: "Definir prazo" }).className).toContain("d4-wi-date");
    expect(within(dlg).getByRole("button", { name: "Definir responsável" }).className).toContain("d4-wi-who");
  });

  it("clássica sem variant: continua com os dois botões de ícone", () => {
    document.documentElement.classList.remove("ui-d4");
    render(
      <TooltipProvider>
        <WorkItemManageButtons item={item} />
      </TooltipProvider>,
    );
    expect(screen.getByRole("button", { name: "Editar checklist" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Excluir checklist" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: `Mais ações: ${item.title}` })).toBeNull();
  });
});
