"use client";

/**
 * "+" das tags no card do Kanban, na linha da Lista e na fila do Flow (nova interface).
 * Mesmo caminho do `TagsPopover`: escolher só mexe no rascunho, "Salvar" grava (tira e
 * depois põe, uma chamada por tag), "Cancelar" e clicar fora descartam. Criar tag grava
 * na hora e já entra marcada. Só o desenho é o da nova interface.
 */
import { useRef, useState, type ReactNode, type RefObject } from "react";

import { D4TagPicker, useD4Choice } from "@/components/crm/d4";
import { useAddDealTag, useDealTags, useRemoveDealTag } from "@/features/pipeline-v2/hooks";
import type { StatusFilter } from "@/features/pipeline-v2/api";
import type { DealTag } from "@/features/pipeline-v2/api/deal-tags";

type Props = {
  dealId: string | null;
  currentTags: DealTag[];
  pipelineId: string | null;
  statusFilter?: StatusFilter;
};

export function DealTagsDraftD4({ trigger, ...props }: Props & { trigger: ReactNode }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(anchor);
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="touch-target-40 inline-flex shrink-0 items-center justify-center"
        disabled={!props.dealId}
        aria-haspopup="listbox"
        aria-expanded={choice.open}
        onClick={choice.toggle}
      >
        {trigger}
      </button>
      {choice.open ? <Draft key={props.dealId} {...props} anchor={anchor} layer={choice.layer} onClose={choice.close} /> : null}
    </>
  );
}

/** Montado só com a lista aberta: abrir de novo recomeça das tags do negócio. */
function Draft({ dealId, currentTags, pipelineId, statusFilter = "OPEN", anchor, layer, onClose }: Props & {
  anchor: RefObject<HTMLButtonElement | null>;
  layer: ReturnType<typeof useD4Choice>["layer"];
  onClose: () => void;
}) {
  const tagsQuery = useDealTags(true);
  const add = useAddDealTag(pipelineId, statusFilter);
  const remove = useRemoveDealTag(pipelineId, statusFilter);
  const [saved, setSaved] = useState(() => currentTags.map((t) => t.id));
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const toAdd = draft.filter((id) => !saved.includes(id));
  const toRemove = saved.filter((id) => !draft.includes(id));
  const busy = saving || add.isPending;

  async function save() {
    if (!dealId || busy) return;
    setSaving(true);
    try {
      for (const tagId of toRemove) await remove.mutateAsync({ dealId, tagId });
      for (const tagId of toAdd) await add.mutateAsync({ dealId, tagId });
      onClose();
    } catch {
      // O aviso vem dos hooks; a lista fica aberta com o rascunho para tentar de novo.
    } finally {
      setSaving(false);
    }
  }

  async function create(name: string) {
    if (!dealId || busy) return;
    try {
      await add.mutateAsync({ dealId, tagName: name });
      const { data } = await tagsQuery.refetch();
      const created = data?.find((t) => t.name.toLowerCase() === name.toLowerCase());
      if (!created) return;
      setSaved((ids) => [...ids, created.id]);
      setDraft((ids) => [...ids, created.id]);
    } catch {
      // O aviso vem dos hooks.
    }
  }

  return (
    <D4TagPicker
      {...layer}
      anchor={anchor}
      align="start"
      label="Tags do negócio"
      tags={tagsQuery.data ?? []}
      value={draft}
      onValueChange={setDraft}
      busy={busy}
      loading={tagsQuery.isLoading}
      failed={tagsQuery.isError}
      onRetry={() => void tagsQuery.refetch()}
      onCreate={(name) => void create(name)}
      draft={{
        dirty: toAdd.length > 0 || toRemove.length > 0,
        saving,
        onCancel: onClose,
        onSave: () => void save(),
      }}
    />
  );
}
