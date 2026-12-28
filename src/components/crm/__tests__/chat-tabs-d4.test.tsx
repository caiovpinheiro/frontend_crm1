/** @vitest-environment jsdom */
/** Abas da conversa na nova interface: teclado, esmaecido das bordas e contagem. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
// O jsdom não tem IntersectionObserver (usado pelos separadores de dia).
vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });

import { TooltipProvider } from "@/components/crm/tooltip-glass";
import { ChatArea } from "../chat-area";

function renderTabs() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <TooltipProvider>
        <ChatArea
          contact={{ name: "Maria Silva", contactId: "c1", phone: "5511999999999", channel: "whatsapp" }}
          messages={[]}
          conversationId="conv-1"
          d4={{}}
          notesSlot={<div />}
          timelineSlot={<div />}
        />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}
const tab = (name: RegExp | string) => screen.getByRole("tab", { name });
const nextFrame = () => act(async () => void (await new Promise((r) => requestAnimationFrame(r))));

describe("abas da conversa (D4)", () => {
  afterEach(cleanup);

  it("setas, Home e End trocam a aba e levam o foco junto, sem erro", async () => {
    const errors: unknown[] = [];
    const onError = (e: ErrorEvent) => errors.push(e.error);
    window.addEventListener("error", onError);
    renderTabs();
    tab("Conversa").focus();
    for (const [key, name] of [
      ["ArrowRight", "Notas"],
      ["End", "Linha do tempo"],
      ["ArrowLeft", "Notas"],
      ["Home", "Conversa"],
    ]) {
      fireEvent.keyDown(document.activeElement!, { key });
      await nextFrame();
      expect(tab(name).getAttribute("aria-selected")).toBe("true");
      expect(document.activeElement).toBe(tab(name));
    }
    window.removeEventListener("error", onError);
    expect(errors).toEqual([]);
  });
});
