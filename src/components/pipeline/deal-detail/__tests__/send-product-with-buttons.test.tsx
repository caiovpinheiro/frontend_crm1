import { describe, expect, it, vi } from "vitest";

import {
  sendProductsWithButtons,
  type SendProductsDeps,
} from "../send-product-with-buttons";
import type { DealProductItem } from "../shared";

const item: DealProductItem = {
  id: "i1",
  productId: "p1",
  productName: "Administração",
  productSku: null,
  unit: "un",
  productKind: "COURSE",
  quantity: 1,
  unitPrice: 100,
  discount: 10,
  total: 90,
  imageUrl: "https://x/capa.png",
  imageName: "capa.png",
  imageMime: "image/png",
};

function json(status: number, body: unknown) {
  return { ok: status < 400, status, json: async () => body } as Response;
}

const previewBody = {
  preview: true,
  text: "Texto do curso",
  imageUrl: "https://x/srv.png",
  imageMime: "image/png",
  imageName: "srv.png",
  buttons: [{ label: "Ver grade curricular" }, { label: "Falar com atendente" }],
};

/** 1ª chamada de cada item = prévia; 2ª = envio. */
function postWith(send: (body: Record<string, unknown>) => Response) {
  return vi.fn(async (_path: string, body: unknown) => {
    const b = body as Record<string, unknown>;
    return b.preview ? json(200, previewBody) : send(b);
  });
}

function deps(over: Partial<SendProductsDeps> = {}): SendProductsDeps {
  return {
    dealId: "d1",
    items: [item],
    loadConfigured: vi.fn(async () => ({ text: "Oi", buttons: [{ id: "b" }] })),
    fallbackText: vi.fn(async () => "fallback"),
    review: vi.fn(async (_item, preview) => preview.text),
    post: postWith(() => json(200, { sent: true, messageId: "m1" })),
    ...over,
  };
}

const base = { productId: "p1", unitPrice: 100, discount: 10, quantity: 1 };

describe("Enviar produto com botões", () => {
  it("abre a revisão com a prévia do servidor e envia o texto revisado", async () => {
    const review = vi.fn(async () => "Texto editado");
    const d = deps({ review });
    const r = await sendProductsWithButtons(d);
    expect(d.post).toHaveBeenNthCalledWith(1, "/api/deals/d1/product-message", {
      ...base,
      preview: true,
    });
    expect(review).toHaveBeenCalledWith(item, {
      text: "Texto do curso",
      imageUrl: "https://x/srv.png",
      imageMime: "image/png",
      imageName: "srv.png",
      buttons: [{ label: "Ver grade curricular" }, { label: "Falar com atendente" }],
    });
    expect(d.post).toHaveBeenNthCalledWith(2, "/api/deals/d1/product-message", {
      ...base,
      text: "Texto editado",
    });
    expect(r.sentCount).toBe(1);
    expect(r.steps).toHaveLength(0);
    expect(r.cancelled).toBe(false);
  });

  it("envio nunca leva botões no corpo — só o texto", async () => {
    const d = deps();
    await sendProductsWithButtons(d);
    const sendBody = (d.post as ReturnType<typeof vi.fn>).mock.calls[1][1] as Record<string, unknown>;
    expect(Object.keys(sendBody).sort()).toEqual(
      ["discount", "productId", "quantity", "text", "unitPrice"].sort(),
    );
  });

  it("cancelado na revisão: nada é enviado e o resultado diz cancelado", async () => {
    const d = deps({ review: vi.fn(async () => null) });
    const r = await sendProductsWithButtons(d);
    expect(r.cancelled).toBe(true);
    expect(d.post).toHaveBeenCalledTimes(1);
  });

  it("vários produtos: uma revisão por produto; cancelar um não impede o outro", async () => {
    const review = vi
      .fn<SendProductsDeps["review"]>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("Segundo");
    const d = deps({ items: [item, { ...item, id: "i2", productId: "p2" }], review });
    const r = await sendProductsWithButtons(d);
    expect(review).toHaveBeenCalledTimes(2);
    expect(r.sentCount).toBe(1);
    expect(r.cancelled).toBe(false);
  });

  it("canal sem botões (sent:false): o texto revisado vai ao composer com a imagem", async () => {
    const d = deps({
      review: vi.fn(async () => "Revisado"),
      post: postWith(() => json(200, { sent: false, reason: "CHANNEL_UNSUPPORTED", text: "Original" })),
    });
    const r = await sendProductsWithButtons(d);
    expect(r.sentCount).toBe(0);
    expect(r.steps).toEqual([
      {
        text: "Revisado",
        media: [
          { url: "https://x/srv.png", name: "srv.png", mimeType: "image/png", sendBeforeText: true },
        ],
        productId: "p1",
      },
    ]);
  });

  it("409 SESSION_CLOSED devolve a mensagem do servidor e para", async () => {
    const msg = "Sessão de 24h encerrada neste canal. Envie um template.";
    const d = deps({
      items: [item, { ...item, id: "i2", productId: "p2" }],
      post: postWith(() => json(409, { message: msg, code: "SESSION_CLOSED" })),
    });
    const r = await sendProductsWithButtons(d);
    expect(r.sessionClosed).toBe(msg);
    expect(d.post).toHaveBeenCalledTimes(2);
  });

  it("prévia sem botões (curso sem grade e sem outros botões): vai ao composer sem revisão", async () => {
    const d = deps({
      post: vi.fn(async () => json(200, { ...previewBody, buttons: [] })),
    });
    const r = await sendProductsWithButtons(d);
    expect(d.review).not.toHaveBeenCalled();
    expect(r.steps).toHaveLength(1);
    expect(r.steps[0].text).toBe("Texto do curso");
  });

  it("mensagem sem botões: não abre revisão nem chama POST, vai ao composer", async () => {
    const d = deps({ loadConfigured: vi.fn(async () => ({ text: "Oi", buttons: [] })) });
    const r = await sendProductsWithButtons(d);
    expect(d.review).not.toHaveBeenCalled();
    expect(d.post).not.toHaveBeenCalled();
    expect(r.steps).toHaveLength(1);
    expect(r.steps[0].text).toBe("Oi");
  });
});
