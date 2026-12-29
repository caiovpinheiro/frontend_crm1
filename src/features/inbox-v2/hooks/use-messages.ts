"use client";

import { logger } from "@/lib/logger";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshInboxLists } from "./inbox-list-refresh";
import { useSession } from "next-auth/react";

import {
  addNoteToLog,
  approveAiDraft,
  deleteNote,
  discardAiDraft,
  favoriteMessage,
  forwardMessage,
  getFavoriteMessages,
  getMessages,
  getMessagesDelta,
  pinMessage,
  unpinMessage,
  pinNote,
  resendMessage,
  sendAttachment,
  sendMessage,
  sendReaction,
  updateNote,
  type FavoriteMessageDto,
  type InboxMessageDto,
  type MessagesDelta,
  type MessagesResponse,
  type ReactionDto,
} from "../api";

import { refreshDealsListAfterNote } from "@/features/pipeline-v2/hooks/use-deals-list";
import { patchBoardLastMessage } from "@/features/pipeline-v2/hooks/use-pipeline-realtime";
import { useDocumentVisible } from "@/hooks/use-document-visible";
import { useSSEConnected } from "@/hooks/use-sse";
import { applyOutboundPreviewToInboxCaches } from "./apply-outbound-inbox-card";
import { isInboxConversationNumberParam } from "./use-inbox-url-sync";

export function messagesKey(conversationId: string | null | undefined) {
  return ["messages", conversationId ?? "__none__"] as const;
}

/** Últimas mensagens do ticket. Histórico sobe no scroll (`fetchOlder`). */
const MESSAGE_PAGE = 40;
/** Fatia de tickets anteriores por gesto de scroll — nunca o dump de 8×40. */
const HISTORY_PAGE = 25;

function isTicketSeparator(m: InboxMessageDto) {
  return m.messageType === "ticket-separator" || String(m.id).startsWith("__ticket_sep_");
}

function oldestCursor(messages: InboxMessageDto[]): string | null {
  let oldest: string | null = null;
  for (const m of messages) {
    if (isTicketSeparator(m) || !m.createdAt) continue;
    if (!oldest || m.createdAt < oldest) oldest = m.createdAt;
  }
  return oldest;
}

function minIso(a: string | null | undefined, b: string | null | undefined): string | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return b < a ? b : a;
}

/**
 * `before` do próximo `?history=1`. 1ª fatia: nenhum (o cursor do ticket
 * atual fazia a API filtrar createdAt e devolver []). Depois: a mensagem
 * mais antiga dos tickets anteriores já mesclados — não a da lista inteira,
 * que pode ser de uma conversa ativa antiga e pularia os tickets do meio.
 */
export function historyCursor(cur: MessagesResponse): string | null {
  if (!cur.messages.some(isTicketSeparator)) return null;
  return cur.historyBefore ?? oldestCursor(cur.messages);
}

/**
 * Âncora dos separadores de um bloco `?history=1` (`[sep, msgs…, sep, …,
 * sepAtual]`), gravada em `timelineAt`:
 *  - ticket anterior: o mais cedo entre a abertura e a 1ª mensagem dele
 *    (o divisor nunca fica abaixo da mensagem que abriu o ticket);
 *  - separador sem mensagens depois dele no bloco (o do ticket atual): logo
 *    após a última mensagem dos tickets anteriores, sem passar da abertura.
 *    A 1ª mensagem do ticket atual vem 1–2 s antes da abertura e precisa
 *    ficar abaixo do "Conversa #N aberta".
 */
export function anchorTicketSeparators(block: InboxMessageDto[]): InboxMessageDto[] {
  let lastReal = -Infinity;
  for (const m of block) {
    if (isTicketSeparator(m)) continue;
    const t = Date.parse(m.createdAt);
    if (Number.isFinite(t) && t > lastReal) lastReal = t;
  }
  return block.map((m, i) => {
    if (!isTicketSeparator(m)) return m;
    const own = Date.parse(m.createdAt);
    let first: number | null = null;
    for (let j = i + 1; j < block.length; j++) {
      const n = block[j]!;
      if (isTicketSeparator(n)) break;
      const t = Date.parse(n.createdAt);
      if (Number.isFinite(t)) {
        first = t;
        break;
      }
    }
    const bound = first ?? (Number.isFinite(lastReal) ? lastReal + 1 : null);
    const at = bound === null ? own : Number.isFinite(own) ? Math.min(own, bound) : bound;
    return Number.isFinite(at) ? { ...m, timelineAt: new Date(at).toISOString() } : m;
  });
}

