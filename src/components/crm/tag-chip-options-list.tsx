"use client";

import * as React from "react";

import { D4TagList } from "@/components/crm/d4/d4-tag-select";
import { TagChip } from "@/components/crm/tag-chip";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

export type TagChipOption = {
  id: string;
  name: string;
  color?: string | null;
};

export type TagChipOptionsListProps = {
  tags: TagChipOption[];
  selectedIds: ReadonlySet<string> | readonly string[];
  onToggle: (tagId: string) => void;
  disabled?: boolean;
  /** Desabilita só as chips com mutation em voo (outras continuam clicáveis). */
  pendingIds?: ReadonlySet<string> | readonly string[];
  isLoading?: boolean;
  emptyLabel?: string;
  /** Quando definido, exibe a ação de criar tag no final da lista. */
  createLabel?: string | null;
  onCreate?: () => void;
  createDisabled?: boolean;
  className?: string;
  listClassName?: string;
};

function toSelectedSet(
  selectedIds: ReadonlySet<string> | readonly string[],
): ReadonlySet<string> {
  return selectedIds instanceof Set ? selectedIds : new Set(selectedIds);
}

/**
 * Lista de opções de tag, usada pelos popovers/compositores de Inbox, Deal
 * Detail e Kanban. Na interface atual: chips (`TagChip`); na nova: lista
 * `D4TagList` com bolinha de cor. Mesmas props, mesmas chamadas.
 */
export function TagChipOptionsList(props: TagChipOptionsListProps) {
  const d4 = useUiD4Active();
  return d4 ? <TagChipOptionsListD4 {...props} /> : <TagChipOptionsListClassic {...props} />;
}

function TagChipOptionsListD4({
  tags,
  selectedIds,
  onToggle,
  disabled = false,
  pendingIds,
  isLoading = false,
  emptyLabel = "Nenhuma tag.",
  createLabel = null,
  onCreate,
  createDisabled = false,
  className,
}: TagChipOptionsListProps) {
  const value = React.useMemo(() => [...toSelectedSet(selectedIds)], [selectedIds]);
  const pending = React.useMemo(() => (pendingIds ? toSelectedSet(pendingIds) : null), [pendingIds]);
  const choices = React.useMemo(
    () => tags.map((t) => ({ id: t.id, name: t.name, color: t.color, disabled: disabled || pending?.has(t.id) })),
    [tags, disabled, pending],
  );
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <D4TagList
        tags={choices}
        value={value}
        loading={isLoading}
        emptyText={emptyLabel}
        onValueChange={(next) => {
          // Uma escolha por clique; "Limpar" desmarca várias de uma vez.
          for (const id of next) if (!value.includes(id)) onToggle(id);
          for (const id of value) if (!next.includes(id)) onToggle(id);
        }}
      />
      {createLabel && onCreate && !isLoading ? (
        <button type="button" className="d4-btn" disabled={createDisabled || disabled} onClick={onCreate}>
          {createLabel}
        </button>
      ) : null}
    </div>
  );
}

function TagChipOptionsListClassic({
  tags,
  selectedIds,
  onToggle,
  disabled = false,
  pendingIds,
  isLoading = false,
  emptyLabel = "Nenhuma tag.",
  createLabel = null,
  onCreate,
  createDisabled = false,
  className,
  listClassName,
}: TagChipOptionsListProps) {
  const selected = React.useMemo(
    () => toSelectedSet(selectedIds),
    [selectedIds],
  );
  const pending = React.useMemo(
    () => (pendingIds ? toSelectedSet(pendingIds) : null),
    [pendingIds],
  );

  if (isLoading) {
    return (
      <p className={cn("px-1 py-2 text-[12px] text-[var(--text-muted)]", className)}>
        Carregando…
      </p>
    );
  }

  const showEmpty = tags.length === 0 && !createLabel;

  return (
    <div className={cn("max-h-56 overflow-y-auto", className)}>
      {showEmpty ? (
        <p className="px-1 py-2 text-[12px] text-[var(--text-muted)]">{emptyLabel}</p>
      ) : (
        <div
          className={cn("flex flex-wrap content-start gap-1.5 px-0.5 py-0.5", listClassName)}
        >
          {tags.map((tag) => {
            const checked = selected.has(tag.id);
            const chipPending = pending?.has(tag.id) ?? false;
            const chipDisabled = disabled || chipPending;
            return (
              <TagChip
                key={tag.id}
                name={tag.name}
                color={tag.color}
                selected={checked}
                aria-pressed={checked}
                onClick={() => {
                  if (!chipDisabled) onToggle(tag.id);
                }}
                className={cn(chipDisabled && "pointer-events-none opacity-60")}
              />
            );
          })}
          {createLabel && onCreate ? (
            <button
              type="button"
              disabled={createDisabled || disabled}
              onClick={onCreate}
              className="inline-flex max-w-full items-center rounded-[6px] border border-dashed border-[var(--brand-primary)]/40 bg-[var(--color-enterprise-bg)] px-2 py-0.5 text-[11px] font-display font-semibold text-[var(--brand-primary)] transition-colors hover:bg-[var(--glass-bg-strong)] disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="truncate">{createLabel}</span>
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
