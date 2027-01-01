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

function renderTabs(notesCount?: string, unreadTabCount?: number) {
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
          notesCount={notesCount}
          unreadTabCount={unreadTabCount}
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

  it("esmaece só do lado que ainda tem abas escondidas", () => {
    renderTabs();
    const bar = screen.getByRole("tablist");
    expect(bar.hasAttribute("data-fade")).toBe(false);
    Object.defineProperty(bar, "scrollWidth", { configurable: true, value: 538 });
    Object.defineProperty(bar, "clientWidth", { configurable: true, value: 396 });
    for (const [left, sides] of [
      [0, "r"],
      [70, "lr"],
      [142, "l"],
    ] as const) {
      bar.scrollLeft = left;
      fireEvent.scroll(bar);
      expect(bar.getAttribute("data-fade")).toBe(sides);
    }
  });

  it("recolhe os nomes no ícone só quando a faixa não comporta todos", () => {
    renderTabs();
    expect(screen.getByRole("tablist").hasAttribute("data-compact")).toBe(false);
    cleanup();
    const sw = vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(700);
    renderTabs();
    sw.mockRestore();
    const bar = screen.getByRole("tablist");
    expect(bar.hasAttribute("data-compact")).toBe(true);
    expect(bar.hasAttribute("data-measuring")).toBe(false);
    // O nome continua no botão para leitor de tela.
    expect(tab("Linha do tempo")).toBeTruthy();
  });

  it("mostra a contagem só em Notas e só quando há número", () => {
    renderTabs();
    expect(document.querySelector(".d4-count")).toBeNull();
    cleanup();
    renderTabs("4");
    expect(tab("Notas 4").querySelector(".d4-count")?.textContent).toBe("4");
    expect(document.querySelectorAll(".d4-count")).toHaveLength(1);
  });

  it("Conversa mostra as não lidas só acima de zero, com o texto para leitor de tela", () => {
    renderTabs(undefined, 0);
    expect(document.querySelector(".d4-count")).toBeNull();
    cleanup();
    renderTabs(undefined, 2);
    expect(tab("Conversa 2 mensagens não lidas").querySelector(".d4-count")?.textContent).toBe("2");
    cleanup();
    renderTabs(undefined, 1);
    expect(tab("Conversa 1 mensagem não lida")).toBeTruthy();
  });
});