/**
 * Linha do tempo em ordem cronológica. A página junta o ticket atual com as
 * conversas ATIVAS do contato, que podem ser mais antigas que os tickets
 * encerrados do histórico: colar blocos (histórico antes da página) deixava
 * mensagens de dias atrás abaixo do "Conversa #N aberta".
 * Estável: mesmo instante mantém a ordem do servidor; separador antes de
 * mensagem no empate; item sem horário fica junto do anterior. Já em ordem:
 * devolve o mesmo array.
 */
export function sortTimeline(messages: InboxMessageDto[]): InboxMessageDto[] {
  let prevKey = -Infinity;
  const keyed = messages.map((m, i) => {
    const sep = isTicketSeparator(m);
    const t = Date.parse((sep && m.timelineAt) || m.createdAt);
    const key = Number.isFinite(t) ? t : prevKey;
    prevKey = key;
    return { m, i, key, sep };
  });
  keyed.sort((a, b) => a.key - b.key || Number(b.sep) - Number(a.sep) || a.i - b.i);
  return keyed.every((k, idx) => k.i === idx) ? messages : keyed.map((k) => k.m);
}

function inferHasMore(page: MessagesResponse, limit: number): boolean {
  if (typeof page.hasMore === "boolean") return page.hasMore;
  const real = page.messages.filter((m) => !isTicketSeparator(m));
  return real.length >= limit;
}

export function isSseMessageStubId(id: string): boolean {
  return id.startsWith("sse:");
}

/**
 * Stub do SSE que corresponde à mensagem real (`real`): mesma direção,
 * mesmo texto e horário a menos de 8 s. Stub sem texto nunca casa (não dá
 * para saber qual mídia era) — fica para o GET.
 */
export function stubMatchesMessage(stub: InboxMessageDto, real: InboxMessageDto): boolean {
  if (!isSseMessageStubId(String(stub.id))) return false;
  if (!(stub.content ?? "").trim()) return false;
  if (stub.direction !== real.direction) return false;
  if ((stub.content ?? "") !== (real.content ?? "")) return false;
  const a = Date.parse(stub.createdAt);
  const b = Date.parse(real.createdAt);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return true;
  return Math.abs(a - b) < 8_000;
}

/**
 * Grava a mensagem que o POST devolveu na conversa (fim do ciclo do envio:
 * a resposta já é a bolha completa, com o id que o GET usaria) e tira o
 * stub do eco do SSE que chegou antes dela. Já presente: devolve `old`.
 */
export function upsertSentMessage(
  old: MessagesResponse | undefined,
  message: InboxMessageDto,
): MessagesResponse | undefined {
  if (!old) return old;
  const id = String(message.id);
  if (old.messages.some((m) => String(m.id) === id)) return old;
  const kept = old.messages.filter((m) => !stubMatchesMessage(m, message));
  return { ...old, messages: [...kept, message] };
}

function serverHasSameMessage(page: InboxMessageDto[], stub: InboxMessageDto): boolean {
  const stubTs = Date.parse(stub.createdAt);
  return page.some((n) => {
    if (!(stub.content ?? "").trim()) return false;
    if (n.direction !== stub.direction) return false;
    if ((n.content ?? "") !== (stub.content ?? "")) return false;
    if (!Number.isFinite(stubTs) || !n.createdAt) return true;
    const dt = Math.abs(Date.parse(n.createdAt) - stubTs);
    return !Number.isFinite(dt) || dt < 8_000;
  });
}

