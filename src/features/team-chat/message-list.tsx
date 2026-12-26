"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode, Fragment } from "react";
import { createPortal } from "react-dom";
import { CheckSquare, ChevronDown, ChevronRight, Copy, Download, FileText, Forward, Pin, PinOff, Reply, Ticket, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import {
  IconArrowForwardUp,
  IconChecklist,
  IconChevronDown,
  IconCopy,
  IconCornerUpLeft,
  IconDownload,
  IconFile,
  IconHash,
  IconMessage,
  IconMessage2,
  IconMoodSmile,
  IconPin,
  IconPinned,
  IconPinnedOff,
  IconTrash,
  IconX,
  IconChevronRight,
  IconTicket,
} from "@tabler/icons-react";

import { AppLoading } from "@/components/crm/app-loading";
import { D4Avatar, D4Badge, D4ContextMenu, D4Menu, D4State, type D4MenuItem, type D4Tone } from "@/components/crm/d4";
import { StatusTicks, type DeliveryTickStatus } from "@/components/crm/status-ticks";

import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { cn } from "@/lib/utils";

import { Avatar, GroupGlyph } from "./avatar";
import { dayKey, formatClock, formatDayLabel, getOrbitaNameColor, parseQuotedContent, REACTION_EMOJIS, toPerson } from "./helpers";
import { TeamChatImageViewer } from "./image-viewer";
import { LinkedRecordCard } from "./record-card";
import type { OpenCrmCard, TeamChatAttachment, TeamChatMessage, TeamChatReaction, TeamChatRoom, WorkItem } from "./types";
import { WorkItemCard } from "./work-item-card";

function formatViewerWhen(iso: string) {
  return `${formatDayLabel(iso)} às ${formatClock(iso)}`;
}

function nameInitials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

function formatChatText(text: string, mine: boolean, d4 = false, names: string[] = []): ReactNode {
  if (!text) return text;
  const tokenRe =
    /(https?:\/\/[^\s]+|@all\b|@[^\s@]{1,40}|==[^=\n]+==|\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|`[^`\n]+`)/gi;
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    let tok = m[0];
    // D4: menção com nome completo de quem está na sala ("@Rafael Costa"), como no protótipo.
    if (d4 && tok.startsWith("@") && names.length) {
      const rest = text.slice(m.index + 1);
      const full = names.find((n) => n.includes(" ") && rest.toLowerCase().startsWith(n.toLowerCase()));
      if (full) {
        tok = `@${rest.slice(0, full.length)}`;
        tokenRe.lastIndex = m.index + tok.length;
      }
    }
    if (tok.startsWith("http")) {
      parts.push(
        <a
          key={key++}
          href={tok}
          target="_blank"
          rel="noopener noreferrer"
          className={
            d4
              ? "d4-cm-link"
              : cn("underline underline-offset-2 hover:opacity-80", mine ? "text-inherit" : "text-primary")
          }
          onClick={(e) => e.stopPropagation()}
        >
          {tok}
        </a>,
      );
    } else if (tok.startsWith("@")) {
      parts.push(
        <span
          key={key++}
          className={
            d4
              ? "d4-mention"
              : cn("rounded-sm px-0.5 font-semibold", mine ? "bg-white/20 text-inherit" : "bg-primary/10 text-primary")
          }
        >
          {tok}
        </span>,
      );
    } else if (tok.startsWith("==")) {
      parts.push(
        <mark
          key={key++}
          className={
            d4
              ? "d4-cm-mark"
              : cn("rounded-sm px-0.5", mine ? "bg-white/20 text-inherit" : "bg-amber-200/80 text-[var(--orbita-text)]")
          }
        >
          {tok.slice(2, -2)}
        </mark>,
      );
    } else {
      const inner = tok.slice(1, -1);
      switch (tok[0]) {
        case "*":
          parts.push(
            <strong key={key++} className="font-semibold">
              {inner}
            </strong>,
          );
          break;
        case "_":
          parts.push(<em key={key++}>{inner}</em>);
          break;
        case "~":
          parts.push(<s key={key++}>{inner}</s>);
          break;
        default:
          parts.push(
            <code key={key++} className={d4 ? "d4-cm-code" : "rounded px-1 font-mono text-[0.92em] bg-black/10"}>
              {inner}
            </code>,
          );
      }
    }
    last = m.index + tok.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length ? parts : text;
}

async function copyAttachment(att: TeamChatAttachment) {
  if (att.kind === "sticker" && att.emoji) {
    await navigator.clipboard.writeText(att.emoji);
    toast.success("Figurinha copiada");
    return;
  }
  if (!att.url) throw new Error("Sem arquivo");
  const res = await fetch(att.url);
  if (!res.ok) throw new Error("Falha ao ler o arquivo");
  const blob = await res.blob();
  const type = blob.type || att.mimeType || "application/octet-stream";
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
    await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
    toast.success(att.kind === "image" ? "Imagem copiada" : "Arquivo copiado");
    return;
  }
  await navigator.clipboard.writeText(att.url);
  toast.success("Link copiado");
}

function reactionMine(r: TeamChatReaction, meId: string) {
  return r.userIds ? r.userIds.includes(meId) : r.mine;
}

export function MessageList({
  room,
  messages,
  meId,
  error = null,
  onRetry,
  query = "",
  workItems = [],
  onToggleReaction,
  onTogglePin,
  onReply,
  onWorkItemChange,
  onWorkItemDeleted,
  onLinkRecord,
  onToChecklist,
  onForward,
  onDelete,
  onOpenRecord,
  scrollToMessageId,
  hasOlder = false,
  loadingOlder = false,
  onLoadOlder,
  variant,
}: {
  room: TeamChatRoom;
  messages: TeamChatMessage[];
  meId: string;
  error?: string | null;
  onRetry?: () => void;
  query?: string;
  workItems?: WorkItem[];
  onToggleReaction: (id: string, emoji: string) => void;
  onTogglePin: (id: string) => void;
  onReply?: (message: TeamChatMessage) => void;
  onWorkItemChange?: (item: WorkItem) => void;
  onWorkItemDeleted?: (id: string) => void;
  onLinkRecord?: (item: WorkItem) => void;
  onToChecklist?: (message: TeamChatMessage) => void;
  onForward?: (message: TeamChatMessage) => void;
  onDelete?: (message: TeamChatMessage) => void;
  onOpenRecord?: (card: OpenCrmCard) => void;
  scrollToMessageId?: string;
  /** Há mensagens antes da mais antiga carregada. */
  hasOlder?: boolean;
  loadingOlder?: boolean;
  onLoadOlder?: () => Promise<void> | void;
  /** Nova interface: lista do protótipo (d4.html `.thread` + `.cm`). Mesma lógica de rolagem. */
  variant?: "d4";
}) {
  const endRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const prevRoomId = useRef(room.id);
  const prevCount = useRef(messages.length);
  const didInitScroll = useRef(false);
  const prevLastId = useRef<string | undefined>(undefined);
  // Altura/posição antes de acrescentar mensagens antigas no topo — para a
  // tela não pular quando elas entram.
  const olderAnchor = useRef<{ height: number; top: number } | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const isDirect = room.kind === "DM";
  const q = query.trim().toLowerCase();
  const pinned = messages.filter((m) => m.pinned);
  const visible = useMemo(() => {
    if (!q) return messages;
    return messages.filter(
      (m) => m.kind === "SYSTEM" || m.content.toLowerCase().includes(q) || (m.author?.name ?? "").toLowerCase().includes(q),
    );
  }, [messages, q]);

  const nearBottom = (el: HTMLElement) =>
    el.scrollHeight - el.scrollTop - el.clientHeight < 140;

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    stickToBottom.current = true;
    setShowScrollDown(false);
    setUnseen(0);
  };

  const requestOlder = () => {
    const el = scrollRef.current;
    if (!el || !hasOlder || loadingOlder || !onLoadOlder) return;
    olderAnchor.current = { height: el.scrollHeight, top: el.scrollTop };
    void Promise.resolve(onLoadOlder()).catch((err: unknown) => {
      olderAnchor.current = null;
      toast.error(err instanceof Error ? err.message : "Não foi possível carregar as mensagens anteriores.");
    });
  };
  const requestOlderRef = useRef(requestOlder);
  useLayoutEffect(() => {
    requestOlderRef.current = requestOlder;
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      // Perto do topo: busca a página anterior (só depois da 1ª descida ao fim).
      if (didInitScroll.current && el.scrollTop < 160) requestOlderRef.current();
      const near = nearBottom(el);
      stickToBottom.current = near;
      if (near) {
        setShowScrollDown(false);
        setUnseen(0);
      } else {
        setShowScrollDown(true);
      }
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [room.id]);

  // Reseta controle de scroll ao trocar de sala. Não scrolla imediatamente —
  // espera as mensagens carregarem para evitar o flash de "carrega em cima
  // e depois desce sozinho".
  useEffect(() => {
    prevRoomId.current = room.id;
    stickToBottom.current = true;
    prevCount.current = 0;
    prevLastId.current = undefined;
    olderAnchor.current = null;
    didInitScroll.current = false;
    setShowScrollDown(false);
    setUnseen(0);
  }, [room.id]);

  // Mensagens antigas entraram no topo: mantém na tela o que estava visível.
  const firstMessageId = messages[0]?.id;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const anchor = olderAnchor.current;
    if (!el || !anchor) return;
    olderAnchor.current = null;
    el.scrollTop = el.scrollHeight - anchor.height + anchor.top;
  }, [firstMessageId]);

  const lastMessage = messages[messages.length - 1];
  useEffect(() => {
    const count = messages.length;
    const isInit = !didInitScroll.current && count > 0;
    // Só conta como "nova" se a última mudou — página antiga no topo não é nova.
    const grew = count > prevCount.current && lastMessage?.id !== prevLastId.current;
    prevCount.current = count;
    prevLastId.current = lastMessage?.id;

    if (!isInit && !grew) return;

    if (isInit) {
      // Primeira carga: scroll instantâneo, sem animação visível.
      requestAnimationFrame(() => {
        scrollToBottom("auto");
        didInitScroll.current = true;
      });
      return;
    }

    if (stickToBottom.current || lastMessage?.authorId === meId) {
      requestAnimationFrame(() => scrollToBottom("smooth"));
      return;
    }
    setShowScrollDown(true);
    setUnseen((n) => n + 1);
  }, [lastMessage?.authorId, lastMessage?.id, meId, messages.length]);

  // Scroll para mensagem alvo ao vir de notificação (deep link).
  useEffect(() => {
    if (!scrollToMessageId || messages.length === 0) return;
    const el = document.getElementById(`msg-${scrollToMessageId}`);
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [scrollToMessageId, messages.length]);

  const mentionNames = [...room.members.map((p) => p.name)].sort((a, b) => b.length - a.length);
  if (variant === "d4") {
    const noMatch = Boolean(q) && !visible.some((m) => m.kind !== "SYSTEM");
    return (
      <div className="d4-chat-body">
        {pinned.length > 0 ? (
          <section className="d4-chat-pins" aria-label="Mensagens destacadas">
            <IconPinned aria-hidden />
            <div className="d4-chat-pins-m">
              <p className="d4-chat-pins-h">Destacadas</p>
              <ul>
                {pinned.map((m) => (
                  <li key={m.id}>
                    <span className="d4-chat-pins-t">
                      <strong>{m.author?.name ?? "Colega"}</strong>
                      {" · "}
                      {m.content || "Anexo"}
                    </span>
                    <button
                      type="button"
                      className="d4-btn"
                      data-variant="icon"
                      aria-label="Remover destaque"
                      title="Remover destaque"
                      onClick={() => onTogglePin(m.id)}
                    >
                      <IconX aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}
        {error ? (
          <div className="d4-chat-th-state">
            <D4State
              kind="error"
              title="Não foi possível carregar as mensagens"
              text={error}
              actions={
                onRetry ? (
                  <button type="button" className="d4-btn" onClick={onRetry}>
                    Tentar de novo
                  </button>
                ) : null
              }
            />
          </div>
        ) : (
          <div ref={scrollRef} className="d4-chat-thread" role="log" aria-label="Mensagens" tabIndex={0}>
            {hasOlder ? (
              <button type="button" className="d4-btn d4-chat-older" onClick={requestOlder} disabled={loadingOlder}>
                {loadingOlder ? "Carregando mensagens anteriores…" : "Carregar mensagens anteriores"}
              </button>
            ) : null}
            {messages.length === 0 ? (
              <div className="d4-chat-th-state">
                <D4State
                  icon={isDirect ? IconMessage : IconHash}
                  title={isDirect ? `Comece a conversa com ${room.name}` : `Nada novo em #${room.name}`}
                  text={
                    isDirect
                      ? "Este é o início da sua conversa. Escreva abaixo para mandar a primeira mensagem."
                      : room.topic || `Este é o início do canal #${room.name}. Escreva abaixo para mandar a primeira mensagem.`
                  }
                />
              </div>
            ) : noMatch ? (
              <div className="d4-chat-th-state">
                <D4State kind="noresults" title="Nenhuma mensagem com essa busca" text="Tente outra palavra ou o nome de quem escreveu." />
              </div>
            ) : (
              visible.map((msg, i) => {
                const prev = visible[i - 1];
                const showDay = i === 0 || dayKey(msg.createdAt) !== dayKey(prev.createdAt);
                const day = showDay ? (
                  <div className="d4-chat-day" role="separator">
                    {formatDayLabel(msg.createdAt)}
                  </div>
                ) : null;
                if (msg.kind === "SYSTEM") {
                  return (
                    <Fragment key={msg.id}>
                      {day}
                      <p className="d4-chat-sys">{msg.content}</p>
                    </Fragment>
                  );
                }
                const mine = msg.authorId === meId;
                const author = msg.author ? toPerson(msg.author) : null;
                return (
                  <Fragment key={msg.id}>
                    {day}
                    <MessageRowD4
                      peerOnline={
                        isDirect
                          ? Boolean(room.peer?.systemOnline)
                          : room.members.some((m) => m.id !== meId && m.systemOnline)
                      }
                      mentionNames={mentionNames}
                      id={`msg-${msg.id}`}
                      message={msg}
                      meId={meId}
                      authorName={mine ? "Você" : (author?.name ?? "Colega")}
                      author={author}
                      mine={mine}
                      workItem={msg.workItemId ? workItems.find((w) => w.id === msg.workItemId) : undefined}
                      onToggleReaction={onToggleReaction}
                      onTogglePin={onTogglePin}
                      onReply={onReply}
                      onWorkItemChange={onWorkItemChange}
                      onWorkItemDeleted={onWorkItemDeleted}
                      onLinkRecord={onLinkRecord}
                      onToChecklist={onToChecklist}
                      onForward={onForward}
                      onDelete={onDelete}
                      onOpenRecord={onOpenRecord}
                    />
                  </Fragment>
                );
              })
            )}
            <div ref={endRef} className="d4-chat-end" />
          </div>
        )}
        {showScrollDown ? (
          <button
            type="button"
            className="d4-chat-down"
            onClick={() => scrollToBottom("smooth")}
            aria-label={unseen > 0 ? `${unseen} mensagens novas — ir para o fim` : "Ir para a última mensagem"}
          >
            <IconChevronDown aria-hidden />
            {unseen > 0 ? (
              <span className="d4-count" aria-hidden="true">
                {unseen > 99 ? "99+" : unseen}
              </span>
            ) : null}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {pinned.length > 0 && (
        <div className="sticky top-0 z-10 shrink-0 bg-[var(--orbita-block-soft)] px-3 py-2 md:px-6">
          <div className="flex w-full items-start gap-2">
            <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--orbita-text-secondary)]" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--orbita-text-secondary)]">
                Destacadas
              </p>
              {pinned.map((m) => (
                <div key={m.id} className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-[14px] text-foreground">
                    <span className="font-semibold">{m.author?.name ?? "Colega"}</span>
                    <span className="text-muted-foreground"> · {m.content || "Anexo"}</span>
                  </p>
                  <TooltipGlass label="Remover destaque" side="left">
                    <button
                      type="button"
                      onClick={() => onTogglePin(m.id)}
                      aria-label="Remover destaque"
                      className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-white/50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </TooltipGlass>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {error ? (
        <AppLoading
          variant="inline"
          className="min-h-0 flex-1"
          error={error}
          onRetry={onRetry}
        />
      ) : (
      <div ref={scrollRef} className="chat-scroll flex-1 overflow-x-hidden overflow-y-auto">
        <div className="flex min-h-full w-full flex-col justify-end px-3 py-4 md:px-6 lg:px-8">
          {hasOlder ? (
            <div className="mb-4 flex justify-center">
              <button
                type="button"
                onClick={requestOlder}
                disabled={loadingOlder}
                className="rounded-full border border-border bg-[var(--orbita-block)] px-4 py-1.5 text-[13px] font-medium text-[var(--orbita-text-secondary)] hover:bg-[var(--orbita-field)] disabled:opacity-70"
              >
                {loadingOlder ? "Carregando mensagens anteriores…" : "Carregar mensagens anteriores"}
              </button>
            </div>
          ) : (
          <div className="mb-4 flex justify-center">
            <div className="flex max-w-md flex-col items-center rounded-2xl border border-border bg-[var(--orbita-block)] px-6 py-5 text-center">
              {isDirect && room.peer ? (
                <Avatar person={toPerson(room.peer)} size="lg" showPresence />
              ) : (
                <GroupGlyph seed={room.id} size={56} imageUrl={room.avatarUrl} name={room.name} />
              )}
              <p className="mt-3 text-[16px] font-semibold text-[var(--orbita-text)]">
                {isDirect ? room.name : `#${room.name}`}
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--orbita-text-secondary)]">
                {isDirect
                  ? "Este é o início da sua conversa."
                  : room.topic || `Este é o início do canal #${room.name}.`}
              </p>
            </div>
          </div>
          )}
          {q && visible.every((m) => m.kind === "SYSTEM") && !visible.some((m) => m.content.toLowerCase().includes(q)) ? (
            <p className="py-10 text-center text-[15px] text-muted-foreground">Nenhuma mensagem nesta conversa.</p>
          ) : (
            <div className="flex flex-col gap-0.5">
              {visible.map((msg, i) => {
                if (msg.kind === "SYSTEM") {
                  return (
                    <div key={msg.id} className="my-2 flex justify-center">
                      <span className="rounded-[var(--orbita-radius-inner)] border border-border bg-[var(--orbita-block-soft)] px-3.5 py-1.5 text-[13px] text-muted-foreground">
                        {msg.content}
                      </span>
                    </div>
                  );
                }
                const mine = msg.authorId === meId;
                const author = msg.author ? toPerson(msg.author) : null;
                const prev = visible[i - 1];
                const next = visible[i + 1];
                const showDay = i === 0 || dayKey(msg.createdAt) !== dayKey(prev.createdAt);
                const first = showDay || !prev || prev.kind === "SYSTEM" || prev.authorId !== msg.authorId;
                const last =
                  !next ||
                  next.kind === "SYSTEM" ||
                  next.authorId !== msg.authorId ||
                  dayKey(next.createdAt) !== dayKey(msg.createdAt);
                return (
                  <Fragment key={msg.id}>
                    {showDay && (
                      <div className="pointer-events-none relative z-[2] my-3.5 flex justify-center">
                        <span className="pointer-events-auto rounded-full border border-border bg-[var(--orbita-block)] px-3.5 py-1 text-[13px] font-medium text-muted-foreground">
                          {formatDayLabel(msg.createdAt)}
                        </span>
                      </div>
                    )}
                    <MessageRow
                      id={`msg-${msg.id}`}
                      message={msg}
                      meId={meId}
                      authorName={mine ? "Você" : (author?.name ?? "Colega")}
                      author={author}
                      first={first}
                      last={last}
                      mine={mine}
                      showName={!isDirect}
                      workItem={msg.workItemId ? workItems.find((w) => w.id === msg.workItemId) : undefined}
                      peerOnline={
                        isDirect
                          ? Boolean(room.peer?.systemOnline)
                          : room.members.some((m) => m.id !== meId && m.systemOnline)
                      }
                      onToggleReaction={onToggleReaction}
                      onTogglePin={onTogglePin}
                      onReply={onReply}
                      onWorkItemChange={onWorkItemChange}
                      onWorkItemDeleted={onWorkItemDeleted}
                      onLinkRecord={onLinkRecord}
                      onToChecklist={onToChecklist}
                      onForward={onForward}
                      onDelete={onDelete}
                      onOpenRecord={onOpenRecord}
                    />
                  </Fragment>
                );
              })}
            </div>
          )}
          <div ref={endRef} className="h-2" />
        </div>
      </div>
      )}
      {showScrollDown ? (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          aria-label={
            unseen > 0
              ? `${unseen} mensagens novas — ir para o fim`
              : "Ir para a última mensagem"
          }
          className="absolute bottom-3 right-4 z-20 grid size-10 place-items-center rounded-full border border-border bg-[var(--orbita-block)] text-[var(--orbita-text-secondary)] shadow-md"
        >
          <ChevronDown className="h-5 w-5" />
          {unseen > 0 ? (
            <span className="absolute -right-1 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--orbita-unread-bg)] px-1 py-0.5 text-[10px] font-bold leading-none text-[var(--orbita-unread-fg)] tabular-nums">
              {unseen > 99 ? "99+" : unseen}
            </span>
          ) : null}
        </button>
      ) : null}
    </div>
  );
}

function bubbleRadius(_first: boolean, mine: boolean) {
  return mine ? "rounded-2xl rounded-br-sm" : "rounded-2xl rounded-bl-sm";
}

const TICK_LABEL: Record<DeliveryTickStatus, string> = {
  pending: "Enviando",
  sent: "Enviada",
  delivered: "Entregue",
  read: "Lida",
  failed: "Falha no envio",
};

function tickStatus(mine: boolean, peerOnline: boolean, createdAt: string): DeliveryTickStatus | undefined {
  if (!mine) return undefined;
  const age = Date.now() - new Date(createdAt).getTime();
  if (Number.isFinite(age) && age < 1800) return "sent";
  return peerOnline ? "read" : "delivered";
}

function MessageRow({
  id,
  message,
  meId,
  authorName,
  author,
  first,
  last,
  mine,
  showName,
  workItem,
  peerOnline,
  onToggleReaction,
  onTogglePin,
  onReply,
  onWorkItemChange,
  onWorkItemDeleted,
  onLinkRecord,
  onToChecklist,
  onForward,
  onDelete,
  onOpenRecord,
}: {
  id?: string;
  message: TeamChatMessage;
  meId: string;
  authorName: string;
  author: ReturnType<typeof toPerson> | null;
  first: boolean;
  last: boolean;
  mine: boolean;
  showName: boolean;
  workItem?: WorkItem;
  peerOnline: boolean;
  onToggleReaction: (id: string, emoji: string) => void;
  onTogglePin: (id: string) => void;
  onReply?: (message: TeamChatMessage) => void;
  onWorkItemChange?: (item: WorkItem) => void;
  onWorkItemDeleted?: (id: string) => void;
  onLinkRecord?: (item: WorkItem) => void;
  onToChecklist?: (message: TeamChatMessage) => void;
  onForward?: (message: TeamChatMessage) => void;
  onDelete?: (message: TeamChatMessage) => void;
  onOpenRecord?: (card: OpenCrmCard) => void;
}) {
  const [, bumpTick] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ignoreMenuCloseUntil = useRef(0);
  const reactions = message.reactions ?? [];
  const tick = tickStatus(mine, peerOnline, message.createdAt);

  function clearLongPress() {
    if (longPressRef.current) {
      clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  }

  function openMessageMenu() {
    ignoreMenuCloseUntil.current = Date.now() + 450;
    setMenuOpen(true);
  }

  useEffect(() => {
    if (!mine) return;
    const age = Date.now() - new Date(message.createdAt).getTime();
    if (!Number.isFinite(age) || age >= 1800) return;
    const t = window.setTimeout(() => bumpTick((n) => n + 1), 1800 - age);
    return () => window.clearTimeout(t);
  }, [mine, message.createdAt]);

  useEffect(() => () => clearLongPress(), []);

  return (
    <div
      id={id}
      className={cn(
        // Sem isolate permanente: o menu do balão precisa pintar acima das linhas seguintes.
        // Com menu aberto, eleva a linha inteira no stacking da thread.
        "relative flex w-full flex-col",
        menuOpen && "z-50",
        mine ? "items-end" : "items-start",
        first ? "mt-2.5" : "mt-[3px]",
      )}
    >
      <div
        className={cn(
          "flex items-end gap-2",
          workItem ? "max-w-[min(85%,40rem)]" : "w-fit max-w-[min(78%,52rem)]",
          mine ? "flex-row-reverse" : "flex-row",
        )}
      >
        {!mine && (
          <div className="flex w-8 shrink-0 justify-center self-end">
            {last && author ? <Avatar person={author} size="xs" /> : null}
          </div>
        )}
        <div className={cn("flex min-w-0 flex-col", mine ? "items-end" : "items-start")}>
          {first && showName && !mine && (
            <span
              className="mb-0.5 px-1.5 text-[13.5px] font-semibold"
              style={{ color: author ? getOrbitaNameColor(author.id) : "var(--orbita-text)" }}
            >
              {authorName}
            </span>
          )}
          <div
            className={cn(
              "group/bubble relative w-fit max-w-full select-none",
              reactions.length > 0 && "mb-3",
            )}
            onContextMenu={(e) => {
              if (workItem) return;
              e.preventDefault();
              openMessageMenu();
            }}
            onTouchStart={() => {
              if (workItem) return;
              clearLongPress();
              longPressRef.current = setTimeout(() => {
                longPressRef.current = null;
                openMessageMenu();
              }, 480);
            }}
            onTouchEnd={(e) => {
              if (menuOpen) e.preventDefault();
              clearLongPress();
            }}
            onTouchMove={clearLongPress}
            onTouchCancel={clearLongPress}
            style={{ WebkitTouchCallout: "none" }}
          >
            {workItem ? (
              <WorkItemCard
                item={workItem}
                meId={meId}
                onChange={onWorkItemChange}
                onDeleted={onWorkItemDeleted}
                onLinkRecord={onLinkRecord}
                onOpenRecord={onOpenRecord}
              />
            ) : (
            <MessageBody
              message={message}
              mine={mine}
              first={first}
              pinned={message.pinned}
              time={formatClock(message.createdAt)}
              tick={tick}
              authorName={authorName}
              author={author}
              onOpenRecord={onOpenRecord}
              onToggleReaction={onToggleReaction}
              onTogglePin={onTogglePin}
              onForward={onForward}
              onDelete={mine ? onDelete : undefined}
            />
            )}
            {reactions.length > 0 && (
              <div
                className={cn(
                  "absolute -bottom-2.5 z-[1] flex gap-0.5",
                  mine ? "right-1" : "left-1",
                )}
              >
                {reactions.map((r) => (
                  <button
                    key={r.emoji}
                    type="button"
                    onClick={() => onToggleReaction(message.id, r.emoji)}
                    className={cn(
                      "flex items-center gap-0.5 rounded-full px-1.5 py-px text-[12px]",
                      reactionMine(r, meId)
                        ? "bg-[var(--orbita-selected)] text-[var(--orbita-unread-fg)]"
                        : "bg-card text-card-foreground",
                    )}
                  >
                    <span>{r.emoji}</span>
                    {r.count > 1 && <span className="text-[10px] font-semibold opacity-70">{r.count}</span>}
                  </button>
                ))}
              </div>
            )}
            {!workItem && (
              <BubbleHoverActions
                message={message}
                mine={mine}
                open={menuOpen}
                onOpenChange={setMenuOpen}
                ignoreCloseUntil={ignoreMenuCloseUntil}
                onToggleReaction={onToggleReaction}
                onTogglePin={onTogglePin}
                onReply={onReply}
                onToChecklist={onToChecklist}
                onForward={onForward}
                onDelete={onDelete}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Copiar a mensagem (texto, ou o 1º anexo se não houver texto) — mesmo comportamento do menu clássico. */
function copyMessage(message: TeamChatMessage) {
  const parsed = parseQuotedContent(message.content);
  const text = parsed.body.trim() || parsed.quote?.excerpt || message.content;
  const firstAtt = message.attachments?.[0];
  if (!text.trim() && firstAtt) {
    void copyAttachment(firstAtt).catch(() => toast.error("Não foi possível copiar."));
    return;
  }
  void navigator.clipboard.writeText(text).then(
    () => toast.success("Copiado."),
    () => toast.error("Não foi possível copiar."),
  );
}

function downloadMessage(message: TeamChatMessage) {
  const att = message.attachments?.find((a) => a.url);
  if (!att?.url) return;
  const a = document.createElement("a");
  a.href = att.url;
  a.download = att.name || "arquivo";
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.click();
}

/** Itens do ⋯ da mensagem na D4: os mesmos do menu clássico, na mesma ordem. */
function messageMenuItems({
  message,
  mine,
  onToggleReaction,
  onTogglePin,
  onReply,
  onToChecklist,
  onForward,
  onDelete,
}: {
  message: TeamChatMessage;
  mine: boolean;
  onToggleReaction: (id: string, emoji: string) => void;
  onTogglePin: (id: string) => void;
  onReply?: (message: TeamChatMessage) => void;
  onToChecklist?: (message: TeamChatMessage) => void;
  onForward?: (message: TeamChatMessage) => void;
  onDelete?: (message: TeamChatMessage) => void;
}): D4MenuItem[] {
  const items: D4MenuItem[] = [
    {
      label: "Reagir",
      icon: IconMoodSmile,
      children: REACTION_EMOJIS.map((emoji) => ({ label: emoji, onSelect: () => onToggleReaction(message.id, emoji) })),
    },
  ];
  if (onReply) items.push({ label: "Responder", icon: IconCornerUpLeft, onSelect: () => onReply(message) });
  items.push({ label: "Copiar", icon: IconCopy, onSelect: () => copyMessage(message) });
  if ((message.attachments ?? []).some((a) => a.url)) {
    items.push({ label: "Baixar", icon: IconDownload, onSelect: () => downloadMessage(message) });
  }
  if (onForward) items.push({ label: "Encaminhar", icon: IconArrowForwardUp, onSelect: () => onForward(message) });
  items.push({
    label: message.pinned ? "Remover destaque" : "Destacar",
    icon: message.pinned ? IconPinnedOff : IconPin,
    onSelect: () => onTogglePin(message.id),
  });
  if (onToChecklist) items.push({ label: "Transformar em checklist", icon: IconChecklist, onSelect: () => onToChecklist(message) });
  if (mine && onDelete) items.push({ label: "Apagar", icon: IconTrash, tone: "danger", onSelect: () => onDelete(message) });
  return items;
}

/**
 * Mensagem na D4 (protótipo `article.cm`): avatar 36 + nome e hora em cima, bolha `.bub`,
 * reações `.react` embaixo. Ações (as mesmas do menu clássico) no ⋯ ao lado da bolha,
 * no botão direito e no toque longo.
 */
function MessageRowD4({
  id,
  peerOnline,
  message,
  mentionNames,
  meId,
  authorName,
  author,
  mine,
  workItem,
  onToggleReaction,
  onTogglePin,
  onReply,
  onWorkItemChange,
  onWorkItemDeleted,
  onLinkRecord,
  onToChecklist,
  onForward,
  onDelete,
  onOpenRecord,
}: {
  id?: string;
  peerOnline: boolean;
  message: TeamChatMessage;
  mentionNames?: string[];
  meId: string;
  authorName: string;
  author: ReturnType<typeof toPerson> | null;
  mine: boolean;
  workItem?: WorkItem;
  onToggleReaction: (id: string, emoji: string) => void;
  onTogglePin: (id: string) => void;
  onReply?: (message: TeamChatMessage) => void;
  onWorkItemChange?: (item: WorkItem) => void;
  onWorkItemDeleted?: (id: string) => void;
  onLinkRecord?: (item: WorkItem) => void;
  onToChecklist?: (message: TeamChatMessage) => void;
  onForward?: (message: TeamChatMessage) => void;
  onDelete?: (message: TeamChatMessage) => void;
  onOpenRecord?: (card: OpenCrmCard) => void;
}) {
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowRef = useRef<HTMLElement>(null);
  const [, bumpTick] = useState(0);
  const tick = tickStatus(mine, peerOnline, message.createdAt);
  useEffect(() => {
    if (!mine) return;
    const age = Date.now() - new Date(message.createdAt).getTime();
    if (!Number.isFinite(age) || age >= 1800) return;
    const t = window.setTimeout(() => bumpTick((n) => n + 1), 1800 - age);
    return () => window.clearTimeout(t);
  }, [mine, message.createdAt]);
  const reactions = message.reactions ?? [];
  const items = messageMenuItems({
    message,
    mine,
    onToggleReaction,
    onTogglePin,
    onReply,
    onToChecklist,
    onForward,
    onDelete,
  });
  const clearLongPress = () => {
    if (longPressRef.current) {
      clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };
  useEffect(() => () => clearLongPress(), []);

  return (
    <article
      ref={rowRef}
      id={id}
      className="d4-cm"
      data-me={mine ? "" : undefined}
      onContextMenu={(e) => {
        if (workItem) return;
        e.preventDefault();
        setCtx({ x: e.clientX, y: e.clientY });
      }}
      onTouchStart={(e) => {
        if (workItem) return;
        clearLongPress();
        const t = e.touches[0];
        const at = t ? { x: t.clientX, y: t.clientY } : null;
        longPressRef.current = setTimeout(() => {
          longPressRef.current = null;
          if (at) setCtx(at);
        }, 480);
      }}
      onTouchEnd={clearLongPress}
      onTouchMove={clearLongPress}
      onTouchCancel={clearLongPress}
    >
      <D4Avatar name={author?.name ?? authorName} seed={author?.id ?? message.authorId ?? authorName} imageUrl={author?.avatarUrl} size="sm" srLabel={false} />
      <div className="d4-cm-main">
        <div className="d4-cm-head">
          <span>{authorName}</span>
          <time className="d4-cm-t" dateTime={message.createdAt}>
            {formatClock(message.createdAt)}
          </time>
          {tick ? (
            <span className="d4-cm-tick" data-status={tick}>
              <StatusTicks status={tick} onLightBg />
              <span className="d4-sr">{TICK_LABEL[tick]}</span>
            </span>
          ) : null}
          {message.pinned ? <IconPinned className="d4-cm-pin" aria-label="Destacada" role="img" /> : null}
        </div>
        <div className="d4-cm-bw">
          {workItem ? (
            <div className="d4-cm-work">
              <WorkItemCard
                variant="d4"
                item={workItem}
                meId={meId}
                onChange={onWorkItemChange}
                onDeleted={onWorkItemDeleted}
                onLinkRecord={onLinkRecord}
                onOpenRecord={onOpenRecord}
              />
            </div>
          ) : (
            <>
              <MessageBody
                variant="d4"
                mentionNames={mentionNames}
                message={message}
                mine={mine}
                first
                pinned={message.pinned}
                time={formatClock(message.createdAt)}
                authorName={authorName}
                author={author}
                onOpenRecord={onOpenRecord}
                onToggleReaction={onToggleReaction}
                onTogglePin={onTogglePin}
                onForward={onForward}
                onDelete={mine ? onDelete : undefined}
              />
              <span className="d4-cm-more">
                <D4Menu label="Ações da mensagem" menuLabel="Ações da mensagem" items={items} align={mine ? "end" : "start"} />
              </span>
            </>
          )}
        </div>
        {!workItem ? (
          <div className="d4-cm-foot">
            {reactions.map((r) => {
              const on = reactionMine(r, meId);
              return (
                <button
                  key={r.emoji}
                  type="button"
                  className="d4-react"
                  aria-pressed={on}
                  aria-label={`Reagir com ${r.emoji}, ${r.count} ${r.count === 1 ? "reação" : "reações"}`}
                  onClick={() => onToggleReaction(message.id, r.emoji)}
                >
                  <span aria-hidden="true">{r.emoji}</span>
                  <span className="d4-react-n" aria-hidden="true">
                    {r.count}
                  </span>
                </button>
              );
            })}
            {/* Respostas em thread (protótipo "N respostas"): a API não tem esse dado; fica à vista, desligado. */}
            <button type="button" className="d4-btn d4-cm-replies" disabled title="Respostas em thread: dado pendente">
              <IconMessage2 aria-hidden />
              <span>Respostas</span>
            </button>
          </div>
        ) : null}
      </div>
      {ctx ? (
        <D4ContextMenu
          x={ctx.x}
          y={ctx.y}
          label="Ações da mensagem"
          items={items}
          onClose={(refocus) => {
            setCtx(null);
            if (refocus) rowRef.current?.querySelector<HTMLElement>(".d4-cm-more button")?.focus();
          }}
        />
      ) : null}
    </article>
  );
}

function BubbleHoverActions({
  message,
  mine,
  open,
  onOpenChange,
  ignoreCloseUntil,
  onToggleReaction,
  onTogglePin,
  onReply,
  onToChecklist,
  onForward,
  onDelete,
}: {
  message: TeamChatMessage;
  mine: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ignoreCloseUntil: MutableRefObject<number>;
  onToggleReaction: (id: string, emoji: string) => void;
  onTogglePin: (id: string) => void;
  onReply?: (message: TeamChatMessage) => void;
  onToChecklist?: (message: TeamChatMessage) => void;
  onForward?: (message: TeamChatMessage) => void;
  onDelete?: (message: TeamChatMessage) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; placement: "below" | "above" } | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    const place = () => {
      const btn = boxRef.current;
      if (!btn) return;
      const bubble = btn.offsetParent as HTMLElement | null;
      if (!bubble) return;
      const br = bubble.getBoundingClientRect();
      const menuW = 15.5 * 16;
      const gap = 4;
      // Alinha ao canto direito da bolha para mensagens enviadas e ao
      // canto esquerdo para recebidas — igual ao WhatsApp Web.
      const rawLeft = mine ? br.right - menuW : br.left;
      const left = Math.min(Math.max(8, rawLeft), window.innerWidth - menuW - 8);
      setMenuPos({ top: br.bottom + gap, left, placement: "below" });
    };
    place();
    window.addEventListener("resize", place);
    // scroll da thread (capture) reposiciona / fecha visual inconsistente
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, mine]);

  // Flip vertical: se o menu extrapolar o fundo da tela, abre acima da
  // bolha; se extrapolar o topo, volta para baixo.
  useLayoutEffect(() => {
    if (!open || !menuRef.current || !menuPos) return;
    const menu = menuRef.current;
    const btn = boxRef.current;
    if (!btn) return;
    const bubble = btn.offsetParent as HTMLElement | null;
    if (!bubble) return;
    const br = bubble.getBoundingClientRect();
    const menuH = menu.offsetHeight;
    const gap = 4;
    const margin = 8;
    const bottomEdge = menuPos.top + menuH;
    const overflowsBottom = bottomEdge > window.innerHeight - margin;
    const overflowsTop = menuPos.top < margin;

    if (menuPos.placement === "below" && overflowsBottom) {
      setMenuPos({
        top: Math.max(margin, br.top - menuH - gap),
        left: menuPos.left,
        placement: "above",
      });
    } else if (menuPos.placement === "above" && overflowsTop) {
      setMenuPos({
        top: br.bottom + gap,
        left: menuPos.left,
        placement: "below",
      });
    }
  }, [open, menuPos]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      if (Date.now() < ignoreCloseUntil.current) return;
      const t = e.target as Node;
      if (boxRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange, ignoreCloseUntil]);

  function MenuItem({
    label,
    icon,
    onClick,
    danger,
  }: {
    label: string;
    icon: ReactNode;
    onClick: () => void;
    danger?: boolean;
  }) {
    return (
      <button
        type="button"
        onClick={() => {
          onClick();
          onOpenChange(false);
        }}
        className={cn(
          "flex w-full items-center gap-3 px-3 py-2.5 text-left text-[14.5px] transition-colors",
          danger
            ? "text-destructive hover:bg-destructive/10"
            : "text-foreground hover:bg-muted",
        )}
      >
        <span className={cn("grid size-5 shrink-0 place-items-center", danger ? "text-destructive" : "text-muted-foreground")}>
          {icon}
        </span>
        {label}
      </button>
    );
  }

  const menu =
    open && menuPos
      ? createPortal(
          <div
            ref={menuRef}
            className="fixed z-[80] w-[15.5rem] overflow-hidden rounded-2xl border border-border bg-card py-1 shadow-[0_10px_32px_rgba(15,23,42,0.18)]"
            style={{ top: menuPos.top, left: menuPos.left }}
            role="menu"
          >
            <div className="mx-2 mb-2 flex items-center justify-between gap-0.5 rounded-full bg-card px-2 py-1 shadow-sm">
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onToggleReaction(message.id, emoji);
                    onOpenChange(false);
                  }}
                  aria-label={`Reagir com ${emoji}`}
                  className="grid size-8 place-items-center rounded-full text-[18px] leading-none transition-transform hover:scale-110 hover:bg-card"
                >
                  {emoji}
                </button>
              ))}
            </div>
            {onReply ? (
              <MenuItem
                label="Responder"
                icon={<Reply className="h-4 w-4" />}
                onClick={() => onReply(message)}
              />
            ) : null}
            <MenuItem
              label="Copiar"
              icon={<Copy className="h-4 w-4" />}
              onClick={() => {
                const parsed = parseQuotedContent(message.content);
                const text = parsed.body.trim() || parsed.quote?.excerpt || message.content;
                const firstAtt = message.attachments?.[0];
                if (!text.trim() && firstAtt) {
                  void copyAttachment(firstAtt).catch(() => toast.error("Não foi possível copiar."));
                  return;
                }
                void navigator.clipboard.writeText(text).then(
                  () => toast.success("Copiado."),
                  () => toast.error("Não foi possível copiar."),
                );
              }}
            />
            {(message.attachments ?? []).some((a) => a.url) ? (
              <MenuItem
                label="Baixar"
                icon={<Download className="h-4 w-4" />}
                onClick={() => {
                  const att = message.attachments!.find((a) => a.url);
                  if (!att?.url) return;
                  const a = document.createElement("a");
                  a.href = att.url;
                  a.download = att.name || "arquivo";
                  a.target = "_blank";
                  a.rel = "noopener noreferrer";
                  a.click();
                }}
              />
            ) : null}
            {onForward ? (
              <MenuItem
                label="Encaminhar"
                icon={<Forward className="h-4 w-4" />}
                onClick={() => onForward(message)}
              />
            ) : null}
            <MenuItem
              label={message.pinned ? "Remover destaque" : "Destacar"}
              icon={message.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              onClick={() => onTogglePin(message.id)}
            />
            {onToChecklist ? (
              <MenuItem
                label="Transformar em checklist"
                icon={<CheckSquare className="h-4 w-4" />}
                onClick={() => onToChecklist(message)}
              />
            ) : null}
            {mine && onDelete ? (
              <>
                <div className="my-1 border-t border-border" />
                <MenuItem
                  label="Apagar"
                  icon={<Trash2 className="h-4 w-4" />}
                  danger
                  onClick={() => onDelete(message)}
                />
              </>
            ) : null}
          </div>,
          document.body,
        )
      : null;

  return (
    <div
      ref={boxRef}
      className={cn(
        "pointer-events-auto absolute right-1 top-1 z-30",
      )}
    >
      <button
        type="button"
        aria-label="Ações da mensagem"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          onOpenChange(!open);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpenChange(true);
        }}
        className={cn(
          "grid size-7 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-sm",
          "transition-opacity hover:bg-muted hover:text-foreground",
          // Touch: sempre visível. Desktop: no hover / menu aberto.
          open
            ? "opacity-100"
            : "opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover/bubble:opacity-100 focus-visible:opacity-100",
        )}
      >
        <ChevronDown className="h-4 w-4" />
      </button>
      {menu}
    </div>
  );
}

