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

function deps(over: Partial<SendProductsDeps> = {}): SendProductsDeps {
  return {
    dealId: "d1",
    items: [item],
    loadConfigured: vi.fn(async () => ({ text: "Oi", buttons: [{ id: "b" }] })),
    fallbackText: vi.fn(async () => "fallback"),
    confirm: vi.fn(async () => true),
    post: vi.fn(async () => json(200, { sent: true, messageId: "m1" })),
    ...over,
  };
}

describe("Enviar produto com botões", () => {
  it("pede confirmação e faz POST por item; sent:true não vai ao composer", async () => {
    const d = deps();
    const r = await sendProductsWithButtons(d);
    expect(d.confirm).toHaveBeenCalledTimes(1);
    expect(d.post).toHaveBeenCalledWith("/api/deals/d1/product-message", {
      productId: "p1",
      unitPrice: 100,
      discount: 10,
      quantity: 1,
    });
    expect(r.sentCount).toBe(1);
    expect(r.steps).toHaveLength(0);
  });

  it("cancelado: nenhuma chamada POST", async () => {
    const d = deps({ confirm: vi.fn(async () => false) });
    const r = await sendProductsWithButtons(d);
    expect(r.cancelled).toBe(true);
    expect(d.post).not.toHaveBeenCalled();
  });

  it("sent:false monta passo do composer com texto e imagem", async () => {
    const d = deps({
      post: vi.fn(async () =>
        json(200, {
          sent: false,
          reason: "NO_BUTTONS",
          text: "Texto srv",
          imageUrl: "https://x/srv.png",
          imageMime: "image/png",
          imageName: "srv.png",
        }),
      ),
    });
    const r = await sendProductsWithButtons(d);
    expect(r.sentCount).toBe(0);
    expect(r.steps).toEqual([
      {
        text: "Texto srv",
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
      post: vi.fn(async () => json(409, { message: msg, code: "SESSION_CLOSED" })),
    });
    const r = await sendProductsWithButtons(d);
    expect(r.sessionClosed).toBe(msg);
    expect(d.post).toHaveBeenCalledTimes(1);
  });

  it("sem botões: não confirma nem chama POST, vai ao composer", async () => {
    const d = deps({ loadConfigured: vi.fn(async () => ({ text: "Oi", buttons: [] })) });
    const r = await sendProductsWithButtons(d);
    expect(d.confirm).not.toHaveBeenCalled();
    expect(d.post).not.toHaveBeenCalled();
    expect(r.steps).toHaveLength(1);
    expect(r.steps[0].text).toBe("Oi");
  });
});
