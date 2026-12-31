"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { CheckSquare, Clock } from "lucide-react"
import { IconBuildingSkyscraper, IconSearch, IconX } from "@tabler/icons-react"
import { cn } from "@/lib/utils"
import { InputGlass } from "@/components/crm/input-glass"
import { ButtonGlass } from "@/components/crm/button-glass"
import { DatePicker } from "@/components/ui/date-picker"
import { Textarea } from "@/components/ui/textarea"
import {
  FormDialog,
  FormDialogIcon,
  formControlClass,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "@/components/ui/form-dialog"
import { TypedSuggestionsD4 } from "@/components/crm/d4/d4-typed-suggestions"
import { D4Field, D4Input, D4Select, D4Textarea } from "@/components/crm/d4"
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge"
import { useUiD4Active } from "@/hooks/use-ui-d4-active"
import { useTeamUsers } from "@/features/pipeline-v2/hooks/use-deal-mutations"
import { useDepartments } from "@/features/conversations-settings/hooks/use-departments"
import { useCompanies, useContact, useContacts } from "@/features/directory-v2/hooks"
import {
  ACTIVITY_KINDS,
  ACTIVITY_KIND_ORDER,
  dateKey,
  type Activity,
  type ActivityKind,
} from "@/lib/activities-data"

export type ActivityDealOption = { id: string; title: string }

interface ActivityComposerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Data pré-selecionada (do calendário). */
  defaultDate: Date
  onCreate: (activity: Activity) => void
  /** Contato pré-selecionado (Inbox / Pipeline). */
  presetContactId?: string | null
  presetContactName?: string | null
  /** Negócio pré-selecionado. */
  presetDealId?: string | null
  presetDealTitle?: string | null
  /**
   * Negócios do contato já conhecidos (ex.: aside do Inbox).
   * Se omitido e houver contato, carrega via `useContact`.
   */
  availableDeals?: ActivityDealOption[]
  /** Impede trocar o contato (contexto com contato fixo). */
  lockContact?: boolean
  /** Empresa pré-selecionada (página da empresa). */
  presetCompanyId?: string | null
  presetCompanyName?: string | null
  /** Impede trocar a empresa (contexto com empresa fixa). */
  lockCompany?: boolean
  /** Tipo já marcado ao abrir (ex.: "reuniao" no Agendar reunião). Padrão: tarefa. */
  presetKind?: ActivityKind
}

const DURATION_PENDING = "Dado pendente: a duração da tarefa ainda não é guardada."
const LOCATION_PENDING = "Dado pendente: o local da tarefa ainda não é guardado."

const pillOff =
  "border-border bg-card text-muted-foreground hover:bg-secondary"
/** Nova interface: "Para quem" no segmentado da peça (`d4-seg`). */
const ASSIGN_KINDS_D4 = [["user", "Usuário"], ["department", "Departamento"], ["all", "Todos"]] as const
const assignPillOn = "border-primary bg-primary text-primary-foreground"

const KIND_PILL_ON: Record<ActivityKind, string> = {
  tarefa: "border-chip-blue bg-chip-blue text-primary-foreground",
  reuniao: "border-chip-violet bg-chip-violet text-primary-foreground",
  ligacao: "border-chip-green bg-chip-green text-primary-foreground",
  evento: "border-chip-orange bg-chip-orange text-primary-foreground",
  email: "border-chip-red bg-chip-red text-primary-foreground",
}

/** Rótulo + campo: na nova interface, o campo comum (`D4Field`); na clássica, o rótulo de sempre. */
function TaskField({
  d4,
  id,
  label,
  optional,
  className,
  children,
}: {
  d4: boolean
  id: string
  label: string
  /** Sem valor: o rótulo nunca mostra "(opcional)". */
  optional?: boolean
  className?: string
  children: ReactNode
}) {
  if (d4) {
    return (
      <div className={className}>
        <D4Field id={id} label={label} optional={optional}>
          {children}
        </D4Field>
      </div>
    )
  }
  return (
    <div className={className}>
      <label htmlFor={id} className={formLabelClass}>
        {label}
        {optional === undefined ? null : " "}
        {optional ? <span className="normal-case tracking-normal">(opcional)</span> : null}
      </label>
      {children}
    </div>
  )
}