/**
 * Layout da bolha de anexo. Arquivo (PDF, doc…) reserva a faixa da direita
 * para o botão "Ações da mensagem" (absoluto no canto superior direito) e põe
 * o horário embaixo, fora da linha: antes os dois cobriam o botão Baixar.
 */
export function mediaBubbleLayout(kind: TeamChatAttachment["kind"]): {
  bubbleClass: string;
  metaInline: boolean;
  metaClass: string;
} {
  if (kind === "audio") {
    return {
      bubbleClass: "flex min-w-[16rem] flex-col gap-1 overflow-visible px-2.5 pb-1.5 pt-2",
      metaInline: true,
      metaClass: "flex justify-end pr-0.5",
    };
  }
  if (kind === "image" || kind === "video") {
    return { bubbleClass: "overflow-hidden p-1", metaInline: false, metaClass: "" };
  }
  return {
    bubbleClass: "flex flex-col overflow-hidden p-1 pr-9",
    metaInline: true,
    metaClass: "flex justify-end px-1 pb-0.5",
  };
}

function MessageBody({
  message,
  mine,
  first,
  pinned,
  time,
  tick,
  authorName,
  author,
  onOpenRecord,
  onToggleReaction,
  onTogglePin,
  onForward,
  onDelete,
  variant,
  mentionNames,
}: {
  message: TeamChatMessage;
  mine: boolean;
  first: boolean;
  pinned: boolean;
  time: string;
  tick?: DeliveryTickStatus;
  authorName: string;
  author: ReturnType<typeof toPerson> | null;
  onOpenRecord?: (card: OpenCrmCard) => void;
  onToggleReaction: (id: string, emoji: string) => void;
  onTogglePin: (id: string) => void;
  onForward?: (message: TeamChatMessage) => void;
  onDelete?: (message: TeamChatMessage) => void;
  /** Nova interface: bolha `.bub` do protótipo; a hora fica no cabeçalho da mensagem. */
  variant?: "d4";
  /** D4: nomes da sala, do mais longo ao mais curto, para marcar a menção inteira. */
  mentionNames?: string[];
}) {
  const d4 = variant === "d4";
  const bubAttrs = d4 ? { "data-dir": mine ? "out" : "in" } : {};
  const attachments = message.attachments ?? [];
  const stickers = attachments.filter((a) => a.kind === "sticker");
  const media = attachments.filter((a) => a.kind !== "sticker");
  const images = media.filter((a) => a.kind === "image");
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const parsed = parseQuotedContent(message.content);
  const bodyText = parsed.body.trim();
  const hasText = Boolean(bodyText || parsed.quote);
  const showCard = Boolean(
    message.card || (message.anchorRef && message.anchorRef.type !== "work_item"),
  );
  const isServiceFeedback = showCard && (
    message.card?.type === "conversation" || message.anchorRef?.type === "conversation"
  );
  const radius = bubbleRadius(first, mine);
  const bubbleCls = cn(
    "relative w-fit max-w-full",
    radius,
    mine ? "orbita-bubble-sent" : "orbita-bubble-received",
    first && "orbita-bubble--tail",
    pinned && "ring-1 ring-[var(--orbita-selected)]/35",
  );
  const timeCls = cn(
    "select-none text-[12px] leading-none tabular-nums",
    mine ? "text-[var(--orbita-bubble-sent-meta)]" : "text-[var(--orbita-text-tertiary)]",
  );
  const meta = d4 ? null : (
    <span className="inline-flex items-center gap-0.5">
      <span className={timeCls}>{time}</span>
      {tick && <StatusTicks status={tick} />}
    </span>
  );

  function openImage(att: TeamChatAttachment) {
    const idx = images.findIndex((a) => a === att);
    setViewerIndex(idx >= 0 ? idx : 0);
    setViewerOpen(true);
  }

  return (
    <div className={d4 ? "d4-cm-stack" : cn("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
      {stickers.map((att, i) => (
        <button
          key={`${att.url}-${att.emoji ?? att.name}-${i}`}
          type="button"
          title="Ctrl+C para copiar"
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
              e.preventDefault();
              void copyAttachment(att).catch(() => toast.error("Não foi possível copiar."));
            }
          }}
          onClick={() => void copyAttachment(att).catch(() => toast.error("Não foi possível copiar."))}
          className={d4 ? "d4-cm-sticker" : "relative w-fit text-[56px] leading-none"}
        >
          {pinned && !d4 && !hasText && i === 0 && (
            <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-[var(--orbita-selected)] text-white">
              <Pin className="h-2.5 w-2.5" />
            </span>
          )}
          {att.emoji ? (
            att.emoji
          ) : att.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={att.url} alt={att.name} className="h-28 w-28 object-contain" />
          ) : (
            "✨"
          )}
          {!d4 && !hasText && i === stickers.length - 1 && media.length === 0 && (
            <span className="absolute -bottom-4 right-0">{meta}</span>
          )}
        </button>
      ))}
      {media.map((att, i) => {
        const layout = mediaBubbleLayout(att.kind);
        const showMeta = !hasText && i === media.length - 1;
        return (
          <div
            key={`${att.url}-${i}`}
            className={d4 ? "d4-bub d4-cm-bub" : cn(bubbleCls, layout.bubbleClass)}
            data-media={d4 ? att.kind : undefined}
            {...bubAttrs}
          >
            <MediaChip d4={d4} att={att} onOpenImage={att.kind === "image" ? () => openImage(att) : undefined} />
            {showMeta && layout.metaInline ? (
              <span className={layout.metaClass}>{meta}</span>
            ) : showMeta ? (
              <span className="absolute bottom-1.5 right-2 drop-shadow">{meta}</span>
            ) : null}
          </div>
        );
      })}
      {(hasText || showCard) &&
        (isServiceFeedback ? (
          <ServiceFeedbackBubble
            message={message}
            author={author}
            authorName={authorName}
            first={first}
            pinned={pinned}
            bodyText={bodyText}
            hasText={hasText}
            time={time}
            onOpenRecord={onOpenRecord}
            d4={d4}
            mine={mine}
            mentionNames={mentionNames}
          />
        ) : (
          <div className={d4 ? "d4-bub d4-cm-bub" : cn(bubbleCls, "px-3.5 pb-2.5 pt-2.5")} {...bubAttrs}>
            {pinned && !d4 && (
              <span
                className={cn(
                  "absolute -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-[var(--orbita-selected)] text-white",
                  mine ? "-left-1.5" : "-right-1.5",
                )}
              >
                <Pin className="h-2.5 w-2.5" />
              </span>
            )}
            {message.forward ? (
              <p className={d4 ? "d4-cm-fwd" : "mb-1 text-[12px] font-semibold uppercase tracking-wide opacity-70"}>Encaminhada</p>
            ) : null}
            {parsed.quote && d4 ? (
              <div className="d4-bub-quote">
                <strong>{parsed.quote.author}</strong>
                <span>{parsed.quote.excerpt}</span>
              </div>
            ) : parsed.quote ? (
              <div
                className={cn(
                  "mb-1.5 border-l-2 px-2.5 py-1.5",
                  mine ? "border-primary-foreground/50" : "border-primary/50",
                )}
              >
                <p className="truncate text-[13px] font-semibold">{parsed.quote.author}</p>
                <p className="truncate text-[13px] opacity-80">{parsed.quote.excerpt}</p>
              </div>
            ) : null}
            {hasText && d4 ? (
              <p className="d4-cm-txt">{bodyText ? formatChatText(bodyText, mine, true, mentionNames) : null}</p>
            ) : hasText ? (
              <p className="select-text whitespace-pre-wrap break-words text-[16px] leading-[22px]">
                {bodyText ? formatChatText(bodyText, mine) : null}
                <span className={cn("inline-block", mine ? "w-[78px]" : "w-[52px]")} aria-hidden />
              </p>
            ) : null}
            {showCard ? (
              <div className={d4 ? "d4-cm-card" : cn(hasText && "mt-2")}>
                <LinkedRecordCard
                  card={message.card}
                  anchorRef={message.anchorRef}
                  onOpen={onOpenRecord}
                  className="border-0 bg-transparent px-0 shadow-none hover:bg-transparent"
                  variant={d4 ? "d4" : undefined}
                />
              </div>
            ) : null}
            {d4 ? null : <span className="absolute bottom-[6px] right-[10px]">{meta}</span>}
          </div>
        ))}
      {images.length > 0 ? (
        <TeamChatImageViewer
          variant={d4 ? "d4" : undefined}
          open={viewerOpen}
          onOpenChange={setViewerOpen}
          images={images.map((a) => ({ url: a.url, name: a.name }))}
          index={viewerIndex}
          onIndexChange={setViewerIndex}
          authorName={authorName}
          author={author}
          whenLabel={formatViewerWhen(message.createdAt)}
          pinned={pinned}
          onTogglePin={() => onTogglePin(message.id)}
          onToggleReaction={(emoji) => onToggleReaction(message.id, emoji)}
          onForward={onForward ? () => onForward(message) : undefined}
          onDelete={onDelete ? () => onDelete(message) : undefined}
        />
      ) : null}
    </div>
  );
}

