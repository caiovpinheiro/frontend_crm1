/** @vitest-environment jsdom */
/**
 * Responsável no cartão da Inbox na nova interface (protótipo `.cvi-who` e
 * menu `.own`): gatilho com avatar e primeiro nome, IA com selo, sem dono
 * com selo; menu com busca, rádios por pessoa e "Remover responsável".
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  mutate: vi.fn(),
  transfer: vi.fn(),
  users: [
    { id: "u1", name: "Thiago Souza", email: "t@x", imageUrl: null, type: "HUMAN" },
    { id: "u2", name: "Rafael Lima", email: "r@x", imageUrl: null, type: "HUMAN" },
  ],
}));

vi.mock("@/features/inbox-v2/hooks", () => ({
  useTeamUsers: (open: boolean) => ({ data: open ? h.users : [], isLoading: false }),
  useAssignConversation: () => ({ mutate: h.mutate, isPending: false }),
  useTransferConversation: () => ({ mutate: h.transfer, isPending: false }),
}));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({
  useDepartments: () => ({
    data: [
      { id: "d1", name: "Vendas", color: "#3B82F6" },
      { id: "d2", name: "Suporte", color: "#10B981", keepDealOwner: true },
    ],
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("../deal-owner-scope-choice", () => ({
  DealOwnerScopeChoice: () => null,
  useCachedConversationDepartmentId: () => null,
  useDepartmentKeepsDealOwner: () => false,
}));

import { AssigneePopover } from "../assignee-popover";

afterEach(() => {
  cleanup();
  h.mutate.mockReset();
  h.transfer.mockReset();
});

describe("AssigneePopover variant d4", () => {
  it("gatilho com primeiro nome do responsável", () => {
    render(
      <AssigneePopover conversationId="c1" currentAssigneeId="u1" currentAssigneeName="Thiago Souza" variant="d4" />,
    );
    const trigger = document.querySelector(".d4-cvi-who")!;
    expect(trigger.textContent).toBe("TSResponsável: Thiago");
  });

  it("sem responsável e IA viram selos D4", () => {
    render(<AssigneePopover conversationId="c1" variant="d4" />);
    expect(document.querySelector(".d4-cvi-who .d4-badge")?.textContent).toBe("Sem responsável");
    cleanup();
    render(
      <AssigneePopover
        conversationId="c1"
        currentAssigneeId="ai"
        currentAssigneeName="Bwipo (IA)"
        currentAssigneeType="AI"
        variant="d4"
      />,
    );
    const badge = document.querySelector(".d4-cvi-who .d4-badge");
    expect(badge?.getAttribute("data-d4-tone")).toBe("ai");
    expect(badge?.textContent).toContain("IA atendendo");
  });

  it("diálogo: busca filtra, rádio marca o atual e escolher atribui", () => {
    render(
      <AssigneePopover conversationId="c1" currentAssigneeId="u1" currentAssigneeName="Thiago Souza" variant="d4" />,
    );
    fireEvent.click(document.querySelector(".d4-cvi-who")!);
    const dialog = screen.getByRole("dialog", { name: "Responsável" });
    expect(dialog.classList.contains("d4-own")).toBe(true);
    // o menu só tem as pessoas (e "Remover"); busca e escopo ficam fora dele
    const menu = screen.getByRole("menu", { name: "Pessoas" });
    expect(menu.querySelector("input")).toBeNull();
    const radios = screen.getAllByRole("menuitemradio");
    expect(radios.map((r) => r.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar pessoa" }), { target: { value: "raf" } });
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(1);
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Rafael/ }));
    expect(h.mutate).toHaveBeenCalledWith(
      { conversationId: "c1", assignedToId: "u2", keepDealOwner: false },
      expect.anything(),
    );
  });

  it("Esc fecha o diálogo e devolve o foco ao gatilho", () => {
    render(<AssigneePopover conversationId="c1" currentAssigneeId="u1" currentAssigneeName="Thiago Souza" variant="d4" />);
    const trigger = document.querySelector(".d4-cvi-who") as HTMLElement;
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "Buscar pessoa" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Responsável" })).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("Remover responsável só aparece com alguém atribuído", () => {
    render(
      <AssigneePopover conversationId="c1" currentAssigneeId="u1" currentAssigneeName="Thiago Souza" variant="d4" />,
    );
    fireEvent.click(document.querySelector(".d4-cvi-who")!);
    fireEvent.click(screen.getByRole("menuitem", { name: /Remover responsável/ }));
    expect(h.mutate).toHaveBeenCalledWith(
      { conversationId: "c1", assignedToId: null, keepDealOwner: false },
      expect.anything(),
    );
  });

  it("aba Departamentos: escolher não envia; o botão transfere com a regra do destino", () => {
    render(<AssigneePopover conversationId="c1" currentAssigneeId="u1" currentAssigneeName="Thiago Souza" variant="d4" />);
    fireEvent.click(document.querySelector(".d4-cvi-who")!);
    fireEvent.click(screen.getByRole("button", { name: "Departamentos" }));
    expect(screen.queryByRole("menu", { name: "Pessoas" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar departamento" }), { target: { value: "sup" } });
    expect(screen.getAllByRole("radio")).toHaveLength(1);
    fireEvent.click(screen.getByRole("radio", { name: "Suporte" }));
    expect(h.transfer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Transferir para Suporte" }));
    expect(h.transfer).toHaveBeenCalledWith(
      { conversationId: "c1", departmentId: "d2", keepDealOwner: true },
      expect.anything(),
    );
    expect(h.mutate).not.toHaveBeenCalled();
  });

  it("reabrir volta para Pessoas com a busca limpa", () => {
    render(<AssigneePopover conversationId="c1" variant="d4" />);
    const trigger = document.querySelector(".d4-cvi-who") as HTMLElement;
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("button", { name: "Departamentos" }));
    fireEvent.click(trigger);
    fireEvent.click(trigger);
    expect((screen.getByRole("searchbox", { name: "Buscar pessoa" }) as HTMLInputElement).value).toBe("");
  });
});
