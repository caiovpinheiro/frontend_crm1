"use client"

import { useState } from "react"
import { Kanban, List, MessagesSquare } from "lucide-react"
import { cn } from "@/lib/utils"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { D4ActiveFiltersSlot } from "@/components/crm/d4-active-filters"
import { HeaderPillToggle, SectionHeader } from "@/components/crm/section-header"
import { SearchInput } from "@/components/crm/search-input"
import type { PageHeaderBack } from "@/components/crm/page-header"
import {
  IconClock,
  IconCircleCheck,
  IconCircleX,
  IconGridDots,
  IconPlus,
} from "@tabler/icons-react"

type TabId = "abertos" | "ganhos" | "perdidos" | "todos"
type ViewType = "kanban" | "flow" | "list"

/**
 * Itens do seletor de visão — mesmo padrão do /contacts
 * (`PageSegmentedControl size="compact"` com ícone + rótulo).
 * Ordem: Kanban · Flow · Lista (Flow ao lado do Kanban).
 */
const VIEW_OPTIONS = [
  { key: "kanban" as const, label: "Kanban", icon: Kanban },
  { key: "flow" as const, label: "Flow", icon: MessagesSquare },
  { key: "list" as const, label: "Lista", icon: List },
]

interface PipelineHeaderProps {
  activeTab?: TabId
  onTabChange?: (tab: TabId) => void
  activeView?: ViewType
  onViewChange?: (view: ViewType) => void
  /**
   * Slot renderizado ao lado do título ("Pipeline") no PageHeader.
   * Usado para o dropdown de troca de funil no padrão Contatos.
   */
  titleAccessory?: React.ReactNode
  /**
   * @deprecated Antes usado na faixa secundária. Preferir `titleAccessory`.
   * Se ainda passado, é renderizado na faixa secundária (compat Settings).
   */
  pipelineNameSlot?: React.ReactNode
  /** Counts dinamicos por aba. Quando undefined, mantem o "14" mock do v0. */
  tabCounts?: Partial<Record<TabId, number>>
  /** Valor da busca. Sem `onSearchChange` a barra padrao nao renderiza. */
  search?: string
  /** Handler da busca padrao (SearchInput). */
  onSearchChange?: (value: string) => void
  /** Placeholder da busca padrao. */
  searchPlaceholder?: string
  /**
   * Substitui a barra de busca padrão por um nó arbitrário — usado no kanban
   * para plugar a `PipelineSearchFilterBar` (busca + filtros segmentados).
   */
  searchSlot?: React.ReactNode
  /**
   * Calendário de período — depois da busca+Filtrar, antes de Kanban/Flow/Lista.
   * Criação e fechamento vivem aqui, não no modal Filtros do funil.
   */
  period?: React.ReactNode
  /** Nova interface (D4): botões da barra depois do período (Filtros salvos, Campos do card). */
  tools?: React.ReactNode
  /**
   * Slot livre à direita das ações, exibido após o toggle Kanban/Lista e
   * antes do botão "+ Novo". Padrão do kanban: hambúrguer azul.
   */
  menuSlot?: React.ReactNode
  /**
   * Substitui toda a faixa de abas de status (Abertos/Ganhos/Perdidos/Todos)
   * por um nó arbitrário. Útil para reutilizar o shell do PipelineHeader em
   * telas que não usam o conceito de status (ex.: /settings/pipeline).
   */
  tabsOverride?: React.ReactNode
  /**
   * Slot para ícone/botão de configurações — renderizado na faixa secundária,
   * após o separador do pipelineNameSlot. Continua disponível para Settings.
   */
  settingsSlot?: React.ReactNode
  /**
   * Quando true, suprime os botões de ação do header (toggle kanban/lista e
   * +Novo). Útil em telas de configuração.
   */
  hideActions?: boolean
  /**
   * Voltar ao hub/pai — chevron à esquerda do título (mesmo padrão de
   * SettingsV2Shell / SETTINGS_HUB_BACK). Usado em /settings/pipeline.
   */
  back?: PageHeaderBack
  /** Handler do botao "Novo". Sem ele o botao fica desabilitado. */
  onNewDeal?: () => void
}

