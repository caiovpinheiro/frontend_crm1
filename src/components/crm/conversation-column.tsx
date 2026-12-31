"use client"

import { memo, useCallback, useEffect, useRef, useState, type ChangeEvent } from "react"
import { createPortal } from "react-dom"
import { D4Tip } from "@/components/crm/d4/d4-tip"
import { cn } from "@/lib/utils"
import { createRowWindowRegistry } from "@/lib/row-window"
import {
  SCROLL_LOAD_MORE_MAX_AUTO_PAGES,
  useScrollLoadMore,
} from "@/hooks/use-scroll-load-more"
import { WindowedRow } from "@/components/crm/windowed-row"
import {
  compareMessageActivity,
  messageActivityTimestamp,
} from "@/lib/message-activity-sort"
import {
  IconClock,
  IconPlus,
  IconChevronDown,
  IconMessages,
  IconInbox,
  IconCornerUpLeft,
  IconCircleCheck,
  IconRobot,
  IconSparkles,
  IconAlertTriangle,
  IconInfoCircle,
  IconPhone,
  IconCheck,
  IconCopy,
  IconListDetails,
  IconSortAscending,
  IconSortDescending,
  IconSearch,
  IconAdjustmentsHorizontal,
  type Icon as TablerIcon,
} from "@tabler/icons-react"
import { D4ActiveFiltersSlot } from "@/components/crm/d4-active-filters"
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Clock,
  Copy,
  RefreshCw,
} from "lucide-react"
import {
  INBOX_QUEUE_ITEMS,
  inboxQueueSelectedCount,
  inboxQueueTriggerLabel,
  inboxQueueTriggerShortLabel,
} from "@/features/inbox-v2/inbox-queue-catalog"
import { AppLoading } from "@/components/crm/app-loading"
import { InputGlass } from "./input-glass"
import { type TabItem } from "./tabs-glass"
import { TooltipGlass } from "./tooltip-glass"
import { ConversationCard, type Conversation } from "./conversation-card"
import { ConversationCardD4 } from "./conversation-card-d4"
import { InboxQueuePopoverD4, inboxQueueIconD4, inboxQueueToneD4 } from "./inbox-queue-popover-d4"
import { D4DeniedState } from "./d4/d4-denied-state"
import { D4LoadError, type D4LoadFailure } from "./d4/d4-error-state"
import { D4State } from "./d4/d4-state"
import { isDeniedError } from "@/lib/load-error"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { CheckboxGlass } from "./checkbox-glass"
import { QueueSection } from "@/features/inbox-v2/extras/queue-section"

interface ConversationColumnProps {
  /**
   * Nova interface (D4): contexto dos estados vazios do protótipo
   * (busca sem resultado, filtros sem resultado, fila vazia).
   */
  d4Empty?: {
    /** A lista falhou sem nenhuma conversa carregada: não é fila vazia. */
    failure?: D4LoadFailure | null
    /** Busca digitada (vazia = sem busca). */
    query?: string
    /** Há filtros (chips ou período) cortando a lista. */
    filtered?: boolean
    onClearSearch?: () => void
    onClearFilters?: () => void
  }
  /**
   * Nova interface (D4): busca, Filtrar e menu ⋯ da lista (protótipo
   * `ix-tools`), logo abaixo do gatilho das filas.
   */
  d4Tools?: React.ReactNode
  conversations: Conversation[]
  activeConversationId?: string
  onSelectConversation?: (id: string) => void
  className?: string
  // ── Props CONTROLADOS ───────────────────────────────────────────
  searchValue?: string
  onSearchChange?: (value: string) => void
  /**
   * Tabs do backend. Quando fornecido, controla a UI por completo
   * (sem filtro local). Quando ausente, usamos as 3 tabs do v0
   * (Todas/Não lidas/Atribuídas).
   */
  tabsOverride?: ReadonlyArray<TabItem>
  activeTabIndex?: number
  onTabChange?: (index: number) => void
  /** Filas selecionadas (multi). Quando presente, o clique na linha alterna. */
  selectedTabIds?: readonly string[]
  onToggleTab?: (id: string) => void
  /** Badge de urgencia (relogio vermelho) no header. */
  urgencyCount?: number
  /** Acao do botao "+" no header (criar nova conversa). */
  onNewConversation?: () => void
  /**
   * Slot opcional renderizado no canto direito do header (ao lado do
   * título "Conversas"). Usado para o botão de filtros do inbox-v2.
   */
  filterSlot?: React.ReactNode
  /**
   * Slot opcional para um handle de redimensionamento (`ColumnResizer`).
   * O componente é renderizado dentro de um wrapper `position: relative`,
   * então um handle com `position: absolute right: -6px` se ancora bem.
   */
  resizerSlot?: React.ReactNode
  /**
   * Visual do header. Por default (`minimal`) só o título "Conversas".
   * Use `full` para exibir o badge de urgência e o botão "+" (legado v0).
   */
  headerVariant?: "minimal" | "full"
  /**
   * Esconde a linha de busca + filtro do topo da coluna. Usado quando
   * esses controles foram elevados para o header da página (layout
   * `/v2/inbox`), evitando duplicidade. O seletor de status (dropdown)
   * permanece como primeiro elemento.
   */
  hideSearch?: boolean
  /**
   * Renderiza slots específicos por card (assignee popover).
   * O callback recebe a conversation e devolve o node que será
   * injetado em `assigneeSlot` do `ConversationCard`.
   * Mantido fora dos dados pra evitar incluir JSX no objeto serializável
   * que sai do adapter.
   */
  renderCardSlots?: (conversation: Conversation) => {
    assigneeSlot?: React.ReactNode
    menuSlot?: React.ReactNode
  }
  /**
   * Infinite scroll: callback disparado quando o scroll chega perto do
   * fim e ainda há páginas pra carregar. Usado pelo `useConversations`
   * (useInfiniteQuery) — sem isso, o cap de 60 conversas iniciais
   * impede o operador de ver o resto da fila.
   */
  onLoadMore?: () => void
  hasMore?: boolean
  isLoadingMore?: boolean
  /**
   * Carga inicial da lista (sessão/prefs/query). Enquanto true, mostra
   * skeleton de cards — NÃO o empty "Nenhuma conversa encontrada".
   * Evita flash no F5 antes dos dados chegarem.
   */
  isLoading?: boolean
  /**
   * Modo de seleção múltipla (ações em massa). Quando ativo, exibe uma
   * barra "Selecionar todas" + `bulkActionsSlot` acima da lista e um
   * checkbox em cada `ConversationCard`.
   */
  selectionMode?: boolean
  selectedIds?: Set<string>
  onToggleSelectOne?: (id: string) => void
  /** Disparado pelo checkbox "selecionar todas" com a lista final de ids marcados (vazia = limpar). */
  onSelectAllChange?: (ids: string[]) => void
  /** Total de conversas do filtro atual (todas as páginas) — habilita "selecionar todas do filtro". */
  totalCount?: number
  /** true = modo "todas do filtro" ativo (encerra tudo, não só as carregadas). */
  selectAllFilter?: boolean
  /** Alterna o modo "todas do filtro". */
  onSelectAllFilterChange?: (value: boolean) => void
  /** Por que "todas do filtro" não está disponível — aparece no lugar do botão. */
  selectAllNotice?: string
  /** Ações renderizadas ao lado do contador, na barra de seleção (ex.: Encerrar, Reabrir, Cancelar). */
  bulkActionsSlot?: React.ReactNode
  /**
   * Atualiza só a fila atual (lista + contadores), sem reload da página.
   * Renderiza um botão ↻ ao lado do seletor de status (Entrada/Aguardando/…).
   */
  onRefresh?: () => void
  /** true enquanto a atualização manual da fila está em curso (gira o ícone). */
  isRefreshing?: boolean
  /**
   * Quando a busca pinna um card no topo, volta o scroll da lista.
   */
  scrollToTopKey?: string
}

