"use client"

import { useRef, useState, useEffect, useLayoutEffect, useCallback, useMemo, type FormEvent, type KeyboardEvent, Fragment } from "react"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { D4Tip } from "@/components/crm/d4/d4-tip"
import { useTeamUsers } from "@/features/inbox-v2/hooks/use-permissions"
import { useResendMessage } from "@/features/inbox-v2/hooks/use-messages"
import { isBaileysChannelProvider } from "@/features/inbox-v2/adapters"
import { cn } from "@/lib/utils"
import { d4Scale } from "@/lib/ui-variant"
import { useCompactTabs } from "@/hooks/use-compact-tabs"
import { useMobileChatChrome } from "@/hooks/use-mobile-chat-chrome"
import { registerKeepsChatTourBridge } from "@/features/product-tour/keeps-tour-bridge"
import { TooltipGlass } from "@/components/crm/tooltip-glass"
import { isPreviewMode, PREVIEW_USER } from "@/lib/preview-mode"
import { AppLoading } from "@/components/crm/app-loading"
import { ConversationHistoryLoadRing, ConversationThreadSkeleton } from "@/components/crm/conversation-skeleton"
import { ChatAvatar } from "@/components/inbox/chat-avatar"
import { D4Avatar, D4State } from "@/components/crm/d4"
import { D4UnreadCount } from "@/components/crm/d4/d4-unread-count"
import { AVATAR_SIZE, avatarInitials } from "@/lib/avatar"
import { MessageBubble, ConnectionDivider, MessageChannelSeal, ConversationClosedMarker, TicketDivider, DaySeparator, formatChatDayLabel, StickyDayPill, useStickyDayLabel, type Message } from "./message-bubble"
import {
  EventRow,
  isConversationCloseEventText,
  isConversationOpenEventText,
  isHideableChatEvent,
  isRedundantOpenStatusEvent,
  useHideChatEvents,
} from "./chat-timeline"
import { SessionAlert } from "./session-alert"
import { ConsentEventRow, SystemEventRow } from "@/features/inbox-v2/extras/chat-event-rows"
import { AIDraftCard } from "@/features/inbox-v2/extras/ai-draft-card"
import { AISummaryCard } from "@/features/inbox-v2/extras/ai-summary-card"
import { ForwardDialog } from "@/features/inbox-v2/extras/forward-dialog"
import { ConversationSearchBar, isFindShortcut, useConversationSearch } from "./conversation-search"
import {
  formatConnectionLabel,
  type ConnectionRef,
} from "@/lib/connection-label"
import {
  IconPhone,
  IconVideo,
  IconDotsVertical,
  IconPaperclip,
  IconMoodSmile,
  IconSend,
  IconMessageCircle,
  IconChecklist,
  IconNote,
  IconClock,
  IconPinFilled,
  IconPinned,
  IconX,
  IconLock,
  IconChevronDown,
  IconBulb,
  IconSearch,
  IconArrowLeft,
} from "@tabler/icons-react"

export type ChatTabId = "conversa" | "notas" | "atividades" | "timeline" | "chamadas" | "keeps"

const CHAT_TABS: { id: ChatTabId; label: string; icon: React.ComponentType<{ size?: number; stroke?: number }> }[] = [
  { id: "conversa", label: "Conversa", icon: IconMessageCircle },
  { id: "atividades", label: "Tarefas", icon: IconChecklist },
  { id: "notas", label: "Notas", icon: IconNote },
  { id: "timeline", label: "Timeline", icon: IconClock },
  { id: "chamadas", label: "Chamadas", icon: IconPhone },
  { id: "keeps", label: "keeps", icon: IconBulb },
]

/**
 * Tipo legado mantido para retro-compatibilidade com `toChatContact`
 * em `features/inbox-v2/adapters.ts`. O novo header usa SOMENTE `name`
 * + `badge` + (opcional) `badgeLabel`; demais campos sao ignorados
 * visualmente mas continuam aceitos sem quebrar o consumidor.
 */
interface ChatContact {
  name: string
  badge?: "enterprise" | "lead" | "success"
  badgeLabel?: string
  initials?: string
  /** @deprecated — ChatAvatar usa sólido determinístico; mantido por compat. */
  avatarColor?: string
  status?: string
  phone?: string
  contactId?: string
  imageUrl?: string | null
  /** Canal — badge no canto inferior direito (padrão Inbox / ChatAvatar). */
  channel?: string | null
}

interface ChatAreaProps {
  contact: ChatContact
  messages: Message[]
  /** Mantido por compat — nao mais renderizado entre header e mensagens. */
  stages?: { label: string; status: "done" | "active" | "pending" }[]
  daySeparator?: string
  showSessionAlert?: boolean
  /**
   * Provider do canal da conversa (`MessagesResponse.channelProvider`).
   * Canal Baileys não tem janela de 24h: o `SessionAlert` e o bloqueio do
   * composer legado são ignorados mesmo com `showSessionAlert`.
   */
  channelProvider?: string | null
  className?: string

  /**
   * Conexão ATUAL da conversa (qual WhatsApp/conta). Exibida como chip no
   * header — indica por qual canal a pessoa está conversando agora.
   */
  connection?: ConnectionRef | null
  /**
   * Mapa id→conexão de todos os canais referenciados nas mensagens. Usado
   * para inserir o marcador de troca de conexão na timeline quando a mesma
   * conversa alterna entre contas distintas do canal.
   */
  connections?: Record<string, ConnectionRef>

  // ── Composer controlado (opcional) ──────────────────────────────
  inputValue?: string
  onInputChange?: (value: string) => void
  onSendMessage?: (value: string) => void
  sending?: boolean
  onAttachClick?: () => void
  onEmojiClick?: () => void
  onRecordClick?: () => void
  onPhoneClick?: () => void
  onVideoClick?: () => void
  onMoreClick?: () => void
  inputPlaceholder?: string
  inputDisabled?: boolean

  /**
   * Slot opcional que substitui INTEIRAMENTE o footer (input bar).
   * Quando provido, ignora todos os outros props do composer.
   */
  composerSlot?: React.ReactNode
  /** Slot opcional que substitui os botoes do canto direito do header. */
  headerActionsSlot?: React.ReactNode
  /**
   * Nova interface (D4): cabeçalho do protótipo (`ix-head`: avatar, nome,
   * linha de canal/Nº/departamento e ações) e as abas numa linha embaixo
   * (`ix-tabs`). Só a Inbox liga; sem isto o cabeçalho clássico fica igual.
   */
  d4?: { sub?: React.ReactNode; onBack?: () => void; inline?: boolean } | null
  /**
   * "Fulano está digitando…" ao lado do avatar no header (evento SSE
   * `typing`, ver `useConversationTyping`). `null`/vazio esconde.
   */
  typingHint?: string | null
  /**
   * Controle externo da busca na conversa (ex.: item "Buscar na conversa"
   * do kebab). O botão de lupa no header sempre existe; este ref só
   * permite abrir de fora.
   */
  searchControlRef?: React.MutableRefObject<{ open: () => void } | null>
  /** Handler do botao "Usar Template" do SessionAlert. */
  onUseTemplate?: () => void

  /**
   * Conteudo das abas opcionais do card. Quando ao menos um e' provido, o
   * card ganha uma barra de abas (Conversa / Atividades / Notas / Timeline).
   * "Conversa" mostra as mensagens + composer; as demais mostram o slot.
   * Sem nenhum slot, o card mantem o comportamento legado (sem abas).
   */
  notesSlot?: React.ReactNode
  /** Nova interface: quantas notas a aba "Notas" tem, se já carregadas (`useLoadedNotesCount`). */
  notesCount?: string | null
  /** Nova interface: não lidas na aba "Conversa" (Flow; a Inbox não passa). */
  unreadTabCount?: number | null
  activitiesSlot?: React.ReactNode
  timelineSlot?: React.ReactNode
  /** IB8: conteudo da aba "Chamadas" (logs de telefonia). Quando ausente,
   *  a aba "Chamadas" nao aparece. */
  callsSlot?: React.ReactNode
  keepsSlot?: React.ReactNode
  /** Contagens opcionais exibidas como badge em cada aba. */
  tabCounts?: Partial<Record<ChatTabId, number>>

