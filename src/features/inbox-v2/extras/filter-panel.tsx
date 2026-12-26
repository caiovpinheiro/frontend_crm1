"use client";

/*
 * InboxFilterButton — abre modal canônica de filtros (mesmo shell do funil).
 *
 * Layout wide 3 colunas:
 *   Col 1 — Ordenar
 *   Col 2 — Conversa | Negócio (abas)
 *   Col 3 — Tags
 *
 * Backend: ownerId, withoutOwner, channel, channelIds, stageId, tagIds,
 * sources, windowState (Sessão da Meta Aberta/Fechada).
 * Client-side: sort + lastMessageDirection.
 */

import * as React from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import {
  IconCheck,
  IconFilter,
  IconUserOff,
  IconSearch,
} from "@tabler/icons-react";

import { toast } from "sonner";

import { cn } from "@/lib/utils";
import type { ActiveFilterChipModel } from "@/components/crm/active-filter-chip";
import { FilterSearchTrigger } from "@/components/crm/filter-search-trigger";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { TagChip } from "@/components/crm/tag-chip";
import { useOmnisearchMenu } from "@/components/crm/use-omnisearch-menu";
import { useInboxOmnisearch } from "../hooks/use-inbox-omnisearch";
import {
  flattenInboxSearchHits,
  InboxSearchResultsPanel,
} from "./inbox-search-results";
import { UserAvatar } from "@/components/crm/user-avatar";
import { InboxFilterModalShell } from "./filter-modal-shell";
import {
  FieldCard,
  MultiSelectDropdown,
} from "@/components/pipeline/kanban-filters/v2/core";
import { DropdownGlass } from "@/components/crm/dropdown-glass";
import { useTeamUsers } from "@/features/inbox-v2/hooks";
import {
  findCurrentInboxConversationForContact,
  listInboxFilterChannels,
  listTags,
  type ConversationListRow,
  type InboxFilterChannel,
  type InboxFilters,
} from "@/features/inbox-v2/api";
import { usePipelinesQuery } from "@/features/shared/queries/pipelines";
import { normalizeInboxFilters } from "@/features/inbox-v2/api/types";
import type { ContactListItemDto } from "@/features/directory-v2/api";
import type { DealListItemDto } from "@/features/pipeline-v2/api/list";
import { formatConnectionPhone } from "@/lib/connection-label";
import { SOURCE_NONE } from "@/components/pipeline/kanban-filters/types";
import { useContactSources } from "@/hooks/use-contact-sources";
import { useMyPermissions } from "@/hooks/use-my-permissions";
import { useIsDesktop } from "@/hooks/use-media-query";
import { useLiveFilter } from "@/hooks/use-live-filter";
import { D4MultiSelect, D4Select } from "@/components/crm/d4/d4-select";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4_NO_PERSON, D4PersonSelect, type D4Person } from "@/components/crm/d4/d4-person-select";
import { D4StageSelect, type D4PipelineChoice } from "@/components/crm/d4/d4-stage-select";
import {
  D4FilterCard,
  D4FilterPanel,
  D4FilterPill,
  D4FilterRow,
} from "@/components/crm/d4/d4-filter-panel";
import { formControlClass } from "@/components/ui/form-dialog";

interface InboxFilterButtonProps {
  value: InboxFilters;
  onChange: (next: InboxFilters) => void;
  variant?: "standalone" | "integrated";
  /** Controle externo do modal (ex.: barra com `FilterSearchTrigger`). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Só o portal do modal — o trigger fica no `FilterSearchTrigger`. */
  hideTrigger?: boolean;
  /** Nova interface: total de conversas da lista com os filtros atuais (rodapé). Ausente: não mostra. */
  matchTotal?: number;
}

interface InboxSearchFilterBarProps {
  search: string;
  onSearch: (value: string) => void;
  filters: InboxFilters;
  onChangeFilters: (next: InboxFilters) => void;
  placeholder?: string;
  className?: string;
  onPickConversation?: (row: ConversationListRow) => void;
  /** Calendário na mesma linha da pílula (mobile APK). */
  period?: React.ReactNode;
  /** Tour (?) ao lado do calendário. */
  trailing?: React.ReactNode;
  /**
   * Nova interface (D4, protótipo `ix-tools`): busca própria, "Filtrar" como
   * botão de ícone ao lado e os filtros ativos numa linha abaixo.
   */
  variant?: "d4";
  /** Ver `InboxFilterButtonProps.matchTotal`. */
  matchTotal?: number;
}

/** Tira só os filtros que viram chip (período e ordenação ficam). */
export function clearInboxChipFilters(f: InboxFilters): InboxFilters {
  return {
    ...f,
    ownerId: undefined,
    ownerIds: undefined,
    withoutOwner: undefined,
    channel: undefined,
    channelIds: undefined,
    stageId: undefined,
    stageIds: undefined,
    tagIds: undefined,
    sources: undefined,
    sessionExpiresWithinHours: undefined,
    windowState: undefined,
    lastMessageDirection: undefined,
    painelException: undefined,
  };
}

const CHANNEL_TYPE_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  meta: "Messenger",
  facebook: "Messenger",
  telegram: "Telegram",
  email: "E-mail",
  webchat: "Webchat / Formulário",
};

function hasChannelFilter(f: InboxFilters): boolean {
  return Boolean(f.channel) || (f.channelIds?.length ?? 0) > 0;
}

function selectedChannelIds(f: InboxFilters): string[] {
  if (f.channelIds?.length) return f.channelIds;
  return f.channel ? [f.channel] : [];
}

function channelStatusBadge(ch: InboxFilterChannel): string | null {
  if (ch.deleted || ch.status === "DELETED") return "Excluído";
  if (ch.status === "CONNECTED") return null;
  return "Desativado";
}

function channelGrantIds(grants: unknown): string[] {
  if (!Array.isArray(grants) || grants.length === 0) return [];
  return grants
    .map((g) => {
      if (typeof g === "string") return g;
      if (g && typeof g === "object" && "id" in g) {
        return String((g as { id: unknown }).id ?? "");
      }
      return "";
    })
    .filter(Boolean);
}

const SORT_OPTIONS: ReadonlyArray<{
  id: string;
  label: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
}> = [
  { id: "recent", label: "Mais recentes", sortBy: "lastInboundAt", sortOrder: "desc" },
  { id: "oldest", label: "Mais antigas", sortBy: "lastInboundAt", sortOrder: "asc" },
  { id: "unread", label: "Não lidas primeiro", sortBy: "unreadCount", sortOrder: "desc" },
];

const DEFAULT_SORT_ID = "recent";

type MiddleTab = "conversa" | "negocio";

const MIDDLE_TABS: { id: MiddleTab; label: string; hint: string }[] = [
  { id: "conversa", label: "Conversa", hint: "Responsável, canal e status" },
  { id: "negocio", label: "Negócio", hint: "Etapa e origem" },
];

function sortIdFromFilters(f: InboxFilters): string {
  if (!f.sortBy) return DEFAULT_SORT_ID;
  const match = SORT_OPTIONS.find(
    (o) => o.sortBy === f.sortBy && o.sortOrder === (f.sortOrder ?? "desc"),
  );
  return match?.id ?? DEFAULT_SORT_ID;
}