function ServiceFeedbackBubble({
  message,
  author,
  authorName,
  first,
  pinned,
  bodyText,
  hasText,
  time,
  onOpenRecord,
  d4 = false,
  mine = false,
  mentionNames,
}: {
  message: TeamChatMessage;
  author: ReturnType<typeof toPerson> | null;
  authorName: string;
  first: boolean;
  pinned: boolean;
  bodyText: string;
  hasText: boolean;
  time: string;
  onOpenRecord?: (card: OpenCrmCard) => void;
  /** Nova interface: bolha `.bub` com o cartão de atendimento em peças D4 (selo D4Badge, botão d4-btn). */
  d4?: boolean;
  mine?: boolean;
  mentionNames?: string[];
}) {
  const openCard = useMemo<OpenCrmCard | null>(() => {
    if (message.card && !message.card.restricted) return message.card as OpenCrmCard;
    return null;
  }, [message.card]);
  const status = openCard?.status || "";
  const isOpen = /aberto|open/i.test(status);
  const initials = nameInitials(authorName);

  const feedback = message.feedbackType
    ? {
        positive: {
          label: "Positivo",
          badge: "bg-green-100 text-green-900",
          border: "border-green-200/60",
          cardBg: "bg-green-100/10",
        },
        negative: {
          label: "Negativo",
          badge: "bg-red-100 text-red-900",
          border: "border-red-200/60",
          cardBg: "bg-red-100/10",
        },
        warning: {
          label: "Aviso",
          badge: "bg-amber-100 text-amber-900",
          border: "border-amber-200/60",
          cardBg: "bg-amber-100/10",
        },
      }[message.feedbackType]
    : null;

  if (d4) {
    const tone: D4Tone = message.feedbackType
      ? ({ positive: "success", negative: "danger", warning: "warning" } as const)[message.feedbackType]
      : isOpen
        ? "success"
        : "neutral";
    const label = feedback?.label ?? status;
    return (
      <div className="d4-bub d4-cm-bub d4-cm-fb" data-dir={mine ? "out" : "in"}>
        {hasText ? <p className="d4-cm-txt">{bodyText ? formatChatText(bodyText, mine, true, mentionNames) : null}</p> : null}
        <div className="d4-cm-fb-card" data-tone={tone}>
          <div className="d4-cm-fb-h">
            <span className="d4-tile" aria-hidden="true">
              <IconTicket />
            </span>
            <span className="d4-cm-fb-n">Atendimento {openCard?.number != null ? `#${openCard.number}` : ""}</span>
            {label ? <D4Badge tone={tone}>{label}</D4Badge> : null}
          </div>
          {openCard?.title ? <strong className="d4-cm-fb-t">{openCard.title}</strong> : null}
          {openCard?.ownerName ? <span className="d4-cm-fb-o">Responsável: {openCard.ownerName}</span> : null}
          {openCard && onOpenRecord ? (
            <button type="button" className="d4-btn d4-cm-fb-go" onClick={() => onOpenRecord(openCard)}>
              Abrir atendimento
              <IconChevronRight aria-hidden />
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative w-fit max-w-full rounded-[14px] rounded-bl-md bg-primary px-[18px] pb-3 pt-3.5 text-white shadow-sm",
        first ? "mt-2.5" : "mt-[3px]",
        pinned && "ring-1 ring-[var(--orbita-selected)]/35",
      )}
    >
      {pinned && (
        <span className="absolute -top-1.5 -right-1.5 grid h-4 w-4 place-items-center rounded-full bg-[var(--orbita-selected)] text-white">
          <Pin className="h-2.5 w-2.5" />
        </span>
      )}
      <div className="mb-2.5 flex items-center gap-2">
        {author?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={author.avatarUrl}
            alt={authorName}
            className="size-[22px] rounded-full object-cover"
          />
        ) : (
          <div className="grid size-[22px] place-items-center rounded-full bg-white text-[10px] font-bold text-primary">
            {initials}
          </div>
        )}
        <span className="text-[13px] font-semibold text-white">{authorName}</span>
        <span className="text-[13px] text-white/70">Atendimento</span>
      </div>
      {hasText && (
        <p className="mb-2 select-text whitespace-pre-wrap break-words text-[15px] leading-relaxed text-white">
          {bodyText ? formatChatText(bodyText, true) : null}
        </p>
      )}
      <div
        className={cn(
          "flex flex-col gap-2.5 rounded-[10px] border p-3.5",
          "border-white/30 bg-white/15",
          feedback?.border,
          feedback?.cardBg,
        )}
      >
        <div className="flex items-center gap-2">
          <Ticket className="size-4 shrink-0 text-white" />
          <span className="flex-1 text-[12px] font-medium text-white">
            Atendimento {openCard?.number != null ? `#${openCard.number}` : ""}
          </span>
          {feedback ? (
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", feedback.badge)}>
              {feedback.label}
            </span>
          ) : status ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                isOpen ? "bg-green-100 text-green-900" : "bg-white/20 text-white",
              )}
            >
              {status}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <div className="text-[15px] font-semibold leading-tight text-white">{openCard?.title}</div>
          {openCard?.ownerName ? (
            <div className="text-[12px] text-white/80">Responsável: {openCard.ownerName}</div>
          ) : null}
        </div>
        {openCard && onOpenRecord ? (
          <button
            type="button"
            onClick={() => onOpenRecord(openCard)}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-white px-4 text-[13px] font-semibold text-primary transition-colors hover:bg-white/90"
          >
            Abrir atendimento
            <ChevronRight className="size-4" />
          </button>
        ) : null}
      </div>
      <span className="mt-1 block text-right text-[11px] text-white/70">{time}</span>
    </div>
  );
}

