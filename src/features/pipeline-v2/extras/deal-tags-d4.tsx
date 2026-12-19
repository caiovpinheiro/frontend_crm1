"use client";

/**
 * Etiquetas do negócio na nova interface (D4): até 2, "+N" e o botão que abre a
 * lista. Mesmas chamadas e o mesmo cache do `DealTagsPopover` da interface atual.
 */
import { useMemo, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4ChoiceLayer, D4Tag, D4TagList, splitTagsD4, useD4Choice } from "@/components/crm/d4";
import { addDealTag, listTags, removeDealTag, type DealTag } from "@/features/pipeline-v2/api/deal-tags";

export function DealTagsD4({ dealId, currentTags }: { dealId: string | null; currentTags: DealTag[] }) {
  const qc = useQueryClient();
  const anchor = useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(anchor);
  const tagsQuery = useQuery<DealTag[]>({
    queryKey: ["pipeline-v2-tags"],
    queryFn: listTags,
    enabled: choice.open,
    staleTime: 60_000,
  });
  const save = useMutation<unknown, Error, { add: string[]; remove: string[] }>({
    // Uma chamada por tag, em ordem: "Limpar" tira todas pelo mesmo caminho de tirar uma.
    mutationFn: async ({ add, remove }) => {
      if (!dealId) throw new Error("Negócio não encontrado.");
      for (const tagId of add) await addDealTag(dealId, { tagId });
      for (const tagId of remove) await removeDealTag(dealId, tagId);
    },
    // Também depois de erro: parte das tags pode já ter sido gravada.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["deal-detail-v2"] });
      qc.invalidateQueries({ queryKey: ["contact-sidebar"] });
      qc.invalidateQueries({ queryKey: ["pipeline-board"] });
    },
    onError: (err) => toast.error(err.message || "Falha ao salvar tag"),
  });

  const selected = useMemo(() => currentTags.map((t) => t.id), [currentTags]);
  const { visible, hidden } = splitTagsD4(currentTags);

  function change(next: string[]) {
    if (save.isPending) return;
    const add = next.filter((id) => !selected.includes(id));
    const remove = selected.filter((id) => !next.includes(id));
    if (add.length || remove.length) save.mutate({ add, remove });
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
      <D4ChoiceLayer {...choice.layer} width={260} anchor={anchor} align="end" label="Tags do negócio" title="Tags do negócio">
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
        />
      </D4ChoiceLayer>
    </div>
  );
}
