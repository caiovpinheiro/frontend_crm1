import { memo, useState, useRef, useEffect, useCallback, type TouchEvent } from "react"
import { IconAlertCircle, IconBan, IconPinFilled, IconRefresh } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { NoteRow } from "@/components/crm/chat-timeline"
import { MetaSendErrorBalloon } from "@/components/crm/meta-send-error-balloon"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { MessageBubbleProps } from "./message-bubble/types"
import {
  AUTOMATION_BG,
  AUTOMATION_TEXT,
  MENU_LONG_PRESS_MS,
} from "./message-bubble/constants"
import { BubbleBadges } from "./message-bubble/bubble-badges"
import { BubbleMeta } from "./message-bubble/bubble-meta"
import { MessageButtons, QuotedPreview, ReactionBadge } from "./message-bubble/bubble-parts"
import { useDeliveryStale } from "./message-bubble/delivery-stale"
import { MessageContent, MetaReserve } from "./message-bubble/message-content"
import { MessageActionsMenu } from "./message-bubble/message-actions-menu"
import { SenderAvatar } from "./message-bubble/sender-avatar"
import {
  detectMediaKind,
  isPlaceholderContent,
} from "./message-bubble/media-helpers"
import { AdReferralCard } from "./message-bubble/ad-referral-card"
import { isAdReferral } from "@/lib/ad-referral"
import {
  CatalogOrderBubble,
  FormBubble,
  VoiceCallEventRow,
  isVoiceCallEvent,
} from "./message-bubble/variants"

export { audioMp3Url, nextAudioSourceAfterError } from "./message-bubble/audio-player"
export { STALE_DELIVERY_MS, isDeliveryStale } from "./message-bubble/delivery-stale"
export { templateBadgeInfo } from "./message-bubble/template-badge"

export type { FormField, Message, MessageBubbleProps } from "./message-bubble/types"

/**
 * `memo`: o chat re-renderiza a cada tecla do composer / patch SSE. Com
 * `message` estável (adapter) e handlers estáveis (`useCallback` no
 * `ChatArea`/página), cada bolha só renderiza quando a própria mensagem
 * muda. Só o `memo` na exportação — sem refatorar o corpo.
 */
