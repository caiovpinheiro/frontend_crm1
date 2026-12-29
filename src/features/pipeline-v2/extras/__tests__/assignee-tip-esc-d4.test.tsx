/** @vitest-environment jsdom */
/** Responsável no card (nova interface): com o menu aberto não sobra dica, e um Esc só fecha o menu. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/features/pipeline-v2/hooks", () => ({
  useTeamUsers: () => ({ data: [], isLoading: false }),
  useUpdateDeal: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { TooltipProvider } from "@/components/crm/tooltip-glass";
import { AssigneePopover } from "@/features/pipeline-v2/extras/assignee-popover";

vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
afterEach(cleanup);

it("a dica não fica aberta por trás do menu nem engole o primeiro Esc", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <AssigneePopover dealId="d1" currentOwnerId="u1" currentOwnerName="Ana Souza" pipelineId="p1" trigger={<span>dono</span>} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  const button = screen.getByRole("button", { name: "dono" });
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  // O mouse segue em cima do botão: antes a dica abria escondida e segurava o Esc.
  fireEvent.pointerMove(button, { pointerType: "mouse" });
  fireEvent.focus(button);
  await new Promise((r) => setTimeout(r, 30));
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.keyDown(document.body, { key: "Escape" });
  await waitFor(() => expect(button.getAttribute("aria-expanded")).toBe("false"));
});
