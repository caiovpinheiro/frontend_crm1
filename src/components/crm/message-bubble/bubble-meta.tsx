import { IconCheck, IconChecks, IconClockExclamation, IconStarFilled } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { MetaSendErrorBalloon } from "@/components/crm/meta-send-error-balloon"
import { StatusTicks } from "@/components/crm/status-ticks"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { Message } from "./types"

/** Status por extenso do protótipo (`STATUS`: Lida / Entregue / Enviada). */
const D4_STATUS_LABEL: Partial<Record<NonNullable<Message["status"]>, string>> = {
  read: "Lida",
  delivered: "Entregue",
  sent: "Enviada",
}

/** Horário + ticks de status (ou aviso de falha / entrega não confirmada) da bolha. */
export function BubbleMeta({
  message,
  isOutgoing,
  isBot,
  isCampaign,
  hasButtons,
  timeOverMedia,
  below = false,
  deliveryStale,
  d4 = false,
  d4LastOut = false,
}: {
  /** D4: última enviada — o status aparece por extenso ("Lida"); nas outras, só para leitor de tela. */
  d4LastOut?: boolean
  /** Nova interface (D4): cor e posição vêm do CSS da D4 (sem estilo em linha). */
  d4?: boolean
  message: Message
  isOutgoing: boolean
  isBot: boolean
  isCampaign: boolean
  hasButtons: boolean
  timeOverMedia: boolean
  /** D4: linha própria abaixo da mídia (`.bub-foot` do protótipo). */
  below?: boolean
  deliveryStale: boolean
}) {
  return (
    <span
      data-bub-meta=""
      className={cn(
        "pointer-events-none select-none items-center gap-0.5 whitespace-nowrap text-[10.5px] leading-none",
        hasButtons
          ? "mt-1.5 flex w-full justify-end"
          : below
          ? "mt-0.5 flex w-full justify-end"
          : "absolute bottom-2 right-3 inline-flex",
        timeOverMedia &&
          "rounded px-1 py-0.5 text-white shadow-[0_1px_2px_rgba(0,0,0,0.55)] [text-shadow:0_1px_2px_rgba(0,0,0,0.75)] bg-black/35",
        !timeOverMedia && isOutgoing && isBot && !isCampaign && "text-white/70",
        !timeOverMedia && isOutgoing && isCampaign && "opacity-65",
        !timeOverMedia && !isOutgoing && "text-[var(--text-muted)]",
      )}
      style={
        !d4 && !timeOverMedia && isOutgoing && !isBot && !isCampaign
          ? { color: "var(--chat-bubble-sent-time)" }
          : undefined
      }
    >
      {message.isFavorited && (
        <IconStarFilled size={10} className="text-amber-400" aria-label="Favoritada" />
      )}
      {message.time}
      {d4 && isOutgoing && message.status === "failed" ? null : isOutgoing && message.status === "failed" ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="pointer-events-auto inline-flex cursor-help">
              <StatusTicks status="failed" onLightBg={false} />
            </span>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            align="end"
            className="border-0 bg-transparent p-0 shadow-none"
          >
            <MetaSendErrorBalloon sendError={message.sendError} />
          </TooltipContent>
        </Tooltip>
      ) : isOutgoing && deliveryStale ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className="pointer-events-auto inline-flex cursor-help text-amber-300"
              aria-label="Entrega não confirmada"
              data-delivery-stale
            >
              <IconClockExclamation size={13} stroke={2.4} />
            </span>
          </TooltipTrigger>
          <TooltipContent side="top" align="end" className="max-w-[240px] text-left leading-tight">
            Entrega não confirmada após 5 min — o número pode estar
            pausado, sinalizado ou com qualidade rebaixada na Meta.
          </TooltipContent>
        </Tooltip>
      ) : isOutgoing && message.status ? (
        <>
          {d4 && message.status !== "pending" ? (
            // Protótipo (`STATUS`): check / checks na cor do texto da bolha.
            message.status === "sent" ? (
              <IconCheck className="d4-bub-tick" aria-hidden />
            ) : (
              <IconChecks className="d4-bub-tick" aria-hidden />
            )
          ) : (
            <StatusTicks status={message.status} onLightBg={false} />
          )}
          {d4 && D4_STATUS_LABEL[message.status] ? (
            <span className={d4LastOut ? "d4-bub-st" : "d4-sr"}>{D4_STATUS_LABEL[message.status]}</span>
          ) : null}
        </>
      ) : null}
    </span>
  )
}