export function PipelineHeader({
  activeTab = "abertos",
  onTabChange,
  activeView = "kanban",
  onViewChange,
  titleAccessory,
  pipelineNameSlot,
  tabCounts,
  search,
  onSearchChange,
  searchPlaceholder = "Buscar por título, contato, CPF, RGM…",
  searchSlot,
  period,
  tools,
  menuSlot,
  tabsOverride,
  settingsSlot,
  hideActions = false,
  back,
  onNewDeal,
}: PipelineHeaderProps) {
  const [tab, setTab] = useState<TabId>(activeTab)
  const [view, setView] = useState<ViewType>(activeView)
  // Nova interface (D4): só nas visões do funil (Kanban, Flow, Lista).
  // Configurações → Pipeline (`hideActions` + `back`) segue com o layout atual.
  const d4 = useUiD4Active() && !hideActions && !back
  const [filtersRow, setFiltersRow] = useState<HTMLDivElement | null>(null)

  const handleTabChange = (newTab: TabId) => {
    setTab(newTab)
    onTabChange?.(newTab)
  }

  const handleViewChange = (newView: ViewType) => {
    setView(newView)
    onViewChange?.(newView)
  }

  const tabs: { id: TabId; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: "abertos", label: "Abertos", icon: <IconClock size={14} />, count: tabCounts?.abertos ?? 14 },
    { id: "ganhos", label: "Ganhos", icon: <IconCircleCheck size={14} />, count: tabCounts?.ganhos },
    { id: "perdidos", label: "Perdidos", icon: <IconCircleX size={14} />, count: tabCounts?.perdidos },
    { id: "todos", label: "Todos", icon: <IconGridDots size={14} />, count: tabCounts?.todos },
  ]

  // Interface atual: a ação "Novo" vive dentro do hambúrguer (menuSlot).
  // Na D4 (protótipo, pipeHead) ela também fica à vista como botão primário.
  const actionButtons = !hideActions ? (
    <div data-tour="pipeline-views">
      <HeaderPillToggle
        options={VIEW_OPTIONS}
        value={view}
        onChange={(v) => handleViewChange(v)}
      />
    </div>
  ) : null

  // Se tabsOverride não foi fornecido, renderizamos as tabs padrão.
  // Se veio como `<></>` (kanban), tratamos como "sem tabs".
  const overrideProvided = tabsOverride !== undefined
  const overrideEmpty =
    overrideProvided &&
    typeof tabsOverride === "object" &&
    tabsOverride !== null &&
    (tabsOverride as { props?: { children?: unknown } }).props?.children === undefined

  const defaultTabs = (
    <div className="flex shrink-0 items-center gap-0.5">
      {tabs.map((t) => {
        const isActive = tab === t.id
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => handleTabChange(t.id)}
            className={cn(
              "-mb-px inline-flex cursor-pointer items-center gap-1.5 border-b-2 bg-transparent px-3.5 py-2 font-display text-[12px] font-bold tracking-[0.04em] transition-all",
              isActive
                ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]",
            )}
          >
            {t.icon}
            {t.label}
            {t.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-px font-display text-[10px] font-bold",
                  isActive
                    ? "bg-[var(--color-enterprise-bg)] text-[var(--brand-primary)]"
                    : "bg-black/[0.06] text-[var(--text-muted)]",
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )

  const secondaryTabs = overrideProvided ? tabsOverride : defaultTabs
  const hasTabs = overrideProvided ? !overrideEmpty : true
  const hasSecondary = Boolean(pipelineNameSlot || settingsSlot || hasTabs)

  const center = searchSlot ??
    (onSearchChange ? (
      <SearchInput
        value={search ?? ""}
        onChange={onSearchChange}
        placeholder={searchPlaceholder}
      />
    ) : undefined)

  if (d4) {
    // Protótipo (d4-b.js pipeHead + pipeToolbar): linha 1 com título, funil e
    // contagem à esquerda e "Novo negócio" + menu à direita; linha 2 com busca,
    // filtros e período, e a visão (Kanban · Flow · Lista) no fim. No celular a
    // linha 1 fica só com funil, visão em ícones e "⋯" (o "+" da barra de baixo
    // cria negócio); título e resumo saem da tela, mas ficam para o leitor de tela.
    return (
      <D4ActiveFiltersSlot.Provider value={filtersRow}>
      <header className="d4-pipe-head">
        <div className="d4-pipe-top">
          <div className="d4-pipe-title">
            <h1 className="d4-page-title">Pipeline</h1>
            {titleAccessory}
          </div>
          <div className="d4-pipe-actions">
            {/* Celular (protótipo b-vseg-m): a visão sobe para a linha do funil, só com ícones. */}
            <div className="d4-seg d4-vseg-m" role="group" aria-label="Visão do funil">
              {VIEW_OPTIONS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  className="d4-seg-item"
                  aria-pressed={view === key}
                  aria-label={label}
                  onClick={() => handleViewChange(key)}
                >
                  <Icon aria-hidden="true" />
                </button>
              ))}
            </div>
            {onNewDeal ? (
              <button type="button" className="d4-btn d4-btn-primary d4-pipe-new" onClick={onNewDeal}>
                <IconPlus aria-hidden />
                <span>Novo negócio</span>
              </button>
            ) : null}
            {menuSlot}
          </div>
        </div>
        <div className="d4-pipe-bar">
          {center ? <div className="d4-pipe-search">{center}</div> : null}
          {period}
          {tools}
          <span className="d4-pipe-spacer" />
          <div className="d4-seg d4-vseg-d" role="group" aria-label="Visão do funil" data-tour="pipeline-views">
            {VIEW_OPTIONS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                className="d4-seg-item"
                aria-pressed={view === key}
                onClick={() => handleViewChange(key)}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
        {hasSecondary && (
          <div className="toolbar-hscroll flex flex-nowrap items-center gap-2 px-1">
            {pipelineNameSlot ? (
              <div className="flex shrink-0 items-center gap-1.5">
                {pipelineNameSlot}
                {settingsSlot}
              </div>
            ) : null}
            {secondaryTabs}
          </div>
        )}
        {/* Filtros ativos (protótipo b-factive): preenchida pela busca. */}
        <div ref={setFiltersRow} className="d4-factive-row" />
      </header>
      </D4ActiveFiltersSlot.Provider>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <SectionHeader
        icon={Kanban}
        title="Pipeline"
        back={back}
        titleAccessory={titleAccessory}
        search={Boolean(center)}
        searchSlot={center}
        stackSearchOnMobile
        period={period}
        actions={actionButtons}
        menu={Boolean(menuSlot)}
        menuSlot={menuSlot}
      />

      {hasSecondary && (
        <div className="toolbar-hscroll flex flex-nowrap items-center gap-2 px-1">
          {pipelineNameSlot && (
            <div className="mr-1.5 flex shrink-0 items-center gap-1.5 border-r border-black/[0.06] pr-2.5">
              {pipelineNameSlot}
              {settingsSlot}
            </div>
          )}
          {secondaryTabs}
        </div>
      )}
    </div>
  )
}
