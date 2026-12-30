"use client"

import { isValidElement, type ReactNode } from "react"
import { Menu, type LucideIcon } from "lucide-react"

import type { D4HeaderSlots } from "@/components/crm/page-header"
import { D4PageHeader } from "@/components/crm/d4/d4-page-header"
import { PageHeader } from "@/components/crm/page-header"
import { SearchFilterBar } from "@/components/crm/search-filter-bar"
import { pageActionsMenuTriggerClass } from "@/components/crm/page-toolbar"
import { useIsMobile } from "@/hooks/use-media-query"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { cn } from "@/lib/utils"

/**
 * Lucide 1.x icons are forwardRef objects — never `typeof icon === "function"`.
 * Already-rendered nodes (Settings / Inbox) pass through as-is.
 */
function renderHeaderIcon(icon: LucideIcon | ReactNode) {
  if (isValidElement(icon)) return icon
  if (icon == null || typeof icon === "string" || typeof icon === "number") return icon
  const Icon = icon as LucideIcon
  return <Icon size={22} aria-hidden="true" />
}

/**
 * SectionHeader — mesmo DNA de `/settings` (`PageHeader` + pílula `h-10`).
 *
 * Identidade à esquerda; busca + Filtrar + calendário + hamburger `size-12`
 * sempre à direita (`PageHeader` / `PAGE_HEADER_CONTROLS_CLASS`). A pílula
 * tem `h-10` e largura `w-[32rem] max-w-full`. Wrap estreito alinhado ao fim.
 *
 * Busca: `SearchFilterBar` (`h-10 rounded-full`, Filtrar DENTRO da pílula).
 * Período: `PeriodCalendarButton` FORA da pílula, no cluster de ações.
 */
type SectionHeaderProps = {
  /** Só na nova interface: controles de `actions` nos lugares próprios do cabeçalho D4. */
  d4Slots?: D4HeaderSlots
  icon: LucideIcon | ReactNode
  title: string
  back?: { href: string; label: string }
  onTitleClick?: () => void
  titleAccessory?: ReactNode
  search?: boolean
  searchPlaceholder?: string
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchSlot?: ReactNode
  withFilter?: boolean
  filterSlot?: ReactNode
  /** Calendário de período — fora da pílula, antes do hamburger. */
  period?: ReactNode
  actions?: ReactNode
  menu?: boolean
  menuSlot?: ReactNode
  /** Mobile: busca em linha própria, abaixo do título e das ações. */
  stackSearchOnMobile?: boolean
  /** Classe da busca quando ela fica na linha de baixo (mobile). */
  searchBelowClassName?: string
  /** Ações no tamanho do conteúdo; a busca preenche o resto da linha. */
  shrinkActions?: boolean
  /** Acessório do título encostado na lateral direita da linha. */
  pinAccessoryEnd?: boolean
  children?: ReactNode
}

export function SectionHeader(props: SectionHeaderProps) {
  const d4 = useUiD4Active()
  return d4 ? <SectionHeaderD4 {...props} /> : <SectionHeaderClassic {...props} />
}

/** Nova interface (D4): o `D4PageHeader` com as mesmas props; sem ícone, sem botão "Menu" que não faz nada. */
function SectionHeaderD4({
  title,
  back,
  titleAccessory,
  search = true,
  searchPlaceholder = "Pesquisar e filtrar...",
  searchValue,
  onSearchChange,
  searchSlot,
  withFilter = true,
  filterSlot,
  period,
  actions,
  menu = true,
  menuSlot,
  pinAccessoryEnd = false,
  d4Slots,
  children,
}: SectionHeaderProps) {
  const center = search
    ? searchSlot ?? (
        <SearchFilterBar
          value={searchValue}
          onChange={onSearchChange}
          placeholder={searchPlaceholder}
          withFilter={withFilter || Boolean(filterSlot)}
          filterSlot={filterSlot}
        />
      )
    : undefined
  return (
    <div className="d4-sh">
      <D4PageHeader
        standard={d4Slots?.standard}
        title={title}
        back={back}
        accessory={d4Slots && "accessory" in d4Slots ? d4Slots.accessory : titleAccessory}
        accessoryEnd={pinAccessoryEnd}
        center={center}
        className={d4Slots?.className}
        subtitle={d4Slots?.subtitle}
        globalSearch={d4Slots?.globalSearch}
        period={d4Slots?.period ?? period}
        tabs={d4Slots?.tabs}
        modes={d4Slots?.modes}
        tools={d4Slots?.tools}
        menu={d4Slots?.menu ?? (menu ? menuSlot : undefined)}
        primary={d4Slots ? d4Slots.primary : actions}
      />
      {children}
    </div>
  )
}

