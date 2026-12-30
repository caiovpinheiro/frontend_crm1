/** @vitest-environment jsdom */
/** Menu do "+": nunca passa da borda do cartão da conversa, que corta o que sobra. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "u1" } }, status: "authenticated" }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { TooltipProvider } from "@/components/ui/tooltip";
import { ComposerMenu } from "@/features/inbox-v2/extras/composer-menu";

const MENU_W = 260;
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function openAt(plus: { left: number; right: number }, card: { left: number; right: number }) {
  vi.spyOn(window, "innerWidth", "get").mockReturnValue(1440);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const el = this as HTMLElement;
    const rect = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 40, height: 40, x: left, y: 0 }) as DOMRect;
    if (el.dataset.card !== undefined) return rect(card.left, card.right - card.left);
    if (el.style.left) return rect(plus.left + parseFloat(el.style.left), MENU_W);
    return rect(plus.left, plus.right - plus.left);
  });
  const { container } = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>
        <div data-card="" style={{ overflowX: "hidden" }}>
          <ComposerMenu conversationId="conv-1" />
        </div>
      </TooltipProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(container.querySelector("button")!);
  const menu = [...container.querySelectorAll<HTMLElement>("*")].find((e) => e.style.left)!;
  const left = plus.left + parseFloat(menu.style.left);
  return { left, right: left + MENU_W };
}

it("perto da borda direita do cartão: alinha a direita com a do +", () => {
  expect(openAt({ left: 880, right: 920 }, { left: 280, right: 990 }).right).toBe(920);
});

it("com espaço, nasce no +", () => {
  expect(openAt({ left: 400, right: 440 }, { left: 280, right: 990 }).left).toBe(400);
});
