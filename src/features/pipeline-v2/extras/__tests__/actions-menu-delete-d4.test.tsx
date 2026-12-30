/** @vitest-environment jsdom */
/** Excluir um negócio pelo ⋯ do card e da ficha (nova interface). */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ remove: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/features/pipeline-v2/hooks", () => ({
  usePipelineLossReasons: () => ({ data: undefined, isLoading: false }),
  useSetDealStatus: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteDeal: () => ({ mutate: m.remove, isPending: false }),
}));
vi.mock("@/components/pipeline/loss-reason-dialog", () => ({ LossReasonDialog: () => null }));
vi.mock("@/features/pipeline-v2/extras/duplicate-deal-dialog", () => ({ DuplicateDealDialog: () => null }));
vi.mock("@/components/crm/d4/d4-deal-view-menu", () => ({ D4DealViewMenuItems: () => null }));

import { DealActionsMenu } from "@/features/pipeline-v2/extras/actions-menu";
import { TooltipProvider } from "@/components/crm/tooltip-glass";

beforeEach(() => {
  m.remove.mockReset();
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

async function openDialog(title?: string) {
  const onDeleted = vi.fn();
  render(
    <TooltipProvider>
      <DealActionsMenu
        variant="d4"
        dealId="d1"
        currentStatus="OPEN"
        pipelineId="p1"
        trigger={<span>⋯</span>}
        ariaLabel="Mais ações"
        lossSummary={title ? { title } : null}
        onDeleted={onDeleted}
      />
    </TooltipProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Excluir negócio" }));
  return { dlg: await screen.findByRole("alertdialog"), onDeleted };
}

it("diz o que é apagado e o que continua, com o menu fechado atrás", async () => {
  const { dlg, onDeleted } = await openDialog("Implantação CRM");
  expect(screen.queryByRole("menu")).toBeNull();
  expect(within(dlg).getByRole("heading").textContent).toBe("Excluir negócio?");
  expect(dlg.textContent).toContain("Você está prestes a excluir Implantação CRM. Não dá para desfazer.");
  const list = within(dlg).getByRole("list").textContent;
  expect(list).toContain("O histórico do negócio é apagado.");
  expect(list).toContain("Os produtos, as cotas, as tags e os campos preenchidos do negócio também são apagados.");
  expect(dlg.textContent).toContain("O contato e as conversas continuam. As notas e as tarefas também, mas sem negócio.");
  expect(dlg.textContent).not.toMatch(/notas são apagadas|relatórios/i);
  expect(m.remove).not.toHaveBeenCalled();
  fireEvent.click(within(dlg).getByRole("button", { name: "Excluir negócio" }));
  await waitFor(() => expect(m.remove).toHaveBeenCalledTimes(1));
  expect(m.remove.mock.calls[0]![0]).toEqual({ dealId: "d1" });
  m.remove.mock.calls[0]![1].onSuccess();
  expect(onDeleted).toHaveBeenCalled();
});

it("sem o nome, a frase não o inventa; Cancelar não apaga", async () => {
  const { dlg } = await openDialog();
  expect(dlg.textContent).toContain("Você está prestes a excluir este negócio. Não dá para desfazer.");
  fireEvent.click(within(dlg).getByRole("button", { name: "Cancelar" }));
  await new Promise((r) => setTimeout(r, 0));
  expect(m.remove).not.toHaveBeenCalled();
});
