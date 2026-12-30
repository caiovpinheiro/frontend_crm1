/** @vitest-environment jsdom */
/** Excluir um negócio pelo ⋯ na interface clássica: a janela de confirmação é a de sempre. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ confirm: vi.fn(async (_opts: unknown) => false) }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => false }));
vi.mock("@/components/ui/confirm-dialog", () => ({ useConfirm: () => ({ confirm: m.confirm, dialog: null }) }));
vi.mock("@/features/pipeline-v2/hooks", () => ({
  usePipelineLossReasons: () => ({ data: undefined, isLoading: false }),
  useSetDealStatus: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteDeal: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/components/pipeline/loss-reason-dialog", () => ({ LossReasonDialog: () => null }));
vi.mock("@/features/pipeline-v2/extras/duplicate-deal-dialog", () => ({ DuplicateDealDialog: () => null }));

import { DealActionsMenu } from "@/features/pipeline-v2/extras/actions-menu";
import { TooltipProvider } from "@/components/crm/tooltip-glass";

beforeEach(() => {
  m.confirm.mockClear();
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

it("clássica: mesma janela de antes, sem o texto da nova interface, e o menu não é fechado antes", () => {
  render(
    <TooltipProvider>
      <DealActionsMenu
        dealId="d1"
        currentStatus="OPEN"
        pipelineId="p1"
        trigger={<span>⋯</span>}
        ariaLabel="Mais ações"
        lossSummary={{ title: "Implantação CRM" }}
      />
    </TooltipProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
  fireEvent.click(screen.getByText(/^Excluir/));
  expect(m.confirm).toHaveBeenCalledTimes(1);
  expect(m.confirm.mock.calls[0]![0]).toEqual({
    title: "Excluir negócio?",
    description: "Esta ação não pode ser desfeita.",
    confirmLabel: "Excluir",
    destructive: true,
  });
  expect(screen.queryByRole("menu")).not.toBeNull();
});
