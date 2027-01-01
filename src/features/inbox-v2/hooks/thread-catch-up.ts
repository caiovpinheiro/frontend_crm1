import type { QueryClient } from "@tanstack/react-query";

import type { MessagesResponse } from "../api";
import { findCachedConversationRow } from "./apply-outbound-inbox-card";
import { messagesKey } from "./use-messages";

/**
 * Conversa em cache atrás da lista: o card já mostra uma mensagem que a conversa não tem.
 *
 * Com a SSE conectada, o cache da conversa só muda por evento e vale por 5 minutos. Um
 * `new_message` que chega com o GET em voo marca a conversa como velha, mas o fim do GET
 * limpa essa marca: a mensagem ficava só na prévia até um F5. A lista é a prova do que falta.
 */
const SLACK_MS = 2_000;

/** Última mensagem do card já buscada por conversa: no máximo um GET para cada uma. */
const triedByClient = new WeakMap<QueryClient, Map<string, string>>();

const textStart = (s: unknown) =>
  typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 30) : "";

export function isThreadBehindCard(qc: QueryClient, conversationId: string): string | null {
  const data = qc.getQueryData<MessagesResponse>(messagesKey(conversationId));
  const row = findCachedConversationRow(qc, conversationId);
  const at = row?.lastMessageAt;
  if (!data?.messages || !at) return null;
  const cardTs = Date.parse(at);
  if (!Number.isFinite(cardTs)) return null;
  const newest = data.messages.reduce((max, m) => Math.max(max, Date.parse(m.createdAt) || 0), 0);
  if (cardTs <= newest + SLACK_MS) return null;
  // Mesma mensagem com o relógio do navegador adiantado (envio do próprio agente).
  const preview = textStart(row?.lastMessagePreview?.content);
  if (preview && data.messages.slice(-5).some((m) => textStart(m.content) === preview)) return null;
  return at;
}

/** Busca a página inteira (sem o cursor do delta) quando a conversa está atrás do card. */
export function catchUpThread(qc: QueryClient, conversationId: string): boolean {
  const at = isThreadBehindCard(qc, conversationId);
  if (!at) return false;
  let tried = triedByClient.get(qc);
  if (!tried) triedByClient.set(qc, (tried = new Map()));
  if (tried.get(conversationId) === at) return false;
  tried.set(conversationId, at);
  const key = messagesKey(conversationId);
  qc.setQueryData<MessagesResponse>(key, (old) => (old?.cursor ? { ...old, cursor: undefined } : old));
  void qc.invalidateQueries({ queryKey: key, refetchType: "active" });
  return true;
}