function mergeTail(
  prev: MessagesResponse | undefined,
  next: MessagesResponse,
): MessagesResponse {
  try {
    // Refetch vazio (timeout / 5xx parseado como []) não apaga o que já
    // está na tela — era uma causa de painel branco depois do 1º load.
    if (!next.messages.length && prev?.messages.length) {
      return prev;
    }
    if (!prev?.messages?.length) {
      return {
        ...next,
        messages: sortTimeline(next.messages),
        hasMore: inferHasMore(next, MESSAGE_PAGE),
        hasOlderTickets: next.hasOlderTickets === true,
        historyLoaded: false,
      };
    }
    const incomingIds = new Set(next.messages.map((m) => String(m.id)));
    const kept = prev.messages.filter((m) => {
      const id = String(m.id);
      if (isSseMessageStubId(id)) {
        return !serverHasSameMessage(next.messages, m);
      }
      return !incomingIds.has(id);
    });
    return {
      ...next,
      messages: sortTimeline([...kept, ...next.messages]),
      hasMore: prev.hasMore === true,
      hasOlderTickets: prev.hasOlderTickets === true || next.hasOlderTickets === true,
      historyLoaded: prev.historyLoaded === true,
      historyBefore: prev.historyBefore ?? null,
    };
  } catch (e) {
    logger.error("mergeTail", "failed", e);
    return next;
  }
}

/** Ordem dos ticks: um status mais avançado não volta atrás. */
const STATUS_RANK: Record<string, number> = { PENDING: 0, SENT: 1, DELIVERED: 2, READ: 3 };

/**
 * Bolha alterada pelo delta. O SSE `message_status` pode ter adiantado o
 * tick antes de o banco gravar (buffer de status do webhook, ~2 s): o
 * status mais avançado fica; `FAILED` sempre vale.
 */
function mergeChangedMessage(prev: InboxMessageDto, next: InboxMessageDto): InboxMessageDto {
  const merged = { ...prev, ...next };
  const a = prev.status ? STATUS_RANK[prev.status] : undefined;
  const b = next.status ? STATUS_RANK[next.status] : undefined;
  if (a !== undefined && b !== undefined && a > b) {
    merged.status = prev.status;
    merged.sendStatus = prev.sendStatus;
  }
  return merged;
}

/** Posição da mensagem nova: depois da última com `createdAt` ≤ o dela. */
function insertChronological(list: InboxMessageDto[], item: InboxMessageDto): InboxMessageDto[] {
  const at = item.createdAt ?? "";
  let i = list.length;
  while (i > 0) {
    const prev = list[i - 1]!;
    if (isTicketSeparator(prev) || !prev.createdAt || !at || prev.createdAt <= at) break;
    i -= 1;
  }
  return [...list.slice(0, i), item, ...list.slice(i)];
}

/**
 * Mudanças acumuladas no delta a partir das quais o cliente troca a base
 * (`cursor`) pela do delta — senão cada revalidação traria tudo de novo.
 */
export const DELTA_REBASE_AT = 25;

/**
 * Aplica `GET …/messages?after=` no cache: novas entram (no lugar do stub
 * do SSE, se houver), alteradas são trocadas (só as que já estão na tela),
 * excluídas saem. O delta é cumulativo desde o cursor-base: reaplicar é
 * idempotente.
 */
export function applyMessagesDelta(
  prev: MessagesResponse,
  delta: MessagesDelta,
): MessagesResponse {
  const deleted = new Set(delta.deleted.map(String));
  const changed = new Map(delta.changed.map((m) => [String(m.id), m]));
  let messages = prev.messages
    .filter((m) => !deleted.has(String(m.id)))
    .map((m) => {
      const next = changed.get(String(m.id));
      return next ? mergeChangedMessage(m, next) : m;
    });
  for (const item of delta.items) {
    const id = String(item.id);
    if (deleted.has(id)) continue;
    const idx = messages.findIndex((m) => String(m.id) === id);
    if (idx >= 0) {
      messages[idx] = mergeChangedMessage(messages[idx]!, item);
      continue;
    }
    messages = insertChronological(
      messages.filter((m) => !stubMatchesMessage(m, item)),
      item,
    );
  }
  const size = delta.items.length + delta.changed.length + delta.deleted.length;
  return {
    ...prev,
    messages,
    ...(delta.pinnedNoteId !== undefined ? { pinnedNoteId: delta.pinnedNoteId } : {}),
    ...(delta.pinnedMessageIds ? { pinnedMessageIds: delta.pinnedMessageIds } : {}),
    ...(delta.session ? { session: delta.session } : {}),
    ...(delta.channels ? { channels: { ...(prev.channels ?? {}), ...delta.channels } } : {}),
    cursor: size >= DELTA_REBASE_AT && delta.cursor ? delta.cursor : prev.cursor,
  };
}

