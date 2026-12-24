"use client";

import { useCallback, useMemo } from "react";
import { toast } from "sonner";

import { toastWithUndo } from "@/components/crm/d4/d4-toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import type { MessagesResponse } from "@/features/inbox-v2/api/types";
import { useDeleteNote, usePinNote, useUpdateNote } from "./use-messages";

export type InboxPinnedNote = {
  id: string;
  content: string;
  senderName: string | null;
  time: string | null;
};

/**
 * Fixar / editar / excluir nota interna na Inbox (mesmas rotas do
 * `ConversationChatHost`). Fixar segue o protótipo D4: uma nota por conversa,
 * toast com "Desfazer". Excluir pede confirmação (a rota não tem desfazer).
 */
export function useInboxNoteActions(
  conversationId: string | null,
  messagesData: MessagesResponse | undefined,
) {
  // Confirmação própria: o `dialog` vai no `extraDialogs` da página, montado em todo layout (no celular a coluna da lista some).
  const { confirm, dialog } = useConfirm();
  const { mutate: pinMutate } = usePinNote(conversationId);
  const { mutateAsync: updateAsync } = useUpdateNote(conversationId);
  const { mutateAsync: deleteAsync } = useDeleteNote(conversationId);

  const pinnedNoteId = messagesData?.pinnedNoteId ?? null;
  const pinnedNote = useMemo<InboxPinnedNote | null>(() => {
    if (!pinnedNoteId) return null;
    const raw = (messagesData?.messages ?? []).find((m) => m.id === pinnedNoteId);
    if (!raw) return null;
    return {
      id: raw.id,
      content: raw.content,
      senderName: raw.senderName ?? null,
      time: raw.createdAt
        ? new Date(raw.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
        : null,
    };
  }, [pinnedNoteId, messagesData?.messages]);

  const onPinNote = useCallback(
    (noteId: string | null) => {
      const prev = pinnedNoteId;
      const fail = (err: Error, id: string | null) =>
        toast.error(err.message || (id ? "Falha ao fixar nota" : "Falha ao desafixar nota"));
      pinMutate(
        { noteId },
        {
          onError: (err) => fail(err, noteId),
          onSuccess: () =>
            toastWithUndo({
              message: noteId
                ? prev
                  ? "Nota fixada no lugar da anterior"
                  : "Nota fixada no topo da conversa"
                : "Nota desafixada",
              onUndo: () => pinMutate({ noteId: prev }, { onError: (err) => fail(err, prev) }),
            }),
        },
      );
    },
    [pinMutate, pinnedNoteId],
  );

  const onEditNote = useCallback(
    async (noteId: string, content: string) => {
      try {
        await updateAsync({ noteId, content });
        toast.success("Nota atualizada");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Falha ao editar nota");
        throw e;
      }
    },
    [updateAsync],
  );

  const onDeleteNote = useCallback(
    (noteId: string) => {
      void confirm({
        title: "Excluir nota interna?",
        description: "A nota sai da conversa para toda a equipe. Não dá para desfazer.",
        confirmLabel: "Excluir",
        pendingLabel: "Excluindo…",
        destructive: true,
        action: async () => {
          await deleteAsync({ noteId });
          toast.success("Nota excluída");
        },
      });
    },
    [confirm, deleteAsync],
  );

  return { pinnedNote, onPinNote, onEditNote, onDeleteNote, dialog };
}