export const MessageBubble = memo(function MessageBubble({
  message,
  senderPhotoByName,
  className,
  isPinned,
  onPinNote,
  onAddToLog,
  onEditNote,
  onDeleteNote,
  onReplyMessage,
  onForwardMessage,
  onReactMessage,
  onPinMessage,
  onFavoriteMessage,
  onJumpToQuotedMessage,
  onResendMessage,
  d4ShowSender = false,
  d4Head,
  d4LastOut = false,
}: MessageBubbleProps) {
  const d4 = useUiD4Active()
  const isOutgoing = message.type === "outgoing"
  const deliveryStale = useDeliveryStale(
    isOutgoing ? message.status : undefined,
    message.createdAt,
  )
  const isBot = message.isBot ?? false
  const isCampaign = message.isCampaign === true
  const isNote = message.isNote === true
  const hasForm = !!(message.formFields && message.formFields.length > 0)
  const hasButtons = !!(message.buttons && message.buttons.length > 0)
  const senderName = message.senderName
  // Imagem/vídeo sem legenda: o horário flutua sobre a mídia — precisa
  // contraste próprio (texto muted some em fundo escuro da foto).
  const mediaKind = detectMediaKind(message.messageType, message.mediaUrl)
  const timeOverMedia =
    !hasButtons &&
    !!message.mediaUrl &&
    (mediaKind === "image" || mediaKind === "video") &&
    isPlaceholderContent(message.content ?? "")
  // D4 (protótipo `.bub-foot`): sem texto onde encaixar o horário, ele vai
  // numa linha própria — por cima, cobria o baixar e o "Ver" do cartão.
  const hasSharedContacts =
    /^contacts?$/i.test(message.messageType ?? "") && !!message.sharedContacts?.length
  const metaBelow =
    d4 &&
    !hasButtons &&
    (hasSharedContacts ||
      mediaKind === "audio" ||
      mediaKind === "document" ||
      (!!mediaKind && (!message.mediaUrl || timeOverMedia)))

  // Menu WhatsApp-like em qualquer bolha não-nota — recebidas e enviadas
  // (citar/reagir/fixar/favoritar/encaminhar na própria mensagem, como o
  // ChatWindow). Notas têm as ações da NoteRow; forms e ligações não.
  const hasActionsMenu =
    !isNote &&
    !hasForm &&
    message.messageType !== "sip_call" &&
    message.messageType !== "whatsapp_call" &&
    message.messageType !== "whatsapp_call_recording"
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false)
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** O toque em curso foi o que abriu o menu (toque longo). */
  const longPressOpened = useRef(false)
  const clearLongPress = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }, [])
  useEffect(() => () => clearLongPress(), [clearLongPress])
  const startLongPress = useCallback(() => {
    if (!hasActionsMenu) return
    clearLongPress()
    longPressTimer.current = setTimeout(() => {
      longPressOpened.current = true
      setActionsMenuOpen(true)
    }, MENU_LONG_PRESS_MS)
  }, [hasActionsMenu, clearLongPress])

  if (hasForm) {
    return <FormBubble message={message} className={className} />
  }

  // Ligação SIP ou WhatsApp Calling: EventRow na conversa.
  // Gravação WhatsApp COM mediaUrl cai no fluxo de áudio (detectMediaKind).
  if (isVoiceCallEvent(message)) {
    return <VoiceCallEventRow message={message} className={className} />
  }

  // Nota interna humana — card com cadeado + rótulo "NOTA".
  // Eventos automáticos NÃO passam por aqui (`kind === "event"`).
  if (isNote) {
    return (
      <NoteRow
        className={className}
        content={<MessageContent message={message} isOutgoing={false} />}
        senderName={senderName}
        time={message.time}
        isPinned={isPinned}
        noteId={message.id}
        logContent={message.content}
        onPinNote={onPinNote}
        onAddToLog={onAddToLog}
        onEditNote={onEditNote}
        onDeleteNote={onDeleteNote}
      />
    )
  }

  if (
    String(message.messageType ?? "").toLowerCase() === "order" &&
    message.catalogOrder &&
    message.catalogOrder.items.length > 0
  ) {
    return (
      <CatalogOrderBubble
        order={message.catalogOrder}
        time={message.time}
        className={className}
      />
    )
  }

  // D4 (protótipo `.bub-del`): mensagem apagada pelo contato. O backend
  // ainda não grava esse tipo — o ramo fica pronto para `messageType: "deleted"`.
  const isDeleted = d4 && String(message.messageType ?? "").toLowerCase() === "deleted"
  // D4: com botões, o horário continua no canto da última linha do texto
  // (protótipo: `.bub-txt` com a meta, depois `.bub-btns`).
  const d4BodyWithButtons = d4 && hasButtons && !timeOverMedia && !metaBelow
  const metaReserve =
    (!hasButtons || d4BodyWithButtons) && !timeOverMedia && !metaBelow ? (
      <MetaReserve
        time={message.time}
        isOutgoing={isOutgoing}
        status={isOutgoing && !(d4 && message.status === "failed") ? message.status : undefined}
        isFavorited={message.isFavorited}
        label={
          d4 && d4LastOut && isOutgoing && message.status
            ? ({ read: "Lida", delivered: "Entregue", sent: "Enviada" } as Record<string, string>)[message.status]
            : undefined
        }
      />
    ) : null
  const hasReactions = !!(message.reactions && message.reactions.length > 0)
  const isCallRec =
    String(message.messageType ?? "").toLowerCase() === "whatsapp_call_recording" &&
    !!message.mediaUrl
  const actionsMenuHandlers = hasActionsMenu
    ? {
        onContextMenu: (e: { preventDefault: () => void }) => {
          e.preventDefault()
          setActionsMenuOpen(true)
        },
        onTouchStart: (e: TouchEvent<HTMLDivElement>) => {
          longPressOpened.current = false
          // O menu está num portal, mas os eventos dele sobem até aqui pelo React.
          if (e.currentTarget.contains(e.target as Node)) startLongPress()
        },
        onTouchEnd: (e: TouchEvent<HTMLDivElement>) => {
          // Só o toque longo que abriu o menu perde o click do browser; os
          // toques seguintes (itens do menu, reações) precisam dele.
          if (longPressOpened.current) e.preventDefault()
          longPressOpened.current = false
          clearLongPress()
        },
        onTouchMove: clearLongPress,
        onTouchCancel: clearLongPress,
      }
    : {}

  // D4 (protótipo `.bub`): origem da bolha enviada vira `data-src` e as
  // cores saem do CSS da D4 (sem estilo em linha).
  const d4Src = isCallRec
    ? "callrec"
    : isCampaign
      ? "camp"
      : isBot
        ? "bot"
        : isOutgoing
          ? "agent"
          : undefined
  const d4By =
    d4 && d4ShowSender && isOutgoing && !isBot && !isCampaign && senderName ? senderName : null

  return (
    <div
      className={cn(
        d4
          ? "d4-bub-row"
          : "flex w-fit max-w-[75%] flex-col gap-0.5 overflow-visible",
        !d4 && (isOutgoing ? "ml-auto items-end" : "items-start"),
        !d4 && hasReactions && "relative z-[2] mb-3",
        className,
      )}
      data-dir={d4 ? (isOutgoing ? "out" : "in") : undefined}
      data-react={d4 && hasReactions ? "" : undefined}
    >
      <div
        className={cn(
          "group relative flex max-w-full overflow-visible",
          isOutgoing ? "flex-row-reverse items-end gap-2.5" : "items-start",
        )}
        {...actionsMenuHandlers}
      >
        {/* Avatar: robô para bot, iniciais para agente — com tooltip do nome.
            Automação manual (colab): robô + chip de iniciais do agente que
            acionou, sobreposto no canto inferior direito. */}
        {isOutgoing && !d4 && (
          <SenderAvatar
            message={message}
            isBot={isBot}
            isCampaign={isCampaign}
            senderName={senderName}
            senderPhotoByName={senderPhotoByName}
          />
        )}
        <div
          data-dir={d4 ? (isOutgoing ? "out" : "in") : undefined}
          data-src={d4 ? d4Src : undefined}
          data-failed={d4 && isOutgoing && message.status === "failed" ? "" : undefined}
          data-media={
            d4 && mediaKind
              ? String(message.messageType ?? "").toLowerCase() === "sticker"
                ? "sticker"
                : mediaKind
              : undefined
          }
          className={d4 ? "d4-bub" : cn(
            "relative min-w-0 overflow-visible rounded-[var(--radius-lg)] px-3 py-2 text-sm leading-[1.45]",
            hasReactions && "z-[2]",
            isOutgoing ? "chat-bubble-sent" : "chat-bubble-received",
            isOutgoing
              ? isCampaign
                ? "rounded-br border shadow-[0_3px_12px_rgba(13,148,136,0.18)]"
                : isBot
                // Bolha de AUTOMAÇÃO: cinza escuro com texto claro.
                // Cores hardcoded (não usar --text-primary) porque em v2-dark
                // o token flipa e some contra o fundo fixo desta bolha.
                ? "rounded-br border border-white/10 shadow-[0_3px_12px_rgba(15,20,40,0.28)]"
                : isCallRec
                ? "rounded-br shadow-[0_3px_12px_rgba(20,60,40,0.28)]"
                : "rounded-br shadow-[0_4px_16px_rgba(91,111,245,0.30)]"
              : isCallRec
                ? "rounded-bl text-[#d8f3dc] shadow-[0_2px_10px_rgba(20,60,40,0.16)]"
                : "rounded-bl text-[var(--text-primary)] shadow-[0_2px_12px_rgba(100,130,180,0.10)]",
          )}
          style={
            d4
              ? undefined
              : isCallRec
              ? isOutgoing
                ? { background: "#1b4332", color: "#e8f5e9" }
                : { background: "#245c3d", color: "#e8f5e9" }
              : isOutgoing
              ? isCampaign
                ? {
                    background: "var(--chat-bubble-campaign-bg)",
                    color: "var(--chat-bubble-campaign-text)",
                    borderColor: "var(--chat-bubble-campaign-border)",
                  }
                : isBot
                ? {
                    // Lavanda com texto violeta-escuro fixo — invariante ao
                    // data-chat-theme e ao modo dark/light (ref. V0).
                    background: AUTOMATION_BG,
                    color: AUTOMATION_TEXT,
                  }
                : {
                    background: "var(--chat-bubble-sent-bg)",
                    color: "var(--chat-bubble-sent-text)",
                  }
              : { background: "var(--chat-bubble-received-bg)", color: "var(--chat-bubble-received-text)" }
          }
        >
          {/* Indicador de mensagem fixada — banner no topo da conversa
              (Conversation.pinnedMessageId). Canto oposto ao chevron do
              menu (que fica em -right-2 nas recebidas) pra não colidir. */}
          {message.isPinnedMessage && (
            <span
              className={d4 ? "d4-bub-pin" : "absolute -left-1.5 -top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-black/5 shadow-[0_2px_6px_rgba(15,20,40,0.18)]"}
              style={d4 ? undefined : { background: "#ffffff" }}
              title="Mensagem fixada"
            >
              <IconPinFilled size={10} className={d4 ? undefined : "text-[var(--brand-primary)]"} />
            </span>
          )}
          {d4By ? (
            <div className="d4-bub-by">
              <span className="d4-sr">Enviada por </span>
              <span>{d4By}</span>
            </div>
          ) : null}
          <BubbleBadges
            d4={d4}
            d4Head={d4Head ?? true}
            message={message}
            isOutgoing={isOutgoing}
            isBot={isBot}
            isCampaign={isCampaign}
            senderName={senderName}
          />
          {/* Citação: cliente respondeu uma mensagem específica.
              Barra vertical + trecho curto, estilo WhatsApp. */}
          {message.replyTo?.snippet && (
            <QuotedPreview
              snippet={message.replyTo.snippet}
              direction={message.replyTo.direction ?? "out"}
              senderName={message.replyTo.senderName ?? null}
              onLightBg={!isOutgoing}
              d4={d4}
              messageId={message.replyTo.messageId ?? null}
              onJump={onJumpToQuotedMessage}
            />
          )}
          {!isOutgoing && message.referral && isAdReferral(message.referral) ? (
            <AdReferralCard referral={message.referral} />
          ) : null}
          {d4BodyWithButtons ? (
            <>
              <div className="d4-bub-body">
                <MessageContent message={message} isOutgoing={isOutgoing} metaReserve={metaReserve} />
                <BubbleMeta
                  d4
                  d4LastOut={d4LastOut}
                  message={message}
                  isOutgoing={isOutgoing}
                  isBot={isBot}
                  isCampaign={isCampaign}
                  hasButtons={false}
                  timeOverMedia={false}
                  deliveryStale={deliveryStale}
                />
              </div>
              <MessageButtons d4 buttons={message.buttons ?? []} onLightBg={!isOutgoing} />
            </>
          ) : (
          <>
          {/* Conteúdo: mídia (áudio/imagem/vídeo/documento) ou texto */}
          {isDeleted ? (
            <span className="d4-bub-txt">
              <span className="d4-bub-del">
                <IconBan aria-hidden />
                Mensagem apagada
              </span>
              {metaReserve}
            </span>
          ) : (
            <MessageContent message={message} isOutgoing={isOutgoing} metaReserve={metaReserve} />
          )}
          {/* Botões de resposta rápida (interactive/template) — cards
              empilhados abaixo do corpo, estilo WhatsApp/V0. */}
          {message.buttons && message.buttons.length > 0 && (
            <MessageButtons d4={d4} buttons={message.buttons} onLightBg={!isOutgoing} />
          )}
          {/* Horário + ticks. Sem botões, overlay no spacer do texto
              (canto inferior direito — padrão WhatsApp Web).
              `bottom`/`right` batem com py-2 / px-3.
              COM botões, entra em fluxo abaixo deles. */}
          <BubbleMeta
            d4={d4}
            d4LastOut={d4LastOut}
            message={message}
            isOutgoing={isOutgoing}
            isBot={isBot}
            isCampaign={isCampaign}
            hasButtons={hasButtons}
            timeOverMedia={timeOverMedia && !metaBelow}
            below={metaBelow}
            deliveryStale={deliveryStale}
          />
          </>
          )}
          {/* Badge de reação: sobrepõe a borda inferior (não o horário, que
              fica à direita). z-index acima do card seguinte; o parent tem
              overflow visible + margem pra não clipar. */}
          {message.reactions && message.reactions.length > 0 && (
            <ReactionBadge
              d4={d4}
              reactions={message.reactions}
              anchor={isOutgoing ? "left" : "right"}
              onClick={
                hasActionsMenu ? () => setActionsMenuOpen(true) : undefined
              }
            />
          )}
        </div>
        {hasActionsMenu && (
          <MessageActionsMenu
            message={message}
            isOutgoing={isOutgoing}
            open={actionsMenuOpen}
            onOpenChange={setActionsMenuOpen}
            onReply={onReplyMessage}
            onForward={onForwardMessage}
            onReact={onReactMessage}
            onPin={onPinMessage}
            onFavorite={onFavoriteMessage}
          />
        )}
      </div>

      {/* Falha de envio: "Reenviar" cria uma NOVA mensagem com o mesmo
          conteúdo (texto ou reuse da mídia) — paridade com o ChatWindow. */}
      {d4 && isOutgoing && message.status === "failed" ? (
        <div className="d4-bub-fail" role="group" aria-label="Falha de envio">
          {/* Mesmo balão da interface atual: explica o erro em português, com código e "Copiar erro". */}
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="d4-bub-fail-why" tabIndex={0}>
                <IconAlertCircle aria-hidden />
                Não enviada
                {message.sendError ? <span className="d4-sr">: {message.sendError}</span> : null}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" align="end" className="d4-bub-fail-tip">
              <MetaSendErrorBalloon sendError={message.sendError} />
            </TooltipContent>
          </Tooltip>
          {onResendMessage ? (
            <button
              type="button"
              className="d4-bub-retry"
              onClick={(e) => {
                e.stopPropagation()
                onResendMessage(message)
              }}
            >
              <IconRefresh aria-hidden />
              Tentar de novo
            </button>
          ) : null}
        </div>
      ) : isOutgoing && message.status === "failed" && onResendMessage ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onResendMessage(message)
          }}
          aria-label="Reenviar mensagem"
          className="mt-0.5 inline-flex items-center gap-1 self-end rounded-full px-2 py-0.5 font-display text-[11px] font-semibold text-[var(--color-danger)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]"
        >
          <IconRefresh size={12} stroke={2.4} aria-hidden />
          Reenviar
        </button>
      ) : null}

      {/* Nome do remetente apenas no tooltip do avatar (acima) */}
    </div>
  )
})

export {
  formatChatDayLabel,
  DAY_PILL_CLASS,
  DaySeparator,
  ChannelSeparator,
  ChannelLabel,
  DAY_LABEL_ATTR,
  DAY_SEP_ATTR,
  StickyDayPill,
  useStickyDayLabel,
} from "./message-bubble/day-separators"
export {
  ConnectionDivider,
  MessageChannelSeal,
  TicketDivider,
  ConversationClosedMarker,
} from "./message-bubble/dividers"
