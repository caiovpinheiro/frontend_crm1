"use client";

import { useQuery } from "@tanstack/react-query";

import { D4Section } from "@/components/crm/d4";
import { D4TemplatePreview } from "@/components/crm/d4/d4-template";
import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { apiUrl } from "@/lib/api";

export function ProductMessagePreview({ productId }: { productId: string }) {
  const d4 = useUiD4Active();
  const { data, isLoading } = useQuery({
    queryKey: ["product-message-preview", productId],
    queryFn: async () => {
      const res = await fetch(apiUrl(`/api/products/${productId}/message`));
      if (!res.ok) return { text: null as string | null, templateName: null as string | null };
      return (await res.json()) as { text: string | null; templateName: string | null };
    },
  });

  if (d4) {
    return (
      <D4Section title="Mensagem enviada ao cliente" summary={isLoading ? "Carregando…" : (data?.templateName ?? undefined)}>
        {data?.text ? (
          <D4TemplatePreview body={formatWhatsapp(data.text)} />
        ) : (
          <p className="d4-fld-hint">
            {isLoading
              ? "Carregando…"
              : "Nenhuma mensagem para este tipo. O envio usa o texto atual. Cadastre em Produtos, no menu Mensagens."}
          </p>
        )}
      </D4Section>
    );
  }

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2.5">
      <p className="text-[12px] font-semibold text-[var(--text-primary)]">Mensagem enviada ao cliente</p>
      {isLoading ? (
        <p className="mt-1 text-[12px] text-[var(--text-secondary)]">Carregando…</p>
      ) : data?.text ? (
        <>
          {data.templateName ? (
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{data.templateName}</p>
          ) : null}
          <p className="mt-2 whitespace-pre-wrap text-[13px] text-[var(--text-primary)]">{data.text}</p>
        </>
      ) : (
        <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
          Nenhuma mensagem padrão para este tipo. O encaminhamento usa o texto atual. Cadastre em Produtos → Mensagens.
        </p>
      )}
    </div>
  );
}