function mergeOlder(
  prev: MessagesResponse | undefined,
  page: MessagesResponse,
): MessagesResponse {
  try {
    if (!prev) return { ...page, historyLoaded: false };
    const existing = new Set(prev.messages.map((m) => String(m.id)));
    const incoming = page.messages.filter((m) => !existing.has(String(m.id)));
    return {
      ...prev,
      messages: sortTimeline([...incoming, ...prev.messages]),
      // Página vazia/duplicada (before ignorado ou fim do ticket) — para
      // de paginar pra o próximo gesto pedir history=1.
      hasMore: incoming.length === 0 ? false : inferHasMore(page, MESSAGE_PAGE),
    };
  } catch (e) {
    logger.error("mergeOlder", "failed", e);
    return page;
  }
}

export function mergeHistory(
  prev: MessagesResponse | undefined,
  hist: MessagesResponse,
): MessagesResponse {
  try {
    const block = anchorTicketSeparators(hist.messages);
    if (!prev) {
      return {
        ...hist,
        messages: sortTimeline(block),
        hasMore: false,
        hasOlderTickets: false,
        historyLoaded: true,
        historyBefore: oldestCursor(block),
      };
    }
    const existing = new Set(prev.messages.map((m) => String(m.id)));
    // O separador do ticket atual volta em toda fatia: fica o primeiro (a
    // âncora dele é a do ticket encerrado mais recente).
    const incoming = block.filter((m) => !existing.has(String(m.id)));
    // Prefetch/gesto vazio: encerra. Sem isto hasOlder fica true e o
    // spinner "Carregando histórico…" não larga.
    if (incoming.length === 0) {
      return {
        ...prev,
        hasMore: false,
        hasOlderTickets: false,
        historyLoaded: true,
      };
    }
    return {
      ...prev,
      // Não é "histórico antes da página": a página pode trazer conversas
      // ativas do contato mais antigas que estes tickets.
      messages: sortTimeline([...incoming, ...prev.messages]),
      hasMore: false,
      hasOlderTickets: hist.hasOlderTickets === true,
      historyLoaded: hist.hasOlderTickets !== true,
      historyBefore: minIso(prev.historyBefore, oldestCursor(incoming)),
    };
  } catch (e) {
    logger.error("mergeHistory", "failed", e);
    return hist;
  }
}

/**
 * Com a SSE conectada a conversa em cache se mantém em dia por evento
 * (`new_message` hidrata, `message_status` patcha o tick, reconexão marca
 * tudo como velho): reabrir/remontar o chat dentro deste prazo não refaz o
 * GET. Sem SSE (ou com o stream parado), o prazo curto de sempre.
 */
export const MESSAGES_STALE_MS_SSE = 5 * 60_000;
export const MESSAGES_STALE_MS = 20_000;
/** Poll de segurança da conversa aberta — só com a SSE fora. */
export const MESSAGES_SAFETY_POLL_MS = 90_000;

