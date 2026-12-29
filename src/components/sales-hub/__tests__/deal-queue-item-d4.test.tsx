// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/components/sales-hub/deal-actions", () => ({
  DealMoveStageButton: () => <button type="button">etapa</button>,
}));
vi.mock("@/features/pipeline-v2/extras/actions-menu", () => ({
  DealActionsMenu: () => <button type="button">mais</button>,
}));
vi.mock("@/features/pipeline-v2/extras", () => ({
  AssigneePopover: () => <button type="button">responsável</button>,
}));

vi.mock("@/features/pipeline-v2/extras/deal-tags-draft-d4", () => ({
  DealTagsDraftD4: () => <button type="button">tag+</button>,
}));

import { DealQueueItemD4 } from "../deal-queue-item-d4";

type Props = React.ComponentProps<typeof DealQueueItemD4>;

function card(tags: { id: string; name: string; color: string }[]) {
  render(
    <DealQueueItemD4
      deal={{ id: "d1", number: 1, title: "Plano", status: "OPEN", stageId: "s1", position: 0, value: null, createdAt: "2026-05-01T12:00:00Z", contact: { id: "c1", name: "Ana" }, owner: null, tags } as unknown as Props["deal"]}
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
  afterEach(cleanup);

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
});
