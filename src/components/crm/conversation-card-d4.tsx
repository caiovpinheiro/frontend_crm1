"use client"

import { memo } from "react"
import {
  IconAlarm,
  IconAlertCircle,
  IconBolt,
  IconCircleCheck,
  IconClock,
  IconFile,
  IconMapPin,
  IconMicrophone,
  IconPaperclip,
  IconPhone,
  IconPhoto,
  IconTemplate,
  IconUser,
  IconUsersGroup,
  IconVideo,
} from "@tabler/icons-react"

import { D4Avatar, D4Badge, D4UnreadCount } from "@/components/crm/d4"
import { summarizeSendError } from "@/lib/meta-error-catalog"
import { useJustArrived } from "@/lib/just-arrived"

import type { Conversation, LastMessageType } from "./conversation-card"

const TYPE_ICON: Partial<Record<LastMessageType, React.ComponentType<{ "aria-hidden"?: boolean }>>> = {
  image: IconPhoto,
  audio: IconMicrophone,
  video: IconVideo,
  document: IconFile,
  file: IconPaperclip,
  template: IconTemplate,
  location: IconMapPin,
  contact: IconUser,
}

const TYPE_LABEL: Partial<Record<LastMessageType, string>> = {
  image: "Imagem",
  audio: "Áudio",
  video: "Vídeo",
  document: "Documento",
  file: "Arquivo",
  template: "Template",
  note: "Nota interna",
  location: "Localização",
  contact: "Contato",
}

/**
 * Cartão da conversa na nova interface (D4) — protótipo `cvItem` (d4.html,
 * `.cvi`): avatar 44 com o canal no canto, nome e hora, última mensagem com o
 * contador de não lidas e uma linha de selos (falha de envio, encerrada,
 * sessão da Meta, departamento e responsável).
 *
 * O cartão inteiro abre a conversa por um botão que cobre o cartão; o
 * responsável (popover) fica por cima dele, sem botão dentro de botão.
 */
export const ConversationCardD4 = memo(function ConversationCardD4({
  conversation,
  active,
  onClick,
  assigneeSlot,
  selectionMode = false,
  selected = false,
  onToggleSelect,
}: {
  conversation: Conversation
  active?: boolean
  onClick?: () => void
  assigneeSlot?: React.ReactNode
  selectionMode?: boolean
  selected?: boolean
  onToggleSelect?: () => void
}) {
  const isActive = active ?? conversation.active
  const unread = conversation.resolved ? 0 : Number(conversation.unreadCount) || 0
  const justArrived = useJustArrived(conversation.id, conversation.contactId)
  const ours = conversation.previewIsOurs || conversation.answeredPreview != null
  const type = conversation.answeredPreview != null ? conversation.answeredType : conversation.lastMessageType
  const TypeIcon = type && type !== "text" ? TYPE_ICON[type] ?? null : null
  const typeLabel = type && type !== "text" ? TYPE_LABEL[type] ?? null : null
  const failed =
    conversation.lastMessageDirection === "out" &&
    conversation.lastMessageStatus === "failed"
  const last = typeLabel ?? (conversation.answeredPreview || conversation.preview)
  const name = conversation.name

  return (
    <article
      className="d4-cvi"
      data-current={isActive ? "" : undefined}
      data-unread={unread > 0 ? "" : undefined}
      data-selecting={selectionMode ? "" : undefined}
      data-selected={selectionMode && selected ? "" : undefined}
      data-inactive={conversation.inactive ? "" : undefined}
      data-just-arrived={justArrived ? "" : undefined}
    >
      {selectionMode ? (
        <label className="d4-cvi-open d4-cvi-check">
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect?.()}
            aria-label={`Selecionar conversa de ${name}`}
          />
        </label>
      ) : (
        <button
          type="button"
          className="d4-cvi-open"
          aria-current={isActive ? "true" : undefined}
          onClick={onClick}
        >
          <span className="d4-sr">
            Abrir conversa com {name}
            {unread > 0 ? `, ${unread} ${unread === 1 ? "não lida" : "não lidas"}` : ""}
          </span>
        </button>
      )}
      <span className="d4-cvi-av">
        <D4Avatar
          size="md"
          name={name}
          seed={conversation.contactId ?? name}
          imageUrl={conversation.imageUrl}
          channel={conversation.channel ?? null}
          srLabel={false}
        />
      </span>
      <span className="d4-cvi-main">
        <span className="d4-cvi-top">
          <span className="d4-cvi-name" title={name}>
            {name}
          </span>
          <span className="d4-meta d4-cvi-time">{conversation.time}</span>
        </span>
        <span className="d4-cvi-mid">
          <span
            className="d4-cvi-last"
            data-ours={ours ? "" : undefined}
          >
            {TypeIcon ? <TypeIcon aria-hidden /> : null}
            <span>{last || "Sem mensagens"}</span>
          </span>
          <D4UnreadCount count={unread} />
        </span>
        <span className="d4-cvi-bot">
          {failed ? (
            <span title={summarizeSendError(conversation.lastMessageSendError) || "Falha no envio"}>
              <D4Badge tone="danger" icon={<IconAlertCircle aria-hidden />}>
                Falha de envio
              </D4Badge>
            </span>
          ) : null}
          {!conversation.resolved && conversation.automationRunning ? (
            <D4Badge tone="ai" icon={<IconBolt aria-hidden />}>
              Automação
            </D4Badge>
          ) : null}
          {!conversation.resolved && !failed && conversation.callAuthorized ? (
            <D4Badge tone="success" icon={<IconPhone aria-hidden />}>
              Ligação autorizada
            </D4Badge>
          ) : null}
          {conversation.resolved ? (
            <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
              Encerrada
            </D4Badge>
          ) : conversation.sessionExpiresIn ? (
            <span
              title={
                conversation.sessionExpired
                  ? "Sessão de 24h da Meta expirada"
                  : "Tempo até expirar a sessão de 24h da Meta"
              }
            >
              <D4Badge
                tone={conversation.sessionExpired ? "danger" : "neutral"}
                icon={
                  conversation.sessionExpired ? <IconAlarm aria-hidden /> : <IconClock aria-hidden />
                }
              >
                <span className="d4-sr">Sessão da Meta: </span>
                {conversation.sessionExpiresIn}
              </D4Badge>
            </span>
          ) : null}
          {conversation.department ? (
            <D4Badge icon={<IconUsersGroup aria-hidden />}>
              <span className="d4-sr">Departamento: </span>
              {conversation.department}
            </D4Badge>
          ) : null}
          {assigneeSlot ? <span className="d4-cvi-slot">{assigneeSlot}</span> : null}
        </span>
      </span>
    </article>
  )
})
