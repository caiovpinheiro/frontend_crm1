import type { ComposerInsertStep } from "@/lib/composer-insert";

import type { DealProductItem } from "./shared";

/** Limite do corpo da mensagem com botões no WhatsApp (Meta). */
export const PRODUCT_MESSAGE_MAX_BODY = 1024;

export type ConfiguredProductMessage = {
  text?: string | null;
  buttons?: unknown[] | null;
} | null;

/** O que a janela de revisão mostra: o mesmo texto/imagem/botões que sairiam. */
export type ProductMessagePreview = {
  text: string;
  imageUrl: string | null;
  imageMime: string | null;
  imageName: string | null;
  buttons: { label: string }[];
};

type ProductMessageResponse = {
  preview?: boolean;
  sent?: boolean;
  messageId?: string;
  reason?: string;
  text?: string | null;
  imageUrl?: string | null;
  imageMime?: string | null;
  imageName?: string | null;
  buttons?: { label?: unknown }[] | null;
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
  /**
   * Janela de revisão: o consultor edita o texto (os botões só aparecem).
   * Devolve o texto final, ou null se ele cancelou este produto.
   */
  review: (item: DealProductItem, preview: ProductMessagePreview) => Promise<string | null>;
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

function readPreview(data: ProductMessageResponse): ProductMessagePreview {
  return {
    text: data.text?.trim() ?? "",
    imageUrl: data.imageUrl ?? null,
    imageMime: data.imageMime ?? null,
    imageName: data.imageName ?? null,
    buttons: (data.buttons ?? [])
      .map((b) => (typeof b?.label === "string" ? { label: b.label } : null))
      .filter((b): b is { label: string } => b !== null),
  };
}

/**
 * Itens cuja mensagem tem botões: pede a prévia ao servidor, abre a janela de
 * revisão (texto editável, botões fixos) e envia por
 * POST /api/deals/:id/product-message com o texto revisado. Sem botões (ou
 * `sent:false`) caem no fluxo do composer, como antes.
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

  let reviewed = 0;
  let skipped = 0;
  const path = `/api/deals/${deps.dealId}/product-message`;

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

    const base = {
      productId: item.productId,
      unitPrice: item.unitPrice,
      discount: item.discount,
      quantity: item.quantity,
    };

    try {
      const previewRes = await deps.post(path, { ...base, preview: true });
      const previewData = (await previewRes.json().catch(() => ({}))) as ProductMessageResponse;
      if (!previewRes.ok) {
        result.errors.push(previewData.message ?? "Falha ao preparar a mensagem do produto.");
        continue;
      }
      const preview = readPreview(previewData);
      if (!preview.text || preview.buttons.length === 0) {
        const step = stepFor(
          item,
          preview.text || configuredText || (await deps.fallbackText(item)),
          { url: preview.imageUrl, mime: preview.imageMime, name: preview.imageName },
        );
        if (step) result.steps.push(step);
        continue;
      }

      reviewed += 1;
      const edited = await deps.review(item, preview);
      if (edited === null) {
        skipped += 1;
        continue;
      }

      const res = await deps.post(path, { ...base, text: edited });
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
      // Canal sem botões: o texto revisado vai para o composer.
      const step = stepFor(item, edited, {
        url: data.imageUrl ?? preview.imageUrl,
        mime: data.imageMime ?? preview.imageMime,
        name: data.imageName ?? preview.imageName,
      });
      if (step) result.steps.push(step);
    } catch {
      result.errors.push("Falha ao enviar a mensagem com botões.");
    }
  }

  result.cancelled =
    reviewed > 0 &&
    skipped === reviewed &&
    result.steps.length === 0 &&
    result.errors.length === 0;
  return result;
}