function formatBytes(size: number) {
  if (!size) return "";
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

function MediaChip({
  att,
  onOpenImage,
  d4 = false,
}: {
  att: TeamChatAttachment;
  onOpenImage?: () => void;
  d4?: boolean;
}) {
  const copy = () =>
    void copyAttachment(att).catch(() =>
      toast.error("Não foi possível copiar. Tente de novo ou baixe o arquivo."),
    );

  if (d4) {
    if (att.kind === "image") {
      return (
        <button
          type="button"
          className="d4-bub-img"
          onClick={() => onOpenImage?.()}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
              e.preventDefault();
              copy();
            }
          }}
          aria-label={`Ampliar ${att.name || "imagem"}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={att.url} alt="" />
        </button>
      );
    }
    if (att.kind === "video") {
      return <video src={att.url} controls className="d4-cm-video" aria-label={att.name || "Vídeo"} />;
    }
    if (att.kind === "audio") {
      return <audio src={att.url} controls className="d4-cm-audio" aria-label={att.name || "Áudio"} />;
    }
    const size = formatBytes(att.size);
    return (
      <div className="d4-bub-file d4-cm-file">
        <span className="d4-bub-tile" aria-hidden="true">
          <IconFile />
        </span>
        <span className="d4-bub-file-tx">
          <strong>{att.name || "Arquivo"}</strong>
          {size ? <span>{size}</span> : null}
        </span>
        <button type="button" className="d4-btn" data-variant="icon" onClick={copy} aria-label={`Copiar ${att.name || "arquivo"}`} title="Copiar">
          <IconCopy aria-hidden />
        </button>
        <a className="d4-btn" data-variant="icon" href={att.url} download={att.name} aria-label={`Baixar ${att.name || "arquivo"}`} title="Baixar">
          <IconDownload aria-hidden />
        </a>
      </div>
    );
  }

  if (att.kind === "image") {
    return (
      <div
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
            e.preventDefault();
            copy();
          }
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenImage?.();
          }
        }}
        className="group/media relative w-fit overflow-hidden rounded-[var(--orbita-radius-inner)] outline-none"
      >
        <button
          type="button"
          onClick={() => onOpenImage?.()}
          aria-label={`Ampliar ${att.name || "imagem"}`}
          className="block cursor-zoom-in"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={att.url}
            alt={att.name}
            className="max-h-80 max-w-[min(22rem,70vw)] object-cover transition-opacity hover:opacity-95"
          />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            copy();
          }}
          aria-label="Copiar imagem"
          className="pointer-events-none absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/50 text-white opacity-0 group-hover/media:pointer-events-auto group-hover/media:opacity-100"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  if (att.kind === "video") {
    return <video src={att.url} controls className="max-h-80 max-w-[min(22rem,70vw)] rounded-[var(--orbita-radius-inner)] bg-black" />;
  }

  if (att.kind === "audio") {
    return (
      <div className="min-w-[240px] px-0.5 py-0.5">
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <audio src={att.url} controls className="w-full max-w-full" />
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
          e.preventDefault();
          copy();
        }
      }}
      className="flex w-fit items-center gap-2 px-2.5 py-2 outline-none"
    >
      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="max-w-[200px] truncate text-[14px]">{att.name}</span>
      <button
        type="button"
        onClick={copy}
        aria-label="Copiar arquivo"
        className="grid h-7 w-7 place-items-center rounded-full hover:bg-white/20"
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
      <a
        href={att.url}
        download={att.name}
        aria-label="Baixar"
        className="grid h-7 w-7 place-items-center rounded-full hover:bg-white/20"
      >
        <Download className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}