export function ActivityComposer({
  open,
  onOpenChange,
  defaultDate,
  onCreate,
  presetContactId = null,
  presetContactName = null,
  presetDealId = null,
  presetDealTitle = null,
  availableDeals,
  lockContact = false,
  presetCompanyId = null,
  presetCompanyName = null,
  lockCompany = false,
  presetKind = "tarefa",
}: ActivityComposerProps) {
  const d4 = useUiD4Active()
  // Mesmas medidas dos outros campos da janela: 40px no computador, 44px e fonte 16px no celular.
  const TextInput = d4 ? D4Input : InputGlass
  const controlClass = d4 ? "" : formControlClass
  const findClass = d4 ? "d4-tk-find" : cn(formControlClass, "pl-9")
  const pickedClass = d4
    ? "d4-fld-ctl d4-tk-picked"
    : cn(formControlClass, "flex items-center gap-2 px-3.5")
  const [titleError, setTitleError] = useState(false)
  const [kind, setKind] = useState<ActivityKind>("tarefa")
  const [title, setTitle] = useState("")
  const [date, setDate] = useState(dateKey(defaultDate))
  const [time, setTime] = useState("09:00")
  const [duration, setDuration] = useState("30")
  const [contactId, setContactId] = useState<string | null>(null)
  const [contactName, setContactName] = useState<string | null>(null)
  const [dealId, setDealId] = useState<string | null>(null)
  const [dealTitle, setDealTitle] = useState<string | null>(null)
  const [companyId, setCompanyId] = useState<string | null>(null)
  const [companyName, setCompanyName] = useState<string | null>(null)
  const [companySearch, setCompanySearch] = useState("")
  const [debouncedCompanySearch, setDebouncedCompanySearch] = useState("")
  const [contactSearch, setContactSearch] = useState("")
  const [debouncedContactSearch, setDebouncedContactSearch] = useState("")
  const [location, setLocation] = useState("")
  const [notes, setNotes] = useState("")
  const [assignKind, setAssignKind] = useState<"user" | "department" | "all">("user")
  const [assigneeUserId, setAssigneeUserId] = useState("")
  const [departmentId, setDepartmentId] = useState("")

  const usersQuery = useTeamUsers(open)
  const departmentsQuery = useDepartments()
  const users = usersQuery.data ?? []
  const departments = departmentsQuery.data ?? []

  const contactsQuery = useContacts({
    search: debouncedContactSearch || undefined,
    perPage: 12,
    enabled: open && !contactId && !lockContact && debouncedContactSearch.length >= 1,
  })
  const contactHits = contactsQuery.data?.items ?? []

  const companiesQuery = useCompanies({
    search: debouncedCompanySearch || undefined,
    perPage: 12,
    enabled: open && !companyId && !lockCompany && debouncedCompanySearch.length >= 1,
  })
  const companyHits = companiesQuery.data?.items ?? []

  const shouldFetchContactDeals =
    open && Boolean(contactId) && availableDeals === undefined
  const contactDetailQuery = useContact(shouldFetchContactDeals ? contactId : null)

  const dealOptions: ActivityDealOption[] = useMemo(() => {
    if (availableDeals) return availableDeals
    const deals = contactDetailQuery.data?.deals ?? []
    return deals.map((d) => ({
      id: d.id,
      title: d.title || d.stage?.name || "Negócio",
    }))
  }, [availableDeals, contactDetailQuery.data?.deals])

  // Inbox, Flow e Kanban passam `defaultDate={new Date()}`. A tela
  // re-renderiza com o SSE; uma data nova no array de deps zerava o
  // formulário inteiro (Departamento voltava para Usuário).
  const seedRef = useRef({
    defaultDate,
    presetContactId,
    presetContactName,
    presetDealId,
    presetDealTitle,
    presetCompanyId,
    presetCompanyName,
    presetKind,
  })
  seedRef.current = {
    defaultDate,
    presetContactId,
    presetContactName,
    presetDealId,
    presetDealTitle,
    presetCompanyId,
    presetCompanyName,
    presetKind,
  }

  useEffect(() => {
    if (!open) return
    const seed = seedRef.current
    const seedDate = seed.defaultDate
    setDate(dateKey(seedDate))
    setTitle("")
    setTitleError(false)
    setKind(seed.presetKind)
    const hh = String(seedDate.getHours()).padStart(2, "0")
    const mm = String(seedDate.getMinutes()).padStart(2, "0")
    setTime(
      seedDate.getHours() === 0 && seedDate.getMinutes() === 0
        ? "09:00"
        : `${hh}:${mm}`,
    )
    setDuration("30")
    setContactId(seed.presetContactId)
    setContactName(seed.presetContactName)
    setDealId(seed.presetDealId)
    setDealTitle(seed.presetDealTitle)
    setContactSearch("")
    setDebouncedContactSearch("")
    setCompanyId(seed.presetCompanyId)
    setCompanyName(seed.presetCompanyName)
    setCompanySearch("")
    setDebouncedCompanySearch("")
    setLocation("")
    setNotes("")
    setAssignKind("user")
    setAssigneeUserId("")
    setDepartmentId("")
  }, [open])

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedCompanySearch(companySearch.trim()),
      250,
    )
    return () => window.clearTimeout(timer)
  }, [companySearch])

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedContactSearch(contactSearch.trim()),
      250,
    )
    return () => window.clearTimeout(timer)
  }, [contactSearch])

  useEffect(() => {
    if (!open || !dealId) return
    if (dealOptions.length === 0) return
    const stillThere = dealOptions.some((d) => d.id === dealId)
    if (!stillThere) {
      setDealId(null)
      setDealTitle(null)
    }
  }, [open, dealId, dealOptions])

  const usesDuration = kind === "reuniao" || kind === "evento" || kind === "ligacao"
  const usesLocation = kind === "reuniao" || kind === "evento"
  const showDealPicker = Boolean(contactId) && dealOptions.length > 0
  const canSubmit = Boolean(title.trim()) && !(assignKind === "department" && !departmentId)

  const clearContact = () => {
    if (lockContact) return
    setContactId(null)
    setContactName(null)
    setDealId(null)
    setDealTitle(null)
    setContactSearch("")
    setDebouncedContactSearch("")
  }

  const selectDeal = (id: string) => {
    if (!id) {
      setDealId(null)
      setDealTitle(null)
      return
    }
    const hit = dealOptions.find((d) => d.id === id)
    setDealId(id)
    setDealTitle(hit?.title ?? null)
  }

  const submit = () => {
    if (d4 && !title.trim()) {
      // D4: o botão fica ativo e o erro aparece abaixo do campo (protótipo).
      setTitleError(true)
      document.getElementById("ac-title")?.focus()
      return
    }
    if (!canSubmit) return
    const isDept = assignKind === "department"
    const isAll = assignKind === "all"
    onCreate({
      id: `a-${Date.now()}`,
      kind,
      title: title.trim(),
      start: `${date}T${time}`,
      durationMin: usesDuration ? Number(duration) || undefined : undefined,
      status: "pendente",
      withWhom: contactName ?? undefined,
      contactId: contactId,
      contactName: contactName,
      dealId: dealId,
      dealTitle: dealTitle,
      companyId: companyId,
      companyName: companyName,
      location: usesLocation ? location.trim() || undefined : undefined,
      notes: notes.trim() || undefined,
      assigneeType: assignKind,
      assigneeUserId: isDept || isAll ? null : assigneeUserId || null,
      departmentId: isDept ? departmentId : null,
    })
    onOpenChange(false)
  }

  const pickContact = (c: (typeof contactHits)[number]) => {
    setContactId(c.id)
    setContactName(c.name)
    if (!companyId && !lockCompany && c.company) {
      setCompanyId(c.company.id)
      setCompanyName(c.company.name)
    }
    setDealId(null)
    setDealTitle(null)
    setContactSearch("")
  }

  // Contato: na clássica divide a linha com Local; na nova interface vem antes de Negócio.
  const contactField = (
    <TaskField d4={d4} id="ac-who" label="Contato" optional={!lockContact} className="relative">
      {contactId ? (
        <div className={pickedClass}>
          <span className="min-w-0 flex-1 truncate text-sm text-foreground">
            {contactName || "Contato selecionado"}
          </span>
          {!lockContact && (
            <button
              type="button"
              onClick={clearContact}
              aria-label="Limpar contato"
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <IconX size={14} />
            </button>
          )}
        </div>
      ) : (
        <div className="relative">
          <IconSearch
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <TextInput
            id="ac-who"
            className={findClass}
            placeholder="Buscar contato cadastrado…"
            value={contactSearch}
            onChange={(e) => setContactSearch(e.target.value)}
            autoComplete="off"
          />
          {d4 && contactSearch.trim().length >= 1 && (
            <TypedSuggestionsD4
              label="Contatos"
              loading={contactsQuery.isLoading}
              emptyText="Nenhum contato encontrado. Deixe vazio para lembrete pessoal."
              options={contactHits.map((c) => ({
                value: c.id,
                label: c.name,
                description: [c.email, c.phone].filter(Boolean).join(" · ") || undefined,
              }))}
              onPick={(id) => {
                const c = contactHits.find((x) => x.id === id)
                if (c) pickContact(c)
              }}
            />
          )}
          {!d4 && contactSearch.trim().length >= 1 && (
            <div className="absolute z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
              {contactsQuery.isLoading ? (
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  Buscando…
                </p>
              ) : contactHits.length === 0 ? (
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  Nenhum contato encontrado. Deixe vazio para lembrete pessoal.
                </p>
              ) : (
                contactHits.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => pickContact(c)}
                    className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-secondary"
                  >
                    <span className="truncate text-sm font-semibold text-foreground">
                      {c.name}
                    </span>
                    {(c.email || c.phone) && (
                      <span className="truncate text-[11px] text-muted-foreground">
                        {[c.email, c.phone].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </TaskField>
  )

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      dirty={title.trim().length > 0 || notes.trim().length > 0 || location.trim().length > 0}
      title="Nova tarefa"
      description={
        d4 ? "Entra na sua agenda." : "Agende uma tarefa, reunião, ligação ou evento."
      }
      icon={
        d4 ? undefined : (
          <FormDialogIcon>
            <CheckSquare className="size-4" />
          </FormDialogIcon>
        )
      }
      size="md"
      footer={
        <>
          <ButtonGlass
            type="button"
            variant="glass"
            className={formDialogCancelClass}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            type="button"
            variant="primary"
            className={formDialogPrimaryClass}
            disabled={d4 ? false : !canSubmit}
            onClick={submit}
          >
            {d4 ? "Criar tarefa" : "Salvar"}
          </ButtonGlass>
        </>
      }
    >
      {d4 ? (
        <>
          <div>
          <D4Field
            label="O que precisa ser feito?"
            id="ac-title"
            error={titleError ? "Descreva a tarefa para salvar." : undefined}
          >
            <D4Input
              data-autofocus
              aria-required
              placeholder="Ex.: Enviar contrato"
              autoComplete="off"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                if (e.target.value.trim()) setTitleError(false)
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit()
              }}
            />
          </D4Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
            <D4Field label="Tipo" id="ac-kind">
              <D4Select
                id="ac-kind"
                value={kind}
                onValueChange={(v) => setKind(v as ActivityKind)}
                options={ACTIVITY_KIND_ORDER.map((k) => ({
                  value: k,
                  label: ACTIVITY_KINDS[k].label,
                }))}
              />
            </D4Field>
            </div>
            <div>
            <D4Field label="Horário" id="ac-time">
              <D4Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </D4Field>
            </div>
          </div>
        </>
      ) : (
        <>
      <div>
        <label htmlFor="ac-title" className={formLabelClass}>
          Título *
        </label>
        <InputGlass
          id="ac-title"
          autoFocus
          placeholder="Adicionar título"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit()
          }}
          className={cn(formControlClass, "h-12 text-lg font-semibold")}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={formLabelClass}>Tipo</span>
        <div className="flex flex-wrap gap-1.5">
          {ACTIVITY_KIND_ORDER.map((k) => {
            const meta = ACTIVITY_KINDS[k]
            const Icon = meta.icon
            const active = k === kind
            return (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors",
                  active ? KIND_PILL_ON[k] : pillOff,
                )}
              >
                <Icon size={15} stroke={2} />
                {meta.label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <span className={formLabelClass}>Quando</span>
        <div className="flex flex-wrap items-center gap-2">
          <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <DatePicker
            value={date}
            onChange={setDate}
            shape="soft"
            placeholder="Escolher data"
            className="min-w-[10.5rem] flex-1"
            triggerClassName={cn(formControlClass, "h-11 justify-between")}
          />
          <InputGlass
            id="ac-time"
            type="time"
            aria-label="Hora"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={cn(formControlClass, "w-[7.5rem] shrink-0")}
          />
          {usesDuration && (
            <InputGlass
              id="ac-dur"
              type="number"
              min={5}
              step={5}
              aria-label="Duração em minutos"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className={cn(formControlClass, "w-[6.5rem] shrink-0")}
              placeholder="Min"
            />
          )}
        </div>
      </div>

        </>
      )}

      {d4 ? contactField : (
      <div className={cn("grid gap-3", usesLocation ? "grid-cols-2" : "grid-cols-1")}>
        {contactField}
        {usesLocation && (
          <TaskField d4={d4} id="ac-loc" label="Local">
            <TextInput
              id="ac-loc"
              placeholder="Endereço ou link"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={controlClass}
            />
          </TaskField>
        )}
      </div>
      )}

      {d4 && !showDealPicker && (
        <div><D4Field
          label="Negócio relacionado"
          id="ac-deal"
          hint={
            contactId
              ? "Este contato não tem negócios."
              : "Escolha um contato para ver os negócios dele."
          }
        >
          <D4Select
            id="ac-deal"
            disabled
            value=""
            placeholder="Nenhum"
            options={[{ value: "", label: "Nenhum" }]}
          />
        </D4Field></div>
      )}
      {showDealPicker && d4 && (
        <div>        <D4Field label="Negócio relacionado" id="ac-deal">
          <D4Select
            id="ac-deal"
            value={dealId ?? ""}
            onValueChange={selectDeal}
            options={[
              { value: "", label: "Nenhum" },
              ...dealOptions.map((d) => ({ value: d.id, label: d.title })),
            ]}
          />
        </D4Field></div>
      )}
      {showDealPicker && !d4 && (
        <div>
          <label htmlFor="ac-deal" className={formLabelClass}>
            Negócio <span className="normal-case tracking-normal">(opcional)</span>
          </label>
          <select
            id="ac-deal"
            className={cn(formControlClass, "text-sm text-foreground")}
            value={dealId ?? ""}
            onChange={(e) => selectDeal(e.target.value)}
          >
            <option value="">Nenhum — só o contato</option>
            {dealOptions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {d4 && (
        <div className={cn("grid gap-3", usesDuration ? "grid-cols-2" : "grid-cols-1")}>
          <div className="d4-fld">
            <span className="d4-fld-label">Data</span>
            <DatePicker
              value={date}
              onChange={setDate}
              shape="soft"
              placeholder="Escolher data"
              triggerClassName="d4-fld-ctl"
            />
          </div>
          {/* O servidor não guarda duração nem local: desligados, para ninguém digitar algo que se perde. */}
          {usesDuration && (
            <div title={DURATION_PENDING}>
              <D4Field
                label={<>Duração (min) <D4PendingBadge title={DURATION_PENDING} /></>}
                id="ac-dur"
                disabled
              >
                <D4Input type="number" value="" placeholder="—" readOnly />
              </D4Field>
            </div>
          )}
          {usesLocation && (
            <div className="col-span-2" title={LOCATION_PENDING}>
              <D4Field
                label={<>Local <D4PendingBadge title={LOCATION_PENDING} /></>}
                id="ac-loc"
                disabled
              >
                <D4Input value="" placeholder="Endereço ou link" readOnly />
              </D4Field>
            </div>
          )}
        </div>
      )}

      <TaskField d4={d4} id="ac-company" label="Empresa" optional={!lockCompany} className="relative">
        {companyId ? (
          <div className={pickedClass}>
            <IconBuildingSkyscraper size={15} className="shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">
              {companyName || "Empresa selecionada"}
            </span>
            {!lockCompany && (
              <button
                type="button"
                onClick={() => {
                  setCompanyId(null)
                  setCompanyName(null)
                  setCompanySearch("")
                  setDebouncedCompanySearch("")
                }}
                aria-label="Limpar empresa"
                className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <IconX size={14} />
              </button>
            )}
          </div>
        ) : (
          <div className="relative">
            <IconSearch
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <TextInput
              id="ac-company"
              className={findClass}
              placeholder="Buscar empresa…"
              value={companySearch}
              onChange={(e) => setCompanySearch(e.target.value)}
              autoComplete="off"
            />
            {d4 && companySearch.trim().length >= 1 && (
              <TypedSuggestionsD4
                label="Empresas"
                loading={companiesQuery.isLoading}
                emptyText="Nenhuma empresa encontrada."
                options={companyHits.map((co) => ({
                  value: co.id,
                  label: co.name,
                  description:
                    [[co.city, co.state].filter(Boolean).join("/"), co.domain].filter(Boolean).join(" · ") || undefined,
                }))}
                onPick={(id) => {
                  const co = companyHits.find((x) => x.id === id)
                  if (!co) return
                  setCompanyId(co.id)
                  setCompanyName(co.name)
                  setCompanySearch("")
                }}
              />
            )}
            {!d4 && companySearch.trim().length >= 1 && (
              <div className="absolute z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-xl border border-border bg-card shadow-lg">
                {companiesQuery.isLoading ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">Buscando…</p>
                ) : companyHits.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">
                    Nenhuma empresa encontrada.
                  </p>
                ) : (
                  companyHits.map((co) => (
                    <button
                      key={co.id}
                      type="button"
                      onClick={() => {
                        setCompanyId(co.id)
                        setCompanyName(co.name)
                        setCompanySearch("")
                      }}
                      className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-secondary"
                    >
                      <span className="truncate text-sm font-semibold text-foreground">
                        {co.name}
                      </span>
                      {(co.city || co.state || co.domain) && (
                        <span className="truncate text-[11px] text-muted-foreground">
                          {[[co.city, co.state].filter(Boolean).join("/"), co.domain]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </TaskField>

      <div className="flex flex-col gap-1.5">
        <span className={formLabelClass}>Responsável</span>
        {d4 ? (
          <div className="d4-seg d4-seg-form" role="group" aria-label="Responsável">
            {ASSIGN_KINDS_D4.map(([kind, text]) => (
              <button key={kind} type="button" className="d4-seg-item" aria-pressed={assignKind === kind} onClick={() => setAssignKind(kind)}>
                {text}
              </button>
            ))}
          </div>
        ) : (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setAssignKind("user")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors",
              assignKind === "user" ? assignPillOn : pillOff,
            )}
          >
            Usuário
          </button>
          <button
            type="button"
            onClick={() => setAssignKind("department")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors",
              assignKind === "department" ? assignPillOn : pillOff,
            )}
          >
            Departamento
          </button>
          <button
            type="button"
            onClick={() => setAssignKind("all")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors",
              assignKind === "all" ? assignPillOn : pillOff,
            )}
          >
            Todos
          </button>
        </div>
        )}
        {assignKind === "all" ? null : d4 ? (
          <D4Select
            aria-label={assignKind === "user" ? "Responsável" : "Departamento"}
            value={assignKind === "user" ? assigneeUserId : departmentId}
            onValueChange={assignKind === "user" ? setAssigneeUserId : setDepartmentId}
            options={
              assignKind === "user"
                ? [
                    { value: "", label: "Eu (padrão)" },
                    ...users.map((u) => ({ value: u.id, label: u.name })),
                  ]
                : [
                    { value: "", label: "Selecione um departamento…" },
                    ...departments.map((x) => ({ value: x.id, label: x.name })),
                  ]
            }
          />
        ) : assignKind === "user" ? (
          <select
            className={cn(formControlClass, "text-sm text-foreground")}
            value={assigneeUserId}
            onChange={(e) => setAssigneeUserId(e.target.value)}
          >
            <option value="">Eu (padrão)</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        ) : (
          <select
            className={cn(formControlClass, "text-sm text-foreground")}
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="">Selecione um departamento…</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
        {assignKind === "department" && (
          <p className="text-[11px] text-muted-foreground">
            Todos os membros do departamento verão e poderão concluir esta tarefa.
          </p>
        )}
        {assignKind === "all" && (
          <p className="text-[11px] text-muted-foreground">
            Todos da organização verão e poderão concluir esta tarefa.
          </p>
        )}
      </div>

      <TaskField d4={d4} id="ac-notes" label="Notas">
        {d4 ? (
          <D4Textarea
            placeholder="Detalhes adicionais (opcional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        ) : (
          <Textarea
            id="ac-notes"
            rows={3}
            placeholder="Detalhes adicionais (opcional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={cn(formControlClass, "h-auto min-h-[5.5rem] resize-none py-2.5")}
          />
        )}
      </TaskField>
    </FormDialog>
  )
}
