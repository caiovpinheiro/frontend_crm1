/** @vitest-environment jsdom */
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "u1", name: "" } }, status: "authenticated" }),
}));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    message: vi.fn(),
  }),
}));
vi.mock("@/features/inbox-v2/extras/audio-recorder-button", () => ({
  AudioRecorderButton: () => null,
}));

const api = vi.hoisted(() => ({
  sendMessage: vi.fn(),
  sendAttachmentReuse: vi.fn(),
  sendAttachment: vi.fn(),
}));
vi.mock("@/features/inbox-v2/api/messages", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/features/inbox-v2/api/messages")>();
  return {
    ...real,
    sendMessage: api.sendMessage,
    sendAttachmentReuse: api.sendAttachmentReuse,
    sendAttachment: api.sendAttachment,
  };
});

import { TooltipProvider } from "@/components/ui/tooltip";
import { Composer } from "@/features/inbox-v2/extras/composer";
import { useOutboundFlush } from "@/features/inbox-v2/extras/composer/outbound-flush";
import { sendProductSteps } from "@/features/inbox-v2/extras/composer/send-product-steps";
import { useComposerInsertBridge } from "@/features/inbox-v2/extras/composer/use-composer-insert-bridge";
import { COMPOSER_INSERT_EVENT, type ComposerInsertPayload } from "@/lib/composer-insert";

const okMsg = { message: { id: "m" } };

beforeEach(() => {
  api.sendMessage.mockReset().mockResolvedValue(okMsg);
  api.sendAttachmentReuse.mockReset().mockResolvedValue(okMsg);
  api.sendAttachment.mockReset().mockResolvedValue(okMsg);
  window.localStorage.clear();
});
afterEach(cleanup);

function insert(payload: ComposerInsertPayload) {
  act(() => {
    window.dispatchEvent(new CustomEvent(COMPOSER_INSERT_EVENT, { detail: payload }));
  });
}

describe("sendProductSteps — marca por produto", () => {
  it("2 produtos: cada um leva o seu productId (legenda ou texto), mídias extras sem marca", async () => {
    await sendProductSteps({
      conversationId: "c1",
      dealId: "d1",
      qc: new QueryClient(),
      steps: [
        {
          text: "Curso A",
          productId: "pA",
          media: [
            { url: "https://x/a.jpg", sendBeforeText: true },
            { url: "https://x/grade-a.pdf" },
          ],
        },
        { text: "Curso B", productId: "pB" },
      ],
    });
    const reuse = api.sendAttachmentReuse.mock.calls.map((c) => c[1]);
    expect(reuse[0]).toMatchObject({ reuseUrl: "https://x/a.jpg", caption: "Curso A", productId: "pA", dealId: "d1" });
    expect(reuse[1].reuseUrl).toBe("https://x/grade-a.pdf");
    expect(reuse[1].productId).toBeUndefined();
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
    expect(api.sendMessage.mock.calls[0][1]).toMatchObject({ content: "Curso B", productId: "pB", dealId: "d1" });
  });

  it("capa + texto curto: productId só no sendAttachmentReuse com legenda", async () => {
    await sendProductSteps({
      conversationId: "c1",
      qc: new QueryClient(),
      steps: [
        { text: "Curso A", productId: "pA", media: [{ url: "https://x/a.jpg", sendBeforeText: true }] },
        { text: "Curso B", productId: "pB", media: [{ url: "https://x/b.jpg", sendBeforeText: true }] },
      ],
    });
    expect(api.sendMessage).not.toHaveBeenCalled();
    const reuse = api.sendAttachmentReuse.mock.calls.map((c) => c[1]);
    expect(reuse).toHaveLength(2);
    expect(reuse[0]).toMatchObject({ caption: "Curso A", productId: "pA" });
    expect(reuse[1]).toMatchObject({ caption: "Curso B", productId: "pB" });
  });

  it("texto longo: a capa sai sem marca e o texto leva o productId", async () => {
    const long = "x".repeat(2000);
    await sendProductSteps({
      conversationId: "c1",
      qc: new QueryClient(),
      steps: [
        { text: long, productId: "pA", media: [{ url: "https://x/a.jpg", sendBeforeText: true }] },
        { text: "B", productId: "pB" },
      ],
    });
    expect(api.sendAttachmentReuse.mock.calls[0][1].productId).toBeUndefined();
    expect(api.sendMessage.mock.calls[0][1]).toMatchObject({ content: long, productId: "pA" });
  });

  it("produto sem texto: a última mídia leva o productId", async () => {
    await sendProductSteps({
      conversationId: "c1",
      qc: new QueryClient(),
      steps: [
        {
          text: "",
          productId: "pA",
          media: [{ url: "https://x/a.jpg", sendBeforeText: true }, { url: "https://x/g.pdf" }],
        },
        { text: "B", productId: "pB" },
      ],
    });
    const reuse = api.sendAttachmentReuse.mock.calls.map((c) => c[1]);
    expect(reuse[0].productId).toBeUndefined();
    expect(reuse[1]).toMatchObject({ reuseUrl: "https://x/g.pdf", productId: "pA" });
  });
});

