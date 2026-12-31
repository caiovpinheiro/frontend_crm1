"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { flushSync } from "react-dom"
import { D4Tip } from "@/components/crm/d4/d4-tip"
import { useQuery } from "@tanstack/react-query"
import { apiUrl } from "@/lib/api"
import {
  DragDropContext,
  Droppable,
  Draggable,
  type DropResult,
} from "@hello-pangea/dnd"
import { d4Scale } from "@/lib/ui-variant"
import { cn } from "@/lib/utils"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { d4DragStyle } from "@/lib/d4-drag-style"
import {
  D4DealBadges,
  D4State,
  formatBrlD4,
  daysSinceD4,
  formatCalendarDateD4,
  formatDealStageCaptionD4,
  type D4FunnelStage,
} from "@/components/crm/d4"
import { D4PageHeader } from "@/components/crm/d4/d4-page-header"
import { D4UnreadCount } from "@/components/crm/d4/d4-unread-count"
import {
  D4DealCard,
  D4FichaBlock,
  D4FichaButton,
  D4FichaField,
  D4FichaFields,
  D4FichaHighlight,
  D4FichaList,
  D4FichaMissingAlert,
  D4FichaRow,
  D4FichaTabs,
  d4DealTone,
  d4FichaWide,
  type D4FichaBlockProps,
} from "@/components/crm/d4/d4-ficha"
import { D4DealViewMenuContext } from "@/components/crm/d4/d4-deal-view-menu"
import { D4FieldMissing, D4FieldValue, d4FieldCopyText, d4FieldTypeIcon } from "@/components/crm/d4/d4-field-value"
import { D4DealCompanyName, D4DealNextAction, D4DealQuickActions } from "@/components/crm/d4-deal-actions"
import { D4OrganizeBanner, D4OrganizeBar } from "@/components/crm/d4-organize-sections"
import { D4FormSkeleton, D4ListSkeleton, D4Skeleton } from "@/components/crm/d4/d4-skeleton"
import { Row } from "@/components/crm/aside-row"
import { CopyValueButton } from "@/components/crm/copy-value-button"
import { TooltipGlass } from "@/components/crm/tooltip-glass"
import { ChannelTypeIcon } from "@/components/inbox/channel-type-icon"
import {
  IconArrowLeft,
  IconBriefcase,
  IconChevronDown,
  IconChevronUp,
  IconCircleX,
  IconGripVertical,
  IconLayoutList,
  IconPencil,
  IconPlus,
  IconMessageCircle,
  IconChecklist,
  IconNote,
  IconClock,
  IconPhone,
  IconBulb,
  IconSettings,
  IconSparkles,
  IconX,
  IconAffiliate,
  IconBrandWhatsapp,
  IconForms,
  IconMail,
  IconPackage,
  IconUser,
} from "@tabler/icons-react"
import { useAsideViewMode, type AsideViewMode } from "@/hooks/use-aside-view-mode"
import {
  channelTypeLabel,
  formatConnectionLabel,
  formatConnectionShort,
  type ConnectionRef,
} from "@/lib/connection-label"
import { useSectionOrder } from "@/hooks/use-section-order"
import { useFieldLayout } from "@/hooks/use-field-layout"
import { resolveCustomFieldGroups, type CustomFieldDef } from "@/lib/field-layout"
import { CustomFieldGroupBlock } from "@/components/crm/fields/custom-field-group-block"
import { formatPhoneDisplay } from "@/lib/phone"
import { useIsMobile } from "@/hooks/use-media-query"
import { useMobileChatChrome } from "@/hooks/use-mobile-chat-chrome"
import { COMPOSER_FOCUS_CHAT_EVENT } from "@/lib/composer-insert"
import { ConversationThreadSkeleton } from "@/components/crm/conversation-skeleton"
import { registerKeepsChatTourBridge } from "@/features/product-tour/keeps-tour-bridge"

// ─── Ordem das seções da sidebar ──────────────────────────────────
// Mudancas (DD4 + DD5 do questionario):
//   - "principal" removido (so tinha Origem, que foi pro cabecalho fixo
//     como Contact.source). Mantido no union pra absorver localStorage
//     antigo — o render trata "principal" como `null`.
//   - "produtos" adicionado: antes ficava abaixo da lista, fora do DnD;
//     agora vira bloco arrastavel como os demais (paridade com inbox
//     ContactAside).
// A chave foi bumpada pra v3 pra invalidar a ordem antiga.
type SidebarSection = "principal" | "contato" | "campos" | "produtos"
// Ordem alinhada ao mockup (hero → Origem/Tags → Produtos → Campos de
// Negócio → Detalhes de Contato). Bump v4 pra invalidar a ordem antiga
// persistida em localStorage.
const SIDEBAR_DEFAULT_ORDER: SidebarSection[] = ["produtos", "campos", "contato"]
const SIDEBAR_STORAGE_KEY = "crm:deal-detail:sidebar-order:v4"

// ── Abas Perfil / Produto ─────────────────────────────────────────
// Origem + Tags continuam FIXOS acima das pills. As seções vão para
// duas abas: "Perfil" (contato + campos de negócio) e "Produto"
// (produtos). `principal` não pertence a nenhuma aba (render null).
type SidebarTab = "perfil" | "produto"
const SIDEBAR_SECTION_TAB: Partial<Record<SidebarSection, SidebarTab>> = {
  contato: "perfil",
  campos: "perfil",
  produtos: "produto",
}
const SIDEBAR_TAB_ITEMS = [
  {
    value: "perfil",
    label: (
      <span className="inline-flex items-center gap-1.5">
        <IconUser size={13} />
        Perfil
      </span>
    ),
  },
  {
    value: "produto",
    label: (
      <span className="inline-flex items-center gap-1.5">
        <IconPackage size={13} />
        Produto
      </span>
    ),
  },
] as const
// Protótipo (`.seg.b-ix-pseg`): Perfil | Produto só com texto.
const D4_TAB_ITEMS = [
  { value: "perfil", label: "Perfil" },
  { value: "produto", label: "Produto" },
] as const satisfies readonly { value: SidebarTab; label: string }[]
import { ChatArea } from "./chat-area"
import { type Message } from "./message-bubble"
import { resolveHighlight, SEVERITY_COLORS, type HighlightSeverity } from "@/lib/highlight"
import { InlineFieldEditor } from "@/components/crm/fields/inline-field-editor"
import { InlineNativeEditor } from "@/components/crm/fields/inline-native-editor"
import { DealLostReasonD4 } from "@/components/crm/deal-lost-reason-field-d4"
import { DealLostReasonField } from "@/components/crm/deal-lost-reason-field"
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge"
import { D4TrackedBlock } from "@/components/crm/d4/d4-tracked-block"
import {
  TrackedInfoSection,
  type TrackedAttribution,
} from "@/components/crm/tracked-info-section"

interface DealOwner {
  initials: string
  name: string
  avatarColor: string
}

export interface DealDetail {
  id: string
  /** Número sequencial do deal por organização (1, 2, 3…). */
  number?: number | null
  /** ID do contato vinculado ao deal (necessário para editar campos do contato inline). */
  contactId?: string | null
  /** Número sequencial do contato por organização. */
  contactNumber?: number | null
  /** Tipo do canal da conversa do contato ("whatsapp"…). Nova interface: Canal, quando a conexão não vem. */
  contactChannel?: string | null
  name: string
  /** Título do negócio. Só a nova interface usa (cabeçalho); sem ele, vale o nome do contato. */
  title?: string | null
  initials: string
  avatarColor: string
  phone?: string
  email?: string | null
  /** @ do WhatsApp (Contact.whatsappUsername), quando disponível. Só leitura. */
  whatsappUsername?: string | null
  /** Valor do negócio (campo "Venda" no painel Kommo). */
  value?: number | string | null
  online?: boolean
  stage?: string
  /** Nome do funil (pipeline) ao qual o deal pertence. Exibido no header. */
  pipelineName?: string | null
  owner?: DealOwner
  /** Status do deal — quando "LOST", o painel exibe o motivo da perda. */
  status?: "OPEN" | "WON" | "LOST" | null
  /** Origem do contato (nativo). Antes vivia em `Deal.source` (campo
   *  fantasma — backend nao persistia), agora puxado de Contact.source via
   *  InlineNativeEditor. Editavel inline no cabecalho fixo da sidebar. */
  contactSource?: string | null
  /** Motivo registrado ao marcar o deal como perdido (texto livre OU label
   *  cadastrado). Exibido em destaque no cabeçalho da sidebar. */
  lostReason?: string | null
  /** Informação rastreada do contato (UTM / click IDs / Meta) — seção Contato. */
  tracked?: TrackedAttribution | null
  /** Data de criação do negócio (ISO). Nova interface: bloco "Negócio". */
  createdAt?: string | null  /** Entrada na etapa atual (ISO, `GET /api/deals/:id`). Nova interface: "Tempo na etapa" na página do negócio. */
  stageEnteredAt?: string | null
}

type TabId = "conversa" | "atividades" | "notas" | "timeline" | "chamadas" | "keeps"

interface DealDetailPanelProps {
  isOpen: boolean
  onClose: () => void
  deal?: DealDetail | null
  /**
   * SalesHub / gaveta: renderiza só a coluna CRM (Perfil/Produto), sem
   * chat e sem overlay fullscreen. Default `false` preserva o painel
   * duas-colunas do kanban.
   */
  crmOnly?: boolean
  // Slots opcionais — quando ausentes, mantém o visual default do v0.
  stageRibbonSlot?: React.ReactNode
  winButtonSlot?: React.ReactNode
  moreActionsSlot?: React.ReactNode
  /**
   * Controles extras no hero azul (ex.: pin/fechar do SalesHub Flow).
   * Renderizado à direita da linha Voltar — não afeta o kanban se omitido.
   */
  headerActionsSlot?: React.ReactNode
  /** Botão dedicado de excluir negócio (atalho visível no header). */
  deleteSlot?: React.ReactNode
  /** Botão de edição do contato (ex.: ContactEditDialog), ao lado do nome. */
  contactEditSlot?: React.ReactNode
  ownerSlot?: React.ReactNode
  sourceSlot?: React.ReactNode
  tagsSlot?: React.ReactNode
  /** DD9: popover/slot de tags do CONTATO (Contact.tags), separado do
   *  `tagsSlot` (que sao tags do Deal). Renderizado no FieldCard
   *  "Dados de Contato" ao lado do label "Tags". */
  contactTagsSlot?: React.ReactNode
  /**
   * Conteúdo da aba "Conversa": o host canônico do chat
   * (`ConversationChatHost` — header, mensagens, composer, busca, kebab),
   * ou o skeleton/estado vazio enquanto a conversa do contato é garantida.
   * Quando ausente, mantém o mock visual do v0.
   */
  chatSlot?: React.ReactNode
  /**
   * Override por tab. Quando definido para a tab atual, substitui o
   * painel <main> inteiro pelo node. Util para Atividades/Notas/
   * Timeline conectarem em endpoints reais sem reescrever o panel.
   */
  tabContentOverride?: Partial<Record<TabId, React.ReactNode>>
  /**
   * Campos personalizados reais do negócio.
   * Quando fornecido, substitui os rótulos hardcoded (FIELD_GROUPS).
   * Cada item: { fieldId, label, value } — value nulo exibe "—".
   * `highlightRules` opcional: regras de formatação condicional (JSON cru).
   * `entityType` + `entityId`: entidade dona do valor (para edição inline).
   * `options`: opções de um campo SELECT.
   */
  customFieldsSlot?: {
    fieldId: string;
    label: string;
    value: string | null;
    type?: string;
    options?: string[];
    entityType?: "contact" | "deal";
    entityId?: string;
    highlightRules?: unknown[] | null;
    /** Highlight já resolvido pelo backend — preferir sobre re-resolver. */
    highlight?: { severity: string; label: string } | null;
    /** Campo obrigatório. Só quando a API devolver (ponto de backend: os campos do painel ainda não trazem). */
    required?: boolean;
  }[]
  /**
   * Seção de produtos do negócio (line items). Renderizada no fim da
   * sidebar, abaixo das seções reordenáveis. Permite adicionar/editar/
   * remover produtos vinculados ao deal.
   */
  productsSlot?: React.ReactNode
  /**
   * Callback para negócio SEM contato vinculado: ao inserir telefone/email
   * nos "Dados de contato", cria um contato novo e vincula ao deal.
   * Quando ausente, os campos ficam só-leitura (comportamento legado).
   */
  onCreateContactForField?: (field: "phone" | "email", value: string) => Promise<void>
  /**
   * Painel de configuração de campos (FieldConfigPanel).
   * Quando fornecido, exibe um botão de engrenagem na sidebar que
   * alterna para o modo de configuração. Visível apenas para admin/manager.
   */
  fieldConfigSlot?: React.ReactNode
  /** Slot de configuração de campos de contato (split do fieldConfigSlot). */
  contactFieldConfigSlot?: React.ReactNode
  /** Slot de configuração de campos de negócio (split do fieldConfigSlot). */
  dealFieldConfigSlot?: React.ReactNode
  /**
   * Dropdown de troca de fase montado externamente (ex.: StagePicker glass).
   * Quando fornecido, substitui o bloco "Funil de vendas / nome da fase" da sidebar.
   */
  stageDropdownSlot?: React.ReactNode
  /**
   * Segmentos reais do funil para a barra de progresso da sidebar.
   * Cada item: { id, name, color, position } — renderizados em ordem de position.
   * Se ausente, cai nos STAGES/FUNNEL_PALETTE hardcoded.
   */
  funnelSegments?: { id: string; name: string; color: string; position: number; /** Etapas de fim do funil (nova interface). */ isWon?: boolean; isLost?: boolean; /** Probabilidade de ganho da etapa (board). */ winProbability?: number | null }[]
  /**
   * Conexão (Channel) por onde o contato está conversando (qual WhatsApp).
   * Exibida como chip no header do contato — distingue quando a pessoa fala
   * por contas/fontes diferentes.
   */
  connection?: ConnectionRef | null
  /**
   * Outros negócios do mesmo contato. Com 2 ou mais, o hero empilha
   * como na caixa de entrada: os demais ficam numa faixa e o aberto
   * é o card inteiro.
   */
  siblingDeals?: {
    id: string
    number?: number | null
    title?: string | null
    stageName?: string | null
    stageColor?: string | null
    pipelineName?: string | null
    status?: string | null
  }[]
  onSelectDeal?: (dealId: string, number?: number | null) => void
  /**
   * Nova interface (D4): a consulta do negócio falhou. Com ela e sem `deal`, a lateral
   * mostra o estado de erro com "Tentar de novo" no lugar do esqueleto.
   */
  loadError?: { onRetry: () => void; /** O servidor respondeu que o negócio não existe (404). */ notFound?: boolean } | null
  /** Nova interface: não lidas na aba "Conversa" (o número que o cartão do funil já traz). */
  unreadCount?: number | null
}

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ size?: number }>; count?: number }[] = [
  { id: "conversa", label: "Conversa", icon: IconMessageCircle },
  { id: "atividades", label: "Tarefas", icon: IconChecklist },
  { id: "notas", label: "Notas", icon: IconNote },
  { id: "timeline", label: "Timeline", icon: IconClock },
  { id: "chamadas", label: "Chamadas", icon: IconPhone },
  { id: "keeps", label: "keeps", icon: IconBulb },
]

