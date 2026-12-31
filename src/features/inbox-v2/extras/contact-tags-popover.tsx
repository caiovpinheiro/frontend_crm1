"use client";

/*
 * ContactTagsPopover — popover de tags ligado a CONTACT (nao Conversation
 * nem Deal). Espelho funcional do TagsPopover deste mesmo diretorio, mas
 * persiste em POST/DELETE /api/contacts/:id/tags em vez das tags da
 * conversa.
 *
 * Por que existe: o `TagsPopover` (conversa) e `TagsPopover` do pipeline
 * (deal) cobrem dois escopos distintos. Faltava o terceiro — tag do
 * contato propriamente dito (vive enquanto o contato existir, atravessa
 * conversas e deals). Decidido no questionario "Tags" (DD9/IB7) como
 * "Expor tags de Contact nos dois lugares, separado de Deal.tags".
 */

import { useMemo, useState, useImperativeHandle } from "react";
import { createPortal } from "react-dom";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IconPlus } from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { Chip } from "@/components/crm/chip";
import { D4TagPicker } from "@/components/crm/d4/d4-tag-picker";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { TagChipOptionsList } from "@/components/crm/tag-chip-options-list";
import { createTag, listTags, type Tag } from "@/features/inbox-v2/api";
import { addContactTag, removeContactTag } from "@/features/directory-v2/api";

import {
  computePopoverPosition,
  usePortalPopover,
} from "@/features/pipeline-v2/extras/use-portal-popover";
import { d4PortalZoom } from "@/lib/ui-variant";

interface ContactTagsPopoverProps {
  contactId: string | null;
  currentTags: Tag[];
  disabled?: boolean;
  /** `d4`: botão "+" da nova interface (ficha do contato). */
  triggerVariant?: "chip" | "icon" | "d4" | "anchor";
  /** Com `anchor`: o botão fica invisível no lugar e quem usa abre por aqui (ex.: item de um menu). */
  openRef?: React.Ref<{ open: () => void }>;
}