function inboxFilterChips(
  filters: InboxFilters,
  onChange: (next: InboxFilters) => void,
): ActiveFilterChipModel[] {
  const chips: ActiveFilterChipModel[] = [];

  if (filters.withoutOwner) {
    chips.push({
      id: "owner",
      title: "Sem responsável",
      count: 1,
      onRemove: () =>
        onChange({ ...filters, withoutOwner: undefined, ownerIds: undefined, ownerId: undefined }),
    });
  } else {
    const ownerIds = filters.ownerIds ?? (filters.ownerId ? [filters.ownerId] : []);
    if (ownerIds.length > 0) {
      chips.push({
        id: "owner",
        title: "Responsável",
        count: ownerIds.length,
        onRemove: () =>
          onChange({ ...filters, ownerIds: undefined, ownerId: undefined }),
      });
    }
  }

  if (hasChannelFilter(filters)) {
    const n = selectedChannelIds(filters).length || 1;
    chips.push({
      id: "channel",
      title: "Canal",
      count: n,
      onRemove: () =>
        onChange({ ...filters, channel: undefined, channelIds: undefined }),
    });
  }

  const stageIds = filters.stageIds ?? (filters.stageId ? [filters.stageId] : []);
  if (stageIds.length > 0) {
    chips.push({
      id: "stages",
      title: "Etapas",
      count: stageIds.length,
      onRemove: () =>
        onChange({ ...filters, stageIds: undefined, stageId: undefined }),
    });
  }

  if ((filters.tagIds?.length ?? 0) > 0) {
    chips.push({
      id: "tags",
      title: "Tags",
      count: filters.tagIds!.length,
      onRemove: () => onChange({ ...filters, tagIds: undefined }),
    });
  }

  if ((filters.sources?.length ?? 0) > 0) {
    chips.push({
      id: "source",
      title: "Origem",
      count: filters.sources!.length,
      onRemove: () => onChange({ ...filters, sources: undefined }),
    });
  }

  if (filters.sessionExpiresWithinHours != null) {
    chips.push({
      id: "session-hours",
      title: "Sessão expira",
      count: 1,
      onRemove: () =>
        onChange({ ...filters, sessionExpiresWithinHours: undefined }),
    });
  }
  if (filters.windowState) {
    chips.push({
      id: "window",
      title: "Sessão da Meta",
      count: 1,
      onRemove: () => onChange({ ...filters, windowState: undefined }),
    });
  }
  if (filters.lastMessageDirection) {
    chips.push({
      id: "direction",
      title: "Última msg",
      count: 1,
      onRemove: () =>
        onChange({ ...filters, lastMessageDirection: undefined }),
    });
  }

  if (filters.painelException) {
    const titles = {
      no_reply: "Sem resposta",
      open_24h: "Abertas > 24h",
      unassigned: "Sem atendente",
      send_failure: "Falha de envio",
    } as const;
    chips.push({
      id: "exception",
      title: titles[filters.painelException],
      count: 1,
      onRemove: () => onChange({ ...filters, painelException: undefined }),
    });
  }

  return chips;
}

/** Há filtro que corta a lista (chips; ordenação não conta). */
export function hasInboxChipFilters(f: InboxFilters): boolean {
  return countActive(f) - (sortIdFromFilters(f) !== DEFAULT_SORT_ID ? 1 : 0) > 0;
}

function countActive(f: InboxFilters): number {
  let n = 0;
  if ((f.ownerIds?.length ?? 0) > 0 || f.ownerId || f.withoutOwner) n += 1;
  if (hasChannelFilter(f)) n += 1;
  if ((f.stageIds?.length ?? 0) > 0 || f.stageId) n += 1;
  if (f.tagIds && f.tagIds.length > 0) n += 1;
  if (f.sources && f.sources.length > 0) n += 1;
  if (f.sessionExpiresWithinHours != null) n += 1;
  if (f.windowState) n += 1;
  if (f.lastMessageDirection) n += 1;
  if (f.painelException) n += 1;
  if (sortIdFromFilters(f) !== DEFAULT_SORT_ID) n += 1;
  return n;
}

function middleTabCount(id: MiddleTab, f: InboxFilters): number {
  if (id === "conversa") {
    return (
      ((f.ownerIds?.length ?? 0) > 0 || f.ownerId || f.withoutOwner ? 1 : 0) +
      (hasChannelFilter(f) ? 1 : 0) +
      (f.windowState ? 1 : 0) +
      (f.sessionExpiresWithinHours != null ? 1 : 0)
    );
  }
  return (
    ((f.stageIds?.length ?? 0) > 0 || f.stageId ? 1 : 0) +
    (f.sources && f.sources.length > 0 ? 1 : 0)
  );
}