// ─────────────────────────────────────────────────────────────────
// ViewModeToggle — alterna entre visão foco (premium) e compacta
// ─────────────────────────────────────────────────────────────────
function ViewModeToggle({ mode, onChange }: { mode: AsideViewMode; onChange: (m: AsideViewMode) => void }) {
  return (
    <div className="flex shrink-0 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] p-0.5">
      <TooltipGlass label="Visão foco" side="top">
        <button type="button" onClick={() => onChange("focus")} aria-label="Visão foco"
          className={cn("flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] transition-colors",
            mode === "focus" ? "bg-[var(--brand-primary)] text-white shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          )}>
          <IconSparkles size={12} />
        </button>
      </TooltipGlass>
      <TooltipGlass label="Visão compacta" side="top">
        <button type="button" onClick={() => onChange("compact")} aria-label="Visão compacta"
          className={cn("flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] transition-colors",
            mode === "compact" ? "bg-[var(--brand-primary)] text-white shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          )}>
          <IconLayoutList size={12} />
        </button>
      </TooltipGlass>
    </div>
  )
}

export function DealDetailPanel({
  isOpen,
  onClose,
  deal,
  crmOnly = false,
  contactTagsSlot,
  moreActionsSlot,
  headerActionsSlot,
  deleteSlot: _deleteSlot,
  contactEditSlot,
  ownerSlot,
  sourceSlot,
  tagsSlot,
  productsSlot,
  onCreateContactForField,
  chatSlot,
  tabContentOverride,
  customFieldsSlot,
  fieldConfigSlot,
  contactFieldConfigSlot,
  dealFieldConfigSlot,
  stageDropdownSlot,
  funnelSegments,
  connection,
  siblingDeals,
  onSelectDeal,
  loadError,
  unreadCount,
}: DealDetailPanelProps) {
  // Retrocompatibilidade: split slots sobrepõem o legado fieldConfigSlot
  const resolvedContactConfig = contactFieldConfigSlot ?? fieldConfigSlot ?? null;
  const resolvedDealConfig = dealFieldConfigSlot ?? null;
  const [activeTab, setActiveTab] = useState<TabId>("conversa")

  useEffect(() => {
    registerKeepsChatTourBridge((tab) => setActiveTab(tab))
    return () => registerKeepsChatTourBridge(null)
  }, [])
  // Config de visibilidade dos campos personalizados: um toggle por entidade
  // (contato/negócio), aberto inline dentro do card "Informações do Negócio"
  // — paridade com o aside do Inbox (contact-aside.tsx), que usa engrenagens
  // por seção em vez de uma única engrenagem global no hero.
  const [contactConfigOpen, setContactConfigOpen] = useState(false)
  const [dealConfigOpen, setDealConfigOpen] = useState(false)
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({})
  // Optimistic updates para campos nativos do deal
  const [dealNative, setDealNative] = useState<Record<string, string>>({})
  const [trackedOverrides, setTrackedOverrides] = useState<TrackedAttribution>({})
  // Modo edição para campos personalizados do negócio
  const [dealCustomEditMode, setDealCustomEditMode] = useState(false)
  const [extensionOpen, setExtensionOpen] = useState(false)

  // Ao trocar de lead, limpa os overrides locais (fieldValues/dealNative).
  // Esses estados são keyed pelo ID da DEFINIÇÃO do campo (o mesmo em todos
  // os leads), então sem este reset o valor editado num lead "vazava" para
  // o próximo até um F5 remontar o componente.
  useEffect(() => {
    setFieldValues({})
    setDealNative({})
    setTrackedOverrides({})
    setExtensionOpen(false)
  }, [deal?.id])
  const [sectionOrder, reorderSections] = useSectionOrder<SidebarSection>(
    SIDEBAR_STORAGE_KEY,
    SIDEBAR_DEFAULT_ORDER,
  )

  // Aba ativa da sidebar (Perfil por padrão — conteúdo primário do operador).
  const [activeSidebarTab, setActiveSidebarTab] = useState<SidebarTab>("perfil")
  // D4: blocos recolhíveis da lateral (como na ficha do contato; começam abertos).
  const [contactSectionOpen, setContactSectionOpen] = useState(true)
  // D4: ≡ do protótipo (Organizar seções) deixa as alças de arrastar à vista.
  const [organizeD4, setOrganizeD4] = useState(false)

  // Toggle foco ↔ compacto (compartilhado com contact-aside via localStorage).
  const [viewMode, setViewMode] = useAsideViewMode()

  // Hero recolhido: esconde anel/barra/grid pra ampliar a área de campos.
  const [heroCollapsed, setHeroCollapsed] = useState(() => {
    if (typeof window === "undefined") return false
    try {
      return window.localStorage.getItem("deal-aside-hero-collapsed") === "1"
    } catch {
      return false
    }
  })
  // Nova interface (D4): cabeçalho do negócio do protótipo (heroBody).
  const d4 = useUiD4Active()
  // D4: o shell já tem o único <main> da página; a coluna da conversa vira <section> com nome
  // (sem `main` dentro de `main`, axe). A clássica segue com <main>.
  const PaneTag = d4 ? "section" : "main"
  const toggleHeroCollapsed = useCallback(() => {
    setHeroCollapsed((v) => {
      try {
        window.localStorage.setItem("deal-aside-hero-collapsed", v ? "0" : "1")
      } catch {
        /* fail-silent */
      }
      return !v
    })
  }, [])

  // Detecção de viewport: < 768px (phone) usa switcher Chat | Negócio (só um
  // painel por vez, paridade com o Inbox) — empilhar aside + chat cortava as
  // mensagens. Desktop/tablet mantém o grid 2-colunas com resize.
  const isMobile = useIsMobile()
  // Mobile: esconde bottom nav global enquanto o chat do deal estiver aberto
  // (o ChatArea dentro do chatSlot também chama o hook — é contado).
  // Negócio que não existe (D4): as barras do celular continuam à vista.
  useMobileChatChrome(Boolean(!crmOnly && isOpen && chatSlot && !(d4 && !deal && loadError?.notFound)))

  // Switcher mobile Chat/Negócio — default Chat, resetado a cada novo deal
  // ou reabertura do painel.
  const [mobilePaneTab, setMobilePaneTab] = useState<"chat" | "negocio">("chat")
  useEffect(() => {
    if (isOpen) setMobilePaneTab("chat")
  }, [deal?.id, isOpen])
  // "Enviar produto" (e similares) pedem foco no Chat — no mobile o composer
  // só existe nessa aba; sem isso o texto ficava pendente e a box vazia.
  useEffect(() => {
    function onFocusChat() {
      setMobilePaneTab("chat")
    }
    window.addEventListener(COMPOSER_FOCUS_CHAT_EVENT, onFocusChat)
    return () => window.removeEventListener(COMPOSER_FOCUS_CHAT_EVENT, onFocusChat)
  }, [])

  // DD8 do questionario: respeitar visibilidade de blocos configurada via
  // FieldConfigPanel admin (PUT /api/field-layout, context=deal_panel_v2).
  // Antes o painel era estatico e ignorava qualquer toggle de "olho" feito
  // na config — o operador clicava "esconder Produtos" e nada acontecia.
  // Mapeamento sectionId interno -> id da taxonomia field-layout.
  const { sections: fieldLayoutSections } = useFieldLayout("deal_panel_v2", isOpen)
  const sectionHiddenMap = useMemo(() => {
    const FIELD_LAYOUT_TO_INTERNAL: Record<string, SidebarSection> = {
      dados_contato: "contato",
      campos_negocio: "campos",
      produtos: "produtos",
    }
    const hidden: Partial<Record<SidebarSection, boolean>> = {}
    for (const section of fieldLayoutSections ?? []) {
      const internal = FIELD_LAYOUT_TO_INTERNAL[section.id]
      if (internal && section.hidden) hidden[internal] = true
    }
    return hidden
  }, [fieldLayoutSections])

  // ── Agrupamento visual dos campos personalizados (PRD Agrupamento de
  //    Campos na Aside). Resolve os grupos configurados em
  //    field_layout_configs (context=deal_panel_v2) considerando as duas
  //    entidades (deal/contact) presentes no customFieldsSlot. Sem
  //    grupos → devolve um único bucket com todos os campos (fallback
  //    flat = RN-05/CA-01), preservando o layout atual em grade.
  type SlotItem = NonNullable<typeof customFieldsSlot>[number]
  const customFieldGroups = useMemo<
    Array<{ id: string; title: string | null; collapsedDefault: boolean; fields: SlotItem[] }>
  >(() => {
    const slot = customFieldsSlot ?? []
    if (slot.length === 0) return []
    const dealDefs: CustomFieldDef[] = []
    const contactDefs: CustomFieldDef[] = []
    const bySlotId = new Map<string, SlotItem>()
    for (const f of slot) {
      bySlotId.set(f.fieldId, f)
      const def: CustomFieldDef = { id: f.fieldId, name: f.fieldId, label: f.label, type: f.type ?? "TEXT" }
      if (f.entityType === "deal") dealDefs.push(def)
      else contactDefs.push(def)
    }
    const dealGroups = resolveCustomFieldGroups(fieldLayoutSections ?? [], dealDefs, "deal")
    const contactGroups = resolveCustomFieldGroups(fieldLayoutSections ?? [], contactDefs, "contact")
    const hasRealDeal = dealGroups.some((g) => g.group !== null)
    const hasRealContact = contactGroups.some((g) => g.group !== null)
    if (!hasRealDeal && !hasRealContact) {
      // Fallback flat: 1 bucket com todos os campos, sem header (mantém
      // o card único "Informações do Negócio" como estava).
      return [{ id: "__all__", title: null, collapsedDefault: false, fields: slot }]
    }
    const out: Array<{ id: string; title: string | null; collapsedDefault: boolean; fields: SlotItem[] }> = []
    const orphans: SlotItem[] = []
    const emit = (groups: typeof dealGroups) => {
      for (const g of groups) {
        const fields = g.fields.map((d) => bySlotId.get(d.id)).filter(Boolean) as SlotItem[]
        if (fields.length === 0) continue
        if (g.group === null) orphans.push(...fields)
        else out.push({ id: g.group.id, title: g.group.label, collapsedDefault: g.group.collapsedDefault, fields })
      }
    }
    emit(dealGroups)
    emit(contactGroups)
    if (orphans.length > 0) {
      out.push({ id: "__orphans__", title: "Outros campos", collapsedDefault: false, fields: orphans })
    }
    return out
  }, [customFieldsSlot, fieldLayoutSections])

  // ── Resize da sidebar do detalhe (drag horizontal) ───────────────
  // Largura persistida em localStorage por operador. Min 280 evita
  // truncar o nome do estágio/dropdown; max 560 garante que o chat
  // (coluna direita) mantenha legibilidade mesmo em telas pequenas.
  // Default 340 mantém o tamanho histórico do v0 pra quem nunca
  // arrastou ficar igual ao que já conhecia.
  const SIDEBAR_WIDTH_STORAGE_KEY = "crm:deal-detail.sidebarWidth"
  const SIDEBAR_WIDTH_MIN = 280
  const SIDEBAR_WIDTH_MAX = 560
  const SIDEBAR_WIDTH_DEFAULT = 340
  /** D4: lateral do protótipo (`.b-dws-grid`) até o operador arrastar —
   *  `clamp(360px, 26vw, 440px)`, 340 px abaixo de 1024. O CSS desenha
   *  (`--d4-dws-side-w`); aqui só o número do divisor (teclado/leitor). */
  const d4DefaultSideWidth = () => {
    if (typeof window === "undefined") return 360
    const vw = window.innerWidth
    return vw < 1024 ? 340 : Math.min(440, Math.max(360, Math.round(vw * 0.26)))
  }
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    if (typeof window === "undefined") return SIDEBAR_WIDTH_DEFAULT
    const raw = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)
    const parsed = raw ? Number(raw) : NaN
    if (!Number.isFinite(parsed)) return SIDEBAR_WIDTH_DEFAULT
    return Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, parsed))
  })
  const [widthTouched, setWidthTouched] = useState<boolean>(() => {
    if (typeof window === "undefined") return false
    try {
      return window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY) != null
    } catch {
      return false
    }
  })
  // D4 (protótipo d4-rs.js): lateral de 320 a 560 px; a conversa nunca fica abaixo de 400 px.
  const sideMin = d4 ? 320 : SIDEBAR_WIDTH_MIN
  const d4Fluid = d4 && !widthTouched
  const asideWidth = d4Fluid ? d4DefaultSideWidth() : sidebarWidth
  const asideCol = d4Fluid ? "var(--d4-dws-side-w, 360px)" : `${sidebarWidth}px`
  // Arrasto da divisória: a largura vai direto na grade (uma vez por quadro), sem
  // redesenhar o painel e a conversa a cada movimento; o estado muda ao soltar.
  const stopResizeRef = useRef<(() => void) | null>(null)
  const onResizeStart = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault()
      stopResizeRef.current?.()
      const grid = e.currentTarget.parentElement
      const startX = e.clientX
      let next: number | null = null
      let frame = 0
      const onMove = (ev: MouseEvent) => {
        const delta = (ev.clientX - startX) / d4Scale()
        next = Math.min(SIDEBAR_WIDTH_MAX, Math.max(sideMin, asideWidth + delta))
        if (frame) return
        frame = requestAnimationFrame(() => {
          frame = 0
          grid?.style.setProperty("--rs-side", `${next}px`)
        })
      }
      const stop = () => {
        stopResizeRef.current = null
        if (frame) cancelAnimationFrame(frame)
        window.removeEventListener("mousemove", onMove)
        window.removeEventListener("mouseup", onUp)
        document.body.style.cursor = ""
        document.body.style.userSelect = ""
      }
      const onUp = () => {
        stop()
        const width = next
        if (width === null) return
        // O estado entra na tela antes de sair a largura do arrasto: sem piscar.
        flushSync(() => {
          setWidthTouched(true)
          setSidebarWidth(width)
        })
        grid?.style.removeProperty("--rs-side")
        try {
          window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(width))
        } catch {
          // localStorage pode estar bloqueado (private mode / quota); fail-silent
        }
      }
      stopResizeRef.current = stop
      // Cursor global e bloqueio de seleção de texto evitam "fantasmas" ao puxar rápido.
      document.body.style.cursor = "col-resize"
      document.body.style.userSelect = "none"
      window.addEventListener("mousemove", onMove)
      window.addEventListener("mouseup", onUp)
    },
    [asideWidth, sideMin],
  )

  // Seções visíveis na aba ativa (Origem/Tags são fixos, fora daqui).
  const tabbedSections = useMemo(
    () =>
      sectionOrder.filter((s) => {
        if (SIDEBAR_SECTION_TAB[s] !== activeSidebarTab) return false
        // D4: o bloco "Negócio" (valor, criado em, motivo da perda) vive aqui; os campos decidem lá dentro.
        if (d4 && s === "campos") return true
        if (sectionHiddenMap[s]) return false
        if (s === "campos" && (!customFieldsSlot || customFieldsSlot.length === 0))
          return false
        if (s === "produtos" && !productsSlot) return false
        return true
      }),
    [sectionOrder, activeSidebarTab, sectionHiddenMap, customFieldsSlot, productsSlot, d4],
  )

  // Arrastar e setas (D4) gravam pela mesma função. Índices relativos à aba atual → traduz p/ posição absoluta.
  function moveSidebarSection(fromIndex: number, toIndex: number) {
    const from = tabbedSections[fromIndex]
    const to = tabbedSections[toIndex]
    if (!from || !to) return
    reorderSections(sectionOrder.indexOf(from), sectionOrder.indexOf(to))
  }

  function handleSidebarDragEnd(result: DropResult) {
    if (!result.destination) return
    moveSidebarSection(result.source.index, result.destination.index)
  }
  const organizingD4 = organizeD4 && activeSidebarTab === "perfil"

  // ESC fecha o painel quando esta aberto. Ignora se algum input/
  // textarea/contenteditable estiver focado para nao atrapalhar
  // edicao (composer, notas, inline edits).
  useEffect(() => {
    if (!isOpen) return
    function onKey(e: KeyboardEvent) {
      // Esc já tratado por um menu/popover aberto por cima: fecha só ele.
      if (e.key !== "Escape" || e.defaultPrevented) return
      const t = e.target as HTMLElement | null
      const tag = t?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t?.isContentEditable) return
      onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isOpen, onClose])

  // Cleanup defensivo: se o componente desmontar (painel fechado) durante
  // um drag em andamento, removemos listeners pra evitar memory leak e
  // restauramos o cursor/seleção globais.
  useEffect(() => () => stopResizeRef.current?.(), [])

  // Enquanto isOpen=true mas o detail ainda está carregando (API assíncrona),
  // mostra o MESMO frame do painel carregado (hero na sidebar + área de
  // conversa) — o skeleton antigo (barra de topo glass) gerava flash de
  // "layout legado" a cada clique.
  if (!deal) {
    if (!isOpen) return null;
    // D4: esqueleto no padrão da Lista (peças `d4-skel`): cartão azul, Perfil | Produto, ações rápidas e campos.
    const skeletonAside = d4 ? (
      <aside
        aria-label="Carregando detalhes do negócio"
        aria-busy="true"
        className={cn("flex h-full min-h-0 flex-col overflow-hidden", crmOnly ? "w-full" : "d4-dws-side")}
      >
        <div className="d4-dws-skel">
          <div className="d4-dws-skel-top" aria-hidden>
            <D4Skeleton height={166} radius={20} />
            <D4Skeleton height={40} radius={9999} />
            <div className="d4-dws-skel-row">
              <D4Skeleton width={77} height={32} radius={9999} />
              <D4Skeleton width={85} height={32} radius={9999} />
              <D4Skeleton width={117} height={32} radius={9999} />
            </div>
          </div>
          <D4FormSkeleton fields={4} label="Carregando o negócio…" />
        </div>
      </aside>
    ) : (
      <aside
        aria-label="Carregando detalhes do negócio"
        aria-busy="true"
        className={cn(
          "flex h-full min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] shadow-[var(--glass-shadow)] backdrop-blur-md",
          !crmOnly && isMobile && "max-h-[42vh] h-auto shrink-0",
          crmOnly && "rounded-none border-0 shadow-none",
          d4 && !crmOnly && "d4-dws-side",
        )}
      >
        <div className={cn("shrink-0 px-3", crmOnly ? "pt-1.5" : "pt-2")}>
          <header className="relative isolate mb-2 rounded-xl border border-white/10 bg-[#2e3b6e] px-4 pb-3 pt-3 text-white shadow-[var(--glass-shadow-sm)]">
            <div className="relative flex items-center gap-1.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Voltar"
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-white backdrop-blur-sm transition-all hover:bg-white/25 hover:border-white/40"
              >
                <IconArrowLeft size={13} strokeWidth={2.5} />
                <span className="font-display text-[11px] font-semibold leading-none">Voltar</span>
              </button>
              <div className="flex-1" />
              {headerActionsSlot ? (
                <div className="flex shrink-0 items-center gap-0.5">
                  {headerActionsSlot}
                </div>
              ) : null}
            </div>
            <div className="relative mt-3 flex items-center gap-3">
              <div className="size-11 animate-pulse rounded-full bg-white/20" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-36 animate-pulse rounded bg-white/25" />
                <div className="h-3 w-20 animate-pulse rounded bg-white/15" />
              </div>
            </div>
          </header>
        </div>
        <div className="aside-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3.5 pb-4 pt-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-2.5 w-16 animate-pulse rounded bg-[var(--glass-bg-strong)]" />
              <div className="h-8 w-full animate-pulse rounded-lg bg-[var(--glass-bg-strong)]" />
            </div>
          ))}
        </div>
      </aside>
    );
    // D4: o servidor respondeu 404 → aviso na página inteira (protótipo `dealPage`), sem "Tentar de novo".
    if (d4 && loadError?.notFound) {
      const missing = (
        <D4State
          icon={IconBriefcase}
          headingLevel={2}
          title="Negócio não encontrado"
          text="Volte ao funil para escolher outro negócio."
          actions={
            <button type="button" className="d4-btn" onClick={onClose}>
              Voltar ao Pipeline
            </button>
          }
        />
      );
      if (crmOnly) return <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">{missing}</div>;
      return (
        <div className="d4-deal-404" role="region" aria-label="Negócio">
          <D4PageHeader title="Negócio" sticky={false} />
          {missing}
        </div>
      );
    }
    // D4: consulta falhou → estado de erro com "Tentar de novo" no lugar do esqueleto.
    const loadingAside =
      d4 && loadError ? (
        <aside
          aria-label="Detalhes do negócio"
          className={cn("flex h-full min-h-0 flex-col overflow-hidden", crmOnly ? "w-full" : "d4-dws-side")}
        >
          <D4State
            kind="error"
            headingLevel={2}
            title="Não foi possível carregar o negócio"
            text="Verifique a conexão e tente de novo."
            actions={
              <>
                <button type="button" className="d4-btn d4-btn-primary" onClick={loadError.onRetry}>
                  Tentar de novo
                </button>
                <button type="button" className="d4-btn" onClick={onClose}>
                  Voltar
                </button>
              </>
            }
          />
        </aside>
      ) : (
        skeletonAside
      );
    if (crmOnly) {
      return <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">{loadingAside}</div>;
    }
    return (
      <div
        className="fixed inset-0 z-50 translate-x-0 transition-transform duration-300 ease-out"
        data-d4-part={d4 ? "dws-root" : undefined}
        style={
          d4
            ? undefined
            : {
                background:
                  "linear-gradient(135deg, var(--bg-base) 0%, var(--bg-mesh-1) 40%, var(--bg-mesh-2) 70%, var(--bg-base) 100%)",
                backgroundAttachment: "fixed",
              }
        }
      >
        <div className={cn("flex h-full flex-col gap-3.5 overflow-hidden p-4", d4 && "d4-dws")}>
          <div
            className={cn(
              "min-h-0 flex-1 overflow-hidden",
              isMobile ? "flex flex-col gap-2" : "grid gap-1",
              d4 && !isMobile && "d4-dws-grid",
            )}
            style={
              !isMobile
                ? {
                    gridTemplateColumns: d4
                    ? `max(${sideMin}px, min(var(--rs-side, ${asideCol}), calc(100% - 420px))) 16px minmax(0, 1fr)`
                    : `var(--rs-side, ${asideCol}) 8px minmax(0, 1fr)`,
                    gridTemplateRows: "minmax(0, 1fr)",
                  }
                : undefined
            }
          >
            {loadingAside}
            {!isMobile && <div aria-hidden className="w-2" />}
            <PaneTag
              aria-label={d4 && loadError ? "Conversa" : "Carregando conversa"}
              aria-busy={d4 && loadError ? undefined : "true"}
              className={cn(
                "flex h-full min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] shadow-[var(--glass-shadow)] backdrop-blur-md",
                isMobile && "flex-1",
                d4 && "d4-dws-c",
              )}
            >
              <TabsBar activeTab="conversa" onChange={() => undefined} d4={d4} />
              {d4 && loadError ? null : d4 ? (
                <div className="d4-dws-skel-chat">
                  <D4ListSkeleton rows={6} label="Carregando a conversa…" />
                </div>
              ) : (
                <ConversationThreadSkeleton />
              )}
            </PaneTag>
          </div>
        </div>
      </div>
    );
  }

  // Funil (hero): deriva o índice da etapa atual casando o NOME da etapa
  // (deal.stage) com os segmentos reais. Alimenta o anel de progresso e a
  // barra segmentada — mesma fonte usada pelo contact-aside do inbox.
  const sortedFunnel =
    funnelSegments && funnelSegments.length > 0
      ? [...funnelSegments].sort((a, b) => a.position - b.position)
      : null
  const currentSegIdx = sortedFunnel
    ? sortedFunnel.findIndex((s) => s.name === deal.stage)
    : -1
  const funnelTotal = sortedFunnel?.length ?? 0
  // D4 no Flow: o painel já está dentro de `<aside aria-label="Detalhes do negócio">` (sales-hub-view);
  // um segundo landmark igual, aninhado, confunde o leitor de tela (axe). Na página do negócio segue `<aside>`.
  const PanelAside = d4 && crmOnly ? "div" : "aside"
  const funnelCurrent = currentSegIdx >= 0 ? currentSegIdx + 1 : 0

  // Mensagens default (mock alinhado ao DS) — usadas quando nao ha chatSlot.
  const fallbackMessages: Message[] = [
    {
      id: "1",
      content: "Olá! Aqui está meu currículo conforme combinado.",
      time: "15:24",
      type: "incoming",
    },
    {
      id: "2",
      content: `Olá, ${deal.name.split(" ")[0]}! Recebi seu currículo. Vou analisar e retorno até amanhã com os próximos passos.`,
      time: "15:32",
      type: "outgoing",
      senderInitials: "AS",
    },
    {
      id: "3",
      content: "Perfeito! Fico no aguardo. Se precisar de mais documentação, me avise.",
      time: "15:35",
      type: "incoming",
    },
  ]

  // ── Nova interface (D4): blocos da lateral no desenho da ficha ──────────
  // Mesmos dados, editores, permissões e chamadas dos blocos atuais; só o desenho muda.
  // Começa na visão do protótipo (rótulo em cima, duas colunas); a compacta é escolha da pessoa.
  const d4View: AsideViewMode = viewMode
  // Trocar de visão e recolher ficam no ⋯. Como antes, recolhe no Flow e no celular;
  // na página (≥ 768 px) o cartão só tem o miolo.
  const canCollapseD4 = crmOnly || isMobile
  const withViewMenuD4 = (menu: React.ReactNode) =>
    menu ? (
      <D4DealViewMenuContext.Provider
        value={{
          view: viewMode,
          onViewChange: setViewMode,
          collapse: canCollapseD4 ? { collapsed: heroCollapsed, onToggle: toggleHeroCollapsed } : undefined,
        }}
      >
        {menu}
      </D4DealViewMenuContext.Provider>
    ) : undefined
  const contactInvalidateKeys: unknown[][] = deal.contactId ? [["contact-sidebar", deal.contactId]] : []
  const nativeEditorD4 = (
    key: "name" | "phone" | "email" | "source",
    label: string,
    extra: Partial<React.ComponentProps<typeof InlineNativeEditor>> & { value: string | undefined },
  ) => (
    <InlineNativeEditor
      entityType="contact"
      entityId={deal.contactId!}
      fieldKey={key}
      label={label}
      invalidateKeys={contactInvalidateKeys}
      onSaved={(v) => setDealNative((p) => ({ ...p, [key]: v }))}
      textClassName="d4-ficha-val"
      emptyClassName="d4-ficha-val d4-ficha-empty"
      {...extra}
    />
  )
  const contactBlockD4 = (dragHandleProps: D4FichaBlockProps["dragHandleProps"]) => {
    const connectionText = connection
      ? `${channelTypeLabel(connection.type)} · ${formatConnectionShort(connection)}`
      : null
    const channelOnly = !connection && deal.contactChannel ? channelTypeLabel(deal.contactChannel) : null
    const emptyText = <span className="d4-ficha-val d4-ficha-empty">+ Adicionar</span>
    return (
      <>
        <D4FichaBlock
          title="Contato"
          icon={<IconUser />}
          meta={deal.contactNumber != null ? <span>#{deal.contactNumber}</span> : undefined}
          open={contactSectionOpen}
          onToggle={() => setContactSectionOpen((v) => !v)}
          dragHandleProps={dragHandleProps}
          summary={
            deal.contactId ? (
              <Link className="d4-ficha-link" href={`/contacts/${encodeURIComponent(deal.contactId)}`}>
                Abrir ficha completa
              </Link>
            ) : undefined
          }
          actions={
            contactEditSlot || resolvedContactConfig ? (
              <>
                {/* Lápis de edição do contato — ao lado da engrenagem do contato. */}
                {contactEditSlot}
                {resolvedContactConfig && (
                  <D4FichaButton
                    label={contactConfigOpen ? "Fechar configurações" : "Configurar campos de contato"}
                    data-active={contactConfigOpen || undefined}
                    onClick={() => setContactConfigOpen((v) => !v)}
                  >
                    {contactConfigOpen ? <IconX aria-hidden /> : <IconSettings aria-hidden />}
                  </D4FichaButton>
                )}
              </>
            ) : undefined
          }
        >
          {contactConfigOpen && resolvedContactConfig ? <div className="d4-ficha-config">{resolvedContactConfig}</div> : null}
          <D4FichaList view={d4View}>
            <D4FichaRow label="Nome" wide>
              {deal.contactId ? (
                nativeEditorD4("name", "Nome", { value: dealNative["name"] ?? deal.name, placeholder: "+ Adicionar" })
              ) : (
                <span className="d4-ficha-val" title={deal.name}>
                  {deal.name || emptyText}
                </span>
              )}
            </D4FichaRow>
            <D4FichaRow label="Telefone" wide>
              {deal.contactId ? (
                nativeEditorD4("phone", "Telefone", {
                  value: dealNative["phone"] ?? deal.phone,
                  inputType: "tel",
                  placeholder: "+ Adicionar",
                  formatDisplay: (v) => formatPhoneDisplay(v),
                })
              ) : onCreateContactForField ? (
                <InlineNativeEditor
                  value={dealNative["phone"] ?? deal.phone}
                  entityType="deal"
                  entityId={deal.id}
                  fieldKey="phone"
                  label="Telefone"
                  inputType="tel"
                  placeholder="+ Adicionar"
                  formatDisplay={(v) => formatPhoneDisplay(v)}
                  customSave={(v) => onCreateContactForField("phone", v)}
                  onSaved={(v) => setDealNative((p) => ({ ...p, phone: v }))}
                  textClassName="d4-ficha-val"
                  emptyClassName="d4-ficha-val d4-ficha-empty"
                />
              ) : deal.phone ? (
                <a href={`tel:${deal.phone}`} className="d4-ficha-val" title={formatPhoneDisplay(deal.phone)}>
                  {formatPhoneDisplay(deal.phone)}
                </a>
              ) : (
                emptyText
              )}
            </D4FichaRow>
            <D4FichaRow label="E-mail" wide>
              {deal.contactId ? (
                nativeEditorD4("email", "E-mail", {
                  value: dealNative["email"] ?? (deal.email ?? undefined),
                  inputType: "email",
                  placeholder: "+ Adicionar",
                })
              ) : onCreateContactForField ? (
                <InlineNativeEditor
                  value={dealNative["email"] ?? (deal.email ?? undefined)}
                  entityType="deal"
                  entityId={deal.id}
                  fieldKey="email"
                  label="E-mail"
                  inputType="email"
                  placeholder="+ Adicionar"
                  customSave={(v) => onCreateContactForField("email", v)}
                  onSaved={(v) => setDealNative((p) => ({ ...p, email: v }))}
                  textClassName="d4-ficha-val"
                  emptyClassName="d4-ficha-val d4-ficha-empty"
                />
              ) : (
                <span className={cn("d4-ficha-val", !deal.email && "d4-ficha-empty")} title={deal.email ?? undefined}>
                  {deal.email || "+ Adicionar"}
                </span>
              )}
            </D4FichaRow>
            {deal.contactId ? (
              <D4FichaRow label="Origem">
                {nativeEditorD4("source", "Origem", {
                  value: dealNative["source"] ?? (deal.contactSource ?? ""),
                  placeholder: "Adicionar origem",
                  suggestionsFrom: "contact-sources",
                })}
              </D4FichaRow>
            ) : null}
            {/* @ WhatsApp — só leitura, vem do webhook Meta */}
            {deal.whatsappUsername ? (
              <FichaTextRowD4
                label="@ WhatsApp"
                value={`@${deal.whatsappUsername.replace(/^@/, "")}`}
                wide={deal.whatsappUsername.length > 18}
              />
            ) : null}
            {connection && connectionText ? (
              <D4FichaRow label="Canal" wide>
                <span className="d4-ficha-text group">
                  <ChannelTypeIcon type={connection.type} size={14} />
                  <span title={`Conversando por ${formatConnectionLabel(connection)}`}>{connectionText}</span>
                  <CopyValueButton text={connectionText} />
                </span>
              </D4FichaRow>
            ) : channelOnly ? (
              <D4FichaRow label="Canal">
                <span className="d4-ficha-text">
                  <ChannelTypeIcon type={deal.contactChannel} size={14} />
                  <span>{channelOnly}</span>
                </span>
              </D4FichaRow>
            ) : null}
          </D4FichaList>
        </D4FichaBlock>
        {/* Bloco próprio no desenho; abre e fecha com o Contato e segue ele ao arrastar. */}
        {contactSectionOpen && deal.contactId ? (
          <D4TrackedBlock
            values={{ ...(deal.tracked ?? {}), ...trackedOverrides }}
            contactId={deal.contactId}
            invalidateKeys={contactInvalidateKeys}
            onSaved={(key, v) => setTrackedOverrides((p) => ({ ...p, [key]: v }))}
          />
        ) : null}
      </>
    )
  }
  const dealFieldRowD4 = (field: SlotItem) => {
    const currentValue = fieldValues[field.fieldId] ?? field.value
    const hl = field.highlight ?? resolveHighlight(currentValue, field.highlightRules)
    const canEdit = !!field.entityType && !!field.entityId
    const colors = hl ? SEVERITY_COLORS[hl.severity as HighlightSeverity] : null
    const badge = hl && colors ? <D4FichaHighlight label={hl.label} bg={colors.bg} fg={colors.text} border={colors.border} /> : undefined
    const empty = !currentValue || !currentValue.trim() || currentValue === "—"
    const required = !!field.required
    const shown = badge ?? <D4FieldValue type={field.type} value={currentValue} />
    return (
      <D4FichaField
        key={field.fieldId}
        label={field.label}
        empty={empty}
        required={required}
        icon={crmOnly ? undefined : d4FieldTypeIcon((field as { type?: string }).type)}
      >
        {canEdit ? (
          <InlineFieldEditor
            fieldId={field.fieldId}
            label={field.label}
            fieldType={(field as { type?: string }).type ?? "TEXT"}
            fieldOptions={field.options ?? []}
            value={currentValue ?? null}
            entityType={field.entityType!}
            entityId={field.entityId!}
            invalidateKeys={[["deal-detail-v2", deal.id]]}
            onSaved={(v) => setFieldValues((prev) => ({ ...prev, [field.fieldId]: v }))}
            textClassName="d4-ficha-val"
            placeholder="Sem valor"
            d4Pencil
            displayNode={shown}
            d4EmptyNode={required ? <D4FieldMissing /> : undefined}
            d4CopyText={badge ? undefined : d4FieldCopyText((field as { type?: string }).type, currentValue)}
            d4AddText={!crmOnly}
          />
        ) : empty ? (
          required ? <D4FieldMissing /> : <span className="d4-ficha-val d4-ficha-empty">Sem valor</span>
        ) : (
          <span className="d4-ficha-val">{shown}</span>
        )}
      </D4FichaField>
    )
  }
  // Página do negócio: "Campos do negócio" sempre aparece (vazio, com o resumo e a engrenagem), salvo se escondido na configuração.
  const showDealFieldsD4 = !sectionHiddenMap["campos"]
  const dealFieldsTotalD4 = customFieldsSlot?.length ?? 0
  // Página do negócio (protótipo `.f1-sec-side`): "N de N preenchidos" embaixo do título. No Flow (crmOnly), sem contador.
  const dealFieldsFilledD4 = (customFieldsSlot ?? []).filter((f) => {
    const v = fieldValues[f.fieldId] ?? f.value
    return !!v && v !== "—" && v.trim() !== ""
  }).length
  // Protótipo: o aviso lista os obrigatórios sem valor.
  const dealFieldsMissingD4 = (customFieldsSlot ?? [])
    .filter((f) => {
      const v = fieldValues[f.fieldId] ?? f.value
      return !!f.required && (!v || v === "—" || v.trim() === "")
    })
    .map((f) => f.label)
  const dealOpenD4 = String(deal.status ?? "OPEN").toUpperCase() === "OPEN"
  const stageProbabilityD4 = sortedFunnel?.[currentSegIdx]?.winProbability ?? null
  const stageDaysD4 = daysSinceD4(deal.stageEnteredAt)
  // Protótipo `dealPage`: bloco "Negócio" (valor, criado em) e, logo abaixo, "Campos do negócio".
  const dealFieldsBlockD4 = (dragHandleProps: D4FichaBlockProps["dragHandleProps"]) => {
    const valueNum = deal.value == null || deal.value === "" ? 0 : Number(deal.value)
    const created = deal.createdAt ? formatCalendarDateD4(deal.createdAt) : ""
    return (
      <>
        {/* Protótipo: Próxima ação antes do Negócio (a mesma tarefa pendente da aba Tarefas). */}
        <D4DealNextAction
          dealId={deal.id}
          contactId={deal.contactId ?? null}
          contactName={deal.name}
          closed={!dealOpenD4}
        />
        <D4FichaBlock
          title="Negócio"
          icon={<IconBriefcase />}
          actions={deal.number != null ? <span className="d4-ficha-num">#{deal.number}</span> : undefined}
          dragHandleProps={dragHandleProps}
        >
          <D4FichaList view={d4View}>
            <D4FichaRow label="Valor" empty={!(valueNum > 0)}>
              {valueNum > 0 ? formatBrlD4(valueNum) : "Sem valor definido"}
            </D4FichaRow>
            {/* Protótipo: no Flow (`flPanel`) o bloco tem só Valor e Criado em; na página (`dealPage`), também
                Probabilidade, Tempo na etapa e Empresa. */}
            {!crmOnly && dealOpenD4 ? (
              <D4FichaRow label="Probabilidade" empty={stageProbabilityD4 == null}>
                {stageProbabilityD4 != null ? `${stageProbabilityD4}%` : "Não definida"}
              </D4FichaRow>
            ) : null}
            {!crmOnly && dealOpenD4 ? (
              <D4FichaRow
                label="Tempo na etapa"
                wide={stageDaysD4 == null}
                empty={stageDaysD4 == null}
                badge={stageDaysD4 == null ? <D4PendingBadge title="Não há registro de quando este negócio entrou na etapa." /> : undefined}
              >
                {stageDaysD4 == null
                  ? "—"
                  : stageDaysD4 === 0
                    ? "Entrou hoje"
                    : `${stageDaysD4} ${stageDaysD4 === 1 ? "dia" : "dias"}`}
              </D4FichaRow>
            ) : null}
            {!crmOnly ? (
              <D4FichaRow label="Empresa" wide>
                <D4DealCompanyName dealId={deal.id} />
              </D4FichaRow>
            ) : null}
            {created ? (
              <D4FichaRow label="Criado em" wide={!crmOnly}>
                {created}
              </D4FichaRow>
            ) : null}
          </D4FichaList>
          {/* Motivo da perda — só com o negócio perdido; só grava o texto (não muda o status). */}
          {String(deal.status ?? "").toUpperCase() === "LOST" ? (
            <DealLostReasonD4 key={deal.id} dealId={deal.id} value={deal.lostReason} view={d4View} />
          ) : null}
          <ExtensionOpenButtonD4 open={extensionOpen} onToggle={() => setExtensionOpen((open) => !open)} />
        </D4FichaBlock>
        {extensionOpen && <CardExtensionBlockD4 key={deal.id} dealId={deal.id} view={d4View} />}
        {showDealFieldsD4 ? (
          <D4FichaBlock
            title="Campos do negócio"
            icon={<IconForms />}
            className={crmOnly ? "d4-ficha-cf" : "d4-ficha-cf d4-ficha-cf-page"}
            meta={
              crmOnly || dealFieldsTotalD4 === 0 ? undefined : (
                <span className="d4-ficha-cf-count">
                  {dealFieldsFilledD4} de {dealFieldsTotalD4} preenchidos
                </span>
              )
            }
            actions={
              resolvedDealConfig ? (
                <D4FichaButton
                  label={dealConfigOpen ? "Fechar configurações" : "Configurar campos de negócio"}
                  data-active={dealConfigOpen || undefined}
                  onClick={() => setDealConfigOpen((v) => !v)}
                >
                  {dealConfigOpen ? <IconX aria-hidden /> : <IconSettings aria-hidden />}
                </D4FichaButton>
              ) : undefined
            }
          >
            {dealConfigOpen && resolvedDealConfig ? <div className="d4-ficha-config">{resolvedDealConfig}</div> : null}
            <D4FichaMissingAlert labels={dealFieldsMissingD4} variant={crmOnly ? "ix" : "side"} />
            {customFieldGroups.map((g) => {
              const list = <D4FichaFields view={d4View}>{g.fields.map(dealFieldRowD4)}</D4FichaFields>
              if (!g.title) return <div key={g.id}>{list}</div>
              return (
                <CustomFieldGroupBlock
                  key={g.id}
                  storageKey={`aside_grupos:deal_panel_v2:${g.id}`}
                  title={g.title}
                  collapsedInitial={g.collapsedDefault}
                >
                  {list}
                </CustomFieldGroupBlock>
              )
            })}
            {dealFieldsTotalD4 === 0 ? <p className="d4-ficha-none">Nenhum campo do negócio para mostrar aqui.</p> : null}
          </D4FichaBlock>
        ) : null}
      </>
    )
  }
  const productsBlockD4 = (dragHandleProps: D4FichaBlockProps["dragHandleProps"]) =>
    productsSlot ? (
      <div className="d4-ficha-group">
        {/* Produtos, cotas e empresas trazem os próprios blocos; a alça move o grupo. */}
        {dragHandleProps ? (
          <span {...dragHandleProps} className="d4-ficha-grip" aria-label="Arrastar bloco Produtos" title="Arrastar para mudar a ordem">
            <IconGripVertical aria-hidden />
          </span>
        ) : null}
        {productsSlot}
      </div>
    ) : null

  // Em crmOnly o pai (SalesHub aside) anima abertura/fechamento — não
  // desmontar no close, senão o recheio some no 1º frame e sobra o
  // container vazio deslizando.

  return (
    <div
      className={cn(
        crmOnly
          ? "relative flex h-full min-h-0 w-full flex-col overflow-hidden"
          : "fixed inset-0 z-50 transition-transform duration-300 ease-out",
        !crmOnly && (isOpen ? "translate-x-0" : "translate-x-full"),
      )}
      data-d4-part={d4 && !crmOnly ? "dws-root" : undefined}
      style={
        crmOnly || d4
          ? undefined
          : {
              background:
                "linear-gradient(135deg, var(--bg-base) 0%, var(--bg-mesh-1) 40%, var(--bg-mesh-2) 70%, var(--bg-base) 100%)",
              backgroundAttachment: "fixed",
            }
      }
    >
      <div
        className={cn(
          "flex h-full flex-col overflow-hidden",
          crmOnly ? "gap-0 p-0" : "gap-3.5 p-4",
          d4 && !crmOnly && "d4-dws",
        )}
      >
        {/* Barra de topo REMOVIDA (jul/26): duplicava nome/#id/telefone que já
            aparecem no hero roxo e em "Detalhes de contato", além de um badge
            "ENTERPRISE" hardcoded (dado falso). Os controles essenciais (voltar,
            editar contato, chip de conexão) foram realocados para o hero. */}

        {/* 2 COLS (desktop/tablet ≥768px): SIDEBAR + CONTENT com resize
            horizontal. Phone (< 768px): switcher Chat | Negócio — só um
            painel por vez (paridade com o Inbox), já que empilhar aside +
            chat cortava as mensagens em telas pequenas. */}
        {!crmOnly && isMobile && (
          d4 ? (
            <div className="d4-dws-mbar">
              <button type="button" onClick={onClose} className="d4-btn d4-dws-mback" data-variant="ghost">
                <IconArrowLeft aria-hidden />
                <span>Voltar</span>
              </button>
              <div className="d4-seg d4-dws-mseg" role="group" aria-label="Mostrar">
                {(
                  [
                    ["chat", "Chat", IconMessageCircle],
                    ["negocio", "Negócio", IconBriefcase],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    className="d4-seg-item"
                    aria-pressed={mobilePaneTab === id}
                    onClick={() => setMobilePaneTab(id)}
                  >
                    <Icon aria-hidden />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
          <div className="flex min-w-0 shrink-0 items-center gap-1 overflow-hidden border-b border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1.5">
            <button
              type="button"
              onClick={onClose}
              className="flex shrink-0 items-center gap-1 rounded-[var(--radius-md)] px-1.5 py-1 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"
            >
              <IconArrowLeft size={14} stroke={2} />
              Voltar
            </button>
            <div className="min-w-0 flex-1" />
            <div className="flex shrink-0 items-center gap-0.5 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] p-0.5">
              <button
                type="button"
                onClick={() => setMobilePaneTab("chat")}
                className={cn(
                  "flex items-center gap-1 rounded-[calc(var(--radius-md)-2px)] px-2 py-1 text-[11px] font-semibold transition-colors",
                  mobilePaneTab === "chat"
                    ? "bg-[var(--brand-primary)] text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                )}
              >
                <IconMessageCircle size={13} stroke={2} />
                Chat
              </button>
              <button
                type="button"
                onClick={() => setMobilePaneTab("negocio")}
                className={cn(
                  "flex items-center gap-1 rounded-[calc(var(--radius-md)-2px)] px-2 py-1 text-[11px] font-semibold transition-colors",
                  mobilePaneTab === "negocio"
                    ? "bg-[var(--brand-primary)] text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                )}
              >
                <IconBriefcase size={13} stroke={2} />
                Negócio
              </button>
            </div>
          </div>
          )
        )}
        {d4 && !crmOnly && !isMobile ? (
          <DealPageHeadD4
            deal={deal}
            caption={dealCaptionD4(deal, sortedFunnel, currentSegIdx)}
            onClose={onClose}
            headerActionsSlot={headerActionsSlot}
            moreActionsSlot={withViewMenuD4(moreActionsSlot)}
          />
        ) : null}
        <div
          className={cn(
            "min-h-0 flex-1 overflow-hidden",
            crmOnly ? "flex" : isMobile ? "flex flex-col gap-2" : "grid gap-1",
            d4 && !crmOnly && !isMobile && "d4-dws-grid",
          )}
          style={
            !crmOnly && !isMobile
              ? {
                  gridTemplateColumns: d4
                    ? `max(${sideMin}px, min(var(--rs-side, ${asideCol}), calc(100% - 420px))) 16px minmax(0, 1fr)`
                    : `var(--rs-side, ${asideCol}) 8px minmax(0, 1fr)`,
                  gridTemplateRows: "minmax(0, 1fr)",
                }
              : undefined
          }
        >
          {(crmOnly || !isMobile || mobilePaneTab === "negocio") && (
          <PanelAside
            aria-label={d4 && crmOnly ? undefined : "Detalhes do negócio"}
            className={cn(
              "flex h-full min-h-0 flex-col overflow-hidden bg-[var(--glass-bg-overlay)] backdrop-blur-md",
              crmOnly
                ? "w-full rounded-none border-0 shadow-none"
                : "rounded-[var(--radius-xl)] border border-[var(--glass-border)] shadow-[var(--glass-shadow)]",
              !crmOnly && isMobile && "flex-1",
              d4 && !crmOnly && "d4-dws-side",
              // Flow (protótipo `.b-fl-panel > .aside`): recuo de 20 px, blocos com 320 px no painel de 360.
              d4 && crmOnly && "d4-fl-pnl",
            )}
          >
            {/* Cabeçalho fixo: hero do negócio — paridade visual com o
                contact-aside do inbox (fundo brand + anel de progresso).
                Pill "Negócio" removida (redundante, pedido do operador). */}
            <div className={cn("shrink-0", d4 && crmOnly ? undefined : "px-3", d4 && crmOnly ? undefined : crmOnly ? "pt-1.5" : "pt-2")}>
              {(siblingDeals?.length ?? 0) >= 2 && d4 && (
                <>
                  {/* Outros negócios do contato: linha recolhida acima do cartão (sem o texto "N negócios"). */}
                  {siblingDeals!
                    .filter((item) => item.id !== deal.id)
                    .map((item) => {
                      const itemStatus = (item.status ?? "OPEN").toUpperCase()
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="d4-cas-deal"
                          data-si={d4DealTone(itemStatus, 0)}
                          onClick={() => onSelectDeal?.(item.id, item.number)}
                        >
                          <span className="d4-sdot" aria-hidden="true" />
                          <span className="d4-cas-deal-t">
                            {item.number != null ? <span>#{item.number}</span> : null}
                            {item.stageName ?? "Sem estágio"}
                            {item.pipelineName ? <span> · {item.pipelineName}</span> : null}
                            {itemStatus === "WON" ? <span> · Ganho</span> : itemStatus === "LOST" ? <span> · Perdido</span> : null}
                          </span>
                          <IconChevronDown aria-hidden />
                        </button>
                      )
                    })}
                </>
              )}
              {(siblingDeals?.length ?? 0) >= 2 && !d4 && (
                <div className="mb-1.5">
                  <p className="px-1 pt-0.5 font-display text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                    {siblingDeals!.length} negócios — toque para expandir
                  </p>
                  {siblingDeals!
                    .filter((item) => item.id !== deal.id)
                    .map((item) => {
                      const lost = item.status === "LOST"
                      const won = item.status === "WON"
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectDeal?.(item.id, item.number)}
                          className="mt-1 flex w-full items-center gap-2 rounded-lg border border-white/10 bg-[#2e3b6e] px-3 py-2 text-left text-white shadow-[var(--glass-shadow-sm)] transition-colors hover:bg-[#35457a]"
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: item.stageColor || "#f59e0b" }}
                          />
                          <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">
                            {item.number != null && (
                              <span className="mr-1.5 font-mono text-[11px] font-normal text-slate-300">
                                #{item.number}
                              </span>
                            )}
                            <span className="uppercase tracking-wide">
                              {item.stageName ?? "Sem estágio"}
                            </span>
                            {item.pipelineName && (
                              <span className="ml-1.5 font-normal normal-case text-slate-400">
                                · {item.pipelineName}
                              </span>
                            )}
                          </span>
                          {lost && (
                            <span className="shrink-0 rounded-full bg-orange-500/20 px-1.5 py-px text-[9px] font-bold uppercase text-orange-200">
                              Perdido
                            </span>
                          )}
                          {won && (
                            <span className="shrink-0 rounded-full bg-emerald-500/20 px-1.5 py-px text-[9px] font-bold uppercase text-emerald-200">
                              Ganho
                            </span>
                          )}
                          <IconChevronDown size={14} className="shrink-0 text-slate-300" />
                        </button>
                      )
                    })}
                </div>
              )}
              {d4 ? (
                /* Página do negócio (≥ 768 px): Voltar, título, selos e ações ficam no cabeçalho da
                   página; no celular o Voltar fica na barra Chat | Negócio. Mesma peça da Inbox. */
                <D4DealCard
                  status={deal.status}
                  stageIndex={currentSegIdx}
                  title={!crmOnly && !isMobile ? undefined : deal.title?.trim() || deal.name}
                  caption={dealCaptionD4(deal, sortedFunnel, currentSegIdx)}
                  onBack={crmOnly ? onClose : undefined}
                  actions={
                    canCollapseD4 && (headerActionsSlot || moreActionsSlot)
                      ? withViewMenuD4(
                          <>
                            {headerActionsSlot}
                            {moreActionsSlot}
                          </>,
                        )
                      : undefined
                  }
                  collapsed={canCollapseD4 && heroCollapsed}
                  badges={crmOnly || isMobile}
                  stage={stageDropdownSlot}
                  stageLabel={deal.stage ?? "Em processo"}
                  owner={ownerSlot}
                  value={deal.value == null || deal.value === "" ? 0 : Number(deal.value)}
                  probability={
                    String(deal.status ?? "OPEN").toUpperCase() === "OPEN"
                      ? (sortedFunnel?.[currentSegIdx]?.winProbability ?? null)
                      : null
                  }
                  segments={sortedFunnel ?? []}
                  pipelineName={deal.pipelineName}
                  tags={tagsSlot}
                  lostReason={deal.lostReason?.trim() || null}
                />
              ) : (
              <>
              {/* ── Hero header (ref. Stitch): card escuro #2e3b6e, edge-to-edge
                  no topo do container via margens negativas, cantos inferiores
                  grandes (rounded-b-3xl) e sombra. ── */}
              <header className="relative isolate mb-2 rounded-xl border border-white/10 bg-[#2e3b6e] px-4 pb-3 pt-3 text-white shadow-[var(--glass-shadow-sm)]">
                {/* Linha de controles: Voltar (esq) + spacer + actions/kebab. */}
                <div className="relative flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Voltar"
                    className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-white backdrop-blur-sm transition-all hover:bg-white/20 hover:border-white/40"
                  >
                    <IconArrowLeft size={13} strokeWidth={2.5} />
                    <span className="font-display text-[11px] font-semibold leading-none">Voltar</span>
                  </button>
                  <div className="flex-1" />
                  {/* Pill de etapa REMOVIDA do topo (jul/26): a fase virou o
                      destaque da linha base e é ela quem abre o dropdown. */}
                  {headerActionsSlot ? (
                    <div className="flex shrink-0 items-center gap-0.5">
                      {headerActionsSlot}
                    </div>
                  ) : null}
                  {moreActionsSlot && (
                    <div className="[&_button]:!text-white [&_button:hover]:!bg-white/15 [&_button]:!rounded-[var(--radius-sm)]">
                      {moreActionsSlot}
                    </div>
                  )}
                </div>

                {/* Linha topo: título (até 2 linhas) + #num */}
                <div className="relative mt-2 flex items-center gap-2">
                  <h2 className="min-w-0 text-[15px] font-bold leading-snug text-white">
                    <span className="line-clamp-2">
                      {deal.name}
                      <span className="ml-1.5 whitespace-nowrap text-[12px] font-normal text-slate-400">
                        #{deal.number ?? deal.id.slice(-6).toUpperCase()}
                      </span>
                    </span>
                  </h2>
                </div>

                {!heroCollapsed && (
                <>
                {/* Linha base: ETAPA em destaque + funil (secundário) + responsável.
                    Anel de progresso removido (jul/26) — a posição no funil agora é
                    comunicada apenas pela barra segmentada logo abaixo. Etapa e funil
                    trocaram de lugar: a etapa atual passou a ser o dado em destaque. */}
                <div className="relative mt-2.5 flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    {stageDropdownSlot ? (
                      /* Fase em destaque = gatilho do dropdown. O slot já traz
                         dot + nome + chevron; só ampliamos pro tamanho do título. */
                      <div className="min-w-0 [&_button]:!max-w-full [&_button]:!gap-2 [&_button]:!text-[17px] [&_button]:!font-bold [&_button]:!uppercase [&_button]:!leading-tight [&_button]:!tracking-tight [&_button]:!text-white [&_button:hover]:!text-white [&_button:hover]:!opacity-90 [&_svg]:!size-4">
                        {stageDropdownSlot}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              (currentSegIdx >= 0 ? sortedFunnel?.[currentSegIdx]?.color : null) ||
                              "#fb923c",
                          }}
                          aria-hidden
                        />
                        <p className="truncate text-[17px] font-bold uppercase leading-tight tracking-tight text-white">
                          {deal.stage ?? "Em processo"}
                        </p>
                      </div>
                    )}
                    <p className="truncate text-xs text-slate-300">
                      {deal.pipelineName ?? "Funil de vendas"}
                      {funnelTotal > 0 ? ` · Etapa ${funnelCurrent} de ${funnelTotal}` : ""}
                    </p>
                  </div>
                  {ownerSlot && (
                    <div className="shrink-0 [&_button]:!rounded-md [&_button]:!border-transparent [&_button]:!bg-white [&_button]:!text-[#2e3b6e] [&_button]:shadow-sm [&_span]:!rounded-md [&_span]:!border-transparent [&_span]:!bg-white [&_span]:!text-[#2e3b6e] [&_span]:shadow-sm">
                      {ownerSlot}
                    </div>
                  )}
                </div>

                {/* Barra de etapas: 2px, ativo na cor da etapa, inativo white/20 */}
                {sortedFunnel && sortedFunnel.length > 0 && (
                  <div className="relative mt-2.5 flex items-center gap-1">
                    {sortedFunnel.map((seg, i) => (
                      <TooltipGlass key={seg.id} label={seg.name} side="top">
                        <span
                          className="h-[2px] flex-1 rounded-full transition-colors"
                          style={{
                            background: i <= currentSegIdx
                              ? seg.color || "#f59e0b"
                              : "rgba(255,255,255,0.2)",
                          }}
                        />
                      </TooltipGlass>
                    ))}
                  </div>
                )}

                {/* Grid 2 colunas de infos rápidas — Origem / Canal / Tags
                    (espelho exato do hero do contact-aside/Inbox). */}
                <div className="relative mt-2.5 grid grid-cols-[52px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 border-t border-white/10 pt-2.5 text-xs">
                  <span className="text-slate-400">Origem</span>
                  <div className="flex min-w-0 justify-start text-left font-medium [&_input]:!bg-white [&_input]:!text-[var(--text-primary)] [&_input]:!rounded [&_input]:!px-1">
                    {deal.contactId ? (
                      <InlineNativeEditor
                        value={deal.contactSource ?? undefined}
                        entityType="contact"
                        entityId={deal.contactId}
                        fieldKey="source"
                        placeholder="Adicionar origem"
                        suggestionsFrom="contact-sources"
                        invalidateKeys={[
                          ["contact-sidebar", deal.contactId],
                          ["deal-detail-v2", deal.id],
                        ]}
                        textClassName="text-xs font-medium text-white"
                        emptyClassName="text-xs italic text-white/55"
                      />
                    ) : (
                      <span className="text-xs italic text-white/60">
                        Vincule um contato
                      </span>
                    )}
                  </div>
                  {connection && (
                    <>
                      <span className="text-slate-400">Canal</span>
                      <TooltipGlass
                        label={`Conversando por ${formatConnectionLabel(connection)}`}
                        side="left"
                      >
                        <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-white">
                          <IconAffiliate size={11} className="shrink-0" />
                          {formatConnectionShort(connection)}
                        </span>
                      </TooltipGlass>
                    </>
                  )}
                  <span className="text-slate-400">Tags</span>
                  {/* Uma linha: chips truncam; "+" fica à direita no tray. */}
                  <span className="flex w-full min-w-0 flex-nowrap items-center justify-start gap-1 overflow-hidden [&_.tag-chip]:!border-white/20 [&_.tag-chip]:!bg-white/15 [&_.tag-chip]:!text-white [&_.tag-chip]:shrink [&_.tag-chip]:truncate">
                    {tagsSlot ?? (
                      <span className="text-xs text-white/60">Nenhuma tag</span>
                    )}
                  </span>
                </div>
                </>
                )}

                {/* Split: recolhe anel/barra/grid pra ampliar a área de campos. */}
                <button
                  type="button"
                  onClick={toggleHeroCollapsed}
                  aria-label={heroCollapsed ? "Expandir cabeçalho" : "Recolher cabeçalho"}
                  aria-expanded={!heroCollapsed}
                  className="absolute -bottom-3 left-1/2 z-10 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-[#2e3b6e] shadow-md transition-colors hover:bg-slate-100"
                >
                  {heroCollapsed ? (
                    <IconChevronDown size={14} strokeWidth={2.5} />
                  ) : (
                    <IconChevronUp size={14} strokeWidth={2.5} />
                  )}
                </button>
              </header>

              {/* Motivo da perda — destaque vermelho quando deal está LOST. */}
              {deal.status === "LOST" && deal.lostReason?.trim() ? (
                <div className="mt-3 flex items-start gap-2 rounded-[var(--radius-md)] border border-[rgba(239,68,68,0.22)] bg-[rgba(239,68,68,0.08)] px-2.5 py-2">
                  <span className="mt-px inline-flex h-4 w-4 shrink-0 items-center justify-center text-[var(--color-danger-dark)]">
                    <IconCircleX size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-[9.5px] font-bold uppercase tracking-[0.12em] text-[var(--color-danger-dark)]">
                      Motivo da perda
                    </div>
                    <div className="mt-px text-[12px] leading-snug text-[var(--color-danger-text)]">
                      {deal.lostReason.trim()}
                    </div>
                  </div>
                </div>
              ) : null}
              </>
              )}
            </div>

            {/* Conteúdo rolável: lista densa de campos */}
            {d4 ? (
              <>
                <D4FichaTabs
                  label="Alternar entre Perfil e Produto"
                  items={D4_TAB_ITEMS}
                  value={activeSidebarTab}
                  onChange={setActiveSidebarTab}
                />
                <div data-d4-part="aside" className="d4-ficha-pane aside-scrollbar min-h-0 flex-1">
                  {activeSidebarTab === "perfil" ? (
                    <D4DealQuickActions
                      dealId={deal.id}
                      contactId={deal.contactId ?? null}
                      contactName={deal.name}
                      phone={dealNative["phone"] ?? deal.phone}
                      email={dealNative["email"] ?? deal.email}
                      organize={{ on: organizeD4, onToggle: () => setOrganizeD4((v) => !v) }}
                    />
                  ) : null}
                  {organizingD4 ? (
                    <D4OrganizeBanner
                      onDone={() => setOrganizeD4(false)}
                      onConfigure={
                        !sectionHiddenMap["contato"] && resolvedContactConfig
                          ? () => {
                              setOrganizeD4(false)
                              setContactSectionOpen(true)
                              setContactConfigOpen(true)
                            }
                          : showDealFieldsD4 && resolvedDealConfig
                            ? () => {
                                setOrganizeD4(false)
                                setDealConfigOpen(true)
                              }
                            : undefined
                      }
                    />
                  ) : null}
                  <DragDropContext onDragEnd={handleSidebarDragEnd}>
                    <Droppable droppableId="sidebar-sections">
                      {(droppableProvided) => (
                        <div ref={droppableProvided.innerRef} {...droppableProvided.droppableProps} className="d4-ficha-stack" data-d4-organize={organizingD4 || undefined}>
                          {tabbedSections.map((sectionId, index) => (
                            <Draggable key={sectionId} draggableId={sectionId} index={index}>
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  style={d4DragStyle(provided.draggableProps.style)}
                                  className="d4-ficha-item"
                                  data-dragging={snapshot.isDragging || undefined}
                                >
                                  {/* Organizando: só a linha compacta aparece; o bloco fica montado, sem perder o que está em edição. */}
                                  {organizingD4 ? (
                                    <D4OrganizeBar
                                      label={sectionId === "contato" ? "Contato" : "Negócio"}
                                      index={index}
                                      count={tabbedSections.length}
                                      onMove={moveSidebarSection}
                                      dragHandleProps={provided.dragHandleProps}
                                    />
                                  ) : null}
                                  {sectionId === "contato"
                                    ? contactBlockD4(organizingD4 ? null : provided.dragHandleProps)
                                    : sectionId === "produtos"
                                      ? productsBlockD4(provided.dragHandleProps)
                                      : sectionId === "campos"
                                        ? dealFieldsBlockD4(organizingD4 ? null : provided.dragHandleProps)
                                        : null}
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {droppableProvided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </DragDropContext>
                  {tabbedSections.length === 0 ? (
                    <D4State
                      headingLevel={3}
                      icon={activeSidebarTab === "produto" ? IconPackage : IconUser}
                      title={activeSidebarTab === "produto" ? "Nenhum produto" : "Nada para mostrar"}
                      text={
                        activeSidebarTab === "produto"
                          ? "Nenhum produto adicionado a este negócio."
                          : "Nenhum dado de perfil disponível."
                      }
                    />
                  ) : null}
                </div>
              </>
            ) : (
            <div data-d4-part="aside" className="aside-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-4">
                <div className="flex min-w-0 flex-col gap-5">
                  {/* Origem + Tags migraram para dentro do hero (paridade com o
                      aside do inbox). */}

                  {/* ── Abas: Perfil / Produto + toggle de visão (ref. Stitch) ── */}
                  <nav data-d4-part="side-tabs" className="flex items-center gap-2" aria-label="Alternar entre Perfil e Produto">
                    {SIDEBAR_TAB_ITEMS.map((item) => {
                      const active = activeSidebarTab === item.value
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => setActiveSidebarTab(item.value as SidebarTab)}
                          aria-pressed={active}
                          data-d4-part="side-tab"
                          className={cn(
                            "flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold transition-colors",
                            active
                              ? "border border-slate-200 bg-white text-indigo-600 shadow-sm"
                              : "bg-slate-200/50 text-slate-600 hover:bg-slate-200",
                          )}
                        >
                          {item.label}
                        </button>
                      )
                    })}
                    <ViewModeToggle mode={viewMode} onChange={setViewMode} />
                  </nav>

                <DragDropContext onDragEnd={handleSidebarDragEnd}>
                  <Droppable droppableId="sidebar-sections">
                    {(droppableProvided) => (
                      <div
                        ref={droppableProvided.innerRef}
                        {...droppableProvided.droppableProps}
                        data-d4-part="blk-stack"
                        className="flex min-w-0 flex-col gap-5"
                      >
                        {tabbedSections.map((sectionId, index) => {
                          return (
                            <Draggable key={sectionId} draggableId={sectionId} index={index}>
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  className={cn(
                                    "group/section",
                                    snapshot.isDragging && "z-50 opacity-90",
                                  )}
                                >
                                  {/* sectionId === "principal" intencionalmente
                                      NAO renderiza nada: a unica row que existia
                                      aqui (Origem) migrou pro cabecalho fixo
                                      como Contact.source (DD5). Mantemos o
                                      branch vazio porque clientes com a ordem
                                      antiga em localStorage ainda passam por
                                      este id antes da chave v2 substituir. */}
                                  {sectionId === "principal" && null}

                                  {sectionId === "contato" && (
                                    <FieldCard
                                      title="Contato"
                                      compactTitle={crmOnly}
                                      titleMeta={
                                        deal.contactNumber != null ? (
                                          <span className="rounded-full bg-orange-500/15 px-1.5 py-px font-mono text-[10px] font-semibold tabular-nums text-orange-600">
                                            #{deal.contactNumber}
                                          </span>
                                        ) : undefined
                                      }
                                      dragHandleProps={provided.dragHandleProps ?? undefined}
                                      titleActions={
                                        (contactEditSlot || resolvedContactConfig) && (
                                          <div className="flex items-center gap-0.5">
                                            {/* Lápis de edição do contato — movido do header
                                                pra ficar ao lado da engrenagem do contato. */}
                                            {contactEditSlot && (
                                              <span className="[&_button]:h-6 [&_button]:w-6 [&_span]:h-6 [&_span]:w-6">
                                                {contactEditSlot}
                                              </span>
                                            )}
                                            {resolvedContactConfig && (
                                              <TooltipGlass
                                                label={contactConfigOpen ? "Fechar configurações" : "Configurar campos de contato"}
                                                side="top"
                                              >
                                                <button
                                                  type="button"
                                                  onClick={() => setContactConfigOpen((v) => !v)}
                                                  aria-label={contactConfigOpen ? "Fechar configurações" : "Configurar campos de contato"}
                                                  className={cn(
                                                    "flex h-6 w-6 items-center justify-center rounded transition-colors",
                                                    contactConfigOpen
                                                      ? "bg-[var(--brand-primary)] text-white"
                                                      : "text-[var(--text-muted)] hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)]",
                                                  )}
                                                >
                                                  {contactConfigOpen ? <IconX size={12} /> : <IconSettings size={12} />}
                                                </button>
                                              </TooltipGlass>
                                            )}
                                          </div>
                                        )
                                      }
                                    >
                                        {contactConfigOpen && resolvedContactConfig && (
                                          <div className="mb-2 rounded-[var(--radius-lg)] border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-subtle)] p-3">
                                            {resolvedContactConfig}
                                          </div>
                                        )}
                                        {/* ── Rows compartilhadas (aside-row) — espelho exato do
                                            aside do inbox: mesmo Row, mesmas classes de valor;
                                            foco × compacto = prop `compact` (py-2 vs py-1.5). ── */}
                                        <div className="px-3.5 py-1">
                                          <Row label="Nome" isFirst icon={<IconUser size={12} />} compact={viewMode === "compact"}>
                                            {deal.contactId ? (
                                              <InlineNativeEditor value={dealNative["name"] ?? deal.name} entityType="contact" entityId={deal.contactId} fieldKey="name" placeholder="+ Adicionar" invalidateKeys={[["contact-sidebar", deal.contactId]]} onSaved={(v) => setDealNative((p) => ({ ...p, name: v }))} textClassName="rounded bg-indigo-50 px-2 py-0.5 font-display text-[13px] font-bold text-indigo-600" />
                                            ) : (
                                              <span className="min-w-0 truncate rounded bg-indigo-50 px-2 py-0.5 text-right font-display text-[13px] font-bold text-indigo-600" title={deal.name}>{deal.name || <span className="italic text-slate-400">+ Adicionar</span>}</span>
                                            )}
                                          </Row>
                                          <Row label="Telefone" icon={<IconPhone size={12} />} compact={viewMode === "compact"}>
                                            {deal.contactId ? (
                                              <InlineNativeEditor value={dealNative["phone"] ?? deal.phone} entityType="contact" entityId={deal.contactId} fieldKey="phone" inputType="tel" placeholder="+ Adicionar" formatDisplay={(v) => formatPhoneDisplay(v)} invalidateKeys={[["contact-sidebar", deal.contactId]]} onSaved={(v) => setDealNative((p) => ({ ...p, phone: v }))} textClassName="text-right font-display text-[13px] font-semibold text-indigo-600" />
                                            ) : onCreateContactForField ? (
                                              <InlineNativeEditor value={dealNative["phone"] ?? deal.phone} entityType="deal" entityId={deal.id} fieldKey="phone" inputType="tel" placeholder="+ Adicionar" formatDisplay={(v) => formatPhoneDisplay(v)} customSave={(v) => onCreateContactForField("phone", v)} onSaved={(v) => setDealNative((p) => ({ ...p, phone: v }))} textClassName="text-right font-display text-[13px] font-semibold text-indigo-600" />
                                            ) : (
                                              <a href={deal.phone ? `tel:${deal.phone}` : undefined} className="min-w-0 truncate text-right font-display text-[13px] font-semibold text-indigo-600" title={deal.phone ? formatPhoneDisplay(deal.phone) : undefined}>{deal.phone ? formatPhoneDisplay(deal.phone) : <span className="italic text-slate-400">+ Adicionar</span>}</a>
                                            )}
                                          </Row>
                                          <Row label="Email" icon={<IconMail size={12} />} compact={viewMode === "compact"}>
                                            {deal.contactId ? (
                                              <InlineNativeEditor value={dealNative["email"] ?? (deal.email ?? undefined)} entityType="contact" entityId={deal.contactId} fieldKey="email" inputType="email" placeholder="+ Adicionar" invalidateKeys={[["contact-sidebar", deal.contactId]]} onSaved={(v) => setDealNative((p) => ({ ...p, email: v }))} textClassName="text-right font-display text-[13px] font-semibold text-[var(--text-primary)]" />
                                            ) : onCreateContactForField ? (
                                              <InlineNativeEditor value={dealNative["email"] ?? (deal.email ?? undefined)} entityType="deal" entityId={deal.id} fieldKey="email" inputType="email" placeholder="+ Adicionar" customSave={(v) => onCreateContactForField("email", v)} onSaved={(v) => setDealNative((p) => ({ ...p, email: v }))} textClassName="text-right font-display text-[13px] font-semibold text-[var(--text-primary)]" />
                                            ) : (
                                              <span className="min-w-0 truncate text-right font-display text-[13px] font-semibold text-[var(--text-primary)]" title={deal.email ?? undefined}>{deal.email || <span className="italic text-slate-400">+ Adicionar</span>}</span>
                                            )}
                                          </Row>
                                          {deal.contactId ? (
                                            <Row label="Origem" icon={<IconAffiliate size={12} />} compact={viewMode === "compact"}>
                                              <InlineNativeEditor
                                                value={dealNative["source"] ?? (deal.contactSource ?? "")}
                                                entityType="contact"
                                                entityId={deal.contactId}
                                                fieldKey="source"
                                                placeholder="Adicionar origem"
                                                invalidateKeys={[["contact-sidebar", deal.contactId]]}
                                                suggestionsFrom="contact-sources"
                                                onSaved={(v) => setDealNative((p) => ({ ...p, source: v }))}
                                                textClassName="text-right font-display text-[13px] font-semibold text-[var(--text-primary)]"
                                              />
                                            </Row>
                                          ) : null}
                                          {/* @ WhatsApp — só leitura, vem do webhook Meta */}
                                          {deal.whatsappUsername && (
                                            <Row
                                              label="@ WhatsApp"
                                              value={`@${deal.whatsappUsername.replace(/^@/, "")}`}
                                              icon={<IconBrandWhatsapp size={12} />}
                                              compact={viewMode === "compact"}
                                            />
                                          )}
                                          {connection && (
                                            <Row label="Canal" icon={<IconAffiliate size={12} />} compact={viewMode === "compact"}>
                                              <span className="group inline-flex min-w-0 items-center justify-end gap-1">
                                                <TooltipGlass label={`Conversando por ${formatConnectionLabel(connection)}`} side="left">
                                                  <span className="inline-flex min-w-0 items-center gap-1.5 font-display text-[13px] font-bold text-[var(--text-primary)]">
                                                    <ChannelTypeIcon type={connection.type} size={14} />
                                                    <span className="min-w-0 truncate">{channelTypeLabel(connection.type)} · {formatConnectionShort(connection)}</span>
                                                  </span>
                                                </TooltipGlass>
                                                <CopyValueButton text={`${channelTypeLabel(connection.type)} · ${formatConnectionShort(connection)}`} />
                                              </span>
                                            </Row>
                                          )}
                                        </div>
                                        {deal.contactId ? (
                                          <div className="px-3.5 pb-2">
                                            <TrackedInfoSection
                                              values={{
                                                ...(deal.tracked ?? {}),
                                                ...trackedOverrides,
                                              }}
                                              contactId={deal.contactId}
                                              invalidateKeys={[["contact-sidebar", deal.contactId]]}
                                              compact={viewMode === "compact"}
                                              onSaved={(key, v) =>
                                                setTrackedOverrides((p) => ({ ...p, [key]: v }))
                                              }
                                            />
                                          </div>
                                        ) : null}
                                    </FieldCard>
                                  )}

                                  {/* DD4: Produtos — sem FieldCard extra (o
                                      próprio DealProductsSection já provê o
                                      card branco com header "Produtos"). Aqui
                                      só expomos a alça de arrasto acima. */}
                                  {sectionId === "produtos" && productsSlot && (
                                    <section className="group/section">
                                      {provided.dragHandleProps && (
                                        <div className="mb-1.5 flex items-center gap-1">
                                          <span
                                            {...provided.dragHandleProps}
                                            className="flex cursor-grab items-center rounded p-0.5 text-[var(--text-muted)] opacity-0 transition-opacity group-hover/section:opacity-50 hover:opacity-100 active:cursor-grabbing"
                                            aria-label="Arrastar bloco Produtos"
                                          >
                                            <IconGripVertical size={12} />
                                          </span>
                                        </div>
                                      )}
                                      {productsSlot}
                                    </section>
                                  )}

                                  {sectionId === "campos" && (
                                    <>
                                    <FieldCard
                                      title="Negócio"
                                      compactTitle={crmOnly}
                                      plain={viewMode !== "compact"}
                                      titleMeta={
                                        deal.number != null ? (
                                          <span className="rounded-full bg-[var(--brand-primary)]/15 px-1.5 py-px font-mono text-[10px] font-semibold tabular-nums text-[var(--brand-primary)]">
                                            #{deal.number}
                                          </span>
                                        ) : undefined
                                      }
                                      dragHandleProps={provided.dragHandleProps ?? undefined}
                                      titleActions={
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => setDealCustomEditMode((v) => !v)}
                                            title={dealCustomEditMode ? "Sair do modo edição" : "Editar campos"}
                                            className={cn(
                                              "flex h-6 w-6 items-center justify-center rounded transition-colors",
                                              dealCustomEditMode
                                                ? "bg-[var(--brand-primary)] text-white"
                                                : "text-[var(--text-muted)] hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)]",
                                            )}
                                          >
                                            {dealCustomEditMode ? <IconX size={12} /> : <IconPencil size={12} />}
                                          </button>
                                          {/* Engrenagem de configuração de visibilidade dos campos
                                              de NEGÓCIO. A de contato vive junto de "Informações do
                                              Contato" (ver acima) — paridade com contact-aside.tsx
                                              (Inbox), que também separa a engrenagem por entidade. */}
                                          {resolvedDealConfig && (
                                            <TooltipGlass
                                              label={dealConfigOpen ? "Fechar configurações" : "Configurar campos de negócio"}
                                              side="top"
                                            >
                                              <button
                                                type="button"
                                                onClick={() => setDealConfigOpen((v) => !v)}
                                                aria-label={dealConfigOpen ? "Fechar configurações" : "Configurar campos de negócio"}
                                                className={cn(
                                                  "flex h-6 w-6 items-center justify-center rounded transition-colors",
                                                  dealConfigOpen
                                                    ? "bg-[var(--brand-primary)] text-white"
                                                    : "text-[var(--text-muted)] hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)]",
                                                )}
                                              >
                                                {dealConfigOpen ? <IconX size={12} /> : <IconSettings size={12} />}
                                              </button>
                                            </TooltipGlass>
                                          )}
                                        </>
                                      }
                                    >
                                      {dealConfigOpen && resolvedDealConfig && (
                                        <div className="border-b border-[var(--glass-border-subtle)] py-3">
                                          {resolvedDealConfig}
                                        </div>
                                      )}
                                      {/* Motivo da perda — sempre visível; só grava o texto
                                          (não muda status). Banner LOST no hero permanece. */}
                                      <div
                                        className={cn(
                                          viewMode === "compact" ? "border-b border-slate-50 px-4" : "px-0 pb-2",
                                        )}
                                      >
                                        <DealLostReasonField
                                          dealId={deal.id}
                                          value={deal.lostReason}
                                          compact={viewMode === "compact"}
                                        />
                                      </div>
                                      {(() => {
                                        // Renderer de UMA linha compacta (label à esquerda + valor/editor).
                                        const renderCompactRow = (field: SlotItem, fieldIdx: number) => {
                                          const currentValue = fieldValues[field.fieldId] ?? field.value
                                          const hl = field.highlight ?? resolveHighlight(currentValue, field.highlightRules)
                                          const canEdit = !!field.entityType && !!field.entityId
                                          return (
                                            <div
                                              key={field.fieldId}
                                              className={cn(
                                                "flex min-w-0 max-w-full items-center justify-between gap-2 py-2 text-sm",
                                                fieldIdx > 0 && "border-t border-slate-50",
                                              )}
                                            >
                                              <span className="w-[38%] shrink-0 text-[12px] font-medium leading-tight text-slate-500">{field.label}</span>
                                              <div className="min-w-0 max-w-full flex-1">
                                                {dealCustomEditMode && canEdit ? (
                                                  <InlineFieldEditor fieldId={field.fieldId} fieldType={(field as { type?: string }).type ?? "TEXT"} fieldOptions={field.options ?? []} value={currentValue ?? null} entityType={field.entityType!} entityId={field.entityId!} editMode={dealCustomEditMode} invalidateKeys={[["deal-detail-v2", deal.id]]} onSaved={(v) => setFieldValues((prev) => ({ ...prev, [field.fieldId]: v }))} textClassName="font-display text-[12px] font-semibold text-[var(--text-primary)]" placeholder="+ Adicionar" />
                                                ) : hl ? (
                                                  <HighlightBadge severity={hl.severity as "danger" | "success" | "warning" | "info"} label={hl.label} />
                                                ) : canEdit ? (
                                                  <InlineFieldEditor fieldId={field.fieldId} fieldType={(field as { type?: string }).type ?? "TEXT"} fieldOptions={field.options ?? []} value={currentValue ?? null} entityType={field.entityType!} entityId={field.entityId!} invalidateKeys={[["deal-detail-v2", deal.id]]} onSaved={(v) => setFieldValues((prev) => ({ ...prev, [field.fieldId]: v }))} textClassName="font-display text-[12px] font-semibold text-[var(--text-primary)]" placeholder="+ Adicionar" />
                                                ) : (
                                                  <span className="block min-w-0 max-w-full break-words [overflow-wrap:anywhere] font-display text-[12px] font-semibold text-[var(--text-primary)]">{currentValue || "—"}</span>
                                                )}
                                              </div>
                                            </div>
                                          )
                                        }
                                        // Renderer de UM card no grid (focus mode).
                                        const renderGridCard = (field: SlotItem) => {
                                          const currentValue = fieldValues[field.fieldId] ?? field.value
                                          const hl = field.highlight ?? resolveHighlight(currentValue, field.highlightRules)
                                          const canEdit = !!field.entityType && !!field.entityId
                                          const isEmpty = !currentValue || currentValue === "—"
                                          const isLong =
                                            !isEmpty && ((currentValue ?? "").length > 18 || (currentValue ?? "").includes("@"))
                                          return (
                                            <div
                                              key={field.fieldId}
                                              data-d4-part="cell"
                                              className={cn(
                                                "flex min-w-0 max-w-full flex-col items-start gap-0.5 rounded-xl border border-slate-100 bg-slate-50 p-2.5",
                                                isLong && "col-span-2",
                                              )}
                                            >
                                              <span data-d4-part="cell-label" className="text-[11px] font-medium text-slate-500">
                                                {field.label}
                                              </span>
                                              <div className="min-w-0 w-full max-w-full">
                                                {dealCustomEditMode && canEdit ? (
                                                  <InlineFieldEditor
                                                    fieldId={field.fieldId}
                                                    fieldType={(field as { type?: string }).type ?? "TEXT"}
                                                    fieldOptions={field.options ?? []}
                                                    value={currentValue ?? null}
                                                    entityType={field.entityType!}
                                                    entityId={field.entityId!}
                                                    editMode={dealCustomEditMode}
                                                    invalidateKeys={[["deal-detail-v2", deal.id]]}
                                                    onSaved={(v) =>
                                                      setFieldValues((prev) => ({ ...prev, [field.fieldId]: v }))
                                                    }
                                                    textClassName="font-display text-[13px] font-bold text-[var(--text-primary)]"
                                                    placeholder="+ Adicionar"
                                                  />
                                                ) : hl ? (
                                                  <HighlightBadge severity={hl.severity as "danger" | "success" | "warning" | "info"} label={hl.label} />
                                                ) : canEdit ? (
                                                  <InlineFieldEditor
                                                    fieldId={field.fieldId}
                                                    fieldType={(field as { type?: string }).type ?? "TEXT"}
                                                    fieldOptions={field.options ?? []}
                                                    value={currentValue ?? null}
                                                    entityType={field.entityType!}
                                                    entityId={field.entityId!}
                                                    invalidateKeys={[["deal-detail-v2", deal.id]]}
                                                    onSaved={(v) =>
                                                      setFieldValues((prev) => ({ ...prev, [field.fieldId]: v }))
                                                    }
                                                    textClassName="font-display text-[13px] font-bold text-[var(--text-primary)]"
                                                    placeholder="+ Adicionar"
                                                  />
                                                ) : (
                                                  <span className="block min-w-0 max-w-full break-words [overflow-wrap:anywhere] font-display text-[13px] font-bold text-[var(--text-primary)]">
                                                    {currentValue || "—"}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          )
                                        }
                                        return viewMode === "compact" ? (
                                          <div className="p-4 pt-2">
                                            {customFieldGroups.map((g) => {
                                              const body = g.fields.map((f, i) => renderCompactRow(f, i))
                                              if (!g.title) return <div key={g.id}>{body}</div>
                                              return (
                                                <CustomFieldGroupBlock
                                                  key={g.id}
                                                  storageKey={`aside_grupos:deal_panel_v2:${g.id}`}
                                                  title={g.title}
                                                  collapsedInitial={g.collapsedDefault}
                                                >
                                                  {body}
                                                </CustomFieldGroupBlock>
                                              )
                                            })}
                                          </div>
                                        ) : (
                                          <div className="flex flex-col gap-3">
                                            {customFieldGroups.map((g) => {
                                              const grid = (
                                                <div className="grid min-w-0 grid-cols-2 gap-2">
                                                  {g.fields.map(renderGridCard)}
                                                </div>
                                              )
                                              if (!g.title) return <div key={g.id}>{grid}</div>
                                              return (
                                                <CustomFieldGroupBlock
                                                  key={g.id}
                                                  storageKey={`aside_grupos:deal_panel_v2:${g.id}`}
                                                  title={g.title}
                                                  collapsedInitial={g.collapsedDefault}
                                                >
                                                  {grid}
                                                </CustomFieldGroupBlock>
                                              )
                                            })}
                                          </div>
                                        )
                                      })()}
                                      <ExtensionOpenButton
                                        open={extensionOpen}
                                        onToggle={() => setExtensionOpen((open) => !open)}
                                      />
                                    </FieldCard>
                                    {extensionOpen && (
                                      <CardExtensionBlock
                                        key={deal.id}
                                        dealId={deal.id}
                                        compactTitle={crmOnly}
                                        plain={viewMode !== "compact"}
                                      />
                                    )}
                                    </>
                                  )}
                                </div>
                              )}
                            </Draggable>
                          )
                        })}
                        {droppableProvided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>

                {/* Estado vazio da aba (ex.: Produto sem itens) */}
                {tabbedSections.length === 0 && (
                  <div className="px-3 py-6 text-center">
                    <p className="font-display text-[12px] text-[var(--text-muted)]">
                      {activeSidebarTab === "produto"
                        ? "Nenhum produto adicionado a este negócio."
                        : "Nenhum dado de perfil disponível."}
                    </p>
                  </div>
                )}
                </div>

              {/* productsSlot agora vive dentro do DragDropContext acima
                  (sectionId === "produtos"). DD4: paridade com o
                  ContactAside do inbox, que ja tinha produtos arrastaveis. */}
            </div>
            )}
          </PanelAside>
          )}

          {/* Handle de resize — desktop/tablet only (oculto em crmOnly / gaveta) */}
          {!crmOnly && !isMobile && (
          <div
            role="separator"
            aria-label="Redimensionar painel de detalhes"
            aria-orientation="vertical"
            aria-valuenow={asideWidth}
            aria-valuemin={sideMin}
            aria-valuemax={SIDEBAR_WIDTH_MAX}
            tabIndex={0}
            onMouseDown={onResizeStart}
            onDoubleClick={() => {
              // Duplo-clique restaura o tamanho default — atalho útil
              // pra desfazer um arrasto acidental. Na D4 volta à largura
              // fluida do protótipo (sem tamanho salvo).
              if (d4) {
                setWidthTouched(false)
                try {
                  window.localStorage.removeItem(SIDEBAR_WIDTH_STORAGE_KEY)
                } catch {
                  /* fail-silent */
                }
                return
              }
              setSidebarWidth(SIDEBAR_WIDTH_DEFAULT)
              try {
                window.localStorage.setItem(
                  SIDEBAR_WIDTH_STORAGE_KEY,
                  String(SIDEBAR_WIDTH_DEFAULT),
                )
              } catch {
                /* fail-silent */
              }
            }}
            onKeyDown={(e) => {
              // D4 (protótipo): Enter restaura; Home/End vão aos limites.
              if (d4 && e.key === "Enter") {
                e.preventDefault()
                setWidthTouched(false)
                try {
                  window.localStorage.removeItem(SIDEBAR_WIDTH_STORAGE_KEY)
                } catch {
                  /* fail-silent */
                }
                return
              }
              const edge = d4 && (e.key === "Home" || e.key === "End")
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && !edge) return
              e.preventDefault()
              const step = e.shiftKey ? 32 : 16
              const base = asideWidth
              setWidthTouched(true)
              setSidebarWidth(() => {
                const next = edge
                  ? e.key === "Home"
                    ? sideMin
                    : SIDEBAR_WIDTH_MAX
                  : Math.min(
                  SIDEBAR_WIDTH_MAX,
                  Math.max(
                    sideMin,
                    base + (e.key === "ArrowRight" ? step : -step),
                  ),
                )
                try {
                  window.localStorage.setItem(
                    SIDEBAR_WIDTH_STORAGE_KEY,
                    String(next),
                  )
                } catch {
                  /* fail-silent */
                }
                return next
              })
            }}
            title={d4 ? "Arraste para ajustar a largura. Duplo clique restaura o padrão." : undefined}
            className={
              d4
                ? "d4-grid-rs d4-dws-rs"
                : "group/handle relative flex cursor-col-resize items-center justify-center self-stretch rounded-full transition-colors hover:bg-[var(--brand-primary)]/15 focus-visible:bg-[var(--brand-primary)]/25 focus-visible:outline-none"
            }
          >
            {d4 ? null : (
              <span
                aria-hidden
                className="h-10 w-[3px] rounded-full bg-[var(--glass-border)] transition-colors group-hover/handle:bg-[var(--brand-primary)] group-focus-visible/handle:bg-[var(--brand-primary)]"
              />
            )}
          </div>
          )}

          {/* CONTENT — chat. Desktop: sempre visível junto com o aside.
              Mobile: só quando a aba "Chat" do switcher está ativa.
              crmOnly (gaveta SalesHub): só a coluna CRM. */}
          {!crmOnly && (!isMobile || mobilePaneTab === "chat") && (
          tabContentOverride?.[activeTab] ? (
            <PaneTag
              aria-label={activeTab}
              className={cn(
                "flex h-full min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] backdrop-blur-md shadow-[var(--glass-shadow)]",
                isMobile && "flex-1",
                d4 && "d4-dws-c",
              )}
            >
              <TabsBar activeTab={activeTab} onChange={setActiveTab} d4={d4} unreadCount={unreadCount} />
              <div className="min-h-0 flex-1 overflow-hidden">
                {tabContentOverride[activeTab]}
              </div>
            </PaneTag>
          ) : chatSlot ? (
            // Chat real: o host canônico (ChatArea + Composer) cuida de
            // header, faixa "resolvida", banners de fixadas, scroll/
            // paginação, alerta de 24h e composer. Aqui só as abas do deal.
            <PaneTag
              aria-label="Conversa"
              className={cn(
                "relative flex h-full min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] backdrop-blur-md shadow-[var(--glass-shadow)]",
                isMobile && "flex-1",
                d4 && "d4-dws-c",
              )}
            >
              <TabsBar activeTab={activeTab} onChange={setActiveTab} d4={d4} unreadCount={unreadCount} />
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {chatSlot}
              </div>
            </PaneTag>
          ) : (
            // Default: container com header de tabs + ChatArea mock.
            <PaneTag
              aria-label="Conversa"
              className={cn(
                "flex h-full min-h-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] backdrop-blur-md shadow-[var(--glass-shadow)]",
                isMobile && "flex-1",
                d4 && "d4-dws-c",
              )}
            >
              <TabsBar activeTab={activeTab} onChange={setActiveTab} d4={d4} unreadCount={unreadCount} />
              <div className="min-h-0 flex-1 overflow-hidden">
                <ChatArea
                  contact={{ name: deal.name, badge: "enterprise", badgeLabel: "ENTERPRISE" }}
                  messages={fallbackMessages}
                  daySeparator="14/05/2026"
                  showSessionAlert
                />
              </div>
            </PaneTag>
          )
          )}
        </div>
      </div>
    </div>
  )
}

/* ─── Subcomponentes locais ─── */

/**
 * Barra de abas (Conversa / Tarefas / Notas / Timeline / Chamadas / keeps)
 * no header do container de conteúdo. Só abas do negócio: busca, favoritas,
 * ocultar eventos e encerrar/reabrir vivem no header/kebab do ChatArea
 * (host canônico) dentro da aba Conversa.
 */
/** Rótulos da D4 (protótipo `DW_TABS`): mesmos da conversa da Inbox na D4. */
const TAB_LABELS_D4: Partial<Record<TabId, string>> = {
  timeline: "Linha do tempo",
  chamadas: "Ligações",
  keeps: "Keeps",
}

function TabsBar({
  activeTab,
  onChange,
  d4 = false,
  unreadCount,
}: {
  activeTab: TabId
  onChange: (id: TabId) => void
  /** Nova interface: abas sem ícone, rótulos do protótipo. */
  d4?: boolean
  unreadCount?: number | null
}) {
  return (
    <div data-d4-part="tabs" className="shrink-0 border-b border-[var(--glass-border-subtle)]">
      <header className="flex items-center gap-2 px-4 py-3">
        {/* Borda/radius no scroller — H-scroll não corta a pílula em reta. */}
        <div data-d4-part="tabs-scroll" className="toolbar-hscroll min-w-0 max-w-full flex-1 overflow-x-auto overscroll-x-contain rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-tour="pipeline-chat-tabs">
          <div className="inline-flex w-max flex-nowrap items-center gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChange(tab.id)}
                  data-d4-part="tab"
                  data-d4-active={isActive ? "" : undefined}
                  aria-current={isActive ? "page" : undefined}
                  {...(tab.id === "keeps" ? { "data-tour": "keeps-chat-tab" } : {})}
                  className={cn(
                    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 font-display text-[12px] font-bold transition-all",
                    isActive
                      ? "bg-[var(--brand-primary)] text-white shadow-[var(--glass-shadow-sm)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]",
                  )}
                >
                  {d4 ? null : <Icon size={14} />}
                  {d4 ? (TAB_LABELS_D4[tab.id] ?? tab.label) : tab.label}
                  {d4 && tab.id === "conversa" ? <D4UnreadCount count={unreadCount} /> : null}
                  {tab.count !== undefined && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 font-display text-[10px] font-bold",
                        isActive ? "bg-[var(--glass-bg)] text-white" : "bg-[var(--glass-bg-overlay)] text-[var(--text-muted)]",
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </header>
    </div>
  )
}

function PanelIconBtn({
  children,
  title,
}: {
  children: React.ReactNode
  title?: string
}) {
  const btn = (
    <button
      type="button"
      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--brand-primary)]"
    >
      {children}
    </button>
  )
  if (!title) return btn
  return <TooltipGlass label={title} side="bottom">{btn}</TooltipGlass>
}

/** Rótulo de seção (uppercase tracking) acima de cada cartão de campos. */
function SubLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
      {children}
    </div>
  )
}

/** Badge colorido de destaque para campos com formatação condicional. */
function HighlightBadge({
  severity,
  label,
}: {
  severity: "danger" | "success" | "warning" | "info"
  label: string
}) {
  const colors = SEVERITY_COLORS[severity]
  return (
    <span
      style={{
        backgroundColor: colors.bg,
        color: colors.text,
        border: `1px solid ${colors.border}`,
      }}
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold"
    >
      {label}
    </span>
  )
}

/** Cartão que agrupa uma lista densa de FieldRow (estilo Kommo).
 *  Quando `dragHandleProps` é fornecido, exibe alça de arraste no header. */
type ExtensionDef = {
  id: string
  label: string
  entity: string
  type: string
  options: string[]
  highlightRules?: unknown[] | null
}

type ExtensionValue = {
  fieldId: string
  value: string | null
}

function ExtensionOpenButton({
  open,
  onToggle,
}: {
  open: boolean
  onToggle: () => void
}) {
  const { data: fields = [] } = useQuery({
    queryKey: ["custom-fields-card-extension"],
    queryFn: () => fetchJsonList<{ id: string }>("/api/custom-fields/card-extension"),
    // Catálogo da org (bloco do bootstrap): sem GET a cada negócio aberto.
    staleTime: 5 * 60_000,
  })
  if (fields.length === 0) return null
  return (
    <div className="flex justify-end px-3 pb-3">
      <D4Tip>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={open ? "Fechar extensão" : "Abrir extensão"}
          title={open ? "Fechar extensão" : "Abrir extensão"}
          className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 text-slate-400 transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
        >
          <IconPlus size={14} />
        </button>
      </D4Tip>
    </div>
  )
}

async function fetchJsonList<T>(path: string): Promise<T[]> {
  const res = await fetch(apiUrl(path))
  if (!res.ok) return []
  const data = await res.json()
  return Array.isArray(data) ? (data as T[]) : []
}

function CardExtensionBlock({
  dealId,
  compactTitle,
  plain,
}: {
  dealId: string
  compactTitle?: boolean
  plain?: boolean
}) {
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const { data: fields = [] } = useQuery({
    queryKey: ["custom-fields-card-extension"],
    queryFn: () => fetchJsonList<ExtensionDef>("/api/custom-fields/card-extension"),
    staleTime: 5 * 60_000,
  })
  const { data: stored = [] } = useQuery({
    queryKey: ["deal-card-extension", dealId],
    queryFn: () => fetchJsonList<ExtensionValue>(`/api/deals/${dealId}/card-extension`),
    enabled: fields.length > 0,
  })

  if (fields.length === 0) return null

  const valueById = new Map(stored.map((row) => [row.fieldId, row.value]))

  return (
    <div className="mt-3">
      <FieldCard title="Extensão" compactTitle={compactTitle} plain={plain}>
        <div className={plain ? "px-0 pb-2" : "px-4"}>
          {fields.map((field, index) => {
            const currentValue = overrides[field.id] ?? valueById.get(field.id) ?? null
            const hl = resolveHighlight(currentValue, field.highlightRules)
            return (
              <div
                key={field.id}
                className={cn(
                  "flex min-w-0 max-w-full items-center justify-between gap-2 py-2 text-sm",
                  index > 0 && "border-t border-slate-50",
                )}
              >
                <span className="w-[38%] shrink-0 text-[12px] font-medium leading-tight text-slate-500">
                  {field.label}
                </span>
                <div className="min-w-0 max-w-full flex-1">
                  {hl ? (
                    <HighlightBadge
                      severity={hl.severity as "danger" | "success" | "warning" | "info"}
                      label={hl.label}
                    />
                  ) : (
                    <InlineFieldEditor
                      fieldId={field.id}
                      fieldType={field.type || "TEXT"}
                      fieldOptions={field.options ?? []}
                      value={currentValue}
                      entityType="deal"
                      entityId={dealId}
                      savePath={`/api/deals/${dealId}/card-extension`}
                      invalidateKeys={[["deal-card-extension", dealId]]}
                      onSaved={(value) =>
                        setOverrides((prev) => ({ ...prev, [field.id]: value }))
                      }
                      textClassName="font-display text-[12px] font-semibold text-[var(--text-primary)]"
                      placeholder="+ Adicionar"
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </FieldCard>
    </div>
  )
}

function FieldCard({
  title,
  titleMeta,
  dragLabel,
  dragHandleProps,
  titleActions,
  plain,
  compactTitle,
  children,
}: {
  title?: string
  /** Sufixo ao lado do título (ex.: #123 do contato/negócio). */
  titleMeta?: React.ReactNode
  /** Texto acessível para a alça quando não há título. */
  dragLabel?: string
  dragHandleProps?: React.HTMLAttributes<HTMLElement>
  /** Ações extras no cabeçalho (botões, ícones). */
  titleActions?: React.ReactNode
  /** Sem o card branco ao redor (ex.: grid de pills do modo foco). */
  plain?: boolean
  /** Título numa linha (aside estreito / crmOnly Flow). */
  compactTitle?: boolean
  children: React.ReactNode
}) {
  return (
    <section data-d4-part="blk" className="overflow-hidden rounded-[var(--radius-xl)] border border-slate-100 bg-white shadow-sm">
      {/* Header com título + alça — agora DENTRO do card branco, para que
          título e conteúdo fiquem no MESMO container (igual ao hero e ao
          aside do inbox). Antes o título flutuava acima do card. */}
      <div className="flex min-w-0 items-center gap-1 px-3 pt-3 pb-2">
        {dragHandleProps && (
          <span
            {...dragHandleProps}
            className="flex shrink-0 cursor-grab items-center rounded p-0.5 text-[var(--text-muted)] opacity-0 transition-opacity group-hover/section:opacity-50 hover:opacity-100 active:cursor-grabbing"
            aria-label={dragLabel ?? `Arrastar bloco ${title ?? ""}`}
          >
            <IconGripVertical size={12} />
          </span>
        )}
        {title && (
          <span data-d4-part="blk-title" className="flex min-w-0 flex-1 items-center gap-1.5 text-slate-600">
            {title === "Contato" ? (
              <IconUser size={16} className="shrink-0 text-orange-500" />
            ) : title === "Extensão" ? (
              <IconLayoutList size={16} className="shrink-0 text-[var(--brand-primary)]" />
            ) : (
              <IconBriefcase size={16} className="shrink-0 text-[var(--brand-primary)]" />
            )}
            <span
              className={cn(
                "min-w-0 truncate font-bold whitespace-nowrap",
                compactTitle ? "text-[12.5px]" : "text-sm",
              )}
            >
              {title}
            </span>
            {titleMeta ? (
              <span className="shrink-0">{titleMeta}</span>
            ) : null}
          </span>
        )}
        {titleActions && (
          <div className="ml-auto flex shrink-0 items-center gap-1 [&_button]:text-slate-400 [&_button:hover]:text-blue-500">
            {titleActions}
          </div>
        )}
      </div>
      {/* Conteúdo dentro do mesmo card. `plain` (grid de pills do modo foco)
          não traz padding próprio, então recebe aqui para não colar nas
          bordas; conteúdo não-plain já controla o próprio padding. */}
      {plain ? <div className="px-3 pb-3">{children}</div> : children}
    </section>
  )
}

/** Valor placeholder (italic muted) usado quando não há slot/dado real. */
function PlaceholderValue({ text }: { text: string }) {
  return (
    <span className="font-display text-[13px] italic text-[var(--text-muted)]">
      {text}
    </span>
  )
}

/**
 * Linha densa de campo: rótulo à esquerda, valor à direita. Quando
 * `valueNode` é fornecido (ex.: ownerSlot/tagsSlot/InlineEditText),
 * ele substitui o texto e fica responsável pela interação. Caso
 * contrário renderiza `value` (ou "—") com lápis de edição no hover.
 */
function FieldRow({
  label,
  value,
  valueNode,
  isLast,
  money,
}: {
  label: string
  value?: string | null
  valueNode?: React.ReactNode
  isLast?: boolean
  money?: boolean
}) {
  const empty = !value
  return (
    <div
      className={cn(
        "flex min-w-0 items-center justify-between gap-3 py-2.5",
        !isLast && "border-b border-[var(--glass-border-subtle)]",
      )}
    >
      <span className="min-w-0 shrink truncate text-[12.5px] font-medium text-[var(--text-muted)]">
        {label}
      </span>
      {valueNode ? (
        <div className="min-w-0 flex flex-wrap items-center gap-1.5">
          {valueNode}
        </div>
      ) : (
        <span
          className={cn(
            "group flex min-w-0 items-center gap-1.5 font-display text-[13px] font-semibold",
            empty ? "text-[var(--text-muted)]" : "text-[var(--text-primary)]",
            money && !empty && "text-[var(--color-success-text)]",
          )}
        >
          <span className="truncate">{value || "—"}</span>
          <IconPencil
            size={13}
            className="shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100"
          />
        </span>
      )}
    </div>
  )
}

/** Formata o valor do negócio em BRL; retorna undefined quando vazio. */
function formatMoney(v: number | string | null | undefined): string | undefined {
  if (v === null || v === undefined || v === "") return undefined
  const n = typeof v === "string" ? Number(v) : v
  if (Number.isNaN(n)) return undefined
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

/** Legenda K05 da D4: "#N · funil · Etapa X de Y", "Ganho" ou "Perdido" (sem funil carregado, só "#N · funil"). */
function dealCaptionD4(
  deal: DealDetail,
  sortedFunnel: readonly D4FunnelStage[] | null | undefined,
  currentSegIdx: number,
): string {
  const number = deal.number ?? deal.id.slice(-6).toUpperCase()
  return formatDealStageCaptionD4(number, deal.pipelineName?.trim() || "—", sortedFunnel ?? [], currentSegIdx)
}

/**
 * Cabeçalho da página do negócio na D4 (≥ 768 px) — protótipo `.b-dws-head`
 * (cabeçalho canônico de página de detalhe): Voltar, título, bolha K05 (número,
 * funil e etapa) com os selos de status e "Mais ações". O cabeçalho escuro da lateral deixa de
 * repetir Voltar e título.
 */
function DealPageHeadD4({
  deal,
  caption,
  onClose,
  headerActionsSlot,
  moreActionsSlot,
}: {
  deal: DealDetail
  caption: string
  onClose: () => void
  headerActionsSlot?: React.ReactNode
  moreActionsSlot?: React.ReactNode
}) {
  const status = (deal.status ?? "OPEN").toUpperCase()
  // K05 "#N · funil · etapa" em bolhas. O funil sai do negócio: o nome dele pode ter " · ".
  const funnel = deal.pipelineName?.trim() || "—"
  const rest = caption.slice(caption.indexOf(" · ") + 3)
  const stage = rest.startsWith(`${funnel} · `) ? rest.slice(funnel.length + 3) : null
  const captionParts = [caption.slice(0, caption.indexOf(" · ")), funnel, ...(stage ? [stage] : [])]
  return (
    <div className="d4-dws-head">
      <D4Tip label="Voltar para o Pipeline">
        <button
          type="button"
          onClick={onClose}
          className="d4-btn d4-dws-back"
          data-variant="icon"
          aria-label="Voltar para o Pipeline"
        >
          <IconArrowLeft aria-hidden />
        </button>
      </D4Tip>
      <div className="d4-dws-head-main">
        <h1 className="d4-dws-title" title={deal.title?.trim() || deal.name}>
          {deal.title?.trim() || deal.name}
        </h1>
        <p className="d4-psum" title={caption}>
          {captionParts.map((part, i) => (
            <span key={i} className="d4-psum-i">
              {i === 0 ? <strong>{part}</strong> : part}
            </span>
          ))}
        </p>
        <D4DealBadges
          status={{
            won: status === "WON",
            lostReason: status === "LOST" ? (deal.lostReason ?? null) : undefined,
          }}
        />
      </div>
      {headerActionsSlot ? <div className="d4-dws-acts">{headerActionsSlot}</div> : null}
      {moreActionsSlot ? <div className="d4-dws-acts d4-dws-more">{moreActionsSlot}</div> : null}
    </div>
  )
}

/** Linha só leitura da ficha D4: valor com o botão de copiar. */
function FichaTextRowD4({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <D4FichaRow label={label} wide={wide ?? d4FichaWide(value)}>
      <span className="d4-ficha-text group">
        <span title={value}>{value}</span>
        <CopyValueButton text={value} />
      </span>
    </D4FichaRow>
  )
}

/** D4: botão "+" que abre o bloco Extensão (só aparece com campos de extensão na organização). */
function ExtensionOpenButtonD4({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { data: fields = [] } = useQuery({
    queryKey: ["custom-fields-card-extension"],
    queryFn: () => fetchJsonList<{ id: string }>("/api/custom-fields/card-extension"),
    staleTime: 5 * 60_000,
  })
  if (fields.length === 0) return null
  return (
    <div className="d4-ficha-foot">
      <D4FichaButton label={open ? "Fechar extensão" : "Abrir extensão"} aria-expanded={open} data-active={open || undefined} onClick={onToggle}>
        <IconPlus aria-hidden />
      </D4FichaButton>
    </div>
  )
}

/** D4: bloco Extensão do negócio (mesmas consultas e gravação do `CardExtensionBlock`). */
function CardExtensionBlockD4({ dealId, view }: { dealId: string; view: AsideViewMode }) {
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [open, setOpen] = useState(true)
  const { data: fields = [] } = useQuery({
    queryKey: ["custom-fields-card-extension"],
    queryFn: () => fetchJsonList<ExtensionDef>("/api/custom-fields/card-extension"),
    staleTime: 5 * 60_000,
  })
  const { data: stored = [] } = useQuery({
    queryKey: ["deal-card-extension", dealId],
    queryFn: () => fetchJsonList<ExtensionValue>(`/api/deals/${dealId}/card-extension`),
    enabled: fields.length > 0,
  })
  if (fields.length === 0) return null
  const valueById = new Map(stored.map((row) => [row.fieldId, row.value]))
  return (
    <D4FichaBlock title="Extensão" icon={<IconLayoutList />} open={open} onToggle={() => setOpen((v) => !v)}>
      <D4FichaList view={view}>
        {fields.map((field) => {
          const currentValue = overrides[field.id] ?? valueById.get(field.id) ?? null
          const hl = resolveHighlight(currentValue, field.highlightRules)
          const colors = hl ? SEVERITY_COLORS[hl.severity as HighlightSeverity] : null
          return (
            <D4FichaRow key={field.id} label={field.label} wide={d4FichaWide(currentValue)}>
              {hl && colors ? (
                <D4FichaHighlight label={hl.label} bg={colors.bg} fg={colors.text} border={colors.border} />
              ) : (
                <InlineFieldEditor
                  fieldId={field.id}
                  label={field.label}
                  fieldType={field.type || "TEXT"}
                  fieldOptions={field.options ?? []}
                  value={currentValue}
                  entityType="deal"
                  entityId={dealId}
                  savePath={`/api/deals/${dealId}/card-extension`}
                  invalidateKeys={[["deal-card-extension", dealId]]}
                  onSaved={(value) => setOverrides((prev) => ({ ...prev, [field.id]: value }))}
                  textClassName="d4-ficha-val"
                  placeholder="+ Adicionar"
                />
              )}
            </D4FichaRow>
          )
        })}
      </D4FichaList>
    </D4FichaBlock>
  )
}
