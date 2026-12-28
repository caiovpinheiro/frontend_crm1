"use client";

/**
 * Raio do campo de mensagem na nova interface (D4) — protótipo d4.html (`data-act="quick"`):
 * abre a janela "Respostas rápidas" no lugar do menu pequeno (`QuickReplyPopover`, clássica).
 * Mesma lista (`GET /api/settings/quick-replies`) e mesma ação ao escolher: quem monta preenche o campo.
 */
import { useMemo, useRef, useState } from "react";
import { IconBolt } from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useQuickReplies } from "@/features/conversations-settings/hooks/use-quick-replies";
import type { WhatsappTemplate } from "@/features/inbox-v2/api";
import { useUserRole } from "@/hooks/use-user-role";

import { RespostasRapidasD4 } from "./internal-template-picker-d4";
import type { QuickReplyCatalogItem } from "./quick-reply-catalog";
import { quickReplyFromSettings } from "./quick-reply-popover";
import { WhatsappTemplatePickerModal } from "./template-picker-popover";

const HREF = "/settings/quick-replies";

export function QuickReplyButtonD4({
  disabled,
  conversationId,
  channelId,
  contactName,
  onSend,
  onOpenChange,
  onPickTemplate,
}: {
  disabled?: boolean;
  conversationId: string | null;
  channelId?: string | null;
  contactName?: string | null;
  onSend: (item: QuickReplyCatalogItem) => void | Promise<void>;
  onOpenChange?: (open: boolean) => void;
  /** Só em conversa do WhatsApp: "Templates do WhatsApp" no rodapé abre a janela de templates. */
  onPickTemplate?: (tpl: WhatsappTemplate) => void;
}) {
  const [open, setOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  // Criar e editar ficam em Configurações, que só a gestão vê no menu.
  const { isManagerUp } = useUserRole();
  // Só com a janela aberta, como no menu clássico.
  const repliesQ = useQuickReplies("", open);

  const items = useMemo(
    () =>
      (repliesQ.data ?? []).flatMap((row) => {
        const reply = quickReplyFromSettings(row);
        return reply ? [{ id: reply.id, name: reply.title, content: reply.content, keywords: reply.group, reply }] : [];
      }),
    [repliesQ.data],
  );

  function show() {
    setQuery("");
    setOpen(true);
    onOpenChange?.(true);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }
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
        items={items}
        isLoading={repliesQ.isLoading}
        isError={repliesQ.isError}
        onRetry={() => void repliesQ.refetch()}
        contactName={contactName ?? null}
        preview={(item) => item.content}
        pendingId={null}
        canManage={isManagerUp}
        newHref={`${HREF}?new=1`}
        editHrefOf={(id) => `${HREF}?edit=${encodeURIComponent(id)}`}
        onPick={(item) => {
          close();
          void onSend(item.reply);
        }}
        onOpenWhatsappTemplates={
          onPickTemplate
            ? () => {
                close();
                setTemplatesOpen(true);
              }
            : undefined
        }
      />
      {onPickTemplate ? (
        <WhatsappTemplatePickerModal
          open={templatesOpen}
          onClose={() => setTemplatesOpen(false)}
          conversationId={conversationId}
          channelId={channelId}
          contactName={contactName}
          onPick={onPickTemplate}
        />
      ) : null}
    </>
  );
}
