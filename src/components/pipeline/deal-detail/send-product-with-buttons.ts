import type { ComposerInsertStep } from "@/lib/composer-insert";

import type { DealProductItem } from "./shared";

export const PRODUCT_BUTTONS_CONFIRM_TEXT = "Enviar mensagem com botões para o lead?";

export type ConfiguredProductMessage = {
  text?: string | null;
  buttons?: unknown[] | null;
} | null;

type ProductMessageResponse = {
  sent?: boolean;
  messageId?: string;
  reason?: string;
  text?: string | null;
  imageUrl?: string | null;
  imageMime?: string | null;
  imageName?: string | null;
  message?: string;
  code?: string;
};

export type SendProductsDeps = {
  dealId: string;
  items: DealProductItem[];
  /** GET /api/products/:id/message (null em falha). */
  loadConfigured: (item: DealProductItem) => Promise<ConfiguredProductMessage>;
  /** Texto de fallback quando não há mensagem configurada. */
  fallbackText: (item: DealProductItem) => Promise<string>;
  confirm: () => Promise<boolean>;
  post: (path: string, body: unknown) => Promise<Response>;
};

export type SendProductsResult = {
  cancelled: boolean;
  steps: ComposerInsertStep[];
  sentCount: number;
  /** Mensagem do servidor quando a sessão de 24h está encerrada (interrompe o restante). */
  sessionClosed: string | null;
  errors: string[];
};

function stepFor(
  item: DealProductItem,
  text: string,
  image?: { url?: string | null; mime?: string | null; name?: string | null },
): ComposerInsertStep | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const respUrl = image?.url?.trim() ?? "";
  const itemUrl = typeof item.imageUrl === "string" ? item.imageUrl.trim() : "";
  const url = respUrl || itemUrl;
  const media: NonNullable<ComposerInsertStep["media"]> = [];
  if (url) {
    media.push({
      url,
      name: (respUrl ? image?.name : item.imageName) ?? null,
      mimeType: (respUrl ? image?.mime : item.imageMime) ?? null,
      sendBeforeText: true,
    });
  }
  return { text: trimmed, media, productId: item.productId };
}

/**
 * Itens com botões vão por POST /api/deals/:id/product-message (envio direto);
 * sem botões (ou `sent:false`) caem no fluxo do composer. A confirmação é pedida
 * uma única vez, só se algum item tiver botões, antes da primeira chamada POST.
 */
export async function sendProductsWithButtons(
  deps: SendProductsDeps,
): Promise<SendProductsResult> {
  const result: SendProductsResult = {
    cancelled: false,
    steps: [],
    sentCount: 0,
    sessionClosed: null,
    errors: [],
  };

  const configs = await Promise.all(
    deps.items.map((item) => deps.loadConfigured(item).catch(() => null)),
  );
  const anyButtons = configs.some((c) => (c?.buttons?.length ?? 0) > 0);
  if (anyButtons && !(await deps.confirm())) {
    result.cancelled = true;
    return result;
  }

  for (let i = 0; i < deps.items.length; i++) {
    const item = deps.items[i];
    const configured = configs[i];
    const configuredText = configured?.text?.trim() || "";
    const hasButtons = (configured?.buttons?.length ?? 0) > 0;

    if (!hasButtons) {
      const step = stepFor(item, configuredText || (await deps.fallbackText(item)));
      if (step) result.steps.push(step);
      continue;
    }

    try {
      const res = await deps.post(`/api/deals/${deps.dealId}/product-message`, {
        productId: item.productId,
        unitPrice: item.unitPrice,
        discount: item.discount,
        quantity: item.quantity,
      });
      const data = (await res.json().catch(() => ({}))) as ProductMessageResponse;
      if (res.status === 409 && data.code === "SESSION_CLOSED") {
        result.sessionClosed = data.message ?? "Sessão de 24h encerrada neste canal.";
        return result;
      }
      if (!res.ok) {
        result.errors.push(data.message ?? "Falha ao enviar a mensagem com botões.");
        continue;
      }
      if (data.sent === true) {
        result.sentCount += 1;
        continue;
      }
      const text = data.text?.trim() || configuredText || (await deps.fallbackText(item));
      const step = stepFor(item, text, {
        url: data.imageUrl,
        mime: data.imageMime,
        name: data.imageName,
      });
      if (step) result.steps.push(step);
    } catch {
      result.errors.push("Falha ao enviar a mensagem com botões.");
    }
  }
  return result;
}