describe("useComposerInsertBridge", () => {
  it("um passo: expõe o productId via setPendingProductId", () => {
    const setPendingProductId = vi.fn();
    renderHook(() =>
      useComposerInsertBridge({
        insertTemplateTextRef: { current: vi.fn() },
        draftRef: { current: "" },
        setPendingMediaList: vi.fn(),
        sendProductStepsRef: { current: vi.fn() },
        setPendingProductId,
      }),
    );
    insert({ text: "Curso", steps: [{ text: "Curso", productId: "p1" }], productIds: ["p1"] });
    expect(setPendingProductId).toHaveBeenCalledWith("p1");
  });

  it("vários passos: não marca o rascunho (cada passo leva a sua)", () => {
    const setPendingProductId = vi.fn();
    renderHook(() =>
      useComposerInsertBridge({
        insertTemplateTextRef: { current: vi.fn() },
        draftRef: { current: "" },
        setPendingMediaList: vi.fn(),
        sendProductStepsRef: { current: vi.fn() },
        setPendingProductId,
      }),
    );
    insert({
      text: "",
      steps: [
        { text: "A", productId: "pA" },
        { text: "B", productId: "pB" },
      ],
    });
    expect(setPendingProductId).not.toHaveBeenCalled();
  });
});

describe("Composer — marca do produto no envio do rascunho", () => {
  function Host({
    onSend,
    conversationId = "conv-1",
  }: {
    onSend: (v: string, mark?: unknown) => Promise<void>;
    conversationId?: string | null;
  }) {
    const [value, setValue] = useState("");
    return (
      <Composer
        value={value}
        onChange={setValue}
        onSend={async (v, mark) => {
          await onSend(v, mark);
          setValue("");
        }}
        conversationId={conversationId}
        dealId="d1"
      />
    );
  }

  function renderHost(
    onSend: (v: string, mark?: unknown) => Promise<void>,
    initialConversationId?: string | null,
  ) {
    const qc = new QueryClient();
    const utils = render(
      <QueryClientProvider client={qc}>
        <TooltipProvider>
          <Host onSend={onSend} conversationId={initialConversationId} />
        </TooltipProvider>
      </QueryClientProvider>,
    );
    const textarea = utils.container.querySelector("textarea") as HTMLTextAreaElement;
    const rerenderConv = (conversationId: string | null) =>
      utils.rerender(
        <QueryClientProvider client={qc}>
          <TooltipProvider>
            <Host onSend={onSend} conversationId={conversationId} />
          </TooltipProvider>
        </QueryClientProvider>,
      );
    return { textarea, rerenderConv };
  }

  async function pressEnter(textarea: HTMLTextAreaElement) {
    await act(async () => {
      fireEvent.keyDown(textarea, { key: "Enter" });
    });
  }

  it("o texto do produto leva productId + dealId; a mensagem seguinte sai sem marca", async () => {
    const onSend = vi.fn(async (_v: string, _mark?: unknown) => {});
    const { textarea } = renderHost(onSend);
    insert({ text: "Curso A", steps: [{ text: "Curso A", productId: "p1" }], productIds: ["p1"] });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    expect(onSend.mock.calls[0]).toEqual(["Curso A", { productId: "p1", dealId: "d1" }]);

    fireEvent.change(textarea, { target: { value: "Oi de novo" } });
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(2));
    expect(onSend.mock.calls[1][0]).toBe("Oi de novo");
    expect(onSend.mock.calls[1][1]).toBeUndefined();
  });

  it("rascunho apagado limpa a marca", async () => {
    const onSend = vi.fn(async (_v: string, _mark?: unknown) => {});
    const { textarea } = renderHost(onSend);
    insert({ text: "Curso A", steps: [{ text: "Curso A", productId: "p1" }], productIds: ["p1"] });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    fireEvent.change(textarea, { target: { value: "" } });
    fireEvent.change(textarea, { target: { value: "Outra coisa" } });
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    expect(onSend.mock.calls[0][1]).toBeUndefined();
  });

  it("troca de conversa limpa a marca", async () => {
    const onSend = vi.fn(async (_v: string, _mark?: unknown) => {});
    const { textarea, rerenderConv } = renderHost(onSend);
    insert({ text: "Curso A", steps: [{ text: "Curso A", productId: "p1" }], productIds: ["p1"] });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    rerenderConv("conv-2");
    fireEvent.change(textarea, { target: { value: "Mensagem na outra" } });
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    expect(onSend.mock.calls[0][1]).toBeUndefined();
  });

  it("montado sem conversa (celular): a marca fica com a primeira conversa que chega", async () => {
    const onSend = vi.fn(async (_v: string, _mark?: unknown) => {});
    const { textarea, rerenderConv } = renderHost(onSend, null);
    insert({ text: "Curso A", steps: [{ text: "Curso A", productId: "p1" }], productIds: ["p1"] });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    rerenderConv("conv-1");
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    expect(onSend.mock.calls[0]).toEqual(["Curso A", { productId: "p1", dealId: "d1" }]);
  });

  it("depois de carimbada, trocar de conversa ainda limpa a marca", async () => {
    const onSend = vi.fn(async (_v: string, _mark?: unknown) => {});
    const { textarea, rerenderConv } = renderHost(onSend, null);
    insert({ text: "Curso A", steps: [{ text: "Curso A", productId: "p1" }], productIds: ["p1"] });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    rerenderConv("conv-1");
    rerenderConv("conv-2");
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    expect(onSend.mock.calls[0][1]).toBeUndefined();
  });

  it("falha no envio do texto mantém a marca para tentar de novo", async () => {
    const onSend = vi
      .fn<(v: string, mark?: unknown) => Promise<void>>()
      .mockRejectedValueOnce(new Error("rede"))
      .mockResolvedValue(undefined);
    const { textarea } = renderHost(onSend);
    insert({ text: "Curso A", steps: [{ text: "Curso A", productId: "p1" }], productIds: ["p1"] });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(2));
    expect(onSend.mock.calls[1]).toEqual(["Curso A", { productId: "p1", dealId: "d1" }]);
  });

  it("falha depois do rascunho já limpo não devolve a marca (Enter duplo)", async () => {
    let rejectFirst: (e: Error) => void = () => {};
    const onSend = vi
      .fn<(v: string, mark?: unknown) => Promise<void>>()
      .mockImplementationOnce(
        () =>
          new Promise<void>((_, reject) => {
            rejectFirst = reject;
          }),
      )
      .mockResolvedValue(undefined);
    const { textarea } = renderHost(onSend);
    insert({ text: "Curso A", steps: [{ text: "Curso A", productId: "p1" }], productIds: ["p1"] });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    await pressEnter(textarea); // #1 marcado, fica pendente
    await pressEnter(textarea); // #2 duplicado, resolve e limpa o rascunho
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(textarea.value).toBe(""));
    await act(async () => {
      rejectFirst(new Error("rede"));
    });
    fireEvent.change(textarea, { target: { value: "Oi" } });
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(3));
    expect(onSend.mock.calls[0][1]).toEqual({ productId: "p1", dealId: "d1" });
    expect(onSend.mock.calls[2][0]).toBe("Oi");
    expect(onSend.mock.calls[2][1]).toBeUndefined();
  });

  it("falha tardia não marca mensagem nova que só contém o texto do produto", async () => {
    let rejectFirst: (e: Error) => void = () => {};
    const onSend = vi
      .fn<(v: string, mark?: unknown) => Promise<void>>()
      .mockImplementationOnce(
        () =>
          new Promise<void>((_, reject) => {
            rejectFirst = reject;
          }),
      )
      .mockResolvedValue(undefined);
    const { textarea } = renderHost(onSend);
    insert({ text: "Curso A", steps: [{ text: "Curso A", productId: "p1" }], productIds: ["p1"] });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    await pressEnter(textarea); // #1 marcado, fica pendente
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    // Enquanto #1 está no ar, o consultor apaga e escreve outra mensagem
    // que só CONTÉM o texto do produto.
    fireEvent.change(textarea, { target: { value: "" } });
    fireEvent.change(textarea, { target: { value: "Curso A custa quanto?" } });
    await act(async () => {
      rejectFirst(new Error("rede"));
    });
    await pressEnter(textarea);
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(2));
    expect(onSend.mock.calls[1][0]).toBe("Curso A custa quanto?");
    expect(onSend.mock.calls[1][1]).toBeUndefined();
  });

  it("capa + texto curto no rascunho: a marca vai na imagem com legenda", async () => {
    const onSend = vi.fn(async (_v: string, _mark?: unknown) => {});
    const { textarea } = renderHost(onSend);
    insert({
      text: "",
      steps: [
        {
          text: "Curso A",
          productId: "p1",
          media: [{ url: "https://x/a.jpg", sendBeforeText: true }, { url: "https://x/g.pdf" }],
        },
      ],
      productIds: ["p1"],
    });
    await waitFor(() => expect(textarea.value).toBe("Curso A"));
    await pressEnter(textarea);
    await waitFor(() => expect(api.sendAttachmentReuse).toHaveBeenCalledTimes(2));
    expect(onSend).not.toHaveBeenCalled();
    const reuse = api.sendAttachmentReuse.mock.calls.map((c) => c[1]);
    expect(reuse[0]).toMatchObject({ caption: "Curso A", productId: "p1", dealId: "d1" });
    expect(reuse[1].productId).toBeUndefined();
  });

  it("produto só com mídia: a última mídia leva a marca", async () => {
    const onSend = vi.fn(async (_v: string, _mark?: unknown) => {});
    const { textarea } = renderHost(onSend);
    insert({
      text: "",
      steps: [
        {
          text: "",
          productId: "p1",
          media: [{ url: "https://x/a.jpg", sendBeforeText: true }, { url: "https://x/g.pdf" }],
        },
      ],
      productIds: ["p1"],
    });
    await waitFor(() =>
      expect(
        (textarea.closest("form")!.querySelector("button[type=submit]") as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    );
    await pressEnter(textarea);
    await waitFor(() => expect(api.sendAttachmentReuse).toHaveBeenCalledTimes(2));
    const reuse = api.sendAttachmentReuse.mock.calls.map((c) => c[1]);
    expect(reuse[0].productId).toBeUndefined();
    expect(reuse[1]).toMatchObject({ reuseUrl: "https://x/g.pdf", productId: "p1", dealId: "d1" });
  });
});

