/**
 * Modal canônico do filtro do funil.
 *
 * Chrome: `FilterModalShell` (tokens, rounded-2xl, Limpar no header).
 * Conteúdo: Negócio / Pessoas / Personalizados + tags + ordenação.
 */

"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { IconCheck, IconChevronDown, IconSearch } from "@tabler/icons-react";

import { IDLE_MINUTE_OPTIONS, idleMinutesLabel } from "@/lib/idle-leads";
import { cn } from "@/lib/utils";
import { useIsDesktop } from "@/hooks/use-media-query";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { ButtonGlass } from "@/components/crm/button-glass";
import { TagChip } from "@/components/crm/tag-chip";
import { D4Select } from "@/components/crm/d4/d4-select";
import {
  FilterModalShell,
  FilterSegmentedTablist,
} from "@/components/crm/filter-popover";

import {
  ContactCustomFieldsSection,
  ContactSection,
  ConversationSection,
  DealCustomFieldsSection,
  IntentionalDuplicateSection,
  LossReasonsSection,
  OwnersSection,
  QuickFiltersList,
  SearchSection,
  SourcesSection,
  UtmSourcesSection,
  StagesSection,
  StatusSection,
  ValueSection,
  useFilterDraft,
  type SectionProps,
} from "./core";
import { countPanelFilters, isEmptyFilters, type AdvancedDealFilters } from "../types";
import type { VariantProps } from "./types";

export type PipelineSortKey =
  | "default"
  | "interaction_newest"
  | "interaction_oldest"
  | "name_az"
  | "name_za"
  | "created_newest"
  | "created_oldest";

const SORT_OPTIONS: { key: PipelineSortKey; label: string }[] = [
  { key: "default", label: "Padrão (posição)" },
  { key: "interaction_newest", label: "Última interação: mais nova" },
  { key: "interaction_oldest", label: "Última interação: mais antiga" },
  { key: "name_az", label: "Nome: A → Z" },
  { key: "name_za", label: "Nome: Z → A" },
  { key: "created_newest", label: "Criação: mais recente" },
  { key: "created_oldest", label: "Criação: mais antiga" },
];

type MiddleTab = "negocio" | "pessoas" | "custom";

const MIDDLE_TABS: { id: MiddleTab; label: string; hint: string }[] = [
  { id: "negocio", label: "Negócio", hint: "Busca, etapa, origem, status e valor" },
  { id: "pessoas", label: "Pessoas", hint: "Responsável e dados do contato" },
  { id: "custom", label: "Personalizados", hint: "Campos do negócio e contato" },
];

function middleTabCount(id: MiddleTab, f: AdvancedDealFilters): number {
  if (id === "negocio") {
    return (
      (f.search?.trim() ? 1 : 0) +
      (f.stageIds?.length || f.showAllStages ? 1 : 0) +
      (f.sources?.length || f.withoutSource ? 1 : 0) +
      (f.utmSources?.length || f.withoutUtmSource ? 1 : 0) +
      (f.statuses?.length ? 1 : 0) +
      (f.lostReasons?.length ? 1 : 0) +
      (f.intentionalDuplicate ? 1 : 0) +
      (f.valueFrom != null || f.valueTo != null ? 1 : 0)
    );
  }
  if (id === "pessoas") {
    return (
      (f.ownerIds?.length || f.withoutOwner ? 1 : 0) +
      (f.contactSearch?.trim() ||
      f.contactHasPhone != null ||
      f.contactHasEmail != null ||
      f.withoutContact
        ? 1
        : 0)
    );
  }
  return (f.dealCustomFields?.length ?? 0) + (f.contactCustomFields?.length ?? 0);
}

type ModalProps = VariantProps & {
  sortKey?: PipelineSortKey;
  onSortKeyChange?: (key: PipelineSortKey) => void;
  stageBoard?: SectionProps["stageBoard"];
  /** D4: negócios do funil que passam no filtro (rodapé do protótipo). */
  matchCount?: number | null;
};

/** Chips de tags — coluna dedicada (multi-seleção com busca). */
function NoTagsButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center rounded-[7px] border px-2 py-1 font-display text-[11.5px] font-semibold transition-colors",
        active
          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
          : "border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)] hover:border-[var(--brand-primary)]/40",
      )}
    >
      Sem tags
    </button>
  );
}

