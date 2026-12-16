/** @vitest-environment jsdom */
/**
 * Composer da Inbox na nova interface (protótipo `.composer.cp-wa`): campo
 * em pílula com o cadeado da nota, texto, ferramentas e enviar redondo; sem
 * a linha de cima (Transferir e assinatura foram para o ⋯ do cabeçalho).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "u1", name: "Ana" } }, status: "authenticated" }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock("@/features/inbox-v2/extras/audio-recorder-button", () => ({
  AudioRecorderButton: () => <button type="button" aria-label="Gravar áudio">microfone</button>,
}));

import { TooltipProvider } from "@/components/ui/tooltip";
import { Composer } from "@/features/inbox-v2/extras/composer";

function renderComposer(variant?: "d4", value = "") {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <Composer
          variant={variant}
          value={value}
          onChange={() => {}}
          onSend={() => {}}
          onSendNote={() => {}}
          conversationId="conv-1"
          contactName="Maria Silva"
          transferSlot={<button type="button">Transferir antigo</button>}
        />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe("Composer variant d4", () => {
  afterEach(cleanup);

  it("campo em pílula com rótulo, cadeado e enviar redondo; sem a linha de cima", () => {
    renderComposer("d4");
    expect(document.querySelector(".d4-cp-row .d4-cp-field")).toBeTruthy();
    const text = screen.getByLabelText("Mensagem para Maria Silva");
    expect(text.tagName).toBe("TEXTAREA");
    expect(screen.getByRole("button", { name: "Nota interna" }).getAttribute("aria-pressed")).toBe("false");
    const send = screen.getByRole("button", { name: "Enviar mensagem" }) as HTMLButtonElement;
    expect(send.className).toBe("d4-cp-send");
    expect(send.disabled).toBe(true);
    expect(screen.queryByText("Transferir antigo")).toBeNull();
    expect(screen.getByRole("button", { name: "Emoji" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Anexos e mais opções" })).toBeTruthy();
  });

  it("cadeado liga o modo nota: dica, campo amarelo e Salvar nota", () => {
    renderComposer("d4", "lembrete");
    fireEvent.click(screen.getByRole("button", { name: "Nota interna" }));
    expect(screen.getByRole("button", { name: "Nota interna" }).getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector(".d4-cp-row")?.getAttribute("data-mode")).toBe("note");
    expect(screen.getByText("Nota interna: só a equipe vê.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Salvar nota" })).toBeTruthy();
  });

  it("interface atual mantém a linha de cima", () => {
    renderComposer(undefined);
    expect(document.querySelector(".d4-cp-field")).toBeNull();
    expect(screen.getByText("Transferir antigo")).toBeTruthy();
  });
});