const DEFAULT_TABS: TabItem[] = [
  { label: "Todas" },
  { label: "Não lidas" },
  { label: "Atribuídas" },
]

/**
 * Mapeia o label do status (normalizado) para ícone + cores do
 * "selo" da pílula. Permite que o ícone reflita a escolha atual em
 * vez de um relógio fixo. Cai num default neutro quando não casa.
 */
function statusVisual(tab: { id?: string; label?: string } | string | undefined): {
  Icon: TablerIcon
  bg: string
  fg: string
} {
  const id = typeof tab === "string" ? undefined : tab?.id
  const l = (typeof tab === "string" ? tab : tab?.label ?? "").toLowerCase()
  if (id === "todos" || l.includes("todas") || l.includes("todos"))
    return {
      Icon: IconMessages,
      bg: "var(--color-enterprise-bg)",
      fg: "var(--brand-primary)",
    }
  if (id === "entrada" || l === "entrada")
    return {
      Icon: IconInbox,
      bg: "var(--color-info-bg)",
      fg: "var(--color-info)",
    }
  if (id === "esperando" || l.includes("cliente respondeu") || l.includes("aguard"))
    return {
      Icon: IconCornerUpLeft,
      bg: "var(--color-warn-subtle)",
      fg: "var(--color-warning)",
    }
  if (id === "ligar" || l.includes("liga"))
    return {
      Icon: IconPhone,
      bg: "var(--color-success-bg)",
      fg: "var(--color-success)",
    }
  if (id === "respondidas" || l === "em atendimento" || l.includes("respond"))
    return {
      Icon: IconMessages,
      bg: "var(--color-lavender-soft)",
      fg: "var(--color-lavender)",
    }
  if (id === "resolvidos" || l.includes("resolvendo") || l.includes("acompanh"))
    return {
      Icon: IconClock,
      bg: "var(--color-warn-subtle)",
      fg: "var(--color-warning)",
    }
  if (id === "agente_ia" || l.includes("agente"))
    return {
      Icon: IconSparkles,
      bg: "var(--color-chip-violet-soft)",
      fg: "var(--color-chip-violet)",
    }
  if (id === "automacao" || l.includes("automa"))
    return {
      Icon: IconRobot,
      bg: "var(--color-chip-violet-soft)",
      fg: "var(--color-chip-violet)",
    }
  if (id === "finalizados" || l.includes("finaliz") || l.includes("encerr"))
    return {
      Icon: IconCircleCheck,
      bg: "var(--color-success-bg)",
      fg: "var(--color-success)",
    }
  if (id === "erro" || l.includes("erro") || l.includes("error") || l.includes("falha"))
    return {
      Icon: IconAlertTriangle,
      bg: "var(--color-danger-bg)",
      fg: "var(--color-danger)",
    }
  return { Icon: IconClock, bg: "var(--color-lead-bg)", fg: "var(--color-lead)" }
}

type QueueListSection = {
  id: string | null
  label: string | null
  items: Conversation[]
}

/**
 * 0 filas → sem seções (empty state no caller).
 * 1 fila → lista plana (sem header).
 * 2+ filas → uma seção por fila, na ordem do seletor (`selectedIds`).
 */