describe("useOutboundFlush — passo só de texto não consome a marca", () => {
  it("sem texto: item sem url depois da capa não leva a marca embora", async () => {
    const pendingMediaListRef = {
      current: [
        { url: "https://x/a.jpg", name: null, sendBeforeText: true },
        { url: "", name: null, messageBefore: "Veja abaixo" },
      ],
    };
    const { flushOutbound } = useOutboundFlush({
      conversationId: "c1",
      selectedChannelId: null,
      qc: new QueryClient(),
      onChange: vi.fn(),
      onSend: vi.fn(),
      draftRef: { current: "" },
      pendingMediaListRef,
      setPendingMediaList: vi.fn(),
      pendingFilesRef: { current: [] },
      setPendingFiles: vi.fn(),
      setSequenceSending: vi.fn(),
    });
    await flushOutbound(null, { productId: "p1", dealId: "d1" });
    expect(api.sendAttachmentReuse).toHaveBeenCalledTimes(1);
    expect(api.sendAttachmentReuse.mock.calls[0][1]).toMatchObject({
      reuseUrl: "https://x/a.jpg",
      productId: "p1",
      dealId: "d1",
    });
  });
});

describe("api/messages — productId e dealId no corpo", () => {
  it("sendMessage e sendAttachmentReuse enviam productId + dealId", async () => {
    const real = await vi.importActual<typeof import("@/features/inbox-v2/api/messages")>(
      "@/features/inbox-v2/api/messages",
    );
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(okMsg), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      await real.sendMessage("c1", { content: "oi", productId: "p1", dealId: "d1" });
      await real.sendMessage("c1", { content: "sem" });
      await real.sendAttachmentReuse("c1", { reuseUrl: "https://x/a.jpg", productId: "p1", dealId: "d1" });
      const bodies = fetchMock.mock.calls.map((c) =>
        JSON.parse(String((c as unknown as [string, RequestInit])[1].body)),
      );
      expect(bodies[0]).toMatchObject({ content: "oi", productId: "p1", dealId: "d1" });
      expect(bodies[1].productId).toBeUndefined();
      expect(bodies[1].dealId).toBeUndefined();
      expect(bodies[2]).toMatchObject({ reuseUrl: "https://x/a.jpg", productId: "p1", dealId: "d1" });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