function ConversationSegmentation({
  draft,
  setDraft,
}: {
  draft: InboxFilters;
  setDraft: (
    next: React.SetStateAction<InboxFilters>,
    options?: { typing?: boolean },
  ) => void;
}) {
  const activeCount =
    (draft.windowState ? 1 : 0) +
    (draft.lastMessageDirection ? 1 : 0) +
    (draft.sessionExpiresWithinHours != null ? 1 : 0);
  const statusOptions = [
    { value: "open" as const, label: "Aberta" },
    { value: "closed" as const, label: "Fechada" },
  ];
  const directionOptions = [
    { value: "out" as const, label: "Agente" },
    { value: "in" as const, label: "Cliente" },
  ];

  return (
    <div className="mb-4 border-b border-[var(--glass-border-subtle)] pb-4">
      <div className="mb-2.5 flex items-center justify-between px-2">
        <span className="font-display text-[10px] font-bold uppercase tracking-[0.09em] text-[var(--text-muted)]">
          Segmentar conversas
        </span>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() =>
              setDraft((d) => ({
                ...d,
                windowState: undefined,
                lastMessageDirection: undefined,
                sessionExpiresWithinHours: undefined,
              }))
            }
            className="font-display text-[10px] font-semibold text-[var(--brand-primary)]"
          >
            Limpar
          </button>
        )}
      </div>

      <div className="space-y-3 rounded-[var(--radius-lg)] border border-slate-200/90 bg-slate-50/80 p-2.5 v2-dark:border-white/10 v2-dark:bg-white/5">
        <div>
          <span className="mb-1.5 block font-body text-[10.5px] text-[var(--text-muted)]">
            Sessão da Meta
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {statusOptions.map((option) => {
              const active = draft.windowState === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      windowState: active ? undefined : option.value,
                    }))
                  }
                  className={cn(
                    "rounded-[var(--radius-md)] px-2 py-1.5 font-display text-[11px] font-semibold transition-colors",
                    active
                      ? "bg-[var(--brand-primary)] text-white"
                      : "bg-[var(--glass-bg-modal)] text-[var(--text-secondary)] hover:text-[var(--brand-primary)]",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="mb-1.5 block font-body text-[10.5px] text-[var(--text-muted)]">
            Sessão do WhatsApp expira em até
          </span>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 4, 6, 12].map((hours) => {
              const active = draft.sessionExpiresWithinHours === hours;
              return (
                <button
                  key={hours}
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      sessionExpiresWithinHours: active ? undefined : hours,
                    }))
                  }
                  className={cn(
                    "rounded-[var(--radius-md)] px-1 py-1.5 font-display text-[11px] font-semibold transition-colors",
                    active
                      ? "bg-[var(--brand-primary)] text-white"
                      : "bg-[var(--glass-bg-modal)] text-[var(--text-secondary)] hover:text-[var(--brand-primary)]",
                  )}
                >
                  {hours}h
                </button>
              );
            })}
          </div>
          <input
            type="number"
            min={0.1}
            max={23.9}
            step={0.5}
            value={draft.sessionExpiresWithinHours ?? ""}
            onChange={(event) => {
              const hours = Number(event.target.value);
              setDraft((d) => ({
                ...d,
                sessionExpiresWithinHours:
                  Number.isFinite(hours) && hours > 0 && hours < 24
                    ? hours
                    : undefined,
              }), { typing: true });
            }}
            placeholder="Outro valor (0–24h)"
            className="mt-1.5 h-8 w-full rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] px-2.5 font-body text-[11px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]/40"
          />
          <p className="mt-1 font-body text-[10px] text-[var(--text-muted)]">
            Apenas sessões Meta ainda abertas.
          </p>
        </div>

        <div>
          <span className="mb-1.5 block font-body text-[10.5px] text-[var(--text-muted)]">
            Direção da última mensagem
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {directionOptions.map((option) => {
              const active = draft.lastMessageDirection === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      lastMessageDirection: active ? undefined : option.value,
                    }))
                  }
                  className={cn(
                    "rounded-[var(--radius-md)] px-2 py-1.5 font-display text-[11px] font-semibold transition-colors",
                    active
                      ? "bg-[var(--brand-primary)] text-white"
                      : "bg-[var(--glass-bg-modal)] text-[var(--text-secondary)] hover:text-[var(--brand-primary)]",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function InboxSearchFilterBar({
  search,
  onSearch,
  filters,
  onChangeFilters,
  placeholder = "Pesquisar e filtrar...",
  className,
  onPickConversation,
  period,
  trailing,
  variant,
  matchTotal,
}: InboxSearchFilterBarProps) {
  const d4 = variant === "d4";
  const [open, setOpen] = React.useState(false);
  const activeCount = countActive(filters);
  const chips = React.useMemo(
    () => inboxFilterChips(filters, onChangeFilters),
    [filters, onChangeFilters],
  );
  const hits = useInboxOmnisearch(search, search.trim().length >= 3);
  const flatHits = flattenInboxSearchHits(hits.contacts, hits.deals);
  const menu = useOmnisearchMenu(search, flatHits.length);

  async function pickContact(contact: ContactListItemDto) {
    try {
      const row = await findCurrentInboxConversationForContact(contact.id);
      if (!row) {
        toast.error("Nenhuma conversa encontrada para este contato.");
        return;
      }
      onPickConversation?.(row);
      onSearch("");
      menu.close();
    } catch {
      toast.error("Não foi possível abrir a conversa.");
    }
  }

  async function pickDeal(deal: DealListItemDto) {
    const contactId = deal.contactId || deal.contact?.id;
    if (!contactId) {
      toast.error("Negócio sem contato para abrir a conversa.");
      return;
    }
    try {
      const row = await findCurrentInboxConversationForContact(contactId);
      if (!row) {
        toast.error("Nenhuma conversa encontrada para este negócio.");
        return;
      }
      onPickConversation?.(row);
      onSearch("");
      menu.close();
    } catch {
      toast.error("Não foi possível abrir a conversa.");
    }
  }

  function pickActiveHit() {
    const hit = flatHits[menu.activeIndex] ?? flatHits[0];
    if (!hit) return;
    if (hit.kind === "contact") void pickContact(hit.contact);
    else void pickDeal(hit.deal);
  }

  const rowEnd = Boolean(period || trailing)

  return (
    <div data-tour="inbox-search" className={cn("flex w-full min-w-0 flex-col gap-2", className)}>
      <div className="flex w-full min-w-0 items-center gap-2">
        <div
          ref={menu.wrapRef}
          className={cn("relative min-w-0 flex-1", rowEnd ? undefined : "w-full")}
        >
          <FilterSearchTrigger
            search={search}
            onSearch={onSearch}
            onFocus={() => menu.setFocused(true)}
            onKeyDown={(e) => menu.onInputKeyDown(e, pickActiveHit)}
            onOpenFilters={() => {
              setOpen(true);
              menu.close();
            }}
            filtersOpen={open}
            activeCount={activeCount}
            placeholder={placeholder}
            ariaLabel="Buscar contatos e negócios"
            tooltipLabel="Filtrar conversas"
            chips={chips}
            variant={d4 ? "d4" : undefined}
            filterLabel={d4 ? false : undefined}
            onClearChips={
              d4 ? () => onChangeFilters(clearInboxChipFilters(filters)) : undefined
            }
          />
        </div>
        {rowEnd ? (
          <div className="flex shrink-0 items-center gap-2">
            {period}
            {trailing}
          </div>
        ) : null}
      </div>
      {menu.showHits && menu.coords && typeof document !== "undefined" && (
        <InboxSearchResultsPanel
          coords={menu.coords}
          loading={hits.isLoading || hits.waitingDebounce}
          query={hits.query || search.trim()}
          contacts={hits.contacts}
          deals={hits.deals}
          activeIndex={menu.activeIndex}
          onActiveIndexChange={menu.setActiveIndex}
          onPickContact={pickContact}
          onPickDeal={(deal) => void pickDeal(deal)}
          onSeeAll={menu.close}
        />
      )}
      <InboxFilterButton
        value={filters}
        onChange={onChangeFilters}
        open={open}
        onOpenChange={setOpen}
        hideTrigger
        matchTotal={matchTotal}
      />
    </div>
  );
}

export function InboxFilterButton({
  value,
  onChange,
  variant = "standalone",
  open: openProp,
  onOpenChange,
  hideTrigger = false,
  matchTotal,
}: InboxFilterButtonProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : uncontrolledOpen;
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!controlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );
  const [draft, setDraft] = React.useState<InboxFilters>(() =>
    normalizeInboxFilters(value),
  );
  const [middleTab, setMiddleTab] = React.useState<MiddleTab>("conversa");
  const [tagQuery, setTagQuery] = React.useState("");
  const isDesktop = useIsDesktop();
  // Na D4 cada clique já aplica; na clássica `change` é o `setDraft` e o botão aplica.
  const { live, change, cancel } = useLiveFilter({
    draft,
    setDraft,
    onApply: (next) => onChange(normalizeInboxFilters(next)),
  });

  const wasOpen = React.useRef(false);
  React.useEffect(() => {
    const opening = open && !wasOpen.current;
    wasOpen.current = open;
    if (!open) return;
    setDraft(normalizeInboxFilters(value));
    // Na D4 o filtro muda com o painel aberto: a busca de tags só volta ao abrir, não a cada aplicação.
    if (!live) setMiddleTab("conversa");
    if (!live || opening) setTagQuery("");
  }, [open, value, live]);

  const { data: users = [] } = useTeamUsers(open);
  const { data: tags = [] } = useQuery({
    queryKey: ["tags", "filter-panel"],
    queryFn: listTags,
    enabled: open,
    staleTime: 60_000,
  });
  const { data: channels = [] } = useQuery({
    queryKey: ["channels", "inbox-filter"],
    queryFn: listInboxFilterChannels,
    enabled: open,
    staleTime: 60_000,
  });
  const { data: pipelines = [] } = usePipelinesQuery(open);
  const stages = React.useMemo(() => {
    const seen = new Set<string>();
    const out: { id: string; name: string; color?: string | null }[] = [];
    for (const pipeline of pipelines) {
      for (const stage of pipeline.stages ?? []) {
        if (seen.has(stage.id)) continue;
        seen.add(stage.id);
        out.push(stage);
      }
    }
    return out;
  }, [pipelines]);
  const { data: contactSources = [] } = useContactSources(open);
  const { data: myPerms } = useMyPermissions();

  const channelOptions = React.useMemo(() => {
    const grantIds = channelGrantIds(myPerms?.channelGrants);
    if (grantIds.length === 0) return channels;
    const allowed = new Set(grantIds);
    const filtered = channels.filter((c) => {
      if (c.deleted) return true;
      if (allowed.has(c.id)) return true;
      const type = (c.type ?? "").toLowerCase();
      return grantIds.some(
        (g) => g === type || g === c.type || g.startsWith(`${type}:`),
      );
    });
    return filtered.length > 0 ? filtered : channels;
  }, [channels, myPerms?.channelGrants]);

  const selectedTagIds = draft.tagIds ?? [];
  const selectedSources = draft.sources ?? [];
  const selectedOwnerIds = draft.ownerIds ?? [];
  const selectedStageIds = draft.stageIds ?? [];
  const activeCount = countActive(value);
  const draftCount = countActive(draft);
  const ownerActive =
    selectedOwnerIds.length > 0 || Boolean(draft.withoutOwner);

  const filteredTags = React.useMemo(() => {
    const needle = tagQuery.trim().toLowerCase();
    if (!needle) return tags;
    return tags.filter((t) => t.name.toLowerCase().includes(needle));
  }, [tags, tagQuery]);

  function toggleTag(id: string) {
    change((d) => {
      const current = d.tagIds ?? [];
      const next = current.includes(id)
        ? current.filter((t) => t !== id)
        : [...current, id];
      return { ...d, tagIds: next.length > 0 ? next : undefined };
    });
  }

  function toggleSource(source: string) {
    change((d) => {
      const current = d.sources ?? [];
      const next = current.includes(source)
        ? current.filter((s) => s !== source)
        : [...current, source];
      return { ...d, sources: next.length > 0 ? next : undefined };
    });
  }

  function apply() {
    if (!live) onChange(normalizeInboxFilters(draft));
    setOpen(false);
  }

  function clear() {
    cancel();
    // Na D4 o vazio também vale na lista; na clássica só limpa o rascunho.
    if (live) change({});
    else setDraft({});
  }

  const sortColumn = (
    <div className="space-y-1">
      <span className="px-2 font-display text-[10px] font-bold uppercase tracking-[0.09em] text-[var(--text-muted)]">
        Ordenar
      </span>
      {SORT_OPTIONS.map((opt) => {
        const selected = sortIdFromFilters(draft) === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() =>
              change((d) => ({
                ...d,
                sortBy: opt.sortBy,
                sortOrder: opt.sortOrder,
              }))
            }
            className={cn(
              "flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-left font-display text-[11.5px] font-semibold transition-colors",
              selected
                ? "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]",
            )}
          >
            <span>{opt.label}</span>
            {selected && <IconCheck size={13} stroke={2.6} className="shrink-0" />}
          </button>
        );
      })}
      <div className="my-3 border-t border-[var(--glass-border-subtle)]" />
      <ConversationSegmentation draft={draft} setDraft={change} />
    </div>
  );

  const ownerSelect = (
        <MultiSelectDropdown
          placeholder="Selecionar responsáveis…"
          searchable={users.length > 6}
          searchPlaceholder="Buscar usuário…"
          selected={
            draft.withoutOwner
              ? ["__none__", ...selectedOwnerIds]
              : selectedOwnerIds
          }
          options={[
            {
              value: "__none__",
              searchText: "Sem responsável",
              label: (
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--glass-bg-strong)] text-[var(--text-muted)]">
                    <IconUserOff size={13} stroke={2.2} />
                  </span>
                  Sem responsável
                </span>
              ),
            },
            ...users.map((u) => {
              const name = u.name || u.email;
              return {
                value: u.id,
                searchText: name,
                label: (
                  <span className="inline-flex items-center gap-2">
                    <UserAvatar
                      name={name}
                      imageUrl={u.avatarUrl ?? null}
                      size={24}
                    />
                    {name}
                  </span>
                ),
              };
            }),
          ]}
          onToggle={(value) => {
            if (value === "__none__") {
              change((d) => ({
                ...d,
                withoutOwner: d.withoutOwner ? undefined : true,
                ownerId: undefined,
                ownerIds: undefined,
              }));
              return;
            }
            change((d) => {
              const current = d.ownerIds ?? [];
              const next = current.includes(value)
                ? current.filter((id) => id !== value)
                : [...current, value];
              return {
                ...d,
                withoutOwner: undefined,
                ownerId: undefined,
                ownerIds: next.length ? next : undefined,
              };
            });
          }}
        />
  );

  const channelSelect = (
        <DropdownGlass
          placeholder="Selecionar canal…"
          searchable={channelOptions.length > 6}
          searchPlaceholder="Buscar canal…"
          options={channelOptions.map((ch) => {
            const badge = channelStatusBadge(ch);
            const phone = formatConnectionPhone(ch.phoneNumber);
            return {
              value: ch.id,
              searchText: [ch.name, phone, ch.type, badge]
                .filter(Boolean)
                .join(" "),
              description: phone ?? undefined,
              label: (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span className="min-w-0 truncate">{ch.name}</span>
                  {badge && (
                    <span
                      className={
                        badge === "Excluído"
                          ? "shrink-0 rounded-full bg-[var(--color-danger)]/10 px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-wide text-[var(--color-danger)]"
                          : "shrink-0 rounded-full bg-[var(--glass-bg-strong)] px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-wide text-[var(--text-muted)]"
                      }
                    >
                      {badge}
                    </span>
                  )}
                </span>
              ),
            };
          })}
          value={selectedChannelIds(draft)[0]}
          onValueChange={(v) =>
            change((d) => {
              const current = selectedChannelIds(d)[0];
              if (current === v) {
                return { ...d, channel: undefined, channelIds: undefined };
              }
              return { ...d, channel: undefined, channelIds: [v] };
            })
          }
        />
  );

  const stageSelect = (
        <MultiSelectDropdown
          placeholder="Selecionar etapas…"
          emptyLabel="Nenhuma etapa."
          searchable={stages.length > 8}
          searchPlaceholder="Buscar etapa…"
          selected={selectedStageIds}
          options={stages.map((s) => ({
            value: s.id,
            searchText: s.name,
            label: (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: s.color || "#94a3b8" }}
                />
                {s.name}
              </span>
            ),
          }))}
          onToggle={(id) =>
            change((d) => {
              const current = d.stageIds ?? [];
              const next = current.includes(id)
                ? current.filter((x) => x !== id)
                : [...current, id];
              return {
                ...d,
                stageId: undefined,
                stageIds: next.length ? next : undefined,
              };
            })
          }
        />
  );

  const sourceSelect = (
        <MultiSelectDropdown
          placeholder="Selecionar origem…"
          emptyLabel="Nenhuma origem cadastrada."
          searchable={contactSources.length > 6}
          searchPlaceholder="Buscar origem…"
          selected={selectedSources}
          options={[
            {
              value: SOURCE_NONE,
              label: "Sem origem",
              searchText: "Sem origem",
            },
            ...contactSources.map((source) => ({
              value: source,
              label: source,
              searchText: source,
            })),
          ]}
          onToggle={toggleSource}
        />
  );

  const conversaContent = (
    <div className="space-y-3">
      <FieldCard
        label="Responsável"
        active={ownerActive}
        onClear={() =>
          change((d) => ({
            ...d,
            ownerId: undefined,
            ownerIds: undefined,
            withoutOwner: undefined,
          }))
        }
      >
        {ownerSelect}
      </FieldCard>

      <FieldCard
        label="Canal"
        active={hasChannelFilter(draft)}
        onClear={() =>
          change((d) => ({ ...d, channel: undefined, channelIds: undefined }))
        }
      >
        {channelSelect}
      </FieldCard>
    </div>
  );

  const negocioContent = (
    <div className="grid grid-cols-1 items-stretch gap-3 [&>*]:h-full">
      <FieldCard
        label="Negócio na etapa"
        active={selectedStageIds.length > 0}
        onClear={() =>
          change((d) => ({ ...d, stageId: undefined, stageIds: undefined }))
        }
      >
        {stageSelect}
      </FieldCard>

      <FieldCard
        label="Origem"
        active={selectedSources.length > 0}
        onClear={() => change((d) => ({ ...d, sources: undefined }))}
      >
        {sourceSelect}
      </FieldCard>
    </div>
  );

  const tagsColumn = (
    <div className={cn("flex min-h-0 flex-col", isDesktop && "h-full overflow-hidden")}>
      <div className="shrink-0 space-y-2 pb-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="font-display text-[10px] font-bold uppercase tracking-[0.09em] text-[var(--text-muted)]">
            Tags
          </span>
          <span className="font-display text-[10.5px] font-bold text-[var(--brand-primary)]">
            {selectedTagIds.length} selecionadas
          </span>
        </div>
        <input
          type="search"
          value={tagQuery}
          onChange={(e) => setTagQuery(e.target.value)}
          placeholder="Localizar tags…"
          className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 font-body text-[12px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]/40 focus:ring-2 focus:ring-[var(--brand-primary)]/20"
        />
        {selectedTagIds.length > 0 && (
          <button
            type="button"
            onClick={() => change((d) => ({ ...d, tagIds: undefined }))}
            className="font-display text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--brand-primary)]"
          >
            Limpar tags
          </button>
        )}
      </div>
      <div
        className={cn(
          "min-w-0 overflow-x-hidden",
          isDesktop
            ? "min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : undefined,
        )}
      >
        <div className="flex min-w-0 flex-wrap content-start gap-1.5 pt-1">
          {filteredTags.map((tag) => {
            const selected = selectedTagIds.includes(tag.id);
            return (
              <TagChip
                key={tag.id}
                name={tag.name}
                color={tag.color}
                selected={selected}
                onClick={() => toggleTag(tag.id)}
              />
            );
          })}
          {filteredTags.length === 0 && (
            <p className="w-full py-6 text-center font-body text-[12px] text-[var(--text-muted)]">
              {tagQuery.trim() ? "Nenhuma tag encontrada." : "Nenhuma tag cadastrada."}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  const middleContent = (
    <div className={cn("flex min-h-0 flex-col", isDesktop && "h-full overflow-hidden")}>
      <div
        className={cn(
          "shrink-0 border-b border-[var(--glass-border-subtle)] bg-[var(--glass-bg-modal)] px-4 pb-3 pt-4",
          isDesktop && "sticky top-0 z-[2]",
        )}
      >
        <div
          role="tablist"
          aria-label="Categorias de filtros"
          className="flex items-center gap-1 overflow-x-auto rounded-[var(--radius-lg)] bg-[var(--glass-bg-strong)] p-1 [scrollbar-width:none]"
        >
          {MIDDLE_TABS.map((tab) => {
            const active = middleTab === tab.id;
            const count = middleTabCount(tab.id, draft);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMiddleTab(tab.id)}
                className={cn(
                  "inline-flex min-w-max flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-2 font-display text-[11px] font-bold transition-colors",
                  active
                    ? "bg-[var(--glass-bg-modal)] text-[var(--text-primary)] shadow-[var(--glass-shadow-sm)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]",
                )}
              >
                {tab.label}
                {count > 0 && (
                  <span
                    className={cn(
                      "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold",
                      active
                        ? "bg-[var(--brand-primary)] text-white"
                        : "bg-[var(--glass-border)] text-[var(--text-secondary)]",
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div
        className={cn(
          "overflow-x-hidden p-5 [scrollbar-width:thin]",
          isDesktop ? "min-h-0 flex-1 overflow-y-auto" : "overflow-visible",
        )}
      >
        <div className="mb-4">
          <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
            {MIDDLE_TABS.find((t) => t.id === middleTab)?.label}
          </h3>
          <p className="mt-0.5 font-body text-[11.5px] text-[var(--text-muted)]">
            {MIDDLE_TABS.find((t) => t.id === middleTab)?.hint}
          </p>
        </div>
        {middleTab === "conversa" ? conversaContent : negocioContent}
      </div>
    </div>
  );

  // Nova interface: os mesmos valores e as mesmas mudanças, com os seletores D4.
  const d4People: D4Person[] = users.map((u) => ({
    id: u.id,
    name: u.name || u.email,
    imageUrl: u.avatarUrl ?? null,
    presence: u.systemOnline === undefined ? null : u.systemOnline ? "online" : "offline",
  }));
  const d4Pipelines: D4PipelineChoice[] = (() => {
    const seen = new Set<string>();
    return pipelines.map((pipeline) => ({
      id: pipeline.id,
      name: pipeline.name,
      stages: (pipeline.stages ?? []).filter((st) => {
        if (seen.has(st.id)) return false;
        seen.add(st.id);
        return true;
      }),
    }));
  })();
  const d4OwnerSelect = (
    <D4PersonSelect
      multiple
      aria-label="Responsável"
      people={d4People}
      noneLabel="Sem responsável"
      placeholder="Selecionar responsáveis…"
      value={draft.withoutOwner ? [D4_NO_PERSON, ...selectedOwnerIds] : selectedOwnerIds}
      onValueChange={(next) =>
        change((d) => {
          if (next.includes(D4_NO_PERSON) && !d.withoutOwner) {
            return { ...d, withoutOwner: true, ownerId: undefined, ownerIds: undefined };
          }
          const ids = next.filter((id) => id !== D4_NO_PERSON);
          return { ...d, withoutOwner: undefined, ownerId: undefined, ownerIds: ids.length ? ids : undefined };
        })
      }
    />
  );
  const d4ChannelSelect = (
    <D4Select
      aria-label="Canal"
      placeholder="Selecionar canal…"
      searchable={channelOptions.length > 6}
      searchPlaceholder="Buscar canal…"
      options={channelOptions.map((ch) => {
        const badge = channelStatusBadge(ch);
        const phone = formatConnectionPhone(ch.phoneNumber);
        return {
          value: ch.id,
          label: ch.name,
          searchText: [ch.name, phone, ch.type, badge].filter(Boolean).join(" "),
          description: phone ?? undefined,
          trailing: badge ?? undefined,
        };
      })}
      value={selectedChannelIds(draft)[0]}
      onValueChange={(v) =>
        change((d) => {
          const current = selectedChannelIds(d)[0];
          if (current === v) return { ...d, channel: undefined, channelIds: undefined };
          return { ...d, channel: undefined, channelIds: [v] };
        })
      }
    />
  );
  const d4StageSelect = (
    <D4StageSelect
      multiple
      aria-label="Negócio na etapa"
      pipelines={d4Pipelines}
      placeholder="Selecionar etapas…"
      value={selectedStageIds}
      onValueChange={(next) =>
        change((d) => ({ ...d, stageId: undefined, stageIds: next.length ? next : undefined }))
      }
    />
  );
  const d4SourceSelect = (
    <D4MultiSelect
      aria-label="Origem"
      placeholder="Selecionar origem…"
      searchable={contactSources.length > 6}
      searchPlaceholder="Buscar origem…"
      emptyText="Nenhuma origem cadastrada."
      options={[
        { value: SOURCE_NONE, label: "Sem origem", searchText: "Sem origem" },
        ...contactSources.map((source) => ({ value: source, label: source, searchText: source })),
      ]}
      value={selectedSources}
      onValueChange={(next) => change((d) => ({ ...d, sources: next.length ? next : undefined }))}
    />
  );

  // Nova interface, computador: miolo do protótipo #dlg-q1-filtros em 3 colunas (.b-f2-cols):
  // Ordenar e Segmentar | abas Conversa e Negócio | Tags. Mesmos critérios e mesmas mudanças.
  const exceptions = [
    { id: "no_reply", label: "Sem resposta" },
    { id: "open_24h", label: "Abertas > 24h" },
    { id: "unassigned", label: "Sem atendente" },
    { id: "send_failure", label: "Falha de envio" },
  ] as const;
  const segCount =
    (draft.windowState ? 1 : 0) +
    (draft.lastMessageDirection ? 1 : 0) +
    (draft.sessionExpiresWithinHours != null ? 1 : 0);
  const d4Opt = (on: boolean, onClick: () => void, inner: React.ReactNode, role: "checkbox" | "radio" = "checkbox", key?: string, autoFocusRow?: boolean) => (
    <button key={key} type="button" role={role} aria-checked={on} className="d4-f2-li" onClick={onClick} data-autofocus={autoFocusRow || undefined}>
      {inner}
      {on ? <IconCheck size={16} aria-hidden="true" /> : null}
    </button>
  );
  const d4Chip = (on: boolean, onClick: () => void, label: string, key?: string) => (
    <button key={key ?? label} type="button" className="d4-f2-chip" aria-pressed={on} onClick={onClick}>
      {label}
    </button>
  );
  const d4Card = (label: string, on: boolean, body: React.ReactNode, onClear?: () => void) => (
    <section className="d4-f2-card" data-on={on ? "true" : undefined}>
      <div className="d4-f2-card-h">
        <h4 className="d4-f2-label">{label}</h4>
        {on && onClear ? (
          <button type="button" className="d4-f2-clear" aria-label={`Limpar ${label}`} onClick={onClear}>
            Limpar
          </button>
        ) : null}
      </div>
      <div className="d4-f2-list" role="group" aria-label={label}>{body}</div>
    </section>
  );
  const curTab = MIDDLE_TABS.find((t) => t.id === middleTab) ?? MIDDLE_TABS[0];
  const multiPipe = d4Pipelines.length > 1;
  const d4Cols = (
    <div className="d4-f2-cols">
      <aside className="d4-f2-c1" aria-label="Ordenação e segmentação de conversas">
        <section className="d4-f2-sec">
          <h3 className="d4-f2-h" id="d4-q1-l-sort">Ordenar</h3>
          <div className="d4-f2-list" role="radiogroup" aria-labelledby="d4-q1-l-sort">
            {/* Protótipo: o foco inicial cai na 1ª linha de Ordenar (sem anel para quem usa o mouse). */}
            {SORT_OPTIONS.map((opt, i) =>
              d4Opt(
                sortIdFromFilters(draft) === opt.id,
                () => change((d) => ({ ...d, sortBy: opt.sortBy, sortOrder: opt.sortOrder })),
                <span>{opt.label}</span>,
                "radio",
                opt.id,
                i === 0,
              ),
            )}
          </div>
        </section>
        <section className="d4-f2-sec d4-f2-seg">
          <div className="d4-f2-sec-h">
            <h3 className="d4-f2-h">Segmentar conversas</h3>
            {segCount > 0 ? (
              <button
                type="button"
                className="d4-f2-ghost"
                aria-label="Limpar segmentação de conversas"
                onClick={() =>
                  change((d) => ({ ...d, windowState: undefined, lastMessageDirection: undefined, sessionExpiresWithinHours: undefined }))
                }
              >
                Limpar
              </button>
            ) : null}
          </div>
          <div className="d4-f2-grp" role="group" aria-label="Sessão da Meta">
            <span className="d4-f2-meta">Sessão da Meta</span>
            <div className="d4-f2-pills">
              {(["open", "closed"] as const).map((st) =>
                d4Chip(
                  draft.windowState === st,
                  () => change((d) => ({ ...d, windowState: d.windowState === st ? undefined : st })),
                  st === "open" ? "Aberta" : "Fechada",
                ),
              )}
            </div>
          </div>
          <div className="d4-f2-grp" role="group" aria-label="Sessão do WhatsApp expira em até">
            <span className="d4-f2-meta">Sessão do WhatsApp expira em até</span>
            <div className="d4-f2-pills">
              {[1, 2, 4, 6, 12].map((h) =>
                d4Chip(
                  draft.sessionExpiresWithinHours === h,
                  () => change((d) => ({ ...d, sessionExpiresWithinHours: d.sessionExpiresWithinHours === h ? undefined : h })),
                  `${h}h`,
                ),
              )}
            </div>
            <input
              type="number"
              min={0.1}
              max={23.9}
              step={0.5}
              inputMode="decimal"
              className="d4-f2-num"
              aria-label="Outro valor, de 0 a 24 horas"
              placeholder="Outro valor (0–24h)"
              value={draft.sessionExpiresWithinHours ?? ""}
              onChange={(event) => {
                const hours = Number(event.target.value);
                change(
                  (d) => ({ ...d, sessionExpiresWithinHours: Number.isFinite(hours) && hours > 0 && hours < 24 ? hours : undefined }),
                  { typing: true },
                );
              }}
            />
            <p className="d4-f2-meta">Apenas sessões Meta ainda abertas.</p>
          </div>
          <div className="d4-f2-grp" role="group" aria-label="Direção da última mensagem">
            <span className="d4-f2-meta">Direção da última mensagem</span>
            <div className="d4-f2-pills">
              {(["out", "in"] as const).map((dir) =>
                d4Chip(
                  draft.lastMessageDirection === dir,
                  () => change((d) => ({ ...d, lastMessageDirection: d.lastMessageDirection === dir ? undefined : dir })),
                  dir === "out" ? "Agente" : "Cliente",
                ),
              )}
            </div>
          </div>
        </section>
        <section className="d4-f2-sec d4-f2-seg">
          <h3 className="d4-f2-h">Exceções do Painel</h3>
          <div className="d4-f2-grp" role="group" aria-label="Exceções do Painel">
            <div className="d4-f2-pills">
              {exceptions.map((e) =>
                d4Chip(
                  draft.painelException === e.id,
                  () => change((d) => ({ ...d, painelException: d.painelException === e.id ? undefined : e.id })),
                  e.label,
                ),
              )}
            </div>
            <p className="d4-f2-meta">Os mesmos recortes dos alertas do Painel. Só um por vez.</p>
          </div>
        </section>
      </aside>

      <div className="d4-f2-c2">
        <div className="d4-f2-tabbar">
          <div className="d4-f2-tabs" role="tablist" aria-label="Categorias de filtros">
            {MIDDLE_TABS.map((tab) => {
              const n = middleTabCount(tab.id, draft);
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`d4-q1-tab-${tab.id}`}
                  aria-selected={middleTab === tab.id}
                  aria-controls="d4-q1-panel"
                  className="d4-f2-tab"
                  onClick={() => setMiddleTab(tab.id)}
                >
                  <span>{tab.label}</span>
                  {n > 0 ? (
                    <span className="d4-count" aria-label={`${n} ${n === 1 ? "critério" : "critérios"}`}>{n}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
        <div className="d4-f2-panel" id="d4-q1-panel" role="tabpanel" aria-labelledby={`d4-q1-tab-${curTab.id}`}>
          <div className="d4-f2-panel-h">
            <h3 className="d4-f2-pt">{curTab.label}</h3>
            <p className="d4-f2-meta">{curTab.hint}</p>
          </div>
          {middleTab === "conversa" ? (
            <>
              {d4Card(
                "Responsável",
                ownerActive,
                <>
                  {d4Opt(
                    !!draft.withoutOwner,
                    () => change((d) => ({ ...d, withoutOwner: d.withoutOwner ? undefined : true, ownerId: undefined, ownerIds: undefined })),
                    <>
                      <span className="d4-f2-noav" aria-hidden="true"><IconUserOff size={14} /></span>
                      <span>Sem responsável</span>
                    </>,
                    "checkbox",
                    "__none__",
                  )}
                  {d4People.map((u) =>
                    d4Opt(
                      selectedOwnerIds.includes(u.id),
                      () =>
                        change((d) => {
                          const cur = d.ownerIds ?? [];
                          const next = cur.includes(u.id) ? cur.filter((x) => x !== u.id) : [...cur, u.id];
                          return { ...d, withoutOwner: undefined, ownerId: undefined, ownerIds: next.length ? next : undefined };
                        }),
                      <>
                        <D4Avatar name={u.name} imageUrl={u.imageUrl} size="xs" presence={u.presence} srLabel={false} />
                        <span>{u.name}</span>
                      </>,
                      "checkbox",
                      u.id,
                    ),
                  )}
                </>,
                () => change((d) => ({ ...d, ownerId: undefined, ownerIds: undefined, withoutOwner: undefined })),
              )}
              {d4Card(
                "Canal",
                hasChannelFilter(draft),
                channelOptions.length ? (
                  channelOptions.map((ch) => {
                    const badge = channelStatusBadge(ch);
                    const phone = formatConnectionPhone(ch.phoneNumber);
                    return d4Opt(
                      selectedChannelIds(draft)[0] === ch.id,
                      () =>
                        change((d) =>
                          selectedChannelIds(d)[0] === ch.id
                            ? { ...d, channel: undefined, channelIds: undefined }
                            : { ...d, channel: undefined, channelIds: [ch.id] },
                        ),
                      <>
                        <span className="d4-f2-sub">
                          <span>{ch.name}</span>
                          {phone ? <span className="d4-f2-meta">{phone}</span> : null}
                        </span>
                        {badge ? <span className="d4-f2-n">{badge}</span> : null}
                      </>,
                      "radio",
                      ch.id,
                    );
                  })
                ) : (
                  <p className="d4-f2-meta d4-f2-none">Nenhum canal.</p>
                ),
                () => change((d) => ({ ...d, channel: undefined, channelIds: undefined })),
              )}
            </>
          ) : (
            <>
              {d4Card(
                "Negócio na etapa",
                selectedStageIds.length > 0,
                d4Pipelines.some((pl) => pl.stages.length) ? (
                  d4Pipelines.map((pl) => (
                    <React.Fragment key={pl.id}>
                      {multiPipe && pl.stages.length ? <span className="d4-f2-meta d4-f2-pl">{pl.name}</span> : null}
                      {pl.stages.map((st) =>
                        d4Opt(
                          selectedStageIds.includes(st.id),
                          () =>
                            change((d) => {
                              const cur = d.stageIds ?? [];
                              const next = cur.includes(st.id) ? cur.filter((x) => x !== st.id) : [...cur, st.id];
                              return { ...d, stageId: undefined, stageIds: next.length ? next : undefined };
                            }),
                          <>
                            <span className="d4-f2-dot" style={{ background: st.color || "var(--muted-foreground)" }} aria-hidden="true" />
                            <span>{st.name}</span>
                          </>,
                          "checkbox",
                          st.id,
                        ),
                      )}
                    </React.Fragment>
                  ))
                ) : (
                  <p className="d4-f2-meta d4-f2-none">Nenhuma etapa.</p>
                ),
                () => change((d) => ({ ...d, stageId: undefined, stageIds: undefined })),
              )}
              {d4Card(
                "Origem",
                selectedSources.length > 0,
                <>
                  {d4Opt(selectedSources.includes(SOURCE_NONE), () => toggleSource(SOURCE_NONE), <span>Sem origem</span>, "checkbox", SOURCE_NONE)}
                  {contactSources.map((src) =>
                    d4Opt(selectedSources.includes(src), () => toggleSource(src), <span>{src}</span>, "checkbox", src),
                  )}
                </>,
                () => change((d) => ({ ...d, sources: undefined })),
              )}
            </>
          )}
        </div>
      </div>

      <aside className="d4-f2-c3" aria-label="Tags">
        <div className="d4-f2-tags-h">
          <h3 className="d4-f2-h" id="d4-q1-l-tags">Tags</h3>
          <span className="d4-f2-tagn" role="status">
            {selectedTagIds.length} {selectedTagIds.length === 1 ? "selecionada" : "selecionadas"}
          </span>
        </div>
        <label className="d4-f2-in">
          <IconSearch size={20} aria-hidden="true" />
          <input
            type="search"
            value={tagQuery}
            onChange={(e) => setTagQuery(e.target.value)}
            placeholder="Localizar tags…"
            aria-label="Localizar tags"
            autoComplete="off"
          />
        </label>
        {selectedTagIds.length > 0 ? (
          <button type="button" className="d4-f2-ghost d4-f2-start" onClick={() => change((d) => ({ ...d, tagIds: undefined }))}>
            Limpar tags
          </button>
        ) : null}
        <div className="d4-f2-taglist" role="group" aria-labelledby="d4-q1-l-tags">
          {filteredTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              className="d4-f2-chip d4-f2-tag"
              aria-pressed={selectedTagIds.includes(tag.id)}
              onClick={() => toggleTag(tag.id)}
            >
              <span className="d4-f2-dot" style={{ background: tag.color || "var(--muted-foreground)" }} aria-hidden="true" />
              <span>{tag.name}</span>
            </button>
          ))}
          {filteredTags.length === 0 ? (
            <p className="d4-f2-meta d4-f2-none">{tagQuery.trim() ? "Nenhuma tag encontrada." : "Nenhuma tag cadastrada."}</p>
          ) : null}
        </div>
      </aside>
    </div>
  );

  // Nova interface: painel D4 em cartões, cada clique já aplica (ordenar não conta).
  const d4Count = draftCount - (sortIdFromFilters(draft) !== DEFAULT_SORT_ID ? 1 : 0);
  const sessionCount = (draft.windowState ? 1 : 0) + (draft.sessionExpiresWithinHours != null ? 1 : 0);
  const d4Panel = (
    <D4FilterPanel
      open={open}
      onClose={() => setOpen(false)}
      onClear={clear}
      count={d4Count}
      clearDisabled={d4Count === 0 && sortIdFromFilters(draft) === DEFAULT_SORT_ID}
      title="Filtros de conversas"
      description="Ordenação, responsável, canal, etapa, origem e tags"
      criteriaFoot={{ total: matchTotal, one: "conversa", many: "conversas", none: "nenhuma conversa" }}
      windowed
      layout={isDesktop ? "free" : "cards"}
      wide={isDesktop}
    >
      {isDesktop ? d4Cols : <>
      <D4FilterCard title="Ordenar">
        {SORT_OPTIONS.map((opt) => (
          <D4FilterRow
            key={opt.id}
            kind="radio"
            checked={sortIdFromFilters(draft) === opt.id}
            onClick={() =>
              change((d) => ({ ...d, sortBy: opt.sortBy, sortOrder: opt.sortOrder }))
            }
          >
            {opt.label}
          </D4FilterRow>
        ))}
      </D4FilterCard>
      <D4FilterCard
        title="Sessão da Meta"
        hint="Aberta, fechada ou prestes a expirar"
        count={sessionCount}
        onClear={() =>
          change((d) => ({ ...d, windowState: undefined, sessionExpiresWithinHours: undefined }))
        }
      >
        {(["open", "closed"] as const).map((state) => (
          <D4FilterPill
            key={state}
            selected={draft.windowState === state}
            onClick={() =>
              change((d) => ({ ...d, windowState: d.windowState === state ? undefined : state }))
            }
          >
            {state === "open" ? "Aberta" : "Fechada"}
          </D4FilterPill>
        ))}
        {[1, 2, 4, 6, 12].map((hours) => (
          <D4FilterPill
            key={hours}
            selected={draft.sessionExpiresWithinHours === hours}
            onClick={() =>
              change((d) => ({
                ...d,
                sessionExpiresWithinHours: d.sessionExpiresWithinHours === hours ? undefined : hours,
              }))
            }
          >
            {`Expira em ${hours}h`}
          </D4FilterPill>
        ))}
        <input
          type="number"
          min={0.1}
          max={23.9}
          step={0.5}
          aria-label="Sessão expira em até (horas)"
          value={draft.sessionExpiresWithinHours ?? ""}
          onChange={(event) => {
            const hours = Number(event.target.value);
            change(
              (d) => ({
                ...d,
                sessionExpiresWithinHours:
                  Number.isFinite(hours) && hours > 0 && hours < 24 ? hours : undefined,
              }),
              { typing: true },
            );
          }}
          placeholder="Outro valor (0–24h)"
          className={cn(formControlClass, "h-9 w-full text-sm")}
        />
      </D4FilterCard>
      <D4FilterCard
        title="Última mensagem"
        hint="Quem falou por último"
        count={draft.lastMessageDirection ? 1 : 0}
        onClear={() => change((d) => ({ ...d, lastMessageDirection: undefined }))}
      >
        {(["out", "in"] as const).map((dir) => (
          <D4FilterPill
            key={dir}
            selected={draft.lastMessageDirection === dir}
            onClick={() =>
              change((d) => ({
                ...d,
                lastMessageDirection: d.lastMessageDirection === dir ? undefined : dir,
              }))
            }
          >
            {dir === "out" ? "Agente" : "Cliente"}
          </D4FilterPill>
        ))}
      </D4FilterCard>
      <D4FilterCard
        title="Responsável"
        count={ownerActive ? 1 : 0}
        onClear={() =>
          change((d) => ({ ...d, ownerId: undefined, ownerIds: undefined, withoutOwner: undefined }))
        }
      >
        {d4OwnerSelect}
      </D4FilterCard>
      <D4FilterCard
        title="Canal"
        count={hasChannelFilter(draft) ? 1 : 0}
        onClear={() => change((d) => ({ ...d, channel: undefined, channelIds: undefined }))}
      >
        {d4ChannelSelect}
      </D4FilterCard>
      <D4FilterCard
        title="Negócio na etapa"
        count={selectedStageIds.length > 0 ? 1 : 0}
        onClear={() => change((d) => ({ ...d, stageId: undefined, stageIds: undefined }))}
      >
        {d4StageSelect}
      </D4FilterCard>
      <D4FilterCard
        title="Origem"
        count={selectedSources.length > 0 ? 1 : 0}
        onClear={() => change((d) => ({ ...d, sources: undefined }))}
      >
        {d4SourceSelect}
      </D4FilterCard>
      <D4FilterCard
        title="Tags"
        count={selectedTagIds.length > 0 ? 1 : 0}
        onClear={() => change((d) => ({ ...d, tagIds: undefined }))}
      >
        <input
          type="search"
          value={tagQuery}
          onChange={(e) => setTagQuery(e.target.value)}
          placeholder="Localizar tags…"
          aria-label="Localizar tags"
          className={cn(formControlClass, "h-9 w-full text-sm")}
        />
        {filteredTags.map((tag) => (
          <D4FilterPill
            key={tag.id}
            selected={selectedTagIds.includes(tag.id)}
            onClick={() => toggleTag(tag.id)}
            dotColor={tag.color ?? undefined}
          >
            {tag.name}
          </D4FilterPill>
        ))}
        {filteredTags.length === 0 ? (
          <p>{tagQuery.trim() ? "Nenhuma tag encontrada." : "Nenhuma tag cadastrada."}</p>
        ) : null}
      </D4FilterCard>
      </>}
    </D4FilterPanel>
  );

  return (
    <>
      {!hideTrigger && (
        <TooltipGlass label="Filtrar conversas" side="bottom">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={
              activeCount > 0
                ? `Filtros (${activeCount} ativos)`
                : "Filtrar conversas"
            }
            className={cn(
              variant === "integrated"
                ? "absolute right-1.5 top-1/2 flex h-7 -translate-y-1/2 items-center justify-center gap-0.5 rounded-full transition-colors"
                : "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border transition-colors",
              variant === "integrated" && (activeCount > 0 ? "min-w-7 px-1.5" : "w-7"),
              variant === "integrated"
                ? activeCount > 0 || open
                  ? "bg-[var(--brand-primary)] text-white shadow-[0_4px_12px_rgba(91,111,245,0.35)]"
                  : "text-[var(--text-muted)] hover:bg-[var(--glass-bg-strong)]"
                : activeCount > 0 || open
                  ? "border-[var(--brand-primary)]/40 bg-[var(--color-enterprise-bg)] text-[var(--brand-primary)]"
                  : "border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-muted)] hover:text-[var(--brand-primary)]",
            )}
          >
            <IconFilter size={variant === "integrated" ? 15 : 17} stroke={2} />
            {activeCount > 0 && (
              <span
                className={cn(
                  "font-display font-bold leading-none tabular-nums",
                  variant === "integrated"
                    ? "text-[10px]"
                    : "absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brand-primary)] px-1 text-[9px] text-white",
                )}
              >
                {activeCount}
              </span>
            )}
          </button>
        </TooltipGlass>
      )}

      {live ? d4Panel : null}
      {!live &&
        open &&
        typeof document !== "undefined" &&
        createPortal(
          <InboxFilterModalShell
            title="Filtros de conversas"
            wide={isDesktop}
            onClose={() => setOpen(false)}
            draftCount={draftCount}
            onClear={clear}
            clearDisabled={draftCount === 0 && activeCount === 0}
            onApply={apply}
          >
            {isDesktop ? (
              <div
                className="grid h-full min-h-0"
                style={{
                  gridTemplateColumns: "235px minmax(0,1.2fr) minmax(220px,.85fr)",
                }}
              >
                <aside className="min-h-0 overflow-y-auto border-r border-[var(--glass-border-subtle)] bg-[var(--glass-bg-panel)] p-4 [scrollbar-width:none]">
                  {sortColumn}
                </aside>
                <main className="min-h-0 overflow-hidden bg-[var(--glass-bg-base)]">
                  {middleContent}
                </main>
                <aside className="min-h-0 overflow-hidden border-l border-[var(--glass-border-subtle)] p-4">
                  {tagsColumn}
                </aside>
              </div>
            ) : (
              <div className="h-full space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain p-4">
                {sortColumn}
                <div className="border-t border-[var(--glass-border-subtle)] pt-3">
                  {middleContent}
                </div>
                <div className="min-w-0 overflow-x-hidden rounded-[var(--radius-lg)] border border-[var(--glass-border-subtle)] p-3">
                  {tagsColumn}
                </div>
              </div>
            )}
          </InboxFilterModalShell>,
          document.body,
        )}
    </>
  );
}
