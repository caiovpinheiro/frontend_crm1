"use client";

import {
  IconChevronDown as ChevronDown,
  IconChevronRight as ChevronRight,
  IconCopy as Copy,
  IconLock as Lock,
  IconNotes as Notes,
} from "@tabler/icons-react";
import * as React from "react";
import { toast } from "sonner";

import { D4Badge } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { parseSummaryContent } from "@/features/inbox-v2/extras/ai-summary-parse";
import { cn } from "@/lib/utils";

/**
 * Cartão do resumo do atendimento (`messageType=ai_summary`, privado).
 *
 * Fica no ponto da linha do tempo em que o agente encerrou ou transferiu.
 * Fechado mostra uma linha (motivo → resultado · pendência); aberto, os
 * itens. Só a equipe vê; o cliente não recebe nada.
 */
export function AISummaryCard({
  content,
  time,
  senderName,
  defaultOpen = false,
}: {
  content: string;
  /** Hora já formatada pela lista ("11:58"). */
  time?: string | null;
  senderName?: string | null;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const d4 = useUiD4Active();
  const bodyId = React.useId();
  const parsed = React.useMemo(() => parseSummaryContent(content), [content]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      toast.success("Resumo copiado");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  if (d4) {
    // Nova interface: mesma família da nota interna (cartão na largura da conversa, raio 16), com o roxo da IA.
    // O protótipo não tem este cartão.
    return (
      <section className="d4-aisum" aria-label="Resumo do atendimento">
        <button
          type="button"
          className="d4-aisum-head"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={bodyId}
        >
          <span className="d4-aisum-ic" aria-hidden>
            <Notes />
          </span>
          <span className="d4-aisum-main">
            <span className="d4-aisum-top">
              <strong className="d4-aisum-title">Resumo do atendimento</strong>
              <D4Badge tone="ai" icon={<Lock aria-hidden />}>
                só a equipe vê
              </D4Badge>
            </span>
            {!open ? <span className="d4-aisum-line">{parsed.oneLine}</span> : null}
          </span>
          <span className="d4-aisum-meta">{[senderName, time].filter(Boolean).join(" · ")}</span>
          <ChevronDown className="d4-aisum-chev" aria-hidden />
        </button>
        <div id={bodyId} className="d4-aisum-body" hidden={!open}>
          {parsed.items.length > 0 ? (
            <dl className="d4-aisum-dl">
              {parsed.items.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="d4-aisum-raw">{content}</p>
          )}
          <button type="button" className="d4-btn d4-aisum-copy" onClick={copy}>
            <Copy aria-hidden />
            Copiar
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex w-full justify-center px-2 py-1">
      <section
        className="w-full max-w-[92%] border border-[var(--color-border)] border-l-[3px] border-l-[var(--color-brand-primary)] bg-[var(--color-surface)] text-sm md:max-w-[85%]"
        aria-label="Resumo do atendimento"
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center gap-2 px-3 py-2 text-left"
        >
          <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
          <Notes className="size-4 shrink-0 text-[var(--color-brand-primary)]" />
          <span className="font-medium">Resumo do atendimento</span>
          <span className="rounded-full bg-[var(--color-brand-primary)]/10 px-2 py-0.5 text-[11px] text-[var(--color-brand-primary)]">
            só a equipe vê
          </span>
          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
            {[senderName, time].filter(Boolean).join(" · ")}
          </span>
        </button>

        {!open && (
          <p className="truncate px-3 pb-2 pl-[2.6rem] text-[13px] text-muted-foreground" title={parsed.oneLine}>
            {parsed.oneLine}
          </p>
        )}

        {open && (
          <div className="px-3 pb-3 pl-[2.6rem]">
            {parsed.items.length > 0 ? (
              <dl className="grid grid-cols-[minmax(110px,150px)_1fr] gap-x-3 gap-y-1.5 text-[13px]">
                {parsed.items.map((item) => (
                  <React.Fragment key={item.label}>
                    <dt className="text-muted-foreground">{item.label}</dt>
                    <dd className="whitespace-pre-wrap">{item.value}</dd>
                  </React.Fragment>
                ))}
              </dl>
            ) : (
              <p className="whitespace-pre-wrap text-[13px]">{content}</p>
            )}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={copy}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-xs hover:bg-muted"
              >
                <Copy className="size-3.5" /> Copiar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