  // ── Ações nas mensagens recebidas (menu WhatsApp-like) ───────────
  // Passa através para MessageBubble. Se nenhum handler for provido,
  // o menu ainda aparece com "Copiar" (que é interno).
  onReplyMessage?: (message: Message) => void
  /**
   * "Encaminhar" no menu da bolha. Sem handler, o ChatArea abre o
   * `ForwardDialog` interno (busca + vários destinos) quando conhece o
   * `conversationId`; passe o seu para trocar o fluxo.
   */
  onForwardMessage?: (message: Message) => void
  onReactMessage?: (message: Message, emoji: string | null) => void
  onPinMessage?: (message: Message) => void
  onFavoriteMessage?: (message: Message) => void
  /**
   * "Reenviar" em mensagem com falha. Sem handler, o ChatArea usa
   * `useResendMessage(conversationId)` (texto ou reuse da mídia); passe
   * o seu para trocar o comportamento (ex.: reenviar por outro canal).
   */
  onResendMessage?: (message: Message) => void

  // ── Ações de nota interna (NoteRow) ─────────────────────────────
  // Só chegam às bolhas com `isNote`; o host liga em
  // `usePinNote/useUpdateNote/useDeleteNote/useAddNoteToLog`.
  /** Fixar (`noteId`) ou desafixar (`null`) a nota interna da conversa. */
  onPinNote?: (noteId: string | null) => void
  /** Editar o texto de uma nota. Promise mantém o modo de edição até concluir. */
  onEditNote?: (noteId: string, content: string) => void | Promise<unknown>
  /** Excluir uma nota interna (confirmação fica a cargo do host). */
  onDeleteNote?: (noteId: string) => void
  /** Copiar o texto da nota para o log/timeline do negócio (precisa de deal). */
  onAddToLog?: (content: string) => void
  /**
   * Nota interna fixada (`MessagesResponse.pinnedNoteId` resolvida pelo
   * host). Banner "Nota fixada" acima da lista: clicar rola até a nota;
   * o X chama `onPinNote(null)`. A nota continua no lugar original.
   */
  pinnedNote?: { id: string; content: string; senderName?: string | null; time?: string | null } | null

  /**
   * Mensagens fixadas no topo da conversa (banner estilo WhatsApp). Podem
   * ser várias (máx. 3). O banner exibe uma por vez; clicar cicla para a
   * próxima e ROLA a lista até ela (com highlight). `onUnpinMessage(id)`
   * desafixa a mensagem exibida no momento.
   */
  pinnedMessages?: Array<{ id: string; content: string; senderName?: string | null }>
  onUnpinMessage?: (id: string) => void

  /**
   * ID amigavel sequencial da conversa (Contact/Deal-like #N por
   * organizacao). Quando presente, renderiza um chip mono minimalista
   * no header (ao lado do nome), sem alterar o layout — o operador
   * consegue referenciar o "ticket" em conversa/log sem sair do chat.
   * Numero e' opcional pra manter compat com callers antigos.
   */
  conversationNumber?: number | null
  /** Id da conversa — usado para não resetar o scroll em refetch de histórico. */
  conversationId?: string | null

  /**
   * Sinaliza que a conversa foi encerrada (`status = RESOLVED`). Quando
   * true, renderiza um `ConversationClosedMarker` no fim da lista de
   * mensagens — mesmo padrao visual do DaySeparator/ConnectionDivider,
   * bem discreto. `conversationClosedAt` complementa com data/hora.
   */
  conversationResolved?: boolean
  conversationClosedAt?: string | null

  /**
   * Slot flutuante (canto inferior direito, ao lado da composer) — usado
   * para o botão "Robôs ativos". Renderizado como overlay absoluto dentro
   * do `<main>` (que agora é `relative`); o próprio slot cuida da posição.
   */
  activeBotsSlot?: React.ReactNode
  /**
   * Slot do FAB de ligação (DealCallButton). O botão se posiciona no
   * viewport (portal + `fixed`); aqui só montamos o node.
   */
  floatingCallSlot?: React.ReactNode

  /** Scroll-up: pede a próxima fatia (ticket atual ou histórico). */
  onLoadOlder?: () => void
  hasOlder?: boolean
  /** Tickets anteriores (não dispara sozinho — botão no topo). */
  hasOlderTickets?: boolean
  isLoadingOlder?: boolean
  /** Primeira página ainda em voo — skeleton no painel, não coluna branca. */
  messagesLoading?: boolean
  /** GET da primeira página falhou e não há cache. */
  messagesError?: boolean
}