function newestTags<T extends { id: string; number?: number }>(tags: T[], limit: number): T[] {
  return [...tags]
    .sort((a, b) => (b.number ?? 0) - (a.number ?? 0) || b.id.localeCompare(a.id))
    .slice(0, limit);
}

const TAG_MODES: { value: "any" | "all" | "none"; label: string }[] = [
  { value: "any", label: "Contém (qualquer uma)" },
  { value: "all", label: "Contém todas" },
  { value: "none", label: "Não contém" },
];

function TagsChipColumn({
  draft,
  options,
  setDraftField,
}: Pick<SectionProps, "draft" | "options" | "setDraftField">) {
  const [q, setQ] = React.useState("");
  const [listOpen, setListOpen] = React.useState(false);
  const d4 = useUiD4Active();
  const allTags = React.useMemo(() => options?.tags ?? [], [options?.tags]);
  const selectedIds = draft.tagIds ?? [];
  const selected = new Set(selectedIds);
  const exclude = draft.tagMode === "none";

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return allTags;
    return allTags.filter((t) => t.name.toLowerCase().includes(needle));
  }, [allTags, q]);

  const recentTags = React.useMemo(() => {
    const top = newestTags(allTags, 10);
    const topIds = new Set(top.map((t) => t.id));
    const picked = new Set(selectedIds);
    const selectedOutside = allTags.filter((t) => picked.has(t.id) && !topIds.has(t.id));
    return [...selectedOutside, ...top];
  }, [allTags, selectedIds]);

  const mobileTags = q.trim() ? filtered : recentTags;

  function toggle(id: string) {
    const next = selected.has(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    setDraftField("tagIds", next.length ? next : undefined);
    setDraftField("withoutTags", undefined);
    if (next.length === 0) setDraftField("tagMode", undefined);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="sticky top-0 z-[1] space-y-2 bg-[var(--glass-bg-modal)] pb-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="font-display text-[10px] font-bold uppercase tracking-[0.09em] text-[var(--text-muted)]">
            Tags
          </span>
          <span className="font-display text-[10.5px] font-bold text-[var(--brand-primary)]">
            {selectedIds.length === 0
              ? "0 selecionadas"
              : exclude
                ? `${selectedIds.length} excluídas`
                : `${selectedIds.length} selecionadas`}
          </span>
        </div>
        <div className={cn("grid gap-1.5", d4 ? "grid-cols-3" : "grid-cols-2")}>
          {(d4
            ? TAG_MODES
            : ([
                { value: "any", label: "Contém" },
                { value: "none", label: "Não contém" },
              ] as const)
          ).map((option) => {
            // Nova interface: os 3 modos do protótipo (qualquer uma / todas / não contém).
            const active = d4
              ? (draft.tagMode ?? "any") === option.value
              : option.value === "none"
                ? exclude
                : !exclude;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={d4 ? active : undefined}
                onClick={() =>
                  setDraftField(
                    "tagMode",
                    d4
                      ? option.value === "any"
                        ? undefined
                        : option.value
                      : option.value === "none"
                        ? "none"
                        : undefined,
                  )
                }
                className={cn(
                  "rounded-[var(--radius-md)] px-2 py-1.5 font-display text-[11px] font-semibold transition-colors",
                  active
                    ? "bg-[var(--brand-primary)] text-white"
                    : "border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)] hover:text-[var(--brand-primary)]",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Localizar tags…"
            className="h-9 min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-3 font-body text-[12px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]/40 focus:ring-2 focus:ring-[var(--brand-primary)]/20"
          />
          <button
            type="button"
            aria-expanded={listOpen}
            aria-label={listOpen ? "Mostrar as tags recentes" : "Mostrar todas as tags"}
            onClick={() => setListOpen((open) => !open)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-secondary)] md:hidden"
          >
            <IconChevronDown
              size={16}
              className={cn("transition-transform duration-200", listOpen && "rotate-180")}
            />
          </button>
        </div>
        {(selectedIds.length > 0 || draft.withoutTags) && (
          <button
            type="button"
            onClick={() => {
              setDraftField("tagIds", undefined);
              setDraftField("withoutTags", undefined);
              setDraftField("tagMode", undefined);
            }}
            className="font-display text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--brand-primary)]"
          >
            Limpar tags
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className={cn("flex flex-wrap content-start gap-1.5 pt-1", "max-md:hidden")}>
          <NoTagsButton
            active={!!draft.withoutTags}
            onClick={() => {
              const next = !draft.withoutTags;
              setDraftField("withoutTags", next || undefined);
              if (next) {
                setDraftField("tagIds", undefined);
                setDraftField("tagMode", undefined);
              }
            }}
          />
          {filtered.map((tag) => (
            <TagChip
              key={tag.id}
              name={tag.name}
              color={tag.color}
              count={tag.dealCount}
              selected={selected.has(tag.id)}
              onClick={() => toggle(tag.id)}
            />
          ))}
          {filtered.length === 0 && (
            <p className="w-full py-6 text-center font-body text-[12px] text-[var(--text-muted)]">
              {q.trim() ? "Nenhuma tag encontrada." : "Nenhuma tag cadastrada."}
            </p>
          )}
        </div>

        <div className={cn("flex flex-wrap content-start gap-1.5 pt-1 md:hidden", listOpen && "hidden")}>
          <NoTagsButton
            active={!!draft.withoutTags}
            onClick={() => {
              const next = !draft.withoutTags;
              setDraftField("withoutTags", next || undefined);
              if (next) {
                setDraftField("tagIds", undefined);
                setDraftField("tagMode", undefined);
              }
            }}
          />
          {mobileTags.map((tag) => (
            <TagChip
              key={tag.id}
              name={tag.name}
              color={tag.color}
              count={tag.dealCount}
              selected={selected.has(tag.id)}
              onClick={() => toggle(tag.id)}
            />
          ))}
          {mobileTags.length === 0 && (
            <p className="w-full py-6 text-center font-body text-[12px] text-[var(--text-muted)]">
              {q.trim() ? "Nenhuma tag encontrada." : "Nenhuma tag cadastrada."}
            </p>
          )}
        </div>

        <div className={cn("hidden flex-col pt-1 md:!hidden", listOpen && "flex")}>
          {(q.trim() ? filtered : allTags).map((tag) => {
            const on = selected.has(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggle(tag.id)}
                aria-pressed={on}
                className={cn(
                  "flex w-full items-center gap-2 border-b border-[var(--glass-border)] px-1 py-2.5 text-left",
                  on && "bg-primary/10",
                )}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: tag.color || "#94a3b8" }}
                />
                <span className="min-w-0 flex-1 truncate font-body text-[13px] text-[var(--text-primary)]">
                  {tag.name}
                </span>
                {on ? <IconCheck size={14} className="shrink-0 text-[var(--brand-primary)]" /> : null}
              </button>
            );
          })}
          {(q.trim() ? filtered : allTags).length === 0 && (
            <p className="w-full py-6 text-center font-body text-[12px] text-[var(--text-muted)]">
              {q.trim() ? "Nenhuma tag encontrada." : "Nenhuma tag cadastrada."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}


/** Nova interface: coluna de tags do protótipo (#dlg-b-filtros, .b-f2-c3). */
function D4TagsColumn({
  draft,
  options,
  setDraftField,
}: Pick<SectionProps, "draft" | "options" | "setDraftField">) {
  const [q, setQ] = React.useState("");
  const headId = React.useId();
  const allTags = options?.tags ?? [];
  const selectedIds = draft.tagIds ?? [];
  const selected = new Set(selectedIds);
  const mode = draft.tagMode ?? "any";
  const needle = q.trim().toLowerCase();
  const list = needle ? allTags.filter((t) => t.name.toLowerCase().includes(needle)) : allTags;
  const n = selectedIds.length;

  function toggle(id: string) {
    const next = selected.has(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id];
    setDraftField("tagIds", next.length ? next : undefined);
    setDraftField("withoutTags", undefined);
    if (next.length === 0) setDraftField("tagMode", undefined);
  }

  return (
    <>
      <div className="d4-f2-tags-h">
        <h3 className="d4-f2-h" id={headId}>Tags</h3>
        <span className="d4-f2-tagn" role="status">
          {mode === "none" && n
            ? `${n} ${n === 1 ? "excluída" : "excluídas"}`
            : `${n} ${n === 1 ? "selecionada" : "selecionadas"}`}
        </span>
      </div>
      <div className="d4-f2-pills" role="group" aria-label="Como combinar as tags">
        {TAG_MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            className="d4-f2-chip"
            aria-pressed={mode === m.value}
            onClick={() => setDraftField("tagMode", m.value === "any" ? undefined : m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <label className="d4-f2-in">
        <IconSearch size={20} aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Localizar tags…"
          aria-label="Localizar tags"
          autoComplete="off"
        />
      </label>
      {n > 0 || draft.withoutTags ? (
        <button
          type="button"
          className="d4-f2-ghost d4-f2-start"
          onClick={() => {
            setDraftField("tagIds", undefined);
            setDraftField("withoutTags", undefined);
            setDraftField("tagMode", undefined);
          }}
        >
          Limpar tags
        </button>
      ) : null}
      <div className="d4-f2-taglist" role="group" aria-labelledby={headId}>
        <button
          type="button"
          className="d4-f2-chip"
          aria-pressed={!!draft.withoutTags}
          onClick={() => {
            const next = !draft.withoutTags;
            setDraftField("withoutTags", next || undefined);
            if (next) {
              setDraftField("tagIds", undefined);
              setDraftField("tagMode", undefined);
            }
          }}
        >
          Sem tags
        </button>
        {list.map((tag) => (
          <button
            key={tag.id}
            type="button"
            className="d4-f2-chip d4-f2-tag"
            aria-pressed={selected.has(tag.id)}
            onClick={() => toggle(tag.id)}
          >
            <span className="d4-f2-dot" style={{ background: tag.color || "var(--muted-foreground)" }} aria-hidden="true" />
            <span>{tag.name}</span>
            {typeof tag.dealCount === "number" ? (
              <span className="d4-f2-n" aria-label={`${tag.dealCount} ${tag.dealCount === 1 ? "negócio" : "negócios"}`}>
                {tag.dealCount}
              </span>
            ) : null}
          </button>
        ))}
        {list.length === 0 ? (
          <p className="d4-f2-meta d4-f2-none">{needle ? "Nenhuma tag encontrada." : "Nenhuma tag cadastrada."}</p>
        ) : null}
      </div>
    </>
  );
}

/** Nova interface: grupo de etiquetas da coluna 1 (protótipo .b-f2-grp). */
function D4PillGroup<T extends string | number>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T | undefined;
  options: { value: T; label: string }[];
  onPick: (v: T | undefined) => void;
}) {
  return (
    <div className="d4-f2-grp" role="group" aria-label={label}>
      <span className="d4-f2-meta">{label}</span>
      <div className="d4-f2-pills">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            className="d4-f2-chip"
            aria-pressed={value === o.value}
            onClick={() => onPick(value === o.value ? undefined : o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Nova interface: "Segmentar conversas" da coluna 1 (protótipo .b-f2-seg). */
function D4ConversationSegmentation({
  draft,
  setDraftField,
}: Pick<SectionProps, "draft" | "setDraftField">) {
  const active =
    !!draft.conversationStatus || !!draft.windowState || !!draft.lastMessageDirection || !!draft.idleMinutes;
  return (
    <section className="d4-f2-sec d4-f2-seg">
      <div className="d4-f2-sec-h">
        <h3 className="d4-f2-h">Segmentar conversas</h3>
        {active ? (
          <button
            type="button"
            className="d4-f2-ghost"
            aria-label="Limpar segmentação de conversas"
            onClick={() => {
              setDraftField("conversationStatus", undefined);
              setDraftField("windowState", undefined);
              setDraftField("lastMessageDirection", undefined);
              setDraftField("idleMinutes", undefined);
            }}
          >
            Limpar
          </button>
        ) : null}
      </div>
      <D4PillGroup
        label="Status"
        value={draft.conversationStatus}
        options={[{ value: "open", label: "Aberta" }, { value: "closed", label: "Fechada" }]}
        onPick={(v) => setDraftField("conversationStatus", v)}
      />
      <D4PillGroup
        label="Sessão da Meta"
        value={draft.windowState}
        options={[{ value: "open", label: "Aberta" }, { value: "closed", label: "Fechada" }]}
        onPick={(v) => setDraftField("windowState", v)}
      />
      <D4PillGroup
        label="Direção da última mensagem"
        value={draft.lastMessageDirection}
        options={[{ value: "out", label: "Consultor ou automação" }, { value: "in", label: "Cliente" }]}
        onPick={(v) => setDraftField("lastMessageDirection", v)}
      />
      <D4PillGroup
        label="Tempo sem interação"
        value={draft.idleMinutes}
        options={IDLE_MINUTE_OPTIONS.map((m) => ({ value: m, label: idleMinutesLabel(m) }))}
        onPick={(v) => setDraftField("idleMinutes", v)}
      />
    </section>
  );
}

function ConversationSegmentation({
  draft,
  setDraftField,
}: Pick<SectionProps, "draft" | "setDraftField">) {
  const statusOptions = [
    { value: "open" as const, label: "Aberta" },
    { value: "closed" as const, label: "Fechada" },
  ];
  const sessionOptions = [
    { value: "open" as const, label: "Aberta" },
    { value: "closed" as const, label: "Fechada" },
  ];
  const directionOptions = [
    { value: "out" as const, label: "Consultor ou automação" },
    { value: "in" as const, label: "Cliente" },
  ];
  const activeCount =
    (draft.conversationStatus ? 1 : 0) +
    (draft.windowState ? 1 : 0) +
    (draft.lastMessageDirection ? 1 : 0) +
    (draft.idleMinutes ? 1 : 0);

  return (
    <div className="mb-4 border-b border-[var(--glass-border-subtle)] pb-4">
      <div className="mb-2.5 flex items-center justify-between px-2">
        <span className="font-display text-[10px] font-bold uppercase tracking-[0.09em] text-[var(--text-muted)]">
          Segmentar conversas
        </span>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setDraftField("conversationStatus", undefined);
              setDraftField("windowState", undefined);
              setDraftField("lastMessageDirection", undefined);
            }}
            className="font-display text-[10px] font-semibold text-[var(--brand-primary)]"
          >
            Limpar
          </button>
        )}
      </div>

      <div className="space-y-3 rounded-[var(--radius-lg)] border border-slate-200/90 bg-slate-50/80 p-2.5 v2-dark:border-white/12 v2-dark:bg-[color-mix(in_srgb,white_8%,var(--dropdown-solid-bg))]">
        <div>
          <span className="mb-1.5 block font-body text-[10.5px] text-[var(--text-muted)]">
            Status
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {statusOptions.map((option) => {
              const active = draft.conversationStatus === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setDraftField(
                      "conversationStatus",
                      active ? undefined : option.value,
                    )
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
            Sessão da Meta
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {sessionOptions.map((option) => {
              const active = draft.windowState === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setDraftField(
                      "windowState",
                      active ? undefined : option.value,
                    )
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
                    setDraftField(
                      "lastMessageDirection",
                      active ? undefined : option.value,
                    )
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
            Tempo sem interação
          </span>
          <div className="flex flex-wrap gap-1.5">
            {IDLE_MINUTE_OPTIONS.map((minutes) => {
              const active = draft.idleMinutes === minutes;
              return (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => setDraftField("idleMinutes", active ? undefined : minutes)}
                  className={cn(
                    "rounded-[var(--radius-md)] px-2 py-1.5 font-display text-[11px] font-semibold transition-colors",
                    active
                      ? "bg-[var(--brand-primary)] text-white"
                      : "bg-[var(--glass-bg-modal)] text-[var(--text-secondary)] hover:text-[var(--brand-primary)]",
                  )}
                >
                  {idleMinutesLabel(minutes)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function PipelineFilterShell({
  onClose,
  draft,
  draftCount,
  onClear,
  onApply,
  onRequestSave,
  children,
  wide,
  matchCount,
}: {
  onClose: () => void;
  draft: AdvancedDealFilters;
  draftCount: number;
  onClear: () => void;
  onApply: () => void;
  onRequestSave?: (f: AdvancedDealFilters) => void;
  children: React.ReactNode;
  wide?: boolean;
  matchCount?: number | null;
}) {
  const d4 = useUiD4Active();
  return (
    <FilterModalShell
      funnelFoot={{ matchCount }}
      description={d4 ? "Ordenação, conversas, negócio, pessoas, campos e tags" : undefined}
      title="Filtros"
      labelledBy="Filtros do funil"
      count={draftCount}
      onClose={onClose}
      onClear={onClear}
      clearDisabled={isEmptyFilters(draft)}
      onApply={onApply}
      wide={wide}
      extraFooter={
        onRequestSave && d4 ? (
          <ButtonGlass type="button" variant="glass" onClick={() => onRequestSave(draft)} disabled={isEmptyFilters(draft)}>
            Salvar filtro
          </ButtonGlass>
        ) : onRequestSave ? (
          <button
            type="button"
            onClick={() => onRequestSave(draft)}
            disabled={isEmptyFilters(draft)}
            className="inline-flex h-10 items-center rounded-full border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-secondary disabled:opacity-40"
          >
            Salvar filtro
          </button>
        ) : null
      }
    >
      {children}
    </FilterModalShell>
  );
}

export function FilterModalThreeCol({
  open,
  onOpenChange,
  value,
  options,
  optionsLoading,
  optionsError,
  onApply,
  onClear,
  onRequestSave,
  sortKey = "default",
  onSortKeyChange,
  stageBoard,
  matchCount,
}: ModalProps) {
  const { draft, setDraftField, applyWhole, toggleArray, reset } = useFilterDraft(
    value,
    onApply,
  );
  const isDesktop = useIsDesktop();
  const d4 = useUiD4Active();
  const draftCount = countPanelFilters(draft);
  const [middleTab, setMiddleTab] = React.useState<MiddleTab>("negocio");
  const middleScrollRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    middleScrollRef.current?.scrollTo({ top: 0 });
  }, [middleTab]);

  if (!open || typeof document === "undefined") return null;

  const section: SectionProps = {
    draft,
    options,
    optionsLoading,
    optionsError,
    setDraftField,
    toggleArray,
    stageBoard,
  };

  function handleClear() {
    reset();
    onClear();
  }

  function handleApply() {
    applyWhole(draft);
    onOpenChange(false);
  }

  const d4SortList = onSortKeyChange ? (
    <section className="d4-f2-sec">
      <h3 className="d4-f2-h" id="d4-f2-l-sort">Ordenar</h3>
      <div className="d4-f2-list" role="radiogroup" aria-labelledby="d4-f2-l-sort">
        {SORT_OPTIONS.map((opt, i) => {
          const on = sortKey === opt.key;
          return (
            // Protótipo: o foco inicial cai na 1ª linha de Ordenar (sem anel para quem usa o mouse).
            <button key={opt.key} type="button" role="radio" aria-checked={on} className="d4-f2-li" onClick={() => onSortKeyChange(opt.key)} data-autofocus={i === 0 || undefined}>
              <span>{opt.label}</span>
              {on ? <IconCheck size={16} aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </section>
  ) : null;

  const sortBlock = onSortKeyChange ? (
    <div className="mb-3 space-y-1">
      <span className="px-2 font-display text-[10px] font-bold uppercase tracking-[0.09em] text-[var(--text-muted)]">
        Ordenar
      </span>
      {SORT_OPTIONS.map((opt) => {
        const active = sortKey === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onSortKeyChange(opt.key)}
            className={cn(
              "flex w-full items-center justify-between gap-1.5 rounded-[var(--radius-md)] px-2 py-2 text-left font-display text-[11px] font-semibold leading-snug transition-colors",
              active
                ? "bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]",
            )}
          >
            <span className="whitespace-nowrap">{opt.label}</span>
            {active && <IconCheck size={13} stroke={2.6} className="shrink-0" />}
          </button>
        );
      })}
      <div className="my-2 border-t border-[var(--glass-border-subtle)]" />
    </div>
  ) : null;

  if (!isDesktop && d4) {
    // Nova interface, tela estreita: pilha do protótipo (d4-b.js, `fCols` com FD.narrow).
    return createPortal(
      <PipelineFilterShell
        onClose={() => onOpenChange(false)}
        draft={draft}
        draftCount={draftCount}
        onClear={handleClear}
        onApply={handleApply}
        onRequestSave={onRequestSave}
        matchCount={matchCount}
      >
        <div className="d4-f2-pile">
          <QuickFiltersList draft={draft} onApply={applyWhole} orientation="stack">
            {onSortKeyChange ? (
              <section className="d4-f2-card" data-on={sortKey !== "default" ? "true" : undefined}>
                <div className="d4-f2-card-h">
                  <h3 className="d4-f2-label">Ordenar</h3>
                </div>
                <D4Select
                  aria-label="Ordenar"
                  options={SORT_OPTIONS.map((opt) => ({ value: opt.key, label: opt.label }))}
                  value={sortKey}
                  onValueChange={(v) => onSortKeyChange(v as PipelineSortKey)}
                />
              </section>
            ) : null}
          </QuickFiltersList>
          <SearchSection {...section} />
          <StatusSection {...section} />
          <LossReasonsSection {...section} />
          <StagesSection {...section} />
          <SourcesSection {...section} />
          <UtmSourcesSection {...section} />
          <OwnersSection {...section} />
          <ContactSection {...section} />
          <ConversationSection {...section} />
          <ValueSection {...section} />
          {/* Função extra do CRM (o protótipo não tem). */}
          <IntentionalDuplicateSection {...section} />
          <DealCustomFieldsSection {...section} />
          <ContactCustomFieldsSection {...section} />
          <section className="d4-f2-card" aria-label="Tags">
            <D4TagsColumn {...section} />
          </section>
        </div>
      </PipelineFilterShell>,
      document.body,
    );
  }

  if (!isDesktop) {
    return createPortal(
      <PipelineFilterShell
        onClose={() => onOpenChange(false)}
        draft={draft}
        draftCount={draftCount}
        onClear={handleClear}
        onApply={handleApply}
        onRequestSave={onRequestSave}
        matchCount={matchCount}
      >
        <div className="h-full space-y-3 overflow-y-auto p-4">
          {sortBlock}
          <QuickFiltersList
            draft={draft}
            onApply={applyWhole}
            onRequestSave={onRequestSave}
            orientation="vertical"
          />
          <SearchSection {...section} />
          <StatusSection {...section} />
          <LossReasonsSection {...section} />
          <IntentionalDuplicateSection {...section} />
          <StagesSection {...section} />
          <SourcesSection {...section} />
          <UtmSourcesSection {...section} />
          <OwnersSection {...section} />
          <ContactSection {...section} />
          <ConversationSection {...section} />
          <ValueSection {...section} />
          <DealCustomFieldsSection {...section} />
          <ContactCustomFieldsSection {...section} />
          <div className="min-h-[220px] rounded-[var(--radius-lg)] border border-[var(--glass-border-subtle)] p-3">
            <TagsChipColumn {...section} />
          </div>
        </div>
      </PipelineFilterShell>,
      document.body,
    );
  }

  if (d4) {
    // Nova interface: miolo do protótipo #dlg-b-filtros (.b-f2-cols): coluna 1 tingida (Ordenar,
    // Segmentar conversas, Visualizações), abas em pílula com uma categoria por vez e a coluna de tags.
    const cur = MIDDLE_TABS.find((tab) => tab.id === middleTab) ?? MIDDLE_TABS[0];
    return createPortal(
      <PipelineFilterShell
        wide
        onClose={() => onOpenChange(false)}
        draft={draft}
        draftCount={draftCount}
        onClear={handleClear}
        onApply={handleApply}
        onRequestSave={onRequestSave}
        matchCount={matchCount}
      >
        <div className="d4-f2-cols">
          <aside className="d4-f2-c1" aria-label="Ordenação, conversas e visualizações">
            {d4SortList}
            <D4ConversationSegmentation {...section} />
            <section className="d4-f2-sec">
              <h3 className="d4-f2-h">Visualizações</h3>
              <QuickFiltersList
                draft={draft}
                onApply={applyWhole}
                onRequestSave={onRequestSave}
                orientation="vertical"
              />
            </section>
          </aside>

          <div className="d4-f2-c2" ref={middleScrollRef as React.Ref<HTMLDivElement>}>
            <div className="d4-f2-tabbar">
              <div className="d4-f2-tabs" role="tablist" aria-label="Categorias de filtros">
                {MIDDLE_TABS.map((tab) => {
                  const active = middleTab === tab.id;
                  const count = middleTabCount(tab.id, draft);
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`d4-f2-tab-${tab.id}`}
                      aria-selected={active}
                      aria-controls="d4-f2-panel"
                      className="d4-f2-tab"
                      onClick={() => setMiddleTab(tab.id)}
                    >
                      <span>{tab.label}</span>
                      {count > 0 ? (
                        <span className="d4-count" aria-label={`${count} ${count === 1 ? "critério" : "critérios"}`}>
                          {count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="d4-f2-panel" id="d4-f2-panel" role="tabpanel" aria-labelledby={`d4-f2-tab-${cur.id}`}>
              <div className="d4-f2-panel-h">
                <h3 className="d4-f2-pt">{cur.label}</h3>
                <p className="d4-f2-meta">{cur.hint}</p>
              </div>
              {middleTab === "negocio" ? (
                <>
                  <SearchSection {...section} />
                  <div className="d4-f2-grid">
                    <StagesSection {...section} />
                    <SourcesSection {...section} />
                    <UtmSourcesSection {...section} />
                    <StatusSection {...section} />
                    <LossReasonsSection {...section} />
                  </div>
                  <ValueSection {...section} />
                  {/* Função extra do CRM (o protótipo não tem): depois dos critérios do protótipo. */}
                  <div className="d4-f2-grid">
                    <IntentionalDuplicateSection {...section} />
                  </div>
                </>
              ) : middleTab === "pessoas" ? (
                <div className="d4-f2-grid d4-f2-grid-2">
                  <OwnersSection {...section} />
                  <ContactSection {...section} />
                </div>
              ) : section.options?.dealCustomFields?.length ||
                section.options?.contactCustomFields?.length ||
                section.draft.dealCustomFields?.length ||
                section.draft.contactCustomFields?.length ? (
                <>
                  <DealCustomFieldsSection {...section} />
                  <ContactCustomFieldsSection {...section} />
                </>
              ) : (
                <p className="d4-f2-meta">Nenhum campo personalizado cadastrado.</p>
              )}
            </div>
          </div>

          <aside className="d4-f2-c3" aria-label="Tags">
            <D4TagsColumn {...section} />
          </aside>
        </div>
      </PipelineFilterShell>,
      document.body,
    );
  }

  return createPortal(
    <PipelineFilterShell
      wide
      onClose={() => onOpenChange(false)}
      draft={draft}
      draftCount={draftCount}
      onClear={handleClear}
      onApply={handleApply}
      onRequestSave={onRequestSave}
      matchCount={matchCount}
    >
      <div
        className="grid h-full min-h-0"
        style={{ gridTemplateColumns: "235px minmax(0,1.15fr) minmax(270px,.9fr)" }}
      >
        {/* Col 1 — visualizações */}
        <aside className="flex min-h-0 flex-col overflow-y-auto border-r border-[var(--glass-border-subtle)] bg-[var(--glass-bg-panel)] p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&_button]:!text-[11.5px] [&_.text-\[13px\]]:!text-[11.5px]">
          {sortBlock}
          <ConversationSegmentation {...section} />
          <span className="px-2 pb-2 font-display text-[10px] font-bold uppercase tracking-[0.09em] text-[var(--text-muted)]">
            Visualizações
          </span>
          <QuickFiltersList
            draft={draft}
            onApply={applyWhole}
            onRequestSave={onRequestSave}
            orientation="vertical"
          />
        </aside>

        {/* Col 2 — uma categoria por vez: reduz ruído e elimina o scroll longo. */}
        <main
          ref={middleScrollRef}
          className="min-h-0 overflow-y-auto bg-[var(--glass-bg-base)] [scrollbar-width:thin]"
        >
          <div className="sticky top-0 z-[2] border-b border-[var(--glass-border-subtle)] bg-[var(--glass-bg-modal)] px-4 pb-3 pt-4">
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

          <div className="p-5">
            <div className="mb-4">
              <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                {MIDDLE_TABS.find((tab) => tab.id === middleTab)?.label}
              </h3>
              <p className="mt-0.5 font-body text-[11.5px] text-[var(--text-muted)]">
                {MIDDLE_TABS.find((tab) => tab.id === middleTab)?.hint}
              </p>
            </div>

            <div className="space-y-3">
              {middleTab === "negocio" && (
                <>
                  <SearchSection {...section} />
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] items-stretch gap-3 [&>*]:h-full">
                    <StagesSection {...section} />
                    <SourcesSection {...section} />
          <UtmSourcesSection {...section} />
                    <StatusSection {...section} />
                    <LossReasonsSection {...section} />
                    <IntentionalDuplicateSection {...section} />
                  </div>
                  <ValueSection {...section} />
                </>
              )}

              {middleTab === "pessoas" && (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] items-stretch gap-3 [&>*]:h-full">
                  <OwnersSection {...section} />
                  <ContactSection {...section} />
                </div>
              )}

              {middleTab === "custom" && (
                <div className="space-y-3">
                  <DealCustomFieldsSection {...section} />
                  <ContactCustomFieldsSection {...section} />
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Col 3 — tags */}
        <aside className="min-h-0 overflow-hidden border-l border-[var(--glass-border-subtle)] p-4">
          <TagsChipColumn {...section} />
        </aside>
      </div>
    </PipelineFilterShell>,
    document.body,
  );
}