export function ContactTagsPopover({
  contactId,
  currentTags,
  disabled,
  triggerVariant = "chip",
  openRef,
}: ContactTagsPopoverProps) {
  const qc = useQueryClient();
  const { open, rect, triggerRef, popoverRef, toggle, close } =
    usePortalPopover();
  const d4 = useUiD4Active();
  const [filter, setFilter] = useState("");
  useImperativeHandle(openRef, () => ({ open: () => { if (!open) toggle(); } }), [open, toggle]);

  const tagsQuery = useQuery<Tag[]>({
    queryKey: ["inbox-v2-tags"],
    queryFn: listTags,
    enabled: open,
    staleTime: 60_000,
  });

  const selectedIds = useMemo(
    () => new Set(currentTags.map((t) => t.id)),
    [currentTags],
  );

  // Tags de contato sao a fonte canonica do contato. Invalidamos os
  // queries que mostram esses tags em qualquer painel: ContactAside
  // (contact-sidebar), DealDetailPanel (deal-detail-v2 — backend traz
  // contact.tags no include), board v2 e directory.
  function invalidateAfterTagChange() {
    qc.invalidateQueries({ queryKey: ["contact-sidebar"] });
    qc.invalidateQueries({ queryKey: ["contact-detail"] });
    qc.invalidateQueries({ queryKey: ["v2-contact"] });
    qc.invalidateQueries({ queryKey: ["directory-v2-contacts"] });
    qc.invalidateQueries({ queryKey: ["deal-detail-v2"] });
    qc.invalidateQueries({ queryKey: ["pipeline-board"] });
  }

  const setTagsMutation = useMutation<
    unknown,
    Error,
    { contactId: string; tagId: string; action: "add" | "remove" }
  >({
    mutationFn: (vars) =>
      vars.action === "add"
        ? addContactTag(vars.contactId, vars.tagId)
        : removeContactTag(vars.contactId, vars.tagId),
    onSuccess: invalidateAfterTagChange,
    onError: (err) => toast.error(err.message || "Falha ao salvar tag"),
  });

  const createTagMutation = useMutation<Tag, Error, string>({
    mutationFn: (name) => createTag({ name }),
    onSuccess: (newTag) => {
      qc.setQueryData<Tag[]>(["inbox-v2-tags"], (old) =>
        old ? [...old, newTag] : [newTag],
      );
      if (contactId) {
        setTagsMutation.mutate({
          contactId,
          tagId: newTag.id,
          action: "add",
        });
      }
      setFilter("");
    },
    onError: (err) => toast.error(err.message || "Falha ao criar tag"),
  });

  function toggleTag(tagId: string) {
    if (!contactId) return;
    const action = selectedIds.has(tagId) ? "remove" : "add";
    setTagsMutation.mutate({ contactId, tagId, action });
  }

  const allTags = tagsQuery.data ?? [];
  const filtered = allTags.filter((t) =>
    t.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const canCreate =
    filter.trim().length > 0 &&
    !allTags.some(
      (t) => t.name.trim().toLowerCase() === filter.trim().toLowerCase(),
    );

  const pos = computePopoverPosition(rect, 280, 256);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || !contactId || triggerVariant === "anchor"}
        tabIndex={triggerVariant === "anchor" ? -1 : undefined}
        aria-hidden={triggerVariant === "anchor" ? true : undefined}
        data-d4-anchor={triggerVariant === "anchor" ? "" : undefined}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        onMouseDown={(e) => e.stopPropagation()}
        className="inline-flex"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Editar tags do contato"
      >
        {triggerVariant === "anchor" ? null : triggerVariant === "d4" ? (
          <D4Tip>
            <span className="d4-btn" data-variant="icon" title="Editar tags do contato">
              <IconPlus aria-hidden="true" />
            </span>
          </D4Tip>
        ) : triggerVariant === "icon" ? (
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] text-[12px] font-bold leading-none text-[var(--text-muted)] transition-colors hover:text-[var(--brand-primary)]">
            +
          </span>
        ) : (
          <Chip variant="ghost">+Tag</Chip>
        )}
      </button>

      {d4 ? (
        <D4TagPicker
          open={open}
          onClose={close}
          anchor={triggerRef}
          label="Tags do contato"
          tags={allTags}
          value={[...selectedIds]}
          onValueChange={(next) => {
            // Marcar e desmarcar mudam uma tag; "Limpar" tira todas: uma chamada para cada diferença.
            const after = new Set(next);
            for (const id of new Set([...next, ...selectedIds])) if (after.has(id) !== selectedIds.has(id)) toggleTag(id);
          }}
          busy={setTagsMutation.isPending || createTagMutation.isPending}
          loading={tagsQuery.isLoading}
          failed={tagsQuery.isError}
          onRetry={() => void tagsQuery.refetch()}
          onCreate={(name) => createTagMutation.mutate(name)}
        />
      ) : open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="listbox"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                ...d4PortalZoom(),
                position: "fixed",
                top: pos.top,
                left: pos.left,
                width: 256,
                isolation: "isolate",
              }}
              className="z-(--z-popover) rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] p-2 shadow-[var(--glass-shadow-lg)] backdrop-blur-xl"
            >
              <div className="mb-2 px-1 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Tags do contato
              </div>
              <input
                autoFocus
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Buscar ou criar…"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    close();
                    return;
                  }
                  if (
                    e.key === "Enter" &&
                    canCreate &&
                    !createTagMutation.isPending
                  ) {
                    e.preventDefault();
                    createTagMutation.mutate(filter.trim());
                  }
                }}
                className="mb-1.5 w-full rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-2.5 py-1.5 text-[12.5px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]/40"
              />
              <TagChipOptionsList
                tags={filtered}
                selectedIds={selectedIds}
                onToggle={toggleTag}
                disabled={setTagsMutation.isPending}
                isLoading={tagsQuery.isLoading}
                createLabel={
                  canCreate ? `Criar “${filter.trim()}”` : null
                }
                onCreate={() => createTagMutation.mutate(filter.trim())}
                createDisabled={createTagMutation.isPending}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
