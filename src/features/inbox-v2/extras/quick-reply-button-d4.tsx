"use client";

/**
 * Raio do campo de mensagem na nova interface (D4) — protótipo d4.html (`data-act="quick"`):
 * abre a janela "Respostas rápidas" no lugar do menu pequeno (`QuickReplyPopover`, clássica).
 * Mesmas listas, mesmo filtro por grupo e mesma ação ao escolher: quem monta preenche o campo.
 */
import { useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { IconBolt } from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useQuickReplies, useQuickReplyGroups } from "@/features/conversations-settings/hooks/use-quick-replies";

import { RespostasRapidasD4 } from "./internal-template-picker-d4";
import type { QuickReplyCatalogItem } from "./quick-reply-catalog";
import { groupOrder, quickReplyFromSettings } from "./quick-reply-popover";

export type QuickReplyButtonD4Handle = { open: () => void };

export function QuickReplyButtonD4({
  ref,
  disabled,
  contactName,
  onSend,
  onOpenChange,
}: {
  /** Abre a janela por fora do raio (rodapé de "Templates do WhatsApp"). */
  ref?: Ref<QuickReplyButtonD4Handle>;
  disabled?: boolean;
  contactName?: string | null;
  onSend: (item: QuickReplyCatalogItem) => void | Promise<void>;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Só com a janela aberta, como no menu clássico.
  const repliesQ = useQuickReplies("", open);
  const groupsData = useQuickReplyGroups(open).data;

  // Na ordem dos grupos em Configurações, como no menu clássico.
  const { items, groups } = useMemo(() => {
    const order = groupsData ?? [];
    const all = (repliesQ.data ?? [])
      .flatMap((row) => {
        const reply = quickReplyFromSettings(row);
        return reply ? [{ id: reply.id, name: reply.title, content: reply.content, keywords: reply.group, reply }] : [];
      })
      .sort((a, b) => groupOrder(a.keywords, order) - groupOrder(b.keywords, order));
    return { items: all, groups: [...new Set(all.map((i) => i.keywords))] };
  }, [repliesQ.data, groupsData]);
  const shown = useMemo(() => (group ? items.filter((i) => i.keywords === group) : items), [items, group]);

  function show() {
    setQuery("");
    setGroup(null);
    setOpen(true);
    onOpenChange?.(true);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }
  useImperativeHandle(ref, () => ({ open: show }));
  function close() {
    setOpen(false);
    onOpenChange?.(false);
  }

  return (
    <>
      <D4Tip label="Respostas rápidas">
        <button
          type="button"
          aria-label="Respostas rápidas"
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={show}
        >
          <IconBolt aria-hidden />
        </button>
      </D4Tip>
      <RespostasRapidasD4
        open={open}
        onClose={close}
        query={query}
        setQuery={setQuery}
        inputRef={inputRef}
        items={shown}
        isLoading={repliesQ.isLoading}
        isError={repliesQ.isError}
        onRetry={() => void repliesQ.refetch()}
        contactName={contactName ?? null}
        preview={(item) => item.content}
        pendingId={null}
        insertOnly
        filters={
          items.length ? (
            <div className="d4-qr-groups" role="group" aria-label="Filtrar por grupo">
              <button type="button" className="d4-chip" aria-pressed={!group} onClick={() => setGroup(null)}>
                Todas
              </button>
              {groups.map((name) => (
                <button key={name} type="button" className="d4-chip" aria-pressed={group === name} onClick={() => setGroup(name)}>
                  {name}
                </button>
              ))}
            </div>
          ) : null
        }
        onPick={(item) => {
          close();
          void onSend(item.reply);
        }}
      />
    </>
  );
}
