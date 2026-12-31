"use client";

import * as React from "react";
import { IconLock as Lock, IconSend as Send } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { D4Field, D4Textarea } from "@/components/crm/d4/d4-field";
import { D4TemplatePreview } from "@/components/crm/d4/d4-template";
import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";
import { D4FootButtons } from "@/components/crm/janelas-d4/foot";
import { FormDialog } from "@/components/ui/form-dialog";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import {
  PRODUCT_MESSAGE_MAX_BODY,
  type ProductMessagePreview,
} from "./send-product-with-buttons";
import type { DealProductItem } from "./shared";

type ReviewState = {
  item: DealProductItem;
  preview: ProductMessagePreview;
  resolve: (text: string | null) => void;
};

/**
 * Janela de revisão da mensagem do produto com botões: o consultor edita o
 * texto antes de enviar; imagem e botões aparecem só para conferência (os
 * botões são sempre os da mensagem cadastrada — o servidor ignora qualquer
 * outro).
 *
 * Uso: `const { review, dialog } = useProductMessageReview();` e renderize
 * `{dialog}` no componente.
 */
export function useProductMessageReview() {
  const [state, setState] = React.useState<ReviewState | null>(null);

  const review = React.useCallback(
    (item: DealProductItem, preview: ProductMessagePreview) =>
      new Promise<string | null>((resolve) => {
        setState({ item, preview, resolve });
      }),
    [],
  );

  const finish = React.useCallback(
    (text: string | null) => {
      state?.resolve(text);
      setState(null);
    },
    [state],
  );

  const dialog = state ? (
    <ProductMessageReviewDialog
      key={`${state.item.id}-${state.preview.text.length}`}
      item={state.item}
      preview={state.preview}
      onCancel={() => finish(null)}
      onSend={(text) => finish(text)}
    />
  ) : null;

  return { review, dialog };
}

function ProductMessageReviewDialog({
  item,
  preview,
  onCancel,
  onSend,
}: {
  item: DealProductItem;
  preview: ProductMessagePreview;
  onCancel: () => void;
  onSend: (text: string) => void;
}) {
  const [text, setText] = React.useState(preview.text);
  const d4 = useUiD4Active();
  const trimmed = text.trim();
  const tooLong = trimmed.length > PRODUCT_MESSAGE_MAX_BODY;
  const empty = trimmed.length === 0;
  const error = empty
    ? "Escreva o texto da mensagem."
    : tooLong
      ? `Passou de ${PRODUCT_MESSAGE_MAX_BODY} caracteres, o limite do WhatsApp para mensagem com botões.`
      : null;

  if (d4) {
    return (
      <FormDialog
        open
        onOpenChange={(open) => !open && onCancel()}
        size="lg"
        dirty={text !== preview.text}
        title="Revisar mensagem do produto"
        description={`${item.productName} · ajuste o texto se precisar. Os botões são os da mensagem cadastrada.`}
        footer={
          <D4FootButtons
            onCancel={onCancel}
            disabled={Boolean(error)}
            onGo={() => onSend(trimmed)}
            icon={<Send className="size-4" aria-hidden />}
            go="Enviar"
          />
        }
      >
        <div className="d4-jan-2col">
          <div className="d4-jan-stack">
            <D4Field label="Mensagem" error={error ?? ""} hint={`${trimmed.length}/${PRODUCT_MESSAGE_MAX_BODY} caracteres`}>
              <D4Textarea rows={9} value={text} onChange={(e) => setText(e.target.value)} />
            </D4Field>
            <p className="d4-jan-label">Botões (definidos na mensagem do produto)</p>
            <ul className="d4-jan-stack" aria-label="Botões da mensagem">
              {preview.buttons.map((b) => (
                <li key={b.label} className="d4-jan-item">
                  <Lock className="size-4" aria-hidden />
                  <span>{b.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="d4-jan-preview">
            <p className="d4-jan-label">Prévia no WhatsApp</p>
            <D4TemplatePreview
              compact
              image={preview.imageUrl ? { url: preview.imageUrl, alt: preview.imageName ?? item.productName } : null}
              body={trimmed ? formatWhatsapp(trimmed) : null}
              placeholder="A mensagem aparece aqui."
              buttons={preview.buttons.map((b) => ({ text: b.label }))}
            />
          </div>
        </div>
      </FormDialog>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent size="xl" aria-label="Revisar mensagem do produto">
        <DialogHeader>
          <DialogTitle>Revisar mensagem do produto</DialogTitle>
          <DialogDescription>
            {item.productName} · ajuste o texto se precisar. Os botões são os da mensagem cadastrada.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-4">
            {preview.imageUrl ? (
              <div className="grid gap-1.5">
                <span className="text-xs text-ink-muted">Imagem</span>
                <div className="flex items-center gap-3 rounded-lg border border-[var(--glass-border)] p-2">
                  <img
                    src={preview.imageUrl}
                    alt={preview.imageName ?? item.productName}
                    className="size-11 rounded-md object-cover"
                  />
                  <span className="text-xs text-ink-muted">Imagem do produto (vai no topo)</span>
                </div>
              </div>
            ) : null}

            <div className="grid gap-1.5">
              <label htmlFor="product-message-review-text" className="text-xs text-ink-muted">
                Mensagem · você pode editar
              </label>
              <Textarea
                id="product-message-review-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={9}
                aria-invalid={error ? true : undefined}
                className="resize-y text-sm leading-relaxed"
              />
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs text-[var(--text-danger,#dc2626)]" role={error ? "alert" : undefined}>
                  {error}
                </span>
                <span
                  className={cn(
                    "shrink-0 text-xs tabular-nums",
                    tooLong ? "text-[var(--text-danger,#dc2626)]" : "text-ink-muted",
                  )}
                >
                  {trimmed.length}/{PRODUCT_MESSAGE_MAX_BODY}
                </span>
              </div>
            </div>

            <div className="grid gap-1.5">
              <span className="text-xs text-ink-muted">Botões · definidos na mensagem do produto</span>
              <ul className="grid gap-1.5" aria-label="Botões da mensagem">
                {preview.buttons.map((b) => (
                  <li
                    key={b.label}
                    className="flex items-center gap-2 rounded-lg bg-[var(--surface-2,rgba(0,0,0,0.04))] px-3 py-2 text-sm"
                  >
                    <Lock className="size-4 text-ink-muted" aria-hidden />
                    <span>{b.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid min-w-0 content-start gap-1.5">
            <span className="text-xs text-ink-muted">Prévia no WhatsApp</span>
            <div className="rounded-xl bg-[#e5ddd5] p-3 dark:bg-[#0b141a]">
              <div className="overflow-hidden rounded-lg bg-white text-[#111b21] shadow-sm dark:bg-[#202c33] dark:text-[#e9edef]">
                {preview.imageUrl ? (
                  <img
                    src={preview.imageUrl}
                    alt=""
                    className="max-h-40 w-full object-cover"
                  />
                ) : null}
                <p className="whitespace-pre-wrap break-words px-3 py-2 text-[13px] leading-snug">
                  {trimmed || " "}
                </p>
                {preview.buttons.map((b) => (
                  <div
                    key={b.label}
                    className="border-t border-black/10 py-2 text-center text-[13px] text-[#027eb5] dark:border-white/10 dark:text-[#53bdeb]"
                  >
                    {b.label}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="button" disabled={Boolean(error)} onClick={() => onSend(trimmed)}>
            <Send className="size-4" />
            Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
