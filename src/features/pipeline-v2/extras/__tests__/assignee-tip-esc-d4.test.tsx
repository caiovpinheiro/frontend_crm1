/** @vitest-environment jsdom */
/** Responsável no card (nova interface): com o menu aberto não sobra dica, e um Esc só fecha o menu. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/features/pipeline-v2/hooks", () => ({
  useTeamUsers: () => ({ data: [], isLoading: false }),
  useUpdateDeal: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { TooltipProvider } from "@/components/crm/tooltip-glass";
import { AssigneePopover } from "@/features/pipeline-v2/extras/assignee-popover";

vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
afterEach(() => {
  cleanup();
  ui.d4 = true;
});

const wait = () => act(() => new Promise<void>((r) => setTimeout(r, 30)));
function mount() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider delay={0}>
        <AssigneePopover dealId="d1" currentOwnerId="u1" currentOwnerName="Ana Souza" pipelineId="p1" trigger={<span>dono</span>} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return screen.getByRole("button", { name: "dono" });
}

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

it("fechar a lista não deixa a dica presa; ela volta com novo ponteiro ou novo foco", async () => {
  const button = mount();
  fireEvent.click(button);
  // Com a lista aberta, o toque e a volta do foco marcam a dica por trás dela.
  fireEvent.focus(button);
  await wait();
  fireEvent.keyDown(document.body, { key: "Escape" });
  await waitFor(() => expect(button.getAttribute("aria-expanded")).toBe("false"));
  await wait();
  expect(screen.queryByRole("tooltip")).toBeNull();

  fireEvent.pointerLeave(button);
  fireEvent.pointerEnter(button);
  fireEvent.pointerMove(button, { pointerType: "mouse" });
  await waitFor(() => expect(screen.getByRole("tooltip").textContent).toContain("Ana Souza"));

  fireEvent.click(button);
  fireEvent.keyDown(document.body, { key: "Escape" });
  await wait();
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.blur(button);
  fireEvent.focus(button);
  await waitFor(() => expect(screen.getByRole("tooltip")).toBeTruthy());
});

it("interface clássica: a dica segue por conta do Radix, com a lista aberta ou não", async () => {
  ui.d4 = false;
  const button = mount();
  fireEvent.click(button);
  fireEvent.focus(button);
  await waitFor(() => expect(screen.getByRole("tooltip").textContent).toContain("Ana Souza"));
});