export function useMessages(conversationId: string | null) {
  const qc = useQueryClient();
  const fetchingOlderRef = useRef(false);
  const conversationIdRef = useRef(conversationId);
  conversationIdRef.current = conversationId;
  const [isFetchingOlder, setIsFetchingOlder] = useState(false);
  const visible = useDocumentVisible();
  const sseConnected = useSSEConnected();

  const query = useQuery<MessagesResponse>({
    queryKey: messagesKey(conversationId),
    queryFn: async () => {
      const key = messagesKey(conversationId);
      // Conversa já em cache com cursor (gate de carga 15/10): pede só o
      // que mudou. Reabrir, hidratar o `new_message` do SSE e o
      // `invalidateQueries` das mutações passam por aqui — nenhum refaz a
      // lista inteira. Falha ou backend sem cursor: página inteira.
      const cached = qc.getQueryData<MessagesResponse>(key);
      if (cached?.cursor) {
        try {
          const res = await getMessagesDelta(conversationId as string, cached.cursor, {
            limit: MESSAGE_PAGE,
          });
          const prev = qc.getQueryData<MessagesResponse>(key) ?? cached;
          return res.kind === "delta"
            ? applyMessagesDelta(prev, res.delta)
            : mergeTail(prev, res.page);
        } catch (e) {
          logger.warn("useMessages", "delta falhou — página inteira", e);
        }
      }
      const page = await getMessages(conversationId as string, { limit: MESSAGE_PAGE });
      const prev = qc.getQueryData<MessagesResponse>(key);
      return mergeTail(prev, page);
    },
    enabled: !!conversationId && !isInboxConversationNumberParam(conversationId),
    staleTime: sseConnected ? MESSAGES_STALE_MS_SSE : MESSAGES_STALE_MS,
    // Com a SSE conectada o `new_message` da conversa hidrata o cache
    // (`use-realtime.ts`); o poll é só a rede de segurança com a SSE fora
    // ou parada, e só da conversa aberta — não toca lista/counts.
    refetchInterval: visible && !sseConnected ? MESSAGES_SAFETY_POLL_MS : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const fetchOlder = useCallback(async () => {
    if (!conversationId || fetchingOlderRef.current) return;
    const cur = qc.getQueryData<MessagesResponse>(messagesKey(conversationId));
    if (!cur) return;
    const cursor = oldestCursor(cur.messages);
    const canPage = cur.hasMore === true && Boolean(cursor);
    const canHistory =
      !canPage &&
      !cur.historyLoaded &&
      cur.hasOlderTickets === true;
    if (!canPage && !canHistory) return;

    const forId = conversationId;
    fetchingOlderRef.current = true;
    setIsFetchingOlder(true);
    try {
      if (canPage && cursor) {
        const page = await getMessages(conversationId, {
          before: cursor,
          limit: MESSAGE_PAGE,
        });
        qc.setQueryData(messagesKey(conversationId), (old: MessagesResponse | undefined) =>
          mergeOlder(old, page),
        );
      } else {
        // 1ª fatia sem `before` — o cursor do ticket atual fazia a API
        // filtrar createdAt e devolver []. Backend devolve 1 ticket.
        const hist = await getMessages(conversationId, {
          history: true,
          before: historyCursor(cur) ?? undefined,
          limit: HISTORY_PAGE,
          budget: HISTORY_PAGE,
        });
        qc.setQueryData(messagesKey(conversationId), (old: MessagesResponse | undefined) =>
          mergeHistory(old, hist),
        );
      }
    } catch {
      // Mantém a página já pintada. Próximo scroll-up tenta de novo.
    } finally {
      if (forId === conversationIdRef.current) {
        fetchingOlderRef.current = false;
        setIsFetchingOlder(false);
      }
    }
  }, [conversationId, qc]);

  // Prefetch de 1 fatia (ticket curto) é medido no ChatArea pela
  // viewport — daqui não dispara GET no open.
  useEffect(() => {
    fetchingOlderRef.current = false;
    setIsFetchingOlder(false);
  }, [conversationId]);

  const data = query.data;
  const hasOlderPages = data?.hasMore === true;
  const hasOlderTickets = Boolean(
    data && !data.historyLoaded && data.hasOlderTickets === true,
  );
  const hasOlder = Boolean(data && (hasOlderPages || hasOlderTickets));

  return {
    ...query,
    fetchOlder,
    hasOlder,
    hasOlderPages,
    hasOlderTickets,
    isFetchingOlder,
  };
}

/** Mutation: enviar mensagem de texto ou nota interna. */
export function useSendMessage(
  conversationId: string | null,
  opts?: { contactId?: string | null },
) {
  const qc = useQueryClient();
  const { data: session } = useSession();
  const contactIdRef = useRef(opts?.contactId ?? null);
  contactIdRef.current = opts?.contactId ?? null;
  return useMutation<
    {
      message: InboxMessageDto;
      metaError?: string;
      conversationId?: string;
      reopenedConversationId?: string;
    },
    Error,
    {
      content: string;
      asNote?: boolean;
      replyToId?: string | null;
      channelId?: string | null;
      /** Marca do produto ("Produto enviado") — só na mensagem do produto. */
      productId?: string | null;
      dealId?: string | null;
    }
  >({
    mutationFn: (vars) =>
      sendMessage(conversationId as string, vars),
    onSuccess: (data, vars) => {
      if (vars.asNote) refreshDealsListAfterNote(qc);
      // A resposta do POST já é a bolha completa (mesmo id do GET): grava
      // no cache e dispensa o GET. Antes cada envio custava 2 GETs (este
      // invalidate + o refetch do eco `new_message` no SSE). Nota interna
      // vem no mesmo formato (`messageType: "note"`).
      let stored = false;
      if (data.message?.id && conversationId) {
        const userImage = (session?.user as { image?: string | null } | undefined)
          ?.image;
        const sent: InboxMessageDto = {
          ...data.message,
          senderImageUrl: data.message.senderImageUrl ?? userImage ?? null,
        };
        qc.setQueryData<MessagesResponse>(messagesKey(conversationId), (old) =>
          upsertSentMessage(old, sent),
        );
        stored = Boolean(qc.getQueryData<MessagesResponse>(messagesKey(conversationId)));
      }
      if (!stored || data.reopenedConversationId) {
        qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
      }
      // Reabriu como novo ticket: invalida também o histórico do id novo
      // para o chat carregar a linha do tempo já com a mensagem enviada.
      if (data.reopenedConversationId) {
        qc.invalidateQueries({ queryKey: messagesKey(data.reopenedConversationId) });
        // Emite o evento global — inbox-v2 e deal-workspace do pipeline
        // escutam e trocam o chat ativo para o id novo. Antes só o
        // `useSendAttachment` fazia isso, e um simples envio de TEXTO em
        // conversa RESOLVED deixava o painel do pipeline travado no
        // ticket antigo (parecia que "reabrir" não funcionava).
        emitConversationReopened(data.reopenedConversationId);
        // Também invalida os caches do deal-detail-v2 (pipeline) e do
        // deal/contact (deal-workspace) para o `contact.conversations[0]`
        // apontar para o novo ticket sem reload.
        qc.invalidateQueries({ queryKey: ["deal-detail-v2"] });
        qc.invalidateQueries({ queryKey: ["deal"] });
        qc.invalidateQueries({ queryKey: ["contact"] });
      } else if (!vars.asNote) {
        // HAR 31/ago: onSuccess relistava 56KB + counts. SSE já patcha o
        // card; daqui só atualizamos o cache (preview + troca de aba).
        applyOutboundPreviewToInboxCaches(qc, conversationId, {
          content: data.message?.content,
          messageType: data.message?.messageType,
          timestamp: data.message?.createdAt,
        });
        // Mesmo patch do SSE `new_message`: a fila do Flow reposiciona
        // na hora. O evento repetido (mesmo timestamp) vira no-op.
        const contactId = contactIdRef.current;
        if (contactId) {
          patchBoardLastMessage(qc, {
            contactId,
            direction: "out",
            content: data.message?.content ?? "",
            timestamp: data.message?.createdAt,
          });
        }
      }
    },
  });
}

/**
 * Mutation: reenviar mensagem que falhou (`status: failed`) como nova
 * mensagem — texto via POST /messages, mídia via reuse do anexo. Mesmos
 * efeitos colaterais do envio normal (reabertura, preview do card).
 */
export function useResendMessage(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<
    Awaited<ReturnType<typeof resendMessage>>,
    Error,
    { content?: string | null; mediaUrl?: string | null; replyToId?: string | null }
  >({
    mutationFn: (vars) => resendMessage(conversationId as string, vars),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
      if (data.reopenedConversationId) {
        qc.invalidateQueries({ queryKey: messagesKey(data.reopenedConversationId) });
        emitConversationReopened(data.reopenedConversationId);
        qc.invalidateQueries({ queryKey: ["deal-detail-v2"] });
        qc.invalidateQueries({ queryKey: ["deal"] });
        qc.invalidateQueries({ queryKey: ["contact"] });
      } else {
        applyOutboundPreviewToInboxCaches(qc, conversationId, {
          content: data.message?.content,
          messageType: data.message?.messageType,
          timestamp: data.message?.createdAt,
        });
      }
    },
  });
}

/**
 * Mutation: encaminhar uma mensagem desta conversa para outra
 * (POST /api/conversations/:target/forward). Invalida só origem + destino
 * e a lista do inbox (o destino sobe na fila) — sem `["messages"]` inteiro.
 */
export function useForwardMessage(sourceConversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<
    { metaError?: string },
    Error,
    { targetConversationId: string; messageRef: string }
  >({
    mutationFn: ({ targetConversationId, messageRef }) =>
      forwardMessage({
        targetConversationId,
        sourceConversationId: sourceConversationId as string,
        messageRef,
      }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: messagesKey(vars.targetConversationId) });
      if (sourceConversationId) {
        qc.invalidateQueries({ queryKey: messagesKey(sourceConversationId) });
      }
      void refreshInboxLists(qc);
    },
  });
}