function SectionHeaderClassic({
  icon,
  title,
  back,
  onTitleClick,
  titleAccessory,
  search = true,
  searchPlaceholder = "Pesquisar e filtrar...",
  searchValue,
  onSearchChange,
  searchSlot,
  withFilter = true,
  filterSlot,
  period,
  actions,
  menu = true,
  menuSlot,
  stackSearchOnMobile = false,
  searchBelowClassName,
  shrinkActions = false,
  pinAccessoryEnd = false,
  children,
}: SectionHeaderProps) {
  const iconNode = renderHeaderIcon(icon)
  const isMobile = useIsMobile()
  const searchBelow = stackSearchOnMobile && isMobile
  void onTitleClick

  const searchNode =
    search
      ? searchSlot ?? (
          <SearchFilterBar
            value={searchValue}
            onChange={onSearchChange}
            placeholder={searchPlaceholder}
            withFilter={withFilter || Boolean(filterSlot)}
            filterSlot={filterSlot}
          />
        )
      : undefined
  const center = searchBelow ? undefined : searchNode

  const menuNode = menu
    ? (menuSlot ?? (
        <button type="button" aria-label="Menu" className={pageActionsMenuTriggerClass}>
          <Menu className="size-5" aria-hidden="true" />
        </button>
      ))
    : null

  const actionsNode =
    period || actions || menuNode ? (
      <>
        {period}
        {actions}
        {menuNode}
      </>
    ) : undefined

  return (
    <header className="flex flex-col gap-2">
      <PageHeader
        icon={iconNode}
        title={title}
        back={back}
        titleAccessory={titleAccessory}
        pinAccessoryEnd={pinAccessoryEnd}
        center={center}
        actions={actionsNode}
        shrinkActions={shrinkActions}
      />
      {searchBelow && searchNode ? (
        <div className={cn("w-full min-w-0 px-1", searchBelowClassName)}>{searchNode}</div>
      ) : null}
      {children}
    </header>
  )
}

/**
 * HeaderTabs — variação canônica de navegação por abas dentro do header
 * (usada por Distribuição e Logs). Mantém o mesmo formato de pílula.
 */
export function HeaderTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: T; label: string; badge?: number }[]
  value: T
  onChange: (t: T) => void
}) {
  return (
    <nav
      className="toolbar-hscroll min-w-0 max-w-full flex-1 overflow-x-auto overscroll-x-contain md:w-max md:flex-none md:shrink-0"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      <div className="inline-flex w-max flex-nowrap items-center gap-1 rounded-full border border-border bg-card p-1">
        {tabs.map(({ key, label, badge }) => {
          const active = value === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              aria-current={active ? "page" : undefined}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
              {badge !== undefined && (
                <span
                  className={`flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                    active
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

/**
 * HeaderPillToggle — variação canônica de alternância segmentada
 * (usada por Automações/Campanhas e Pipeline). Ícone opcional por opção.
 */
export function HeaderPillToggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string; icon?: LucideIcon }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex w-max shrink-0 items-center rounded-full border border-border bg-card p-1 shadow-none">
      {options.map(({ key, label, icon: Icon }) => {
        const active = value === key
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={active}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-semibold transition-colors sm:px-3.5 ${
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {Icon ? <Icon className="size-4" aria-hidden="true" /> : null}
            {label}
          </button>
        )
      })}
    </div>
  )
}
