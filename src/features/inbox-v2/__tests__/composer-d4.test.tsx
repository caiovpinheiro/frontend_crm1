/** @vitest-environment jsdom */
/**
 * Composer da Inbox na nova interface (protótipo `.composer.cp-wa`): campo
 * em pílula com o cadeado da nota, texto, ferramentas e enviar redondo; sem
 * a linha de cima (Transferir e assinatura foram para o ⋯ do cabeçalho).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "u1", name: "Ana" } }, status: "authenticated" }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock("@/features/inbox-v2/extras/audio-recorder-button", () => ({
  AudioRecorderButton: () => <button type="button" aria-label="Gravar áudio">microfone</button>,
}));

import { toast } from "sonner";

import { TooltipProvider } from "@/components/ui/tooltip";
import { Composer } from "@/features/inbox-v2/extras/composer";

function renderComposer(variant?: "d4", value = "", extra: Partial<ComponentProps<typeof Composer>> = {}) {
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
          {...extra}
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

describe("Respostas rápidas com a nota interna ligada (D4)", () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
    Element.prototype.scrollIntoView ??= function () {};
  });
  afterEach(() => {
    cleanup();
    document.documentElement.classList.remove("ui-d4");
    vi.unstubAllGlobals();
  });

  const noteOn = () => document.querySelector(".d4-cp-row")?.getAttribute("data-mode") === "note";
  async function openWithNote(extra: Partial<ComponentProps<typeof Composer>> = {}, attachmentUrl: string | null = null) {
    document.documentElement.classList.add("ui-d4");
    const row = { id: "q1", title: "Saudação", content: "Olá!", groupId: null, attachmentUrl, position: 0, group: null };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => new Response(JSON.stringify(String(url).endsWith("/quick-replies") ? [row] : []), { status: 200 })),
    );
    const onChange = vi.fn();
    renderComposer("d4", "", { onChange, ...extra });
    fireEvent.click(screen.getByRole("button", { name: "Nota interna" }));
    fireEvent.click(screen.getByRole("button", { name: "Respostas rápidas" }));
    const option = (await screen.findByText("Saudação")).closest("button")!;
    return { onChange, option };
  }

  it("abrir e fechar mantém a nota ligada", async () => {
    await openWithNote();
    expect(noteOn()).toBe(true);
    // A janela só aceita fechar depois do primeiro toque nela (trava do clique que abriu).
    fireEvent.pointerDown(screen.getByLabelText("Fechar"));
    fireEvent.click(screen.getByLabelText("Fechar"));
    await waitFor(() => expect(screen.queryByText("Saudação")).toBeNull());
    expect(noteOn()).toBe(true);
    expect(screen.getByRole("button", { name: "Salvar nota" })).toBeTruthy();
  });

  it("sem texto, escolher desliga a nota e preenche o campo", async () => {
    const { onChange, option } = await openWithNote();
    fireEvent.click(option);
    expect(noteOn()).toBe(false);
    expect(onChange).toHaveBeenCalledWith("Olá!");
  });

  it("canal bloqueado: escolher avisa e não preenche, como antes", async () => {
    const { onChange, option } = await openWithNote({ disabled: true });
    fireEvent.click(option);
    expect(toast.error).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("nota já escrita: a resposta entra na nota, sem o anexo, e o que sai é a nota", async () => {
    const onSend = vi.fn();
    const onSendNote = vi.fn();
    const { onChange, option } = await openWithNote({ value: "Cliente irritado", disabled: true, onSend, onSendNote }, "https://x/a.png");
    fireEvent.click(option);
    expect(noteOn()).toBe(true);
    expect(onChange).toHaveBeenCalledExactlyOnceWith("Cliente irritado\nOlá!");
    expect(toast.info).toHaveBeenCalledWith("Nota interna não leva o anexo da resposta: entrou só o texto.");
    fireEvent.click(screen.getByRole("button", { name: "Salvar nota", hidden: true }));
    expect(onSendNote).toHaveBeenCalledExactlyOnceWith("Cliente irritado");
    expect(onSend).not.toHaveBeenCalled();
  });
});