/**
 * Mutation: aprovar rascunho de agente IA (modo DRAFT) — envia ao cliente
 * o texto original ou o editado pelo operador. Refetch da conversa: o
 * rascunho some e a mensagem enviada entra no lugar.
 */
export function useApproveAiDraft(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<void, Error, { messageId: string; content?: string }>({
    mutationFn: ({ messageId, content }) => approveAiDraft(messageId, content),
    onSuccess: () => {
      if (conversationId) {
        qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
      }
    },
  });
}

/** Mutation: descartar rascunho de agente IA. */
export function useDiscardAiDraft(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<void, Error, { messageId: string }>({
    mutationFn: ({ messageId }) => discardAiDraft(messageId),
    onSuccess: () => {
      if (conversationId) {
        qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
      }
    },
  });
}

/** Mutation: fixar / desafixar nota interna de uma conversa. */
export function usePinNote(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<
    { id: string; pinnedNoteId: string | null },
    Error,
    { noteId: string | null }
  >({
    mutationFn: ({ noteId }) => pinNote(conversationId as string, noteId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
    },
  });
}

/** Mutation: editar o texto de uma nota interna. */
export function useUpdateNote(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<
    { id: string; content: string },
    Error,
    { noteId: string; content: string }
  >({
    mutationFn: ({ noteId, content }) => updateNote(noteId, content),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
    },
  });
}

