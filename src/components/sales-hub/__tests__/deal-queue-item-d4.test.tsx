// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ can: new Set<string>() }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: (k: string) => h.can.has(k) }));
vi.mock("@/components/sales-hub/deal-actions", () => ({
  DealMoveStageButton: ({ openRequest }: { openRequest: number }) => <button type="button">etapa {openRequest}</button>,
}));
vi.mock("@/features/pipeline-v2/extras/actions-menu", () => ({
  DealActionsMenu: ({ onMoveStage, onChangeOwner }: { onMoveStage?: () => void; onChangeOwner?: () => void }) => (
    <>
      {onMoveStage ? <button type="button" onClick={onMoveStage}>Mover de etapa</button> : null}
      {onChangeOwner ? <button type="button" onClick={onChangeOwner}>Trocar responsável</button> : null}
    </>
  ),
}));
vi.mock("@/features/pipeline-v2/extras", () => ({
  AssigneePopover: ({ openRequest }: { openRequest: number }) => <button type="button">responsável {openRequest}</button>,
}));

vi.mock("@/features/pipeline-v2/extras/deal-tags-draft-d4", () => ({
  DealTagsDraftD4: () => <button type="button">tag+</button>,
}));

import { DealQueueItemD4 } from "../deal-queue-item-d4";

type Props = React.ComponentProps<typeof DealQueueItemD4>;

function card(tags: { id: string; name: string; color: string }[], owner: { id: string; name: string } | null = null) {
  render(
    <DealQueueItemD4
      deal={{ id: "d1", number: 1, title: "Plano", status: "OPEN", stageId: "s1", position: 0, value: null, createdAt: "2026-05-01T12:00:00Z", contact: { id: "c1", name: "Ana" }, owner, tags } as unknown as Props["deal"]}
      stages={[]}
      isActive
      isExpanded
      onToggle={vi.fn()}
      wasRecentlyMoved={false}
      pipelineId="p1"
    />,
  );
  return screen.getAllByText("tag+");
}

describe("Card do Flow (D4)", () => {
  afterEach(() => {
    cleanup();
    h.can.clear();
  });

  it('o "⋯" abre os mesmos menus dos botões do card', () => {
    h.can.add("deal:change_stage").add("deal:transfer_owner");
    card([], { id: "u1", name: "Bia" });
    fireEvent.click(screen.getByText("Mover de etapa"));
    expect(screen.getByText("etapa 1")).toBeTruthy();
    expect(screen.getByText("responsável 0")).toBeTruthy();
    fireEvent.click(screen.getByText("Trocar responsável"));
    expect(screen.getByText("responsável 1")).toBeTruthy();
  });

  it("sem a permissão do botão, o item não aparece", () => {
    h.can.add("deal:edit");
    card([], { id: "u1", name: "Bia" });
    expect(screen.queryByText("Mover de etapa")).toBeNull();
    expect(screen.queryByText("Trocar responsável")).toBeNull();
    cleanup();
    // Sem dono, `deal:edit` basta para assumir, como no botão.
    card([]);
    expect(screen.getByText("Trocar responsável")).toBeTruthy();
  });

  it('sem tags, o "+" fica na linha do responsável e da etapa', () => {
    const add = card([]);
    expect(add).toHaveLength(1);
    expect(add[0].closest(".d4-flq-foot")).not.toBeNull();
    expect(document.querySelector(".d4-tags")).toBeNull();
  });

  it('com tags, o "+" acompanha as tags', () => {
    const add = card([{ id: "t1", name: "VIP", color: "#a855f7" }]);
    expect(add).toHaveLength(1);
    expect(add[0].closest(".d4-tags")).not.toBeNull();
  });

  it("com o título igual ao nome do contato, não repete o nome: mostra produto · valor", () => {
    render(
      <DealQueueItemD4
        deal={{ id: "d2", number: 2, title: "ANA", status: "OPEN", stageId: "s1", position: 0, value: null, createdAt: "2026-05-01T12:00:00Z", contact: { id: "c1", name: "Ana" }, owner: null, tags: [] } as unknown as Props["deal"]}
        stages={[]}
        isActive={false}
        isExpanded={false}
        onToggle={vi.fn()}
        wasRecentlyMoved={false}
        pipelineId="p1"
      />,
    );
    expect(screen.queryByText("ANA")).toBeNull();
    expect(screen.getAllByText(/Sem valor/)).toHaveLength(1);
    expect(document.querySelector(".d4-deal-row")).toBeNull();
  });
});
