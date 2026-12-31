"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { IconDots } from "@tabler/icons-react";

import type { BoardStage } from "@/components/pipeline/kanban-board";
import type { BoardDeal } from "@/components/pipeline/kanban-types";
import { D4OwnerPill, D4StagePill } from "@/components/crm/d4";
import {
  dealListOpenHref,
  type DealListRow,
  type DealListRowActionsD4,
} from "@/components/crm/deal-list-table";
import { DealMoveStageButton } from "@/components/sales-hub/deal-actions";
import { AssigneePopover, DealActionsMenu } from "@/features/pipeline-v2/extras";
import { DealTagsDraftD4 } from "@/features/pipeline-v2/extras/deal-tags-draft-d4";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { DealCardD4TagsTrigger } from "@/components/crm/deal-card-d4";
import type { PipelineListStageDto, StatusFilter } from "@/features/pipeline-v2/api";
import { useCan } from "@/hooks/use-my-permissions";

type Ctx = {
  pipelineId: string;
  statusFilter: StatusFilter;
  stages: BoardStage[];
};

/** Cor da pílula: 1–4 pela posição da etapa; ganho e perdido à parte (como a célula só de leitura). */
function toneOf(d: DealListRow) {
  return d.status === "WON" ? "won" : d.status === "LOST" ? "lost" : (d.stagePosition ?? 0) + 1;
}

/** Pílula da etapa: abre o mesmo "Mover de etapa" do Kanban/Flow D4 (com motivo de perda). */
function StageCellD4({ deal, ctx, openRequest }: { deal: DealListRow; ctx: Ctx; openRequest: number }) {
  if (!deal.stageId) return <D4StagePill name={deal.stageName} tone={toneOf(deal)} />;
  // O botão só usa `id` e `stageId` do negócio.
  const moveDeal = { id: deal.id, stageId: deal.stageId } as BoardDeal & { stageId: string };
  return (
    <DealMoveStageButton
      deal={moveDeal}
      stages={ctx.stages}
      pipelineId={ctx.pipelineId}
      statusFilter={ctx.statusFilter}
      d4={{ name: deal.stageName, tone: toneOf(deal) }}
      openRequest={openRequest}
    />
  );
}

/** Pílula do responsável: o mesmo popover do Kanban D4 (permissões dentro dele). */
function OwnerCellD4({ deal, ctx, openRequest }: { deal: DealListRow; ctx: Ctx; openRequest: number }) {
  return (
    <AssigneePopover
      dealId={deal.id}
      currentOwnerId={deal.ownerId ?? null}
      currentOwnerName={deal.ownerName ?? null}
      pipelineId={ctx.pipelineId}
      statusFilter={ctx.statusFilter}
      openRequest={openRequest}
      trigger={
        deal.ownerName ? (
          <D4OwnerPill
            trigger
            name={deal.ownerName}
            imageUrl={deal.ownerAvatarUrl ?? null}
          />
        ) : (
          <span className="d4-btn" data-variant="ghost">
            + Responsável
          </span>
        )
      }
    />
  );
}

/** "⋯": Abrir, Mover de etapa, Trocar responsável, Ganho/Perdido ou Reabrir, Duplicar, Excluir. */
function MoreCellD4({
  deal,
  ctx,
  onMoveStage,
  onChangeOwner,
}: {
  deal: DealListRow;
  ctx: Ctx;
  onMoveStage: () => void;
  onChangeOwner: () => void;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  // Mesma regra do Kanban D4: trocar dono exige transfer_owner; sem dono, deal:edit basta.
  const canTransferOwner = useCan("deal:transfer_owner");
  const canEditDeal = useCan("deal:edit");
  const canChangeOwner = canTransferOwner || (canEditDeal && !deal.ownerId);
  return (
    <DealActionsMenu
      variant="d4"
      dealId={deal.id}
      currentStatus={deal.status}
      pipelineId={ctx.pipelineId}
      statusFilter={ctx.statusFilter}
      onOpen={() => router.push(dealListOpenHref(deal.number))}
      onMoveStage={deal.stageId ? onMoveStage : undefined}
      onChangeOwner={canChangeOwner ? onChangeOwner : undefined}
      onDeleted={() => void qc.invalidateQueries({ queryKey: ["deals-list"] })}
      ariaLabel={`Mais ações de ${deal.dealTitle}`}
      trigger={
        <D4Tip>
          <span className="d4-btn" data-variant="icon" title="Mais ações">
            <IconDots aria-hidden />
          </span>
        </D4Tip>
      }
    />
  );
}

/**
 * Ações na linha da Lista D4 (protótipo `dealMenu`, `stagePill`, `ownerBtn`).
 * Os menus reaproveitados atualizam o cache do quadro; com a Lista aberta,
 * qualquer alteração concluída recarrega a página da Lista.
 */
export function useDealListRowActionsD4({
  enabled,
  pipelineId,
  pipelineStages,
  statusFilter,
}: {
  enabled: boolean;
  pipelineId: string | null;
  pipelineStages: readonly PipelineListStageDto[] | undefined;
  statusFilter: StatusFilter;
}): DealListRowActionsD4 | undefined {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    return qc.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "success") {
        void qc.invalidateQueries({ queryKey: ["deals-list"] });
      }
    });
  }, [enabled, qc]);

  return useMemo(() => {
    if (!enabled || !pipelineId) return undefined;
    const stages = (pipelineStages ?? []).map(
      (s) =>
        ({
          id: s.id,
          name: s.name,
          color: s.color ?? "",
          position: s.position,
          winProbability: 0,
          rottingDays: 0,
          pipelineId,
          isWon: s.isWon,
          isLost: s.isLost,
          deals: [],
        }) satisfies BoardStage,
    );
    const ctx: Ctx = { pipelineId, statusFilter, stages };
    return {
      stage: (deal, { openRequest }) => <StageCellD4 deal={deal} ctx={ctx} openRequest={openRequest} />,
      owner: (deal, { openRequest }) => <OwnerCellD4 deal={deal} ctx={ctx} openRequest={openRequest} />,
      more: (deal, { onMoveStage, onChangeOwner }) => (
        <MoreCellD4 deal={deal} ctx={ctx} onMoveStage={onMoveStage} onChangeOwner={onChangeOwner} />
      ),
      // "+" das tags (a mesma peça do Kanban D4); ao salvar, a Lista recarrega (assinatura acima).
      tags: (deal) => (
        <DealTagsDraftD4
          dealId={deal.id}
          currentTags={deal.tags ?? []}
          pipelineId={pipelineId}
          statusFilter={statusFilter}
          trigger={<DealCardD4TagsTrigger hasTags={(deal.tags?.length ?? 0) > 0} />}
        />
      ),
    };
  }, [enabled, pipelineId, pipelineStages, statusFilter]);
}