export function ChatArea({
  contact,
  messages: messagesProp,
  daySeparator,
  showSessionAlert = false,
  channelProvider,
  className,
  connection,
  connections,
  inputValue,
  onInputChange,
  onSendMessage,
  sending = false,
  onAttachClick,
  onEmojiClick,
  onRecordClick,
  onPhoneClick,
  onVideoClick,
  onMoreClick,
  inputPlaceholder,
  inputDisabled,
  composerSlot,
  headerActionsSlot,
  d4,
  typingHint,
  searchControlRef,
  conversationNumber,
  conversationId,
  onUseTemplate,
  notesSlot,
  notesCount,
  unreadTabCount,
  activitiesSlot,
  timelineSlot,
  callsSlot,
  keepsSlot,
  tabCounts,
  onReplyMessage,
  onForwardMessage,
  onReactMessage,
  onPinMessage,
  onFavoriteMessage,
  onResendMessage,
  onPinNote,
  onEditNote,
  onDeleteNote,
  onAddToLog,
  pinnedNote,
  pinnedMessages,
  onUnpinMessage,
  conversationResolved,
  conversationClosedAt,
  activeBotsSlot,
  floatingCallSlot,
  onLoadOlder,
  hasOlder = false,
  hasOlderTickets = false,
  isLoadingOlder = false,
  messagesLoading = false,
  messagesError = false,
}: ChatAreaProps) {
  const messages = useMemo(() => {
    const seen = new Set<string>()
    return messagesProp.filter((m) => {
      if (!m.id) return true
      if (seen.has(m.id)) return false
      seen.add(m.id)
      return true
    })
  }, [messagesProp])
  const formRef = useRef<HTMLFormElement>(null)
  const messagesRef = useRef<HTMLDivElement>(null)
  const stickyDayLabel = useStickyDayLabel(
    messagesRef,
    `${messages[0]?.id ?? ""}:${messages[messages.length - 1]?.id ?? ""}:${messages.length}`,
  )
  // Botão flutuante "descer" (estilo WhatsApp): aparece quando chega mensagem
  // do cliente enquanto o operador está lendo histórico mais acima. O badge
  // conta as novas mensagens não vistas; clicar rola suave até o fim.
  const [showScrollDown, setShowScrollDown] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  // Índice da fixada exibida no banner e id destacado após o scroll.
  const [activePinIndex, setActivePinIndex] = useState(0)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const pins = pinnedMessages ?? []

  // Mantém o índice válido quando a lista de fixadas muda (desafixar etc.).
  useEffect(() => {
    if (activePinIndex >= pins.length && pins.length > 0) {
      setActivePinIndex(0)
    }
  }, [pins.length, activePinIndex])
  const isControlled = onSendMessage !== undefined
  const { data: session } = useSession()

  // Abas opt-in: so aparecem quando ha conteudo para pelo menos uma aba
  // alem de "Conversa".
  const tabsEnabled = Boolean(
    notesSlot || activitiesSlot || timelineSlot || callsSlot || keepsSlot,
  )
  const [activeTab, setActiveTab] = useState<ChatTabId>("conversa")

  useEffect(() => {
    registerKeepsChatTourBridge((tab) => setActiveTab(tab))
    return () => registerKeepsChatTourBridge(null)
  }, [])

  // Busca na conversa — varre o DOM de `messagesRef` (ver conversation-search).
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const searchActive = searchOpen && activeTab === "conversa"
  const conversationSearch = useConversationSearch({
    containerRef: messagesRef,
    query: searchQuery,
    enabled: searchActive,
  })
  const searchInputRef = useRef<HTMLInputElement>(null)
  const openSearch = useCallback(() => {
    setActiveTab("conversa")
    setSearchOpen(true)
    // Já aberta: só refoca (ao montar, a própria barra foca o input).
    const input = searchInputRef.current
    if (input) {
      input.focus()
      input.select()
    }
  }, [])
  const closeSearch = useCallback(() => {
    setSearchOpen(false)
    setSearchQuery("")
  }, [])
  // Ctrl/Cmd+F abre a busca da conversa — só com o foco dentro do chat
  // (o evento sobe até o <main>, que é focável via tabIndex=-1). Fora do
  // chat o atalho nativo do navegador segue intacto.
  const handleChatKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (!isFindShortcut(e)) return
      e.preventDefault()
      e.stopPropagation()
      openSearch()
    },
    [openSearch],
  )
  useEffect(() => {
    if (!searchControlRef) return
    searchControlRef.current = { open: openSearch }
    return () => {
      searchControlRef.current = null
    }
  }, [searchControlRef, openSearch])
  // Trocar de conversa fecha a busca.
  useEffect(() => {
    setSearchOpen(false)
    setSearchQuery("")
  }, [conversationId])

  // Nome/iniciais do agente logado — só contexto de sessão (composer etc.).
  // Avatar da bolha NÃO usa isso: identifica o remetente da mensagem.
  const [agentInitials, setAgentInitials] = useState("·")
  const agentName = useMemo(
    () =>
      session?.user?.name?.trim() ||
      (isPreviewMode() ? PREVIEW_USER.name : ""),
    [session],
  )
  useEffect(() => {
    const name = agentName || "Agente"
    setAgentInitials(avatarInitials(name) || "?")
  }, [agentName])

  // Foto do agente que enviou: lookup por nome (GET /api/users). Sem foto
  // → iniciais daquele agente. Nunca a foto do usuário logado.
  const { data: teamUsers } = useTeamUsers()
  const senderPhotoByName = useMemo(() => {
    const map = new Map<string, string | null>()
    for (const u of teamUsers ?? []) {
      if (u.name) map.set(u.name.trim().toLowerCase(), u.avatarUrl ?? null)
    }
    return map
  }, [teamUsers])

  const NEAR_BOTTOM_PX = 160

  const isNearBottom = (el: HTMLElement) =>
    el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX

  // Rola suave (ou instantâneo) até a última mensagem e zera o estado do
  // botão "descer".
  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const container = messagesRef.current
    if (!container) return
    const pin = () => {
      container.scrollTop = container.scrollHeight
    }
    if (behavior === "auto") {
      requestAnimationFrame(() => requestAnimationFrame(pin))
    } else {
      container.scrollTo({ top: container.scrollHeight, behavior })
    }
    stickToBottomRef.current = true
    setShowScrollDown(false)
    setUnreadCount(0)
  }, [])

  const convKey = conversationId ?? (conversationNumber != null ? `n:${conversationNumber}` : "")
  const convKeyRef = useRef(convKey)
  const stickToBottomRef = useRef(true)
  const prevFirstIdRef = useRef<string | null>(null)
  const prevLastIdRef = useRef<string | null>(null)
  const prevScrollHeightRef = useRef(0)
  const onLoadOlderRef = useRef(onLoadOlder)
  onLoadOlderRef.current = onLoadOlder
  // Só true após wheel/touch UP do operador, depois do pin de abertura.
  // Open/prefetch nunca arma — ticket curto deixa scrollTop=0 e isso
  // virava loop de histórico.
  const [olderArmed, setOlderArmed] = useState(false)
  const pinSettledRef = useRef(false)
  const viewportPrefetchDoneRef = useRef<string | null>(null)
  // Ticket atual vazio + tickets anteriores: conversa para a qual a fatia
  // anterior já foi pedida sozinha (decide skeleton × convite no vazio).
  const [emptyHistoryTriedFor, setEmptyHistoryTriedFor] = useState<string | null>(null)
  // Citação/pin fora da fatia: pagina older (mesmo path do scroll-up)
  // até achar a âncora — sem mudar open/prefetch/gesto.
  const pendingJumpIdRef = useRef<string | null>(null)
  const jumpAttemptsRef = useRef(0)
  const MAX_JUMP_OLDER_PAGES = 40

  const highlightMessage = useCallback((messageId: string) => {
    setHighlightId(messageId)
    window.setTimeout(
      () => setHighlightId((cur) => (cur === messageId ? null : cur)),
      1600,
    )
  }, [])

  const findMessageEl = useCallback((messageId: string) => {
    const container = messagesRef.current
    if (!container) return null
    return container.querySelector<HTMLElement>(
      `[data-message-id="${CSS.escape(messageId)}"]`,
    )
  }, [])

  const scrollToMessage = useCallback(
    (messageId: string) => {
      const el = findMessageEl(messageId)
      if (el) {
        pendingJumpIdRef.current = null
        jumpAttemptsRef.current = 0
        el.scrollIntoView({ behavior: "smooth", block: "center" })
        highlightMessage(messageId)
        return
      }
      if (!onLoadOlderRef.current) return
      const canPage = hasOlder || hasOlderTickets
      if (!canPage) return
      pendingJumpIdRef.current = messageId
      jumpAttemptsRef.current = 0
      stickToBottomRef.current = false
      setOlderArmed(true)
      setShowScrollDown(true)
      if (!isLoadingOlder) onLoadOlderRef.current()
    },
    [findMessageEl, highlightMessage, hasOlder, hasOlderTickets, isLoadingOlder],
  )

  useEffect(() => {
    const id = pendingJumpIdRef.current
    if (!id) return
    const el = findMessageEl(id)
    if (el) {
      pendingJumpIdRef.current = null
      jumpAttemptsRef.current = 0
      requestAnimationFrame(() => {
        el.scrollIntoView({ behavior: "smooth", block: "center" })
        highlightMessage(id)
      })
      return
    }
    if (isLoadingOlder) return
    const canPage = hasOlder || hasOlderTickets
    if (!canPage || jumpAttemptsRef.current >= MAX_JUMP_OLDER_PAGES) {
      pendingJumpIdRef.current = null
      jumpAttemptsRef.current = 0
      return
    }
    jumpAttemptsRef.current += 1
    onLoadOlderRef.current?.()
  }, [
    messages,
    isLoadingOlder,
    hasOlder,
    hasOlderTickets,
    findMessageEl,
    highlightMessage,
  ])

  const handleBannerClick = useCallback(() => {
    if (pins.length === 0) return
    const current = pins[Math.min(activePinIndex, pins.length - 1)]
    if (current) scrollToMessage(current.id)
    if (pins.length > 1) {
      setActivePinIndex((i) => (i + 1) % pins.length)
    }
  }, [pins, activePinIndex, scrollToMessage])

  const pinToBottom = (container: HTMLElement) => {
    container.scrollTop = container.scrollHeight - container.clientHeight
  }

  const listFillsViewport = (container: HTMLElement) => {
    const list = container.querySelector("ul")
    const listH = list instanceof HTMLElement ? list.getBoundingClientRect().height : 0
    // O rect vem em px da janela; `clientHeight`, em px de layout.
    return listH / d4Scale() + 24 >= container.clientHeight
  }

  // Esconde o botão só quando o operador está no fim; mostra sempre que
  // sobe no histórico (não só quando chega inbound).
  useEffect(() => {
    const container = messagesRef.current
    if (!container) return
    const onScroll = () => {
      const near = isNearBottom(container)
      stickToBottomRef.current = near
      setShowScrollDown(!near)
      if (near) setUnreadCount(0)
    }
    container.addEventListener("scroll", onScroll, { passive: true })
    return () => container.removeEventListener("scroll", onScroll)
  }, [])

  // Preview de mídia pode crescer depois do pin (vídeo com metadata).
  // Re-pina só se o operador já estava no fim — thread curto (scrollTop=0) não muda.
  useEffect(() => {
    const container = messagesRef.current
    if (!container || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => {
      if (!stickToBottomRef.current) return
      pinToBottom(container)
    })
    const list = container.querySelector("ul")
    if (list) ro.observe(list)
    return () => ro.disconnect()
  }, [convKey, messages.length])

  // Troca de conversa: pin no fim. NUNCA arma older aqui — scrollTop fica 0
  // quando o ticket cabe na viewport, e isso virava loop de histórico.
  useLayoutEffect(() => {
    const switched = convKeyRef.current !== convKey
    convKeyRef.current = convKey
    if (switched) {
      setOlderArmed(false)
      pinSettledRef.current = false
      viewportPrefetchDoneRef.current = null
      stickToBottomRef.current = true
      pendingJumpIdRef.current = null
      jumpAttemptsRef.current = 0
      setShowScrollDown(false)
      setUnreadCount(0)
      prevFirstIdRef.current = null
      prevLastIdRef.current = null
    }
    if (!switched && prevLastIdRef.current != null) return
    stickToBottomRef.current = true
    setShowScrollDown(false)
    setUnreadCount(0)
    prevFirstIdRef.current = messages[0]?.id ?? null
    prevLastIdRef.current = messages[messages.length - 1]?.id ?? null
    const container = messagesRef.current
    if (!container) return
    pinToBottom(container)
    requestAnimationFrame(() => {
      pinToBottom(container)
      if (messagesLoading) return
      if (messages.length === 0) {
        // Ticket atual vazio (ex.: aberto e encerrado sem mensagens) com
        // tickets anteriores: sem lista não há viewport para medir nem
        // gesto de scroll possível — sem esta carga a tela parava em
        // "Nenhuma mensagem" com o histórico do contato inalcançável.
        if (!hasOlderTickets || viewportPrefetchDoneRef.current === convKey) return
        viewportPrefetchDoneRef.current = convKey
        setEmptyHistoryTriedFor(convKey)
        onLoadOlderRef.current?.()
        return
      }
      if (viewportPrefetchDoneRef.current === convKey) {
        pinSettledRef.current = true
        return
      }
      // 1ª página já preenche a tela → sem GET extra. Ticket curto +
      // tickets anteriores → uma fatia, depois pin. Sem loop de fill.
      if (!hasOlderTickets || listFillsViewport(container)) {
        viewportPrefetchDoneRef.current = convKey
        pinSettledRef.current = true
        return
      }
      viewportPrefetchDoneRef.current = convKey
      onLoadOlderRef.current?.()
    })
  }, [convKey, messages, messagesLoading, hasOlderTickets])

  // Append no fim: gruda se o operador já estava no rodapé (ou mandou
  // mensagem). Eventos de sistema (permissão de ligação, distribuição)
  // não puxam a tela se ele estiver lendo histórico.
  useEffect(() => {
    const container = messagesRef.current
    if (!container) return
    const firstId = messages[0]?.id ?? null
    const last = messages[messages.length - 1]
    const lastId = last?.id ?? null
    const prevFirst = prevFirstIdRef.current
    const prevLast = prevLastIdRef.current
    prevFirstIdRef.current = firstId
    prevLastIdRef.current = lastId

    if (!lastId || lastId === prevLast) return
    if (prevLast == null) return

    const near = stickToBottomRef.current || isNearBottom(container)
    const ownChat =
      last.type === "outgoing" && last.kind !== "event" && last.kind !== "note"
    if (ownChat || near) {
      requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight
      })
      setShowScrollDown(false)
      setUnreadCount(0)
    } else {
      setShowScrollDown(true)
      setUnreadCount((n) => n + 1)
    }
  }, [messages])

  // Prepend: prefetch (olderArmed ainda false) re-pina embaixo DEPOIS do
  // merge. Gesto do operador preserva o ponto de leitura.
  useLayoutEffect(() => {
    const container = messagesRef.current
    if (!container) return
    const firstId = messages[0]?.id ?? null
    const lastId = messages[messages.length - 1]?.id ?? null
    const prepended =
      prevFirstIdRef.current != null &&
      firstId !== prevFirstIdRef.current &&
      lastId === prevLastIdRef.current
    if (prepended) {
      if (!olderArmed) {
        pinToBottom(container)
        requestAnimationFrame(() => {
          pinToBottom(container)
          pinSettledRef.current = true
        })
      } else {
        container.scrollTop += container.scrollHeight - prevScrollHeightRef.current
      }
    }
    prevScrollHeightRef.current = container.scrollHeight
  }, [messages, olderArmed])

  const canLoadOlder = hasOlder || hasOlderTickets
  // Só sinal — não carrega. Some no gesto (olderArmed) ou quando a API
  // já não tem fatia acima.
  const showOlderHint =
    canLoadOlder &&
    !olderArmed &&
    !isLoadingOlder &&
    messages.length > 0 &&
    !messagesLoading &&
    !messagesError
  useEffect(() => {
    if (!canLoadOlder || isLoadingOlder) return
    const root = messagesRef.current
    if (!root) return

    // Um gesto = uma fatia. scrollTop≈0 no open/prefetch NÃO conta.
    const loadFromGesture = () => {
      if (!pinSettledRef.current) return
      setOlderArmed(true)
      stickToBottomRef.current = false
      onLoadOlderRef.current?.()
    }

    const onWheel = (e: WheelEvent) => {
      if (e.deltaY < 0 && root.scrollTop <= 0) loadFromGesture()
    }
    const onTouch = (() => {
      let startY = 0
      return {
        start: (e: TouchEvent) => {
          startY = e.touches[0]?.clientY ?? 0
        },
        move: (e: TouchEvent) => {
          const y = e.touches[0]?.clientY ?? 0
          if (y - startY > 24 && root.scrollTop <= 0) loadFromGesture()
        },
      }
    })()
    root.addEventListener("wheel", onWheel, { passive: true })
    root.addEventListener("touchstart", onTouch.start, { passive: true })
    root.addEventListener("touchmove", onTouch.move, { passive: true })

    return () => {
      root.removeEventListener("wheel", onWheel)
      root.removeEventListener("touchstart", onTouch.start)
      root.removeEventListener("touchmove", onTouch.move)
    }
  }, [canLoadOlder, isLoadingOlder])

  const { hideEvents } = useHideChatEvents()

  // Reenviar mensagem com falha: fallback interno quando o host não passa
  // `onResendMessage` — Inbox/Flow/Kanban ganham o botão só com o id.
  const resendMutation = useResendMessage(conversationId ?? null)
  const resendMutate = resendMutation.mutate
  const internalResend = useCallback(
    (m: Message) => {
      resendMutate(
        { content: m.content, mediaUrl: m.mediaUrl ?? null },
        {
          onSuccess: (data) => {
            if (data.metaError) toast.warning(`Reenviada, mas o WhatsApp respondeu: ${data.metaError}`)
            else toast.success("Mensagem reenviada")
          },
          onError: (e) => toast.error(e instanceof Error ? e.message : "Falha ao reenviar"),
        },
      )
    },
    [resendMutate],
  )
  const handleResendMessage =
    onResendMessage ?? (conversationId ? internalResend : undefined)

  // Encaminhar: diálogo interno (busca + seleção múltipla) quando o host
  // não passa `onForwardMessage`. O estado guarda a conversa de origem:
  // trocar de conversa "fecha" o diálogo sem efeito (derivação no render).
  const [forwarding, setForwarding] = useState<{
    conversationId: string
    message: Message
  } | null>(null)
  const forwardingMessage =
    forwarding && forwarding.conversationId === conversationId ? forwarding.message : null
  const openForward = useCallback(
    (m: Message) => {
      if (conversationId) setForwarding({ conversationId, message: m })
    },
    [conversationId],
  )
  const useInternalForward = !onForwardMessage && Boolean(conversationId)
  const handleForwardMessage =
    onForwardMessage ?? (useInternalForward ? openForward : undefined)

  // Baileys não tem janela de 24h — nem alerta, nem CTA de template.
  const sessionAlertVisible =
    showSessionAlert && !isBaileysChannelProvider(channelProvider)
  const effectiveDisabled = inputDisabled ?? sessionAlertVisible
  const value = inputValue ?? ""

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!onSendMessage) return
    const trimmed = value.trim()
    if (!trimmed || sending || effectiveDisabled) return
    onSendMessage(trimmed)
  }

  // Mobile: esconde bottom nav global; composer fica fixo na base do chat.
  useMobileChatChrome(true)

  // D4: a página (Inbox, Pipeline) já tem o único <main>; a conversa é uma
  // região rotulada dentro dele. A interface atual segue com <main>.
  const Root = d4 ? "section" : "main"

  return (
    <Root
      aria-label={`Conversa com ${contact.name}`}
      // Focável (sem entrar no tab order): clicar na lista dá foco ao chat
      // e o Ctrl/Cmd+F passa a ser capturado por `handleChatKeyDown`.
      tabIndex={-1}
      onKeyDown={handleChatKeyDown}
      className={cn(
        // h-full min-h-0: o pai (inbox mobile) limita a altura; sem isso a
        // lista de mensagens estoura o viewport e o composer some abaixo
        // do clip em conversas longas.
        d4
          ? "d4-ix-conv relative flex h-full min-h-0 flex-col outline-none"
          : "relative flex h-full min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] outline-none backdrop-blur-md shadow-[var(--glass-shadow)]",
        className,
      )}
    >
      {d4 ? (
        <>
          <header className="d4-ix-head">
            {d4.onBack ? (
              <button
                type="button"
                className="d4-btn d4-ix-back"
                data-variant="icon"
                aria-label="Voltar para a lista"
                onClick={d4.onBack}
              >
                <IconArrowLeft aria-hidden="true" />
              </button>
            ) : null}
            <D4Avatar
              name={contact.name}
              seed={contact.contactId ?? contact.name}
              imageUrl={contact.imageUrl ?? null}
              channel={contact.channel ?? connection?.type ?? null}
              size="md"
              srLabel={false}
            />
            <div className="d4-ix-who" data-inline={d4.inline || undefined}>
              <h2 title={contact.name || undefined}>{contact.name}</h2>
              {d4.sub ? <div>{d4.sub}</div> : null}
            </div>
            {typingHint ? (
              <span aria-live="polite" data-testid="chat-typing-hint" className="d4-ix-typing">
                {typingHint}
              </span>
            ) : null}
            <div className="d4-ix-acts">
              <D4Tip>
                <button
                  type="button"
                  className="d4-btn d4-ix-tool"
                  data-variant="icon"
                  aria-label="Buscar na conversa"
                  title="Buscar na conversa"
                  aria-pressed={searchActive}
                  onClick={searchActive ? closeSearch : openSearch}
                >
                  <IconSearch aria-hidden="true" />
                </button>
              </D4Tip>
              {headerActionsSlot}
            </div>
          </header>
          {tabsEnabled ? (
            <ChatTabsBar
              d4
              notesCount={notesCount}
              unreadTabCount={unreadTabCount}
              activeTab={activeTab}
              onChange={setActiveTab}
              hiddenTabs={{
                notas: !notesSlot,
                atividades: !activitiesSlot,
                timeline: !timelineSlot,
                chamadas: !callsSlot,
                keeps: !keepsSlot,
              }}
            />
          ) : null}
          {/* Protótipo: as abas ficam e a busca abre embaixo delas. */}
          {searchActive ? (
            <div className="d4-ix-find">
              <ConversationSearchBar
                variant="d4"
                query={searchQuery}
                onQueryChange={setSearchQuery}
                search={conversationSearch}
                onClose={closeSearch}
                inputRef={searchInputRef}
              />
            </div>
          ) : null}
        </>
      ) : (
      <header className="shrink-0 border-b border-[var(--glass-border-subtle)] bg-[var(--glass-bg-panel)]">
        <div className="flex items-center gap-3 px-4 py-2">
          <TooltipGlass label={contact.name} side="bottom">
            <ChatAvatar
              user={{
                id: contact.contactId ?? contact.name,
                name: contact.name,
                imageUrl: contact.imageUrl,
              }}
              phone={contact.phone}
              channel={contact.channel ?? connection?.type ?? null}
              size={AVATAR_SIZE.lg}
            />
          </TooltipGlass>

          {/* Outro agente digitando nesta conversa (SSE `typing`). Some
              sozinho em até 5s; `aria-live` avisa leitores de tela. */}
          {typingHint ? (
            <span
              aria-live="polite"
              data-testid="chat-typing-hint"
              className="max-w-[40%] shrink-0 truncate text-xs italic text-[var(--text-muted)]"
            >
              {typingHint}
            </span>
          ) : null}

          {/* Header enxuto: sem badge de tipo (CLIENTE/LEAD) nem chip
              "Encerrada" (status resolvido vira faixa verde abaixo). O nº da
              conversa (ticket) foi movido pro canto inferior esquerdo, junto
              ao composer — estilo Kommo. */}
          {searchActive ? (
            <ConversationSearchBar
              query={searchQuery}
              onQueryChange={setSearchQuery}
              search={conversationSearch}
              onClose={closeSearch}
              inputRef={searchInputRef}
            />
          ) : tabsEnabled ? (
            <div className="min-w-0 flex-1">
              <ChatTabsBar
                activeTab={activeTab}
                onChange={setActiveTab}
                hiddenTabs={{
                  notas: !notesSlot,
                  atividades: !activitiesSlot,
                  timeline: !timelineSlot,
                  chamadas: !callsSlot,
                  keeps: !keepsSlot,
                }}
              />
            </div>
          ) : null}

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {!searchActive && (
              <TooltipGlass label="Buscar na conversa" side="bottom">
                <button
                  type="button"
                  aria-label="Buscar na conversa"
                  onClick={openSearch}
                  className="flex size-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]"
                >
                  <IconSearch className="size-4" strokeWidth={1.7} />
                </button>
              </TooltipGlass>
            )}
            {headerActionsSlot ?? (
              <>
                {contact.phone && (
                  <IconBtn title={`Ligar para ${contact.phone}`} onClick={onPhoneClick}>
                    <IconPhone size={17} />
                  </IconBtn>
                )}
                <IconBtn title="Vídeo chamada" onClick={onVideoClick}>
                  <IconVideo size={17} />
                </IconBtn>
                <IconBtn title="Mais opções" onClick={onMoreClick}>
                  <IconDotsVertical size={17} />
                </IconBtn>
              </>
            )}
          </div>
        </div>
      </header>
      )}

      {/* Botão flutuante "Robôs ativos" — overlay no canto inf. direito,
          ao lado da composer. O slot cuida do próprio posicionamento. */}
      {activeBotsSlot}

      {/* SIP FAB — posiciona-se no viewport (DealCallButton `fab`). */}
      {floatingCallSlot}

      {/* Faixa sutil de conversa resolvida — substitui o chip "ENCERRADA"
          do header. Verde suave, discreta, colada abaixo do header. */}
      {conversationResolved && !d4 && (
        <div
          role="status"
          className="flex shrink-0 items-center justify-center gap-1.5 border-b border-emerald-500/15 bg-emerald-500/10 px-4 py-1 text-[11px] font-medium text-emerald-700 v2-dark:text-emerald-400"
        >
          <IconLock size={11} className="shrink-0" />
          Conversa resolvida
          {conversationClosedAt && (() => {
            const d = new Date(conversationClosedAt)
            if (Number.isNaN(d.getTime())) return null
            const dd = String(d.getDate()).padStart(2, "0")
            const mm = String(d.getMonth() + 1).padStart(2, "0")
            const hh = String(d.getHours()).padStart(2, "0")
            const mi = String(d.getMinutes()).padStart(2, "0")
            return <span className="text-emerald-700/70 v2-dark:text-emerald-400/70">· {dd}/{mm} às {hh}:{mi}</span>
          })()}
        </div>
      )}

      {tabsEnabled && activeTab !== "conversa" ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {activeTab === "notas"
            ? notesSlot
            : activeTab === "atividades"
              ? activitiesSlot
              : activeTab === "chamadas"
                ? callsSlot
                : activeTab === "keeps"
                  ? keepsSlot
                  : timelineSlot}
        </div>
      ) : (
        <>
      {/* PINNED MESSAGES BANNER — estilo WhatsApp: várias fixadas, clicar
          cicla e rola até a mensagem. Mostra 1 por vez + contador. */}
      {pins.length > 0 && (() => {
        const idx = Math.min(activePinIndex, pins.length - 1)
        const current = pins[idx]
        if (d4) {
          /* D4 (protótipo `.ix-pin`): a mesma faixa da nota fixada, em tom neutro —
             o texto leva até a mensagem (e passa para a próxima) e o X desafixa. */
          return (
            <section className="d4-ix-npin d4-ix-mpin" aria-label="Mensagem fixada">
              <IconPinned aria-hidden />
              <button
                type="button"
                className="d4-ix-npin-m d4-ix-mpin-go"
                onClick={handleBannerClick}
                aria-label="Ir para a mensagem fixada"
              >
                <span className="d4-ix-npin-h">
                  <strong>Mensagem fixada</strong>
                  {pins.length > 1 ? (
                    <span className="d4-ix-npin-meta tabular-nums">
                      {idx + 1}/{pins.length}
                    </span>
                  ) : null}
                </span>
                <span className="d4-ix-npin-t">
                  {current.senderName ? `${current.senderName}: ` : ""}
                  {current.content}
                </span>
              </button>
              {onUnpinMessage ? (
                <D4Tip>
                  <button
                    type="button"
                    className="d4-btn"
                    data-variant="icon"
                    aria-label="Desafixar mensagem"
                    title="Desafixar"
                    onClick={() => onUnpinMessage(current.id)}
                  >
                    <IconX aria-hidden />
                  </button>
                </D4Tip>
              ) : null}
            </section>
          )
        }
        return (
          <div className="mx-4 mt-3 flex shrink-0 items-center gap-2 rounded-lg border border-[var(--brand-primary)]/20 bg-[var(--brand-primary)]/[0.06] px-3 py-2">
            <IconPinFilled size={14} className="shrink-0 text-[var(--brand-primary)]" />
            <button
              type="button"
              onClick={handleBannerClick}
              className="min-w-0 flex-1 cursor-pointer text-left"
              aria-label="Ir para a mensagem fixada"
            >
              <p className="flex items-center gap-1.5 font-display text-[10px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                Mensagem fixada
                {pins.length > 1 && (
                  <span className="rounded-full bg-[var(--brand-primary)]/15 px-1.5 py-px text-[9px] tabular-nums">
                    {idx + 1}/{pins.length}
                  </span>
                )}
              </p>
              <p className="truncate text-[12.5px] text-[var(--text-secondary)]">
                {current.senderName ? `${current.senderName}: ` : ""}
                {current.content}
              </p>
            </button>
            {onUnpinMessage && (
              <button
                type="button"
                onClick={() => onUnpinMessage(current.id)}
                aria-label="Desafixar mensagem"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--brand-primary)]/10 hover:text-[var(--brand-primary)]"
              >
                <IconX size={14} />
              </button>
            )}
          </div>
        )
      })()}
      {/* NOTA FIXADA — banner permanente enquanto a nota estiver fixada
          (portado do deal-chat-binding). Clicar rola até a nota. */}
      {pinnedNote && d4 ? (
        /* D4 (protótipo `.ix-pin`): faixa da nota fixada acima do chat —
           "Ver na conversa" rola até a nota e o X desafixa. */
        <section className="d4-ix-npin" aria-label="Nota fixada">
          <IconPinned aria-hidden />
          <div className="d4-ix-npin-m">
            <p className="d4-ix-npin-h">
              <strong>Nota fixada</strong>
              {pinnedNote.senderName || pinnedNote.time ? (
                <span className="d4-ix-npin-meta">
                  {pinnedNote.senderName ?? ""}
                  {pinnedNote.senderName && pinnedNote.time ? " · " : ""}
                  {pinnedNote.time ? <span className="tabular-nums">{pinnedNote.time}</span> : null}
                </span>
              ) : null}
            </p>
            <p className="d4-ix-npin-t">{pinnedNote.content}</p>
          </div>
          <button type="button" className="d4-btn" data-variant="ghost" onClick={() => scrollToMessage(pinnedNote.id)}>
            Ver na conversa
          </button>
          {onPinNote ? (
            <D4Tip>
              <button
                type="button"
                className="d4-btn"
                data-variant="icon"
                aria-label="Desafixar nota"
                title="Desafixar"
                onClick={() => onPinNote(null)}
              >
                <IconX aria-hidden />
              </button>
            </D4Tip>
          ) : null}
        </section>
      ) : pinnedNote && (
        <div className="mx-4 mt-3 flex shrink-0 items-center gap-2 rounded-lg border border-[var(--brand-primary)]/25 bg-[var(--brand-primary)]/[0.08] px-3 py-2">
          <IconLock size={14} className="shrink-0 text-[var(--brand-primary)]" />
          <button
            type="button"
            onClick={() => scrollToMessage(pinnedNote.id)}
            className="min-w-0 flex-1 cursor-pointer text-left"
            aria-label="Ir para a nota fixada"
          >
            <p className="flex items-center gap-1.5 font-display text-[10px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
              <IconPinFilled size={10} aria-hidden />
              Nota fixada
            </p>
            <p className="truncate text-[12.5px] text-[var(--text-secondary)]">
              {pinnedNote.senderName ? `${pinnedNote.senderName}: ` : ""}
              {pinnedNote.content}
            </p>
          </button>
          {onPinNote && (
            <button
              type="button"
              onClick={() => onPinNote(null)}
              aria-label="Desafixar nota"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--brand-primary)]/10 hover:text-[var(--brand-primary)]"
            >
              <IconX size={14} />
            </button>
          )}
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col">
      {/* MESSAGES — única área rolável; min-h-0 permite encolher e manter
          o footer (composer) sempre visível na base. */}
      <div
        ref={messagesRef}
        {...(d4
          ? {
              role: "log",
              "aria-label": "Mensagens",
              tabIndex: 0,
              // D4: clicar na conversa dá foco à lista (rolagem pelo teclado); a tecla seguinte (um atalho,
              // o painel de emojis do sistema) acendia o anel em volta da área inteira. Foco que veio do
              // mouse não mostra o anel; chegando pelo Tab, o anel aparece.
              onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
                e.currentTarget.setAttribute("data-d4-ptr", "")
              },
              onBlur: (e: React.FocusEvent<HTMLDivElement>) => {
                // Saindo da lista (não para uma bolha dela): o próximo foco decide de novo.
                const to = e.relatedTarget as Node | null
                if (!to || !e.currentTarget.contains(to)) e.currentTarget.removeAttribute("data-d4-ptr")
              },
            }
          : {})}
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-y-contain [overflow-anchor:none]",
          d4 ? "d4-ix-thread" : "px-3 pt-3 pb-8 max-md:px-2",
        )}
      >
        {messages.length > 0 && !messagesLoading && !messagesError ? (
          <StickyDayPill date={stickyDayLabel} />
        ) : null}
        {messagesLoading ? (
          <ConversationThreadSkeleton />
        ) : messagesError ? (
          <AppLoading
            variant="inline"
            className="min-h-0 flex-1"
            error="Não foi possível carregar as mensagens."
          />
        ) : messages.length === 0 && hasOlderTickets ? (
          // Ticket vazio, mas o contato tem tickets anteriores: nunca o
          // estado vazio. Carregando (ou prestes a) → skeleton; se a carga
          // automática falhou, o convite deixa tentar de novo.
          isLoadingOlder || emptyHistoryTriedFor !== convKey ? (
            <ConversationThreadSkeleton />
          ) : d4 ? (
            <D4State
              icon={IconMessageCircle}
              title="Nenhuma mensagem neste atendimento."
              headingLevel={3}
              actions={
                <button type="button" className="d4-btn" onClick={() => onLoadOlderRef.current?.()}>
                  Carregar mensagens anteriores
                </button>
              }
            />
          ) : (
            <div className="m-auto flex flex-col items-center gap-2 text-center">
              <p className="text-[13px] text-muted-foreground">
                Nenhuma mensagem neste atendimento.
              </p>
              <button
                type="button"
                onClick={() => onLoadOlderRef.current?.()}
                className="cursor-pointer rounded-full border border-border px-3 py-1.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"
              >
                Carregar mensagens anteriores
              </button>
            </div>
          )
        ) : messages.length === 0 && d4 ? (
          <D4State icon={IconMessageCircle} title="Nenhuma mensagem nesta conversa." headingLevel={3} />
        ) : messages.length === 0 ? (
          <p className="m-auto text-center text-[13px] text-muted-foreground">
            Nenhuma mensagem nesta conversa.
          </p>
        ) : (
        <>
        {showOlderHint ? (
          <p
            className={d4 ? "d4-th-hint" : "pointer-events-none shrink-0 pb-1 pt-8 text-center text-[11px] font-medium text-muted-foreground"}
            role="status"
          >
            ↑ Role para ver mensagens anteriores
          </p>
        ) : null}
        {isLoadingOlder && messages.length > 0 ? (
          <ConversationHistoryLoadRing />
        ) : null}
        {/* Sem spacer flex-1: thread curto preenche de cima. Thread longo
            continua pinado no fim via pinToBottom. */}
        <ul className="flex list-none flex-col gap-0.5">
        {(() => {
          // Pills de dia inline no fluxo. O dia no topo vem do overlay
          // `StickyDayPill` — a pill in-flow do dia atual fica invisible
          // (mantém altura). `data-day-sep` alimenta o sticky.
          const distinctChannels = new Set(
            messages.map((m) => m.channelId).filter(Boolean) as string[],
          )
          // Histórico unificado (Webchat): `message.channel` por mensagem —
          // com 2+ canais, selo do canal no início de cada bloco (substitui
          // o divisor de conexão, que diria o mesmo).
          const distinctMsgChannels = new Set(
            messages.map((m) => m.channel).filter(Boolean) as string[],
          )
          const showChannelSeals = distinctMsgChannels.size >= 2
          const showConnSwitches = distinctChannels.size >= 2 && !showChannelSeals
          let lastSealChannel: string | null = null
          let lastChannelId: string | null = null
          let lastDayLabel: string | null = null
          let lastLane: "in" | "out" | "other" | null = null
          // D4: remetente da bolha enviada só na primeira de cada sequência.
          let lastSenderKey: string | null = null
          const sectionHasEvent = (
            from: number,
            pred: (content: string) => boolean,
          ) => {
            for (let i = from + 1; i < messages.length; i++) {
              const m = messages[i]
              if (m.messageType === "ticket-separator") break
              if (m.kind === "event" && pred(m.content ?? "")) return true
            }
            return false
          }
          // D4: status por extenso ("Lida") só na última enviada (protótipo `LASTOUT`).
          let d4LastOutId: string | null = null
          for (let i = messages.length - 1; i >= 0; i--) {
            const m = messages[i]
            if (m.type === "outgoing" && (m.kind ?? "message") === "message" && !m.isNote) {
              d4LastOutId = m.id
              break
            }
          }
          return messages.map((message, index) => {
            // Separador de ticket — item sintético injetado pelo backend
            // quando `?history=1`. Não é uma bolha; renderiza diretamente.
            if (message.messageType === "ticket-separator" && message.ticketInfo) {
              const info = message.ticketInfo
              const hideDivider = info.isCurrent
                ? sectionHasEvent(index, (c) =>
                    isConversationOpenEventText(c, info.number),
                  )
                : sectionHasEvent(index, isConversationCloseEventText)
              if (hideDivider) return null
              lastLane = null
              return (
                <li key={message.id || `sep-${index}`} className="list-none">
                  <TicketDivider
                    number={info.number}
                    closedAt={info.closedAt}
                    isCurrent={info.isCurrent}
                    openedAt={info.openedAt}
                    openedByName={info.openedByName}
                    openedByUserId={info.openedByUserId}
                    closedByName={info.closedByName}
                    closedByUserId={info.closedByUserId}
                  />
                </li>
              )
            }
            if (message.type !== "incoming" && message.type !== "outgoing") {
              return null
            }
            if (message.kind === "event" && isRedundantOpenStatusEvent(message.content)) {
              return null
            }
            if (hideEvents && isHideableChatEvent(message)) {
              return null
            }
            const dayLabel = formatChatDayLabel(message.createdAt)
            const isNewDay = Boolean(dayLabel && dayLabel !== lastDayLabel)
            if (isNewDay && dayLabel) lastDayLabel = dayLabel
            const showDay = isNewDay && Boolean(dayLabel)
            // Marcador de troca de conexão: aparece quando o channelId muda
            // em relação à última mensagem com canal conhecido.
            let connLabel: string | null = null
            if (showConnSwitches && message.channelId) {
              if (message.channelId !== lastChannelId) {
                const ref = connections?.[message.channelId]
                if (ref) connLabel = formatConnectionLabel(ref)
                lastChannelId = message.channelId
              }
            }
            const isEvent = message.kind === "event"
            const isSystemRow = message.kind === "system"
            const isConsentRow = message.kind === "consent"
            const isDraftCard = message.kind === "draft"
            const isSummaryCard = message.kind === "summary"
            const isNoteBubble = message.isNote === true
            const lane: "in" | "out" | "other" =
              isEvent || isSystemRow || isConsentRow || isDraftCard || isSummaryCard || isNoteBubble
                ? "other"
                : message.type === "outgoing"
                  ? "out"
                  : "in"
            const clusterBreak = !isNewDay && lastLane !== null && lastLane !== lane
            lastLane = lane
            const senderKey =
              lane === "out"
                ? `${message.isBot ? "bot" : message.isCampaign ? "camp" : "agent"}|${message.senderName ?? ""}`
                : null
            const d4ShowSender = senderKey !== null && (senderKey !== lastSenderKey || showDay)
            lastSenderKey = senderKey
            let sealChannel: string | null = null
            if (showChannelSeals && message.channel && lane !== "other") {
              if (message.channel !== lastSealChannel) sealChannel = message.channel
              lastSealChannel = message.channel
            }
            return (
              <Fragment key={`${message.id || "msg"}-${index}`}>
                {showDay && dayLabel ? (
                  <li className="pointer-events-none list-none">
                    <DaySeparator
                      date={dayLabel}
                      occluded={Boolean(stickyDayLabel) && dayLabel === stickyDayLabel}
                    />
                  </li>
                ) : null}
                <li
                  className={cn("list-none", clusterBreak && "mt-2")}
                  data-day-label={dayLabel || daySeparator || undefined}
                >
                {connLabel && <ConnectionDivider label={connLabel} />}
                {sealChannel ? (
                  <div className="flex flex-col">
                    <MessageChannelSeal channel={sealChannel} align={lane === "out" ? "out" : "in"} />
                  </div>
                ) : null}
                <div
                  data-message-id={message.id}
                  data-d4-flash={d4 && highlightId === message.id ? "" : undefined}
                  className={cn(
                    "flex flex-col overflow-visible scroll-mt-24 rounded-[var(--radius-lg)] transition-[background-color,box-shadow] duration-500",
                    highlightId === message.id && !d4 &&
                      "bg-[var(--brand-primary)]/10 shadow-[0_0_0_2px_var(--brand-primary)]",
                  )}
                >
                  {isEvent ? (
                    <EventRow
                      action={message.eventAction ?? "ia"}
                      text={message.content}
                      actor={message.senderName ?? ""}
                      actorId={message.senderUserId}
                      time={message.time}
                    />
                  ) : isSystemRow ? (
                    <SystemEventRow body={message.content} time={message.time} />
                  ) : isConsentRow ? (
                    <ConsentEventRow
                      verdict={message.consentVerdict ?? "unknown"}
                      time={message.time}
                    />
                  ) : isDraftCard ? (
                    <AIDraftCard
                      messageId={message.id}
                      content={message.content}
                      time={message.time}
                      senderName={message.senderName ?? null}
                      conversationId={conversationId ?? null}
                    />
                  ) : isSummaryCard ? (
                    <AISummaryCard
                      content={message.content}
                      time={message.time}
                      senderName={message.senderName ?? null}
                    />
                  ) : (
                    <MessageBubble
                      message={message}
                      d4ShowSender={d4ShowSender}
                      d4Head={d4ShowSender}
                      d4LastOut={message.id === d4LastOutId}
                      agentInitials={agentInitials}
                      agentName={agentName}
                      senderPhotoByName={senderPhotoByName}
                      isPinned={isNoteBubble && message.id === pinnedNote?.id}
                      onPinNote={isNoteBubble ? onPinNote : undefined}
                      onEditNote={isNoteBubble ? onEditNote : undefined}
                      onDeleteNote={isNoteBubble ? onDeleteNote : undefined}
                      onAddToLog={isNoteBubble ? onAddToLog : undefined}
                      onReplyMessage={onReplyMessage}
                      onForwardMessage={handleForwardMessage}
                      onReactMessage={onReactMessage}
                      onPinMessage={onPinMessage}
                      onFavoriteMessage={onFavoriteMessage}
                      onJumpToQuotedMessage={scrollToMessage}
                      onResendMessage={handleResendMessage}
                    />
                  )}
                </div>
                </li>
              </Fragment>
            )
          })
        })()}
        </ul>

        {/* Marcador de encerramento — ultimo item da lista, alinhado com
            o padrao visual do DaySeparator/ConnectionDivider. Fica visivel
            de dentro do proprio chat, sem card lateral, atendendo ao
            pedido "simples/minimalista dentro do chat". */}
        {conversationResolved &&
          !messages.some(
            (m) => m.kind === "event" && isConversationCloseEventText(m.content),
          ) && (
          <ConversationClosedMarker
            closedAt={conversationClosedAt ?? null}
            conversationNumber={conversationNumber}
          />
        )}
        </>
        )}
      </div>
      </div>

      {/* Botão flutuante "descer" (estilo WhatsApp) — só aparece quando o
          operador está lendo histórico e chega mensagem nova. Segue os tokens
          de vidro da página; badge reusa o estilo de não-lidas da lista. */}
      {showScrollDown && (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          aria-label={
            unreadCount > 0
              ? `${unreadCount} mensagens não lidas — ir para o fim`
              : "Ir para a última mensagem"
          }
          className="absolute bottom-24 right-6 z-30 flex size-10 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-muted)] shadow-[var(--glass-shadow-sm)] backdrop-blur-md transition-all hover:-translate-y-px hover:text-[var(--brand-primary)] active:scale-95"
        >
          <IconChevronDown size={20} />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-primary px-1 py-0.5 text-[10px] font-bold leading-none text-primary-foreground shadow-[var(--shadow-sm)] tabular-nums">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Footer fixo: alerta + composer (Mensagem/Nota + input). No mobile a
          bottom nav some via useMobileChatChrome — bloco fica na base. */}
      <div
        data-chat-composer-footer
        className={
          d4
            ? "d4-ix-foot shrink-0"
            : "shrink-0 border-t border-[var(--glass-border-subtle)] bg-[var(--glass-bg-panel)]/95 pb-[max(0.25rem,env(safe-area-inset-bottom,0px))] pt-0.5 backdrop-blur-md"
        }
      >
      {sessionAlertVisible && <SessionAlert onUseTemplate={onUseTemplate} />}

      {composerSlot ?? (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="mx-6 mb-2 flex h-11 items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] pl-3 pr-1.5 shadow-[var(--glass-shadow-sm)] max-md:mx-3"
        >
          <TooltipGlass label="Anexar" side="top">
            <button
              type="button"
              onClick={onAttachClick}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-subtle)] hover:text-[var(--brand-primary)]"
            >
              <IconPaperclip size={17} />
            </button>
          </TooltipGlass>
          <input
            type="text"
            placeholder={inputPlaceholder ?? "Escreva sua mensagem..."}
            disabled={effectiveDisabled || sending}
            value={isControlled ? value : undefined}
            onChange={isControlled ? (e) => onInputChange?.(e.target.value) : undefined}
            className="min-w-0 flex-1 self-stretch border-none bg-transparent px-1 font-body text-[13.5px] leading-none text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed disabled:opacity-50"
          />
          <TooltipGlass label="Emoji" side="top">
            <button
              type="button"
              onClick={onEmojiClick}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-subtle)] hover:text-[var(--brand-primary)]"
            >
              <IconMoodSmile size={17} />
            </button>
          </TooltipGlass>
          {onRecordClick && (
            <TooltipGlass label="Áudio" side="top">
              <button
                type="button"
                onClick={onRecordClick}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-subtle)] hover:text-[var(--brand-primary)]"
              >
                <IconMoodSmile size={17} />
              </button>
            </TooltipGlass>
          )}
          <TooltipGlass label="Enviar mensagem" side="top">
            <button
              type={isControlled ? "submit" : "button"}
              disabled={isControlled && (!value.trim() || sending || effectiveDisabled)}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-primary)] text-white shadow-[0_2px_8px_rgba(91,111,245,0.35)] transition-all hover:scale-[1.05] hover:bg-[var(--brand-primary-dark)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
            >
              <IconSend size={15} />
            </button>
          </TooltipGlass>
        </form>
      )}

      {/* Nº da conversa fica na barra do Composer (ao lado de Encerrar/Reabrir)
          quando há composerSlot — evita duplicar e libera altura do chat. */}
      {conversationNumber != null && !composerSlot && (
        <div
          className={cn(
            "px-6 pb-0.5 font-display text-[11px] font-semibold tabular-nums max-md:px-3",
            conversationResolved
              ? "text-[var(--text-muted)]"
              : "text-emerald-600 v2-dark:text-emerald-400",
          )}
        >
          Conversa Nº {conversationNumber}
        </div>
      )}
      </div>
        </>
      )}

      {useInternalForward && conversationId ? (
        <ForwardDialog
          open={forwardingMessage !== null}
          onOpenChange={(open) => {
            if (!open) setForwarding(null)
          }}
          message={forwardingMessage}
          sourceConversationId={conversationId}
        />
      ) : null}
    </Root>
  )
}