function groupConversationsByQueue(
  conversations: Conversation[],
  selectedIds: readonly string[],
): QueueListSection[] {
  if (selectedIds.length === 0) return []
  if (selectedIds.length === 1) {
    return [{ id: null, label: null, items: conversations }]
  }

  const buckets = new Map<string, Conversation[]>()
  for (const c of conversations) {
    const key = c.queueTab || "_other"
    const list = buckets.get(key) ?? []
    list.push(c)
    buckets.set(key, list)
  }

  const sections: QueueListSection[] = []
  // Ordem do catálogo (= seletor), não a ordem interna de `INBOX_TAB_IDS`.
  for (const item of INBOX_QUEUE_ITEMS) {
    if (item.id === "todos") continue
    if (!selectedIds.includes(item.id)) continue
    sections.push({
      id: item.id,
      label: item.label,
      items: buckets.get(item.id) ?? [],
    })
  }
  return sections
}

const COLLAPSED_QUEUES_KEY = "inbox:collapsed-queues"
const MULTI_QUEUE_ORDENACAO_KEY = "inbox:multi-queue-ordenacao"
/** @deprecated migrado para `inbox:multi-queue-ordenacao` (0|1|2) */
const MULTI_QUEUE_VIEW_KEY_LEGACY = "inbox:multi-queue-view"

/** 0 = Por fila | 1 = Mais novas primeiro | 2 = Mais antigas primeiro */
type Ordenacao = 0 | 1 | 2

const ORDENACAO_ROTULOS = [
  "Por fila",
  "Mais novas primeiro",
  "Mais antigas primeiro",
] as const

/** Migra ciclo antigo 0|1|2|3 → 0|1|2 (remove o passo “Por hora” sem direção). */
function migrateOrdenacao(n: number): Ordenacao {
  if (n === 0) return 0
  if (n === 1 || n === 2) return 1
  if (n === 3) return 2
  return 0
}

function readCollapsedQueues(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.localStorage.getItem(COLLAPSED_QUEUES_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((id): id is string => typeof id === "string"))
  } catch {
    return new Set()
  }
}

function writeCollapsedQueues(ids: Set<string>) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(
      COLLAPSED_QUEUES_KEY,
      JSON.stringify([...ids]),
    )
  } catch {
    /* localStorage indisponível */
  }
}

function readOrdenacao(): Ordenacao {
  if (typeof window === "undefined") return 0
  try {
    const raw = window.localStorage.getItem(MULTI_QUEUE_ORDENACAO_KEY)
    if (raw != null) {
      const n = Number(raw)
      if (Number.isFinite(n)) return migrateOrdenacao(n)
    }
    const legacy = window.localStorage.getItem(MULTI_QUEUE_VIEW_KEY_LEGACY)
    if (legacy === "by-time") return 1
    if (legacy === "by-queue") return 0
  } catch {
    /* localStorage indisponível */
  }
  return 0
}

function writeOrdenacao(value: Ordenacao) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(MULTI_QUEUE_ORDENACAO_KEY, String(value))
  } catch {
    /* localStorage indisponível */
  }
}

/** Mesmo critério de `_v2-client`: lastMessageAt ?? lastInboundAt (já em lastActivityAt). */
function sortConversationsByActivity(
  items: Conversation[],
  dir: "asc" | "desc",
): Conversation[] {
  return [...items].sort((a, b) =>
    compareMessageActivity(
      messageActivityTimestamp(a.lastActivityAt),
      messageActivityTimestamp(b.lastActivityAt),
      dir,
    ),
  )
}

function flatItemsForOrdenacao(
  items: Conversation[],
  ordenacao: Ordenacao,
): Conversation[] {
  if (ordenacao === 1) return sortConversationsByActivity(items, "desc")
  if (ordenacao === 2) return sortConversationsByActivity(items, "asc")
  return items
}

/**
 * Primeira conversa à vista na coluna, com a ordenação e as seções recolhidas
 * que a pessoa escolheu. `null` = nenhuma à vista.
 */
export function firstVisibleConversationId(
  conversations: Conversation[],
  selectedQueueIds: readonly string[],
): string | null {
  const ordenacao = readOrdenacao()
  if (selectedQueueIds.length > 1 && ordenacao === 0) {
    const collapsed = readCollapsedQueues()
    const section = groupConversationsByQueue(conversations, [...selectedQueueIds]).find(
      (s) => s.items.length > 0 && !(s.id && collapsed.has(s.id)),
    )
    return section?.items[0]?.id ?? null
  }
  return flatItemsForOrdenacao(conversations, ordenacao)[0]?.id ?? null
}

function groupQueueTabs(tabs: ReadonlyArray<TabItem>) {
  const groups: {
    key: string
    label: string | null
    tone: string
    items: Array<{ tab: TabItem; idx: number }>
  }[] = []
  tabs.forEach((tab, idx) => {
    const key = tab.group ?? `__row-${idx}`
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.items.push({ tab, idx })
      return
    }
    groups.push({
      key,
      label: tab.groupLabel ?? null,
      tone: tab.groupTone ?? "",
      items: [{ tab, idx }],
    })
  })
  return groups
}

/**
 * Fronteira de memo por conversa: callbacks `useCallback` no id, `active`
 * como booleano (sem clonar o objeto). Enquanto a página passar
 * `renderCardSlots` inline, os slots ainda mudam a cada render — a
 * estabilização deles fica para a página (`useCallback` + slots por id).
 */