/** Mutation: excluir uma nota interna (o backend desafixa se era a fixada). */
export function useDeleteNote(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<void, Error, { noteId: string }>({
    mutationFn: ({ noteId }) => deleteNote(noteId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
    },
  });
}

/** Mutation: criar nota de deal (adiciona ao log/timeline do negócio). */
export function useAddNoteToLog(dealId: string | null) {
  const qc = useQueryClient();
  return useMutation<{ id: string; content: string }, Error, { content: string }>({
    mutationFn: ({ content }) => addNoteToLog(dealId as string, content),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["deal-timeline"] });
      qc.invalidateQueries({ queryKey: ["deal-notes", dealId] });
      refreshDealsListAfterNote(qc);
    },
  });
}

/**
 * Mutation: reagir a uma mensagem (agente → cliente).
 *
 * `emoji` vazio (`""`) = remover a reação anterior deste agente
 * (toggle-off segue o comportamento oficial do WhatsApp Cloud API).
 *
 * O backend atualiza `Message.reactions` no DB e propaga a reação
 * para o cliente via Meta Graph (quando o canal é Cloud API e a
 * mensagem tem `wamid`).
 */
export function useReactMessage(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<
    { reactions?: ReactionDto[]; metaError?: string },
    Error,
    { messageId: string; emoji: string }
  >({
    mutationFn: ({ messageId, emoji }) => sendReaction(messageId, emoji),
    onSuccess: () => {
      // Reação altera `Message.reactions` — refetch da conversa ativa
      // pra refletir o badge no bubble sem esperar o SSE.
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
    },
  });
}

