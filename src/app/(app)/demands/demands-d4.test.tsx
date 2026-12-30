/** @vitest-environment jsdom */
/**
 * Demandas na nova interface (D4): colunas, cartão, filtros, voto, vazio por filtro,
 * aviso de atualização e teclado (Alt+seta move de coluna).
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DemandBoardDetail, DemandItem } from "@/features/demands/types";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));
const toastUndo = vi.fn();
vi.mock("@/components/crm/d4/d4-toast", () => ({ D4_UNDO_MS: 8000, toastWithUndo: (...a: unknown[]) => toastUndo(...a) }));

import { DemandsD4, type DemandsD4Props } from "./demands-d4";

const user = { id: "u1", name: "Marina Albuquerque", avatarUrl: null };
function item(n: number, stageId: string, over: Partial<DemandItem> = {}): DemandItem {
  return {
    id: `d${n}`, number: n, title: `Demanda ${n}`, description: "Texto", kind: "BUG", priority: "HIGH", position: n,
    votesCount: 3, tags: [], boardId: "b1", stageId, requesterId: "u1", assigneeId: null, dueAt: null, completedAt: null,
    createdAt: "2026-12-01T10:00:00Z", updatedAt: "2026-12-01T10:00:00Z", requester: user, assignee: null, votedByMe: false, ...over,
  };
}
const board: DemandBoardDetail = {
  id: "b1", name: "Produto", slug: "produto", kind: "PRODUCT", color: null, description: null, isDefault: true,
  stages: [
    { id: "s1", name: "Ideias", key: "IDEAS", color: null, position: 0, isTerminal: false, items: [item(1, "s1"), item(2, "s1", { assignee: user, assigneeId: "u1", votedByMe: true })] },
    { id: "s2", name: "Concluído", key: "DONE", color: null, position: 1, isTerminal: true, items: [] },
  ],
};

const onMove = vi.fn();
const onVote = vi.fn();
const onKind = vi.fn();
const onClear = vi.fn();
function props(over: Partial<DemandsD4Props> = {}): DemandsD4Props {
  return {
    board, openCount: 2, totalCount: 2, kindsInBoard: ["BUG"], boards: [{ id: "b1", name: "Produto", itemCount: 2 }], activeBoardId: "b1",
    onBoardChange: vi.fn(), loading: false, error: null, onRetry: vi.fn(), refreshFailed: false, dataTime: "14:30", refreshing: false,
    onRefresh: vi.fn(), search: "", onSearch: vi.fn(), kind: "ALL", onKindChange: onKind, priority: "ALL", onPriorityChange: vi.fn(),
    mine: false, onMineChange: vi.fn(), meId: "u1", onClearFilters: onClear, view: "kanban", onViewChange: vi.fn(),
    can: { create: true, move: true, vote: true, edit: true, manage: true }, onOpenItem: vi.fn(), onVote, onMove,
    onNew: vi.fn(), onDelete: vi.fn(), onAssign: vi.fn(), onNewStage: vi.fn(), onNewBoard: vi.fn(), onDeleteBoard: vi.fn(), ...over,
  };
}

beforeEach(() => {
  onMove.mockReset();
  onVote.mockReset();
  onKind.mockReset();
  onClear.mockReset();
  toastUndo.mockReset();
});
afterEach(cleanup);

describe("DemandsD4", () => {
  it("mostra colunas com contagem, cartões e subtítulo", () => {
    render(<DemandsD4 {...props()} />);
    expect(screen.getByText(/2 demandas abertas/)).toBeTruthy();
    const col = screen.getByRole("region", { name: /Ideias/ });
    expect(within(col).getByText("Demanda 1")).toBeTruthy();
    expect(within(col).getByText("DM-001")).toBeTruthy();
    expect(within(col).getByText("Sem responsável")).toBeTruthy();
    expect(within(col).getByText("Sugestões aguardando triagem")).toBeTruthy();
    expect(screen.getByText(/Arraste um cartão/)).toBeTruthy();
  });

  it("menu ⋯: Arquivar desligado com o selo Dado pendente", () => {
    render(<DemandsD4 {...props()} />);
    fireEvent.click(screen.getByRole("button", { name: "Ações de Demanda 1" }));
    const item = screen.getByRole("menuitem", { name: /^Arquivar/ }) as HTMLButtonElement;
    expect(item.disabled).toBe(true);
    expect(within(item).getByText("Dado pendente")).toBeTruthy();
    expect(item.title).toBe("Dado pendente: o CRM ainda não arquiva demandas.");
    expect(document.body.textContent).not.toMatch(/servidor/i);
  });

  it("voto anuncia o estado e chama onVote", () => {
    render(<DemandsD4 {...props()} />);
    const voted = screen.getByRole("button", { name: /Retirar meu voto em Demanda 2/ });
    expect(voted.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /^Votar em Demanda 1/ }));
    expect(onVote).toHaveBeenCalledWith("d1");
  });

  it("chip de tipo liga e desliga o filtro; Feature só aparece se o quadro tem", () => {
    render(<DemandsD4 {...props()} />);
    fireEvent.click(screen.getByRole("button", { name: "Bug" }));
    expect(onKind).toHaveBeenCalledWith("BUG");
    expect(screen.queryByRole("button", { name: "Feature" })).toBeNull();
  });

  it("vazio por filtro oferece Limpar filtros", () => {
    const empty = { ...board, stages: board.stages.map((s) => ({ ...s, items: [] })) };
    render(<DemandsD4 {...props({ board: empty, search: "zzzz" })} />);
    expect(screen.getByText("Nenhuma demanda com esses filtros")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Limpar filtros/ })[0]);
    expect(onClear).toHaveBeenCalled();
  });

  it("falha ao atualizar mostra aviso com a hora dos dados", () => {
    render(<DemandsD4 {...props({ refreshFailed: true })} />);
    expect(screen.getByText("Não foi possível atualizar o quadro")).toBeTruthy();
    expect(screen.getByText(/dados de 14:30/)).toBeTruthy();
  });

  it("Alt+seta direita move o cartão para a próxima coluna e oferece Desfazer", async () => {
    onMove.mockResolvedValue(undefined);
    render(<DemandsD4 {...props()} />);
    fireEvent.keyDown(screen.getByText("Demanda 1"), { key: "ArrowRight", altKey: true });
    expect(onMove).toHaveBeenCalledWith("d1", "s2", null, null);
    await Promise.resolve();
    await Promise.resolve();
    expect(toastUndo).toHaveBeenCalled();
  });
});
