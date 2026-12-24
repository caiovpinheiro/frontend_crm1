"use client";

/**
 * Lógica da conversa de um grupo e dos atalhos de participante, separada do
 * desenho: a tela clássica e a nova interface (D4) usam as mesmas chamadas.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { useEmojiPanel } from "@/features/inbox-v2/extras/composer/emoji-button";
import { useComposerSignature } from "@/features/inbox-v2/extras/composer/use-composer-signature";
import type { AudioRecordState } from "@/features/inbox-v2/extras/audio-recorder-button";
import { useConversationFeatures } from "@/features/inbox-v2/hooks/use-conversation-features";

import { useWhatsAppGroupMessages, useWhatsAppGroupMutations } from "./hooks";
import { groupMessagesByDay, type GroupThreadMessage } from "./thread";
import type { WhatsAppGroupDetail, WhatsAppGroupMember } from "./types";

export function groupErrorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

export function useGroupThread(group: WhatsAppGroupDetail, markReadOnView: boolean) {
  const thread = useWhatsAppGroupMessages(group.id);
  const mut = useWhatsAppGroupMutations();
  const [draft, setDraft] = useState("");
  const [recState, setRecState] = useState<AudioRecordState>("idle");
  // Responder: a mensagem citada fica na barra acima do campo até enviar.
  const [replyTo, setReplyTo] = useState<GroupThreadMessage | null>(null);
  const { emojiOpen, setEmojiOpen, emojiWrapRef } = useEmojiPanel();
  // Assinatura: mesma chave e nome do inbox; respeita Configurações → Conversas.
  const { data: session } = useSession();
  const agentName = (session?.user?.name ?? "").trim();
  const { features: convFeatures } = useConversationFeatures();
  const signature = useComposerSignature({
    agentName,
    signatureAllowed: convFeatures.agentSignatureEnabled,
  });
  const recording = recState !== "idle";
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const messages = useMemo(() => thread.data?.messages ?? [], [thread.data?.messages]);
  const days = useMemo(() => groupMessagesByDay(messages), [messages]);
  const memberCount = Math.max(group.members.length, group.participantCount);

  // "Visto" compartilhado no número: ao abrir e a cada mensagem recebida
  // com o grupo aberto (aba visível), o contador zera para todos.
  const markRead = mut.markRead.mutate;
  const lastIncomingId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (!messages[i].fromMe) return messages[i].id;
    }
    return null;
  }, [messages]);
  useEffect(() => {
    if (!markReadOnView) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    markRead(group.id);
  }, [markReadOnView, group.id, lastIncomingId, markRead]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  const send = () => {
    const typed = draft.trim();
    if (!typed) return;
    // Mesma assinatura do inbox: "*William*: texto" (cada um no seu login).
    const text = signature.applySignature(typed);
    const quoting = replyTo;
    setDraft("");
    setReplyTo(null);
    mut.send.mutate(
      { id: group.id, text, replyTo: quoting },
      {
        onError: (err) => {
          // Devolve o texto para o operador não perder o que escreveu.
          setDraft((cur) => cur || typed);
          setReplyTo((cur) => cur ?? quoting);
          toast.error(groupErrorText(err, "Falha no envio"));
        },
      },
    );
    inputRef.current?.focus();
  };

  // Emoji no cursor (mesmo seletor do inbox).
  const insertEmoji = (emoji: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    setDraft(draft.slice(0, start) + emoji + draft.slice(end));
    requestAnimationFrame(() => {
      const node = inputRef.current;
      if (!node) return;
      node.focus();
      const pos = start + emoji.length;
      node.setSelectionRange(pos, pos);
    });
  };

  // Áudio e anexo: mesmos botões do inbox, enviando para o grupo.
  const sendFile = (file: Blob, fileName: string) =>
    mut.sendAttachment.mutateAsync({ id: group.id, file, fileName });

  const startReply = (m: GroupThreadMessage) => {
    setReplyTo(m);
    inputRef.current?.focus();
  };

  const react = (m: GroupThreadMessage, emoji: string) =>
    mut.react.mutate(
      { groupId: group.id, messageId: m.id, emoji, myName: agentName || null },
      { onError: (err) => toast.error(groupErrorText(err, "Não foi possível reagir")) },
    );

  return {
    thread,
    messages,
    days,
    memberCount,
    draft,
    setDraft,
    recState,
    setRecState,
    recording,
    replyTo,
    setReplyTo,
    emojiOpen,
    setEmojiOpen,
    emojiWrapRef,
    agentName,
    convFeatures,
    signature,
    scrollRef,
    inputRef,
    send,
    insertEmoji,
    sendFile,
    startReply,
    react,
  };
}

export type GroupThreadController = ReturnType<typeof useGroupThread>;

/** Atalhos do participante: abre a conversa no Inbox ou o negócio no Pipeline. */
export function useOpenGroupMember(groupId: string, member: WhatsAppGroupMember) {
  const router = useRouter();
  const mut = useWhatsAppGroupMutations();
  const openIn = (target: "inbox" | "pipeline") =>
    mut.openMember.mutate(
      { groupId, memberId: member.id },
      {
        onSuccess: (data) => {
          if (target === "inbox") {
            router.push(`/inbox?c=${encodeURIComponent(data.conversationId)}`);
            return;
          }
          if (data.dealId) {
            router.push(`/pipeline?deal=${encodeURIComponent(data.dealId)}`);
            return;
          }
          router.push(`/contacts/${encodeURIComponent(data.contactId)}`);
          toast.message("Contato sem negócio aberto — abrindo a ficha.");
        },
        onError: (err) =>
          toast.error(
            groupErrorText(
              err,
              target === "inbox" ? "Não foi possível abrir no inbox" : "Não foi possível abrir no pipeline",
            ),
          ),
      },
    );
  return { openIn, pending: mut.openMember.isPending };
}