/**
 * Mutation: fixar mensagem no topo da conversa (banner estilo WhatsApp).
 * Diferente de `usePinNote` — aceita qualquer mensagem, não só notas.
 * Várias fixadas por conversa (máx. 3); fixar a mesma renova só o prazo.
 */
export function usePinMessage(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<
    { ok: true },
    Error,
    { messageId: string; durationHours?: number }
  >({
    mutationFn: ({ messageId, durationHours }) =>
      pinMessage(conversationId as string, messageId, durationHours),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
    },
  });
}

/**
 * Mutation: desafixar uma mensagem específica do banner (estilo WhatsApp).
 * Recebe o `messageId` (id de bolha) — obrigatório, já que há várias
 * fixadas possíveis.
 */
export function useUnpinMessage(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<{ ok: true }, Error, { messageId: string }>({
    mutationFn: ({ messageId }) =>
      unpinMessage(conversationId as string, messageId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
    },
  });
}

/**
 * Mutation: favoritar / desfavoritar mensagem — marcador PESSOAL do
 * agente logado (não aparece pra outros agentes). Sem `favorite`
 * explícito, o backend alterna o estado atual.
 */
export function useFavoriteMessage(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<
    { favorited: boolean },
    Error,
    { messageId: string; favorite?: boolean }
  >({
    mutationFn: ({ messageId, favorite }) => favoriteMessage(messageId, favorite),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
      qc.invalidateQueries({ queryKey: favoritesKey(conversationId) });
    },
  });
}

export function favoritesKey(conversationId: string | null | undefined) {
  return ["favorites", conversationId ?? "__none__"] as const;
}

/**
 * Lista de mensagens favoritadas (marcador pessoal do agente logado)
 * nesta conversa — alimenta o painel "Mensagens favoritas" do menu (⋮).
 * `enabled` controlado externamente: só busca quando o painel abre.
 */
export function useFavoriteMessagesList(
  conversationId: string | null,
  enabled: boolean,
) {
  return useQuery<FavoriteMessageDto[]>({
    queryKey: favoritesKey(conversationId),
    queryFn: () => getFavoriteMessages(conversationId as string),
    enabled: !!conversationId && enabled,
    staleTime: 5_000,
  });
}

/**
 * Nome do evento global disparado quando um envio reabre uma conversa
 * encerrada como NOVO ticket. O `_v2-client` escuta e troca o chat ativo.
 * (Evento em vez de prop-drilling: os botões de anexo/áudio ficam 3 níveis
 * abaixo do coordenador.)
 */
export const CONVERSATION_REOPENED_EVENT = "inbox:conversation-reopened";

export function emitConversationReopened(newId: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CONVERSATION_REOPENED_EVENT, { detail: { newId } }),
    );
  }
}

/** Mutation: enviar anexo (arquivo, áudio, imagem). */
export function useSendAttachment(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation<
    { message: InboxMessageDto; reopenedConversationId?: string; audioDelivery?: "voice" | "audio" | "document" },
    Error,
    {
      file: File | Blob;
      caption?: string;
      fileName?: string;
      channelId?: string | null;
    }
  >({
    mutationFn: (vars) =>
      sendAttachment(conversationId as string, vars.file, {
        caption: vars.caption,
        fileName: vars.fileName,
        channelId: vars.channelId,
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: messagesKey(conversationId) });
      if (data.reopenedConversationId) {
        qc.invalidateQueries({ queryKey: messagesKey(data.reopenedConversationId) });
        emitConversationReopened(data.reopenedConversationId);
        // Sincroniza os painéis do deal (pipeline + workspace) com o
        // novo ticket. Sem isso o `contact.conversations[0]` continuava
        // apontando pra conversa velha RESOLVED após reopen por anexo.
        qc.invalidateQueries({ queryKey: ["deal-detail-v2"] });
        qc.invalidateQueries({ queryKey: ["deal"] });
        qc.invalidateQueries({ queryKey: ["contact"] });
      } else {
        applyOutboundPreviewToInboxCaches(qc, conversationId, {
          content: data.message?.content,
          messageType: data.message?.messageType,
          timestamp: data.message?.createdAt,
        });
      }
    },
  });
}