const ConversationRow = memo(function ConversationRow({
  conversation,
  active,
  selectionMode,
  selected,
  onSelect,
  onToggle,
  assigneeSlot,
  menuSlot,
  d4 = false,
}: {
  conversation: Conversation
  active: boolean
  selectionMode: boolean
  selected: boolean
  onSelect?: (id: string) => void
  onToggle?: (id: string) => void
  assigneeSlot?: React.ReactNode
  menuSlot?: React.ReactNode
  /** Nova interface (D4): cartão do protótipo (`cvItem`). */
  d4?: boolean
}) {
  const id = conversation.id
  const handleClick = useCallback(() => onSelect?.(id), [onSelect, id])
  const handleToggle = useCallback(() => onToggle?.(id), [onToggle, id])
  if (d4) {
    return (
      <ConversationCardD4
        conversation={conversation}
        active={active}
        onClick={handleClick}
        assigneeSlot={assigneeSlot}
        selectionMode={selectionMode}
        selected={selected}
        onToggleSelect={handleToggle}
      />
    )
  }
  return (
    <ConversationCard
      conversation={conversation}
      active={active}
      onClick={handleClick}
      assigneeSlot={assigneeSlot}
      menuSlot={menuSlot}
      selectionMode={selectionMode}
      selected={selected}
      onToggleSelect={handleToggle}
    />
  )
})