/**
 * Barra de abas do card de conversa (Conversa / Atividades / Notas / Timeline).
 */
/** Rótulos do protótipo (`IXT` em d4.html) para as abas da conversa na D4. */
const CHAT_TAB_LABEL_D4: Record<ChatTabId, string> = {
  conversa: "Conversa",
  atividades: "Tarefas",
  notas: "Notas",
  timeline: "Linha do tempo",
  chamadas: "Ligações",
  keeps: "Keeps",
}

function ChatTabsBar({
  activeTab,
  onChange,
  hiddenTabs,
  d4 = false,
  notesCount,
  unreadTabCount,
}: {
  activeTab: ChatTabId
  onChange: (id: ChatTabId) => void
  hiddenTabs?: Partial<Record<ChatTabId, boolean>>
  d4?: boolean
  /** Só na nova interface: contagem ao lado de "Notas" (protótipo `ixTabCount`). */
  notesCount?: string | null
  /** Só na nova interface: não lidas ao lado de "Conversa" (protótipo `dealTabCount`). */
  unreadTabCount?: number | null
}) {
  const barRef = useRef<HTMLDivElement>(null)
  // Nova interface: sem espaço para todos os nomes, as abas fechadas ficam só no ícone.
  const compact = useCompactTabs(barRef, activeTab, notesCount, unreadTabCount, d4, JSON.stringify(hiddenTabs ?? null))
  // Nova interface: a borda do lado que ainda tem abas esmaece, e a aba ativa vem para a
  // vista (protótipo d4-b.js, `tabsFade`). Na clássica o ref fica vazio e nada roda.
  useEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const fade = () => {
      const max = bar.scrollWidth - bar.clientWidth
      const sides = (bar.scrollLeft > 2 ? "l" : "") + (bar.scrollLeft < max - 2 ? "r" : "")
      if (sides) bar.setAttribute("data-fade", sides)
      else bar.removeAttribute("data-fade")
    }
    const on = bar.querySelector<HTMLElement>('[aria-selected="true"]')
    if (on) {
      const b = bar.getBoundingClientRect()
      const t = on.getBoundingClientRect()
      if (t.right > b.right) bar.scrollLeft += (t.right - b.right) / d4Scale() + 24
      else if (t.left < b.left) bar.scrollLeft -= (b.left - t.left) / d4Scale() + 24
    }
    fade()
    bar.addEventListener("scroll", fade, { passive: true })
    // A própria faixa (largura da tela) e as abas (texto que muda de tamanho).
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fade)
    ro?.observe(bar)
    for (const el of bar.children) ro?.observe(el)
    return () => {
      bar.removeEventListener("scroll", fade)
      ro?.disconnect()
    }
  }, [activeTab])
  if (d4) {
    const tabs = CHAT_TABS.filter((t) => t.id === "conversa" || !hiddenTabs?.[t.id])
    const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
      const i = tabs.findIndex((t) => t.id === activeTab)
      let next = -1
      if (e.key === "ArrowRight") next = (i + 1) % tabs.length
      else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length
      else if (e.key === "Home") next = 0
      else if (e.key === "End") next = tabs.length - 1
      if (next < 0) return
      e.preventDefault()
      // `currentTarget` já é nulo quando o quadro roda: guarda a faixa antes.
      const bar = e.currentTarget
      onChange(tabs[next].id)
      requestAnimationFrame(() =>
        bar.querySelector<HTMLElement>(`[data-tab="${tabs[next].id}"]`)?.focus(),
      )
    }
    return (
      <div ref={barRef} className="d4-ix-tabs" role="tablist" aria-label="Seções da conversa" onKeyDown={move}>
        {tabs.map((tab) => {
          const on = activeTab === tab.id
          const Icon = tab.icon
          return (
            <D4Tip key={tab.id} label={compact && !on ? CHAT_TAB_LABEL_D4[tab.id] : ""}>
            <button
              type="button"
              role="tab"
              data-tab={tab.id}
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className="d4-ix-tab"
              {...(tab.id === "keeps" ? { "data-tour": "keeps-chat-tab" } : {})}
            >
              <span className="d4-ix-ic" aria-hidden><Icon size={18} /></span>
              <span className="d4-ix-lb"><span>{CHAT_TAB_LABEL_D4[tab.id]}</span></span>
              {tab.id === "conversa" && unreadTabCount ? <> <D4UnreadCount count={unreadTabCount} /></> : null}
              {tab.id === "notas" && notesCount ? <> <span className="d4-count">{notesCount}</span></> : null}
            </button>
            </D4Tip>
          )
        })}
      </div>
    )
  }
  return (
    // Borda/radius no container do scroll — evita corte reto ao H-scroll
    // (overflow retangular sobre a pílula interna).
    <div className="toolbar-hscroll min-w-0 max-w-full rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-1">
      <div className="inline-flex w-max flex-nowrap items-center gap-1">
        {CHAT_TABS.filter((t) => t.id === "conversa" || !hiddenTabs?.[t.id]).map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              {...(tab.id === "keeps" ? { "data-tour": "keeps-chat-tab" } : {})}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 font-display text-xs font-bold transition-all",
                isActive
                  ? "bg-[var(--brand-primary)] text-white shadow-[var(--glass-shadow-sm)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]",
              )}
            >
              <Icon size={13} stroke={isActive ? 2.4 : 2} />
              {tab.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function IconBtn({
  children,
  title,
  onClick,
}: {
  children: React.ReactNode
  title?: string
  onClick?: () => void
}) {
  const btn = (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--brand-primary)]"
    >
      {children}
    </button>
  )
  if (!title) return btn
  return <TooltipGlass label={title} side="bottom">{btn}</TooltipGlass>
}
