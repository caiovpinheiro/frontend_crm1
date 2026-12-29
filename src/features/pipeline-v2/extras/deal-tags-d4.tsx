"use client";

/**
 * Etiquetas do negócio na nova interface (D4): até 2, "+N" e o botão que abre a
 * lista. Mesmas chamadas e o mesmo cache de hoje: na Inbox, os do
 * `DealTagsPopover`; com `board` (Kanban e Flow), os do `TagsPopover`, que
 * também atualiza o card na hora e permite criar tag. No Pipeline marcar e
 * desmarcar é rascunho até "Salvar", como no `TagsPopover`; na Inbox grava a cada clique.
 */
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4ChoiceLayer, D4Tag, D4TagList, splitTagsD4, useD4Choice } from "@/components/crm/d4";
import { useAddDealTag, useDealTags, useRemoveDealTag } from "@/features/pipeline-v2/hooks";
import { addDealTag, listTags, removeDealTag, type DealTag } from "@/features/pipeline-v2/api/deal-tags";

export function DealTagsD4({
  dealId,
  currentTags,
  board = false,
}: {
  dealId: string | null;
  currentTags: DealTag[];
  /** Dentro do Pipeline: atualiza os cards e permite criar tag. */
  board?: boolean;
}) {
  const qc = useQueryClient();
  const anchor = useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(anchor);
  const boardTags = useDealTags(choice.open && board);
  const addToBoard = useAddDealTag(null);
  const removeFromBoard = useRemoveDealTag(null);
  const inboxTags = useQuery<DealTag[]>({
    queryKey: ["pipeline-v2-tags"],
    queryFn: listTags,
    enabled: choice.open && !board,
    staleTime: 60_000,
  });
  const tagsQuery = board ? boardTags : inboxTags;
  const save = useMutation<unknown, Error, { add: string[]; remove: string[]; create?: string }>({
    // Uma chamada por tag, em ordem: "Limpar" tira todas pelo mesmo caminho de tirar uma.
    mutationFn: async ({ add, remove, create }) => {
      if (!dealId) throw new Error("Negócio não encontrado.");
      if (board) {
        if (create) await addToBoard.mutateAsync({ dealId, tagName: create });
        for (const tagId of remove) await removeFromBoard.mutateAsync({ dealId, tagId });
        for (const tagId of add) await addToBoard.mutateAsync({ dealId, tagId });
        return;
      }
      for (const tagId of add) await addDealTag(dealId, { tagId });
      for (const tagId of remove) await removeDealTag(dealId, tagId);
    },
    // Também depois de erro: parte das tags pode já ter sido gravada.
    // Espera o negócio recarregar: até lá a lista fica travada e um clique não repete a gravação.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["contact-sidebar"] });
      if (!board) void qc.invalidateQueries({ queryKey: ["pipeline-board"] });
      return qc.invalidateQueries({ queryKey: ["deal-detail-v2"] });
    },
    // No Pipeline o aviso já vem dos próprios hooks.
    onError: (err) => board || toast.error(err.message || "Falha ao salvar tag"),
  });

  const selected = useMemo(() => currentTags.map((t) => t.id), [currentTags]);
  const { visible, hidden } = splitTagsD4(currentTags);

  /** Pipeline: o que estava marcado ao abrir e o que a pessoa marcou; fechar sem salvar descarta. */
  const [baseline, setBaseline] = useState<string[]>([]);
  const [draft, setDraft] = useState<string[]>([]);
  const value = board ? draft : selected;
  const base = board ? baseline : selected;

  function diff(next: string[]) {
    return { add: next.filter((id) => !base.includes(id)), remove: base.filter((id) => !next.includes(id)) };
  }
  const pending = diff(value);
  const hasChanges = pending.add.length > 0 || pending.remove.length > 0;

  function change(next: string[]) {
    if (save.isPending) return;
    if (board) return setDraft(next);
    const d = diff(next);
    if (d.add.length || d.remove.length) save.mutate(d);
  }

  function toggle() {
    if (!choice.open) {
      setBaseline(selected);
      setDraft(selected);
    }
    choice.toggle();
  }

  /** Criar grava na hora (como hoje) e a tag nova já entra marcada. */
  function create(name: string) {
    if (save.isPending) return;
    save.mutate(
      { add: [], remove: [], create: name },
      {
        onSuccess: async () => {
          const { data } = await boardTags.refetch();
          const made = data?.find((t) => t.name.toLowerCase() === name.trim().toLowerCase());
          if (!made) return;
          setBaseline((b) => [...b.filter((id) => id !== made.id), made.id]);
          setDraft((d) => [...d.filter((id) => id !== made.id), made.id]);
        },
      },
    );
  }

  return (
    <div className="d4-ficha-tags">
      {visible.map((t) => (
        <D4Tag key={t.id} tag={t} />
      ))}
      {hidden > 0 ? (
        <span
          className="d4-ficha-tag-more"
          title={currentTags
            .slice(visible.length)
            .map((t) => t.name)
            .join(", ")}
        >
          +{hidden}
        </span>
      ) : null}
      <button
        ref={anchor}
        type="button"
        className="d4-ficha-tag-add"
        disabled={!dealId}
        aria-haspopup="listbox"
        aria-expanded={choice.open}
        aria-label="Editar tags do negócio"
        title="Editar tags"
        onClick={toggle}
      >
        <IconPlus aria-hidden />
      </button>
      <D4ChoiceLayer {...choice.layer} width={260} anchor={anchor} align="end" label="Tags do negócio" title="Tags do negócio">
        <D4TagList
          searchable
          searchPlaceholder="Buscar tag…"
          label="Tags do negócio"
          tags={(tagsQuery.data ?? []).map((t) => ({ ...t, disabled: save.isPending }))}
          value={value}
          onValueChange={change}
          loading={tagsQuery.isLoading}
          error={tagsQuery.isError ? "Não foi possível carregar as tags." : undefined}
          onRetry={() => void tagsQuery.refetch()}
          emptyText="Nenhuma tag encontrada."
          onCreate={board ? create : undefined}
        />
        {board ? (
          <div className="flex justify-end gap-2 p-2">
            <ButtonGlass type="button" variant="glass" size="sm" className="h-10 max-md:h-11" disabled={save.isPending} onClick={choice.close}>
              Cancelar
            </ButtonGlass>
            <ButtonGlass
              type="button"
              variant="primary"
              size="sm"
              className="h-10 max-md:h-11"
              disabled={!hasChanges || save.isPending}
              onClick={() => save.mutate(pending, { onSuccess: choice.close })}
            >
              {save.isPending ? "Salvando…" : "Salvar"}
            </ButtonGlass>
          </div>
        ) : null}
      </D4ChoiceLayer>
    </div>
  );
}
