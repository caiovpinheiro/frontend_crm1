"use client";

/**
 * Etiquetas do negócio na nova interface (D4): até 2, "+N" e o botão que abre a
 * lista. Mesmas chamadas e o mesmo cache de hoje: na Inbox, os do
 * `DealTagsPopover`; com `board` (Kanban e Flow), os do `TagsPopover`, que
 * também atualiza o card na hora e permite criar tag.
 */
import { useMemo, useRef, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4ChoiceLayer, D4Tag, D4TagList, splitTagsD4, useD4Choice } from "@/components/crm/d4";
import { useAddDealTag, useDealTags, useRemoveDealTag } from "@/features/pipeline-v2/hooks";
import { addDealTag, listTags, removeDealTag, type DealTag } from "@/features/pipeline-v2/api/deal-tags";

export function DealTagsD4({
  dealId,
  currentTags,
  board = false,
  trigger,
}: {
  dealId: string | null;
  currentTags: DealTag[];
  /** Dentro do Pipeline: atualiza os cards e permite criar tag. */
  board?: boolean;
  /** Só o botão, sem as etiquetas (o card do funil já as desenha): o miolo do gatilho, com o nome dele. */
  trigger?: ReactNode;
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
        for (const tagId of add) await addToBoard.mutateAsync({ dealId, tagId });
        for (const tagId of remove) await removeFromBoard.mutateAsync({ dealId, tagId });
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
      return Promise.all([
        qc.invalidateQueries({ queryKey: ["deal-detail-v2"] }),
        // Na Lista do funil as tags vêm daqui; aproveita a recarga já em curso.
        qc.invalidateQueries({ queryKey: ["deals-list"] }, { cancelRefetch: false }),
      ]);
    },
    // No Pipeline o aviso já vem dos próprios hooks.
    onError: (err) => board || toast.error(err.message || "Falha ao salvar tag"),
  });

  const selected = useMemo(() => currentTags.map((t) => t.id), [currentTags]);
  const { visible, hidden } = splitTagsD4(currentTags);

  function change(next: string[]) {
    if (save.isPending) return;
    const add = next.filter((id) => !selected.includes(id));
    const remove = selected.filter((id) => !next.includes(id));
    if (add.length || remove.length) save.mutate({ add, remove });
  }

  const layer = (
    <D4ChoiceLayer
      {...choice.layer}
      width={260}
      anchor={anchor}
      align={trigger ? "start" : "end"}
      label="Tags do negócio"
      title="Tags do negócio"
    >
      <D4TagList
        searchable
        searchPlaceholder="Buscar tag…"
        label="Tags do negócio"
        tags={(tagsQuery.data ?? []).map((t) => ({ ...t, disabled: save.isPending }))}
        value={selected}
        onValueChange={change}
        loading={tagsQuery.isLoading}
        error={tagsQuery.isError ? "Não foi possível carregar as tags." : undefined}
        onRetry={() => void tagsQuery.refetch()}
        emptyText="Nenhuma tag encontrada."
        onCreate={board ? (name) => !save.isPending && save.mutate({ add: [], remove: [], create: name }) : undefined}
      />
    </D4ChoiceLayer>
  );

  if (trigger) {
    return (
      <>
        <button
          ref={anchor}
          type="button"
          className="touch-target-40 inline-flex shrink-0 items-center justify-center"
          disabled={!dealId}
          aria-haspopup="listbox"
          aria-expanded={choice.open}
          onClick={choice.toggle}
        >
          {trigger}
        </button>
        {layer}
      </>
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
        onClick={choice.toggle}
      >
        <IconPlus aria-hidden />
      </button>
      {layer}
    </div>
  );
}