export function ConversationColumn({
  conversations,
  activeConversationId,
  onSelectConversation,
  className,
  searchValue,
  onSearchChange,
  tabsOverride,
  activeTabIndex,
  onTabChange,
  selectedTabIds,
  onToggleTab,
  urgencyCount,
  onNewConversation,
  resizerSlot,
  headerVariant = "minimal",
  renderCardSlots,
  filterSlot,
  hideSearch = false,
  onLoadMore,
  hasMore = false,
  isLoadingMore = false,
  isLoading = false,
  selectionMode = false,
  selectedIds,
  totalCount,
  selectAllFilter = false,
  onSelectAllFilterChange,
  selectAllNotice,
  onToggleSelectOne,
  onSelectAllChange,
  bulkActionsSlot,
  onRefresh,
  isRefreshing = false,
  scrollToTopKey,
  d4Tools,
  d4Empty,
}: ConversationColumnProps) {
  const d4 = useUiD4Active()
  const [d4ChipsSlot, setD4ChipsSlot] = useState<HTMLDivElement | null>(null)
  // Sentinela no fim da lista: um pedido por gesto de rolagem
  // (`useScrollLoadMore`). A sentinela que continua visível depois de
  // uma página (página que não acrescenta cards, seções recolhidas) NÃO
  // encadeia a seguinte — isso virava cascata de páginas.
  const listScrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useScrollLoadMore({
    scrollerRef: listScrollRef,
    enabled: hasMore && !isLoading,
    loading: isLoadingMore,
    onLoadMore: () => onLoadMore?.(),
    marginPx: 80,
    resetKey: selectedTabIds?.join(","),
    // Páginas que colapsam (vários tickets do mesmo contato) não passam da
    // tela: as seguintes saem sozinhas até a lista ter o que rolar.
    maxAutoPages: SCROLL_LOAD_MORE_MAX_AUTO_PAGES,
  })
  // Janela de render (FE-14): um IO por lista, root = scroller. As linhas
  // fora do viewport ± 600px viram placeholders com a altura medida. A
  // lista vem só do cliente (react-query), então criar o registro já no
  // 1º render do cliente não diverge do HTML do servidor.
  const [rowWindow] = useState(() => createRowWindowRegistry())
  useEffect(() => {
    if (!rowWindow) return
    rowWindow.attach(listScrollRef.current)
    return () => rowWindow.detach()
  }, [rowWindow])
  useEffect(() => {
    if (!scrollToTopKey) return
    listScrollRef.current?.scrollTo({ top: 0 })
  }, [scrollToTopKey])

  // Seções recolhidas (2+ filas). Default = todas expandidas.
  // Toggle só por seção; persistido como as demais prefs do inbox.
  const [collapsedQueues, setCollapsedQueues] = useState<Set<string>>(
    () => new Set(),
  )
  // 0 = Por fila | 1 = Mais novas primeiro | 2 = Mais antigas primeiro
  // Só afeta apresentação — não refetch.
  const [ordenacao, setOrdenacao] = useState<Ordenacao>(0)
  useEffect(() => {
    setCollapsedQueues(readCollapsedQueues())
    setOrdenacao(readOrdenacao())
  }, [])
  const persistCollapsed = (next: Set<string>) => {
    setCollapsedQueues(next)
    writeCollapsedQueues(next)
  }
  const toggleQueueCollapsed = (queueId: string) => {
    const next = new Set(collapsedQueues)
    if (next.has(queueId)) next.delete(queueId)
    else next.add(queueId)
    persistCollapsed(next)
  }
  const cycleOrdenacao = () => {
    setOrdenacao((v) => {
      const next = ((v + 1) % 3) as Ordenacao
      writeOrdenacao(next)
      return next
    })
  }

  const [internalTab, setInternalTab] = useState(0)
  const isControlledTabs = tabsOverride !== undefined
  const tabs: ReadonlyArray<TabItem> = isControlledTabs ? tabsOverride : DEFAULT_TABS
  const activeTab = isControlledTabs ? (activeTabIndex ?? 0) : internalTab
  const handleTabChange = (index: number) => {
    if (isControlledTabs) onTabChange?.(index)
    else setInternalTab(index)
  }

  const isControlledSearch = onSearchChange !== undefined
  const [internalSearch, setInternalSearch] = useState("")
  const searchVal = isControlledSearch ? (searchValue ?? "") : internalSearch
  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (isControlledSearch) onSearchChange?.(e.target.value)
    else setInternalSearch(e.target.value)
  }

  const displayed = isControlledTabs
    ? conversations
    : conversations.filter((conv) => {
        if (activeTab === 1) return conv.urgent
        if (activeTab === 2) return conv.assignee
        return true
      })

  const urgency = urgencyCount ?? conversations.filter((c) => c.urgent).length

  const selectedQueueIds = selectedTabIds ?? (tabs[activeTab]?.id ? [tabs[activeTab]!.id!] : [])
  const selectedItems = tabs.filter((t) => t.id && selectedQueueIds.includes(t.id))
  const isMulti = selectedQueueIds.length > 1
  const noQueuesSelected = selectedQueueIds.length === 0
  // 2+ filas + ordenacao 0 = seções; caso contrário lista plana (1 fila ou Por hora+).
  const ligado = ordenacao > 0
  const useQueueSections = isMulti && ordenacao === 0
  const queueSections = useQueueSections
    ? groupConversationsByQueue(displayed, selectedQueueIds)
    : [
        {
          id: null,
          label: null,
          items: flatItemsForOrdenacao(displayed, ordenacao),
        },
      ]
  const currentTab = selectedItems[0] ?? tabs[activeTab]
  const queueCounts: Record<string, number> = {}
  for (const t of tabs) {
    if (t.id && typeof t.count === "number") queueCounts[t.id] = t.count
  }
  const currentTabLabel = inboxQueueTriggerLabel(
    selectedQueueIds,
    INBOX_QUEUE_ITEMS,
  )
  const currentTabShortLabel = inboxQueueTriggerShortLabel(selectedQueueIds)
  const selectedQueueSum = inboxQueueSelectedCount(selectedQueueIds, queueCounts)
  // 1 fila: badge daquela fila. 2+: "N Filas" + soma das parcelas — nunca list.total.
  const currentTabCount = selectedQueueSum
  const triggerTitle = isMulti
    ? selectedItems.map((t) => t.label).join(", ")
    : (currentTab?.title ?? currentTab?.label)

  // ── Dropdown de status ──────────────────────────────────────────
  const dropdownBtnRef = useRef<HTMLButtonElement>(null)
  const dropdownMenuRef = useRef<HTMLDivElement>(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [dropdownPos, setDropdownPos] = useState<{
    top: number
    left: number
    width: number
    maxHeight: number
  } | null>(null)

  useEffect(() => {
    // D4: o seletor próprio (InboxQueuePopoverD4) cuida da posição e do fechar.
    if (!dropdownOpen || d4) return
    const el = dropdownBtnRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const top = r.bottom + 6
    const width = Math.max(r.width, 400)
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8))
    setDropdownPos({
      top,
      left,
      width,
      maxHeight: Math.max(220, window.innerHeight - top - 12),
    })
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node
      if (el?.contains(target)) return
      if (dropdownMenuRef.current?.contains(target)) return
      if (
        target instanceof Element &&
        target.closest(".driver-overlay, .driver-popover")
      ) {
        return
      }
      setDropdownOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDropdownOpen(false)
    }
    // capture: o menu é portal em document.body — stopPropagation no React
    // não impede o listener nativo e o painel fechava no 1º clique.
    document.addEventListener("mousedown", onDocClick, true)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDocClick, true)
      document.removeEventListener("keydown", onKey)
    }
  }, [dropdownOpen, d4])

  return (
    <section
      aria-label="Lista de conversas"
      className={cn(
        d4
          ? "d4-ix-list @container relative flex flex-col"
          : "@container relative flex flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-panel)] px-2 pb-2 pt-1.5 backdrop-blur-md shadow-[var(--glass-shadow)]",
        className,
      )}
    >
      {resizerSlot}
      {d4 ? (
        <>
          <div className="d4-ix-bar">
            <button
              ref={dropdownBtnRef}
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              title={triggerTitle}
              aria-haspopup="dialog"
              aria-expanded={dropdownOpen}
              className="d4-ix-queue"
              data-tour="inbox-queues"
            >
              <span className="d4-ix-queue-ic">
                <IconCopy aria-hidden />
              </span>
              <span className="d4-sr">Filas: </span>
              <span className="d4-ix-queue-l">{currentTabLabel}</span>
              {currentTabCount != null ? (
                <span className="d4-count">
                  {currentTabCount.toLocaleString("pt-BR")}
                  <span className="d4-sr"> {currentTabCount === 1 ? "conversa" : "conversas"}</span>
                </span>
              ) : null}
              <IconChevronDown className="d4-ix-queue-chev" aria-hidden />
            </button>
            {selectedQueueIds.length >= 2 ? (
              <D4Tip>
                <button
                  type="button"
                  data-tour="inbox-multi-queue-view"
                  aria-pressed={ligado}
                  aria-label={`Ordem da lista: ${ORDENACAO_ROTULOS[ordenacao]}`}
                  title={ORDENACAO_ROTULOS[ordenacao]}
                  onClick={cycleOrdenacao}
                  className="d4-btn d4-ix-tool"
                >
                  {ordenacao === 2 ? (
                    <IconSortAscending aria-hidden />
                  ) : ordenacao === 1 ? (
                    <IconSortDescending aria-hidden />
                  ) : (
                    <IconListDetails aria-hidden />
                  )}
                </button>
              </D4Tip>
            ) : null}
          </div>
          <D4ActiveFiltersSlot.Provider value={d4ChipsSlot}>
            <div className="d4-ix-tools">{d4Tools}</div>
          </D4ActiveFiltersSlot.Provider>
          <div ref={setD4ChipsSlot} className="d4-factive-row d4-ix-active" />
          {filterSlot}
        </>
      ) : null}
      {/* Busca + filtros inline (título "Conversas" removido). A variante
          `full` mantém o badge de urgência e o botão "+" do design v0.
          Quando `hideSearch`, esses controles vivem no header da página. */}
      {!d4 && !hideSearch && (
        <div className="mb-2 flex items-center gap-2">
          <InputGlass
            withSearch
            placeholder="Buscar conversa..."
            className="flex-1"
            value={searchVal}
            onChange={handleSearchChange}
          />
          {headerVariant === "full" && urgency > 0 && (
            <span className="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--color-danger)]/20 bg-[var(--color-danger)]/12 px-2.5 font-display text-[11px] font-bold text-[var(--color-danger-text)]">
              <IconClock size={12} />
              {urgency}
            </span>
          )}
          {headerVariant === "full" && (
            <TooltipGlass label="Nova conversa" side="top">
              <button
                type="button"
                aria-label="Nova conversa"
                onClick={onNewConversation}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--brand-primary)] transition-colors hover:bg-[var(--brand-primary)] hover:text-white"
              >
                <IconPlus size={18} />
              </button>
            </TooltipGlass>
          )}
        </div>
      )}

      {/* Uma linha: filas | Clock (2+) | refresh | mais — densidade h-9 */}
      {!d4 ? (
      <div className="mb-2 flex items-center gap-1.5">
        <div data-tour="inbox-queues" className="mr-0.5 min-w-0 flex-1">
          {/* Sem TooltipGlass no gatilho: Radix Trigger asChild compete com o
              ref/posicionamento do portal e a modal de filas não abria. */}
          <button
            ref={dropdownBtnRef}
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            title={triggerTitle}
            aria-haspopup="listbox"
            aria-expanded={dropdownOpen}
            aria-label={triggerTitle}
            className="flex h-9 min-w-0 w-full flex-1 items-center gap-2 rounded-full border border-border bg-card px-2 text-left shadow-sm"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Copy className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="min-w-0 truncate text-sm font-semibold text-foreground">
              {currentTabShortLabel ? (
                <>
                  {/* Lista estreita: rótulo curto; a partir de ~340 px o completo cabe. */}
                  <span className="@max-[340px]:hidden">{currentTabLabel}</span>
                  <span className="hidden @max-[340px]:inline">
                    {currentTabShortLabel}
                  </span>
                </>
              ) : (
                currentTabLabel
              )}
            </span>
            {currentTabCount != null && (
              <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                {currentTabCount.toLocaleString("pt-BR")}
              </span>
            )}
            <ChevronDown
              className={cn(
                "ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
                dropdownOpen && "rotate-180",
              )}
              aria-hidden
            />
          </button>
        </div>
        {selectedQueueIds.length >= 2 ? (
          <TooltipGlass label={ORDENACAO_ROTULOS[ordenacao]} side="bottom">
            <button
              type="button"
              data-tour="inbox-multi-queue-view"
              aria-pressed={ligado}
              aria-label={ORDENACAO_ROTULOS[ordenacao]}
              onClick={cycleOrdenacao}
              className={cn(
                "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border shadow-sm transition-colors",
                ligado
                  ? "border-amber-500 bg-amber-500 text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-amber-600",
              )}
            >
              <Clock className="h-4 w-4" aria-hidden />
              {ordenacao === 1 ? (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-border">
                  <ArrowDown className="h-2.5 w-2.5" aria-hidden />
                </span>
              ) : null}
              {ordenacao === 2 ? (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-border">
                  <ArrowUp className="h-2.5 w-2.5" aria-hidden />
                </span>
              ) : null}
            </button>
          </TooltipGlass>
        ) : null}
        {onRefresh ? (
          <TooltipGlass
            label={isRefreshing ? "Sincronizando conversas…" : "Atualizar fila"}
            side="bottom"
          >
            <button
              type="button"
              aria-label={isRefreshing ? "Sincronizando conversas" : "Atualizar fila"}
              onClick={() => onRefresh()}
              disabled={isRefreshing}
              data-tour="inbox-refresh"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border shadow-sm transition-colors disabled:opacity-100",
                isRefreshing
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <RefreshCw
                className={cn("h-4 w-4", isRefreshing && "animate-spin")}
                aria-hidden
              />
            </button>
          </TooltipGlass>
        ) : null}
        {filterSlot}
      </div>
      ) : null}

      {dropdownOpen && d4 ? (
        <InboxQueuePopoverD4
          anchorRef={dropdownBtnRef}
          tabs={tabs}
          isSelected={(tab, idx) =>
            tab.id ? selectedQueueIds.includes(tab.id) : activeTab === idx
          }
          iconFor={(tab) => statusVisual(tab).Icon}
          onToggle={(tab, idx) => {
            if (tab.id && onToggleTab) {
              onToggleTab(tab.id)
              return tab.id === "todos"
            }
            handleTabChange(idx)
            return true
          }}
          onClose={() => setDropdownOpen(false)}
        />
      ) : null}

      {dropdownOpen &&
        !d4 &&
        dropdownPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={dropdownMenuRef}
            role="listbox"
            aria-multiselectable="true"
            aria-label="Filas da caixa de entrada"
            className="fixed z-(--z-above) flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] shadow-[0_12px_32px_rgba(15,23,42,0.18)] backdrop-blur-xl"
            style={{
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              maxHeight: dropdownPos.maxHeight,
              isolation: "isolate",
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--glass-border-subtle)] px-3 py-1.5">
              <span className="font-display text-[13px] font-semibold text-[var(--text-primary)]">
                Caixa de entrada
              </span>
              <IconChevronDown size={15} className="rotate-180 text-[var(--text-muted)]" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-1 py-0.5">
              {groupQueueTabs(tabs).map((group) => (
                <div
                  key={group.key}
                  {...(group.key !== "__row-0"
                    ? { "data-tour": `inbox-queue-group-${group.key}` }
                    : {})}
                  className="mb-0.5 last:mb-0"
                >
                  {group.label ? (
                    <p
                      className={cn(
                        "px-2 pb-0.5 pt-1 text-[10px] font-bold uppercase tracking-wider",
                        group.tone || "text-[var(--text-muted)]",
                      )}
                    >
                      {group.label}
                    </p>
                  ) : null}
                  {group.items.map(({ tab, idx }) => {
                    const tabId = tab.id
                    const isActive = tabId
                      ? selectedQueueIds.includes(tabId)
                      : activeTab === idx
                    const v = statusVisual(tab)
                    return (
                      <button
                        key={`${tab.id ?? tab.label}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        title={tab.title ?? tab.description}
                        {...(tab.id === "todos" ? { "data-tour": "inbox-queue-todos" } : {})}
                        onClick={() => {
                          if (tabId && onToggleTab) {
                            onToggleTab(tabId)
                            if (tabId === "todos") setDropdownOpen(false)
                            return
                          }
                          handleTabChange(idx)
                          setDropdownOpen(false)
                        }}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2 py-1 text-left transition-colors",
                          isActive
                            ? "bg-[var(--color-info-bg)]"
                            : "hover:bg-[var(--glass-bg-strong)]",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "flex size-[18px] shrink-0 items-center justify-center rounded-[var(--radius-sm)] border",
                            isActive
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card text-transparent",
                          )}
                        >
                          <IconCheck size={13} stroke={3} />
                        </span>
                        <span
                          className="flex size-7 shrink-0 items-center justify-center rounded-full"
                          style={{ background: v.bg, color: v.fg }}
                        >
                          <v.Icon size={14} stroke={2} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block truncate font-display text-[13px] font-semibold leading-tight",
                              isActive
                                ? "text-[var(--color-info)]"
                                : "text-[var(--text-primary)]",
                            )}
                          >
                            {tab.label}
                          </span>
                          {tab.description ? (
                            <span className="block truncate font-body text-[11px] leading-snug text-[var(--text-muted)]">
                              {tab.description}
                            </span>
                          ) : null}
                        </span>
                        {tab.count !== undefined && tab.count !== null ? (
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-1.5 py-px text-[10.5px] font-bold tabular-nums",
                              isActive
                                ? "bg-[var(--color-info)] text-[var(--color-info-foreground)]"
                                : "bg-[var(--glass-bg-subtle)] text-[var(--text-muted)]",
                            )}
                          >
                            {tab.count.toLocaleString("pt-BR")}
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
            <p className="flex shrink-0 items-start gap-1.5 border-t border-[var(--glass-border-subtle)] px-3 py-2 font-body text-[11px] leading-snug text-[var(--text-muted)]">
              <IconInfoCircle size={13} className="mt-px shrink-0" />
              <span>Marque várias filas para ver juntas. Contagens por fila.</span>
            </p>
          </div>,
          document.body,
        )}

      {/* Barra de seleção em massa — "selecionar todas" + ações (Encerrar/Reabrir/Cancelar). */}
      {selectionMode && (() => {
        const allDisplayedSelected =
          displayed.length > 0 && displayed.every((c) => selectedIds?.has(c.id))
        const filterTotal =
          typeof totalCount === "number" && totalCount >= 0
            ? totalCount
            : displayed.length
        const hasMoreThanLoaded = filterTotal > displayed.length
        // Oferece "todas do filtro" quando a página está toda marcada e há
        // mais conversas além das carregadas (ou o modo já está ativo).
        const showFilterSelect =
          !!onSelectAllFilterChange && !selectAllNotice && (selectAllFilter || (allDisplayedSelected && hasMoreThanLoaded))
        const selectedLabel = selectAllFilter
          ? `${filterTotal.toLocaleString("pt-BR")} de ${filterTotal.toLocaleString("pt-BR")} selecionada${filterTotal !== 1 ? "s" : ""}`
          : selectedIds?.size
            ? `${selectedIds.size} de ${filterTotal.toLocaleString("pt-BR")} selecionada${selectedIds.size > 1 ? "s" : ""}`
            : `Selecionar todas (${displayed.length})`
        return (
        <div className="@container mb-2.5 flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] px-3 py-2">
          <div className="flex items-center justify-between gap-2 @max-[520px]:flex-col @max-[520px]:items-stretch">
            <label className="flex min-w-0 items-center gap-2 cursor-pointer">
              <CheckboxGlass
                checked={selectAllFilter || allDisplayedSelected}
                indeterminate={
                  !selectAllFilter &&
                  !!selectedIds?.size &&
                  selectedIds.size < displayed.length &&
                  displayed.some((c) => selectedIds?.has(c.id))
                }
                onChange={() => {
                  onSelectAllChange?.(allDisplayedSelected ? [] : displayed.map((c) => c.id))
                }}
                aria-label="Selecionar todas as conversas"
              />
              <span className="truncate font-display text-[12px] font-semibold text-[var(--text-secondary)]">
                {selectedLabel}
              </span>
            </label>
            {bulkActionsSlot}
          </div>
          {selectAllNotice ? (
            <p className="px-1 font-body text-[12px] leading-snug text-[var(--text-muted)]">
              {selectAllNotice}
            </p>
          ) : null}
          {showFilterSelect && (
            <button
              type="button"
              onClick={() => onSelectAllFilterChange?.(!selectAllFilter)}
              className="self-start rounded px-1 text-left font-display text-[12px] font-semibold text-[var(--brand-primary)] hover:underline"
            >
              {selectAllFilter
                ? "Limpar seleção do filtro"
                : `Selecionar todas as ${filterTotal.toLocaleString("pt-BR")} conversas do filtro`}
            </button>
          )}
        </div>
        )
      })()}

      {/* Lista — gutter lateral vem do section (`px-2`, mesmo mx-2 do aside
          direito). Ring do card ativo continua inset. */}
      {/* Scroller NÃO é flex-col: filhos diretos em flex-col + overflow-y
          encolhem (flex-shrink:1) e viram barras cinza. Espelho do DealQueue. */}
      <div
        ref={listScrollRef}
        data-tour="inbox-list"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-0.5 [-webkit-overflow-scrolling:touch]"
      >
        <div className="flex min-h-full flex-col gap-2">
        {isLoading ? (
          <AppLoading variant="inline" className="min-h-0 flex-1" />
        ) : noQueuesSelected && d4 ? (
          <D4State
            icon={IconCopy}
            title="Nenhuma fila marcada"
            text="Selecione ao menos uma fila para ver as conversas."
            actions={
              onToggleTab ? (
                <button type="button" className="d4-btn" onClick={() => onToggleTab("todos")}>
                  Ver todas as conversas
                </button>
              ) : undefined
            }
          />
        ) : noQueuesSelected ? (
          <div className="px-2 py-6 text-center text-xs text-[var(--text-muted)]">
            Selecione ao menos uma fila para ver as conversas
          </div>
        ) : d4 && d4Empty?.failure && displayed.length === 0 ? (
          isDeniedError(d4Empty.failure.error) ? (
            <D4DeniedState to="à Inbox" card={false} />
          ) : (
            <D4LoadError {...d4Empty.failure} headingLevel={2} />
          )
        ) : (
          <>
            {queueSections.map((section) => {
              const renderCards = (items: Conversation[]) =>
                items.map((conversation, index) => (
                  <WindowedRow
                    key={conversation.rowKey ?? conversation.id}
                    index={index}
                    registry={rowWindow}
                  >
                    {() => {
                      // Slots só para linhas na janela (custo ∝ visíveis).
                      const slots = renderCardSlots?.(conversation)
                      return (
                        <ConversationRow
                          conversation={conversation}
                          active={conversation.id === activeConversationId}
                          onSelect={onSelectConversation}
                          onToggle={onToggleSelectOne}
                          assigneeSlot={slots?.assigneeSlot}
                          menuSlot={slots?.menuSlot}
                          selectionMode={selectionMode}
                          selected={selectedIds?.has(conversation.id) ?? false}
                          d4={d4}
                        />
                      )
                    }}
                  </WindowedRow>
                ))

              if (!section.id || !section.label) {
                return (
                  <div key="flat" className="flex flex-col gap-2">
                    {renderCards(section.items)}
                  </div>
                )
              }

              const visual = statusVisual({ id: section.id, label: section.label })
              const SectionIcon = (d4 && inboxQueueIconD4(section.id)) || visual.Icon
              const collapsed = collapsedQueues.has(section.id)
              return (
                <QueueSection
                  key={section.id}
                  id={section.id}
                  label={section.label}
                  count={section.items.length}
                  collapsed={collapsed}
                  onToggle={() => toggleQueueCollapsed(section.id!)}
                  Icon={SectionIcon}
                  iconBg={visual.bg}
                  iconFg={visual.fg}
                  d4Tone={d4 ? inboxQueueToneD4(section.id) : undefined}
                >
                  {renderCards(section.items)}
                </QueueSection>
              )
            })}
            {d4 && displayed.length === 0 && !isLoadingMore && (!isMulti || ligado) ? (
              d4Empty?.query?.trim() ? (
                <D4State
                  icon={IconSearch}
                  title={`Nenhuma conversa para “${d4Empty.query.trim()}”`}
                  text="Busque pelo nome do contato ou por um trecho da última mensagem."
                  actions={
                    d4Empty.onClearSearch ? (
                      <button type="button" className="d4-btn" onClick={d4Empty.onClearSearch}>
                        Limpar busca
                      </button>
                    ) : undefined
                  }
                />
              ) : d4Empty?.filtered ? (
                <D4State
                  icon={IconAdjustmentsHorizontal}
                  title="Nenhuma conversa com esses filtros"
                  text="Tire um filtro ou troque de fila para ver mais conversas."
                  actions={
                    d4Empty.onClearFilters ? (
                      <button type="button" className="d4-btn" onClick={d4Empty.onClearFilters}>
                        Limpar filtros
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                <D4State
                  kind="success"
                  icon={IconCircleCheck}
                  title="Fila vazia"
                  text={`Nenhuma conversa ${selectedQueueIds.length > 1 ? "nestas filas" : "nesta fila"} agora.`}
                />
              )
            ) : null}
            {!d4 && displayed.length === 0 && !isLoadingMore && (!isMulti || ligado) && (
              <div className="px-2 py-6 text-center text-xs text-[var(--text-muted)]">
                Nenhuma conversa encontrada.
              </div>
            )}

            {/* Rodapé do scroll infinito, com altura reservada enquanto há
                mais páginas: o "Carregando mais..." só aparece/some dentro
                dele, sem a lista mudar de altura (antes ela pulava e o
                navegador rolava sozinho). A sentinela fica no topo do
                rodapé, logo depois da última linha (placeholders da janela
                de render incluídos). */}
            {(hasMore || isLoadingMore) && (
              <div data-load-more-footer className="relative h-10 w-full shrink-0">
                {hasMore && (
                  <div
                    ref={sentinelRef}
                    data-load-more-sentinel
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1"
                  />
                )}
                <div
                  data-load-more-indicator
                  aria-hidden={!isLoadingMore}
                  className={cn(
                    "flex h-full items-center justify-center text-[11.5px] text-[var(--text-muted)]",
                    !isLoadingMore && "invisible",
                  )}
                >
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-[var(--text-muted)] border-t-transparent" />
                  <span className="ml-2">Carregando mais...</span>
                </div>
              </div>
            )}
          </>
        )}
        </div>
      </div>
    </section>
  )
}
