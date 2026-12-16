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
  users: [
    { id: "u1", name: "Thiago Souza", email: "t@x", imageUrl: null, type: "HUMAN" },
    { id: "u2", name: "Rafael Lima", email: "r@x", imageUrl: null, type: "HUMAN" },
  ],
}));

vi.mock("@/features/inbox-v2/hooks", () => ({
  useTeamUsers: (open: boolean) => ({ data: open ? h.users : [], isLoading: false }),
  useAssignConversation: () => ({ mutate: h.mutate, isPending: false }),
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

  it("menu: busca filtra, rádio marca o atual e escolher atribui", () => {
    render(
      <AssigneePopover conversationId="c1" currentAssigneeId="u1" currentAssigneeName="Thiago Souza" variant="d4" />,
    );
    fireEvent.click(document.querySelector(".d4-cvi-who")!);
    const menu = screen.getByRole("menu");
    expect(menu.classList.contains("d4-own")).toBe(true);
    const radios = screen.getAllByRole("menuitemradio");
    expect(radios.map((r) => r.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    fireEvent.change(document.querySelector(".d4-own-q")!, { target: { value: "raf" } });
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(1);
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Rafael/ }));
    expect(h.mutate).toHaveBeenCalledWith(
      { conversationId: "c1", assignedToId: "u2", keepDealOwner: false },
      expect.anything(),
    );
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
});
