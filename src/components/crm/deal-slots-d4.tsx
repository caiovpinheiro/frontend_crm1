"use client";

/**
 * Peças do painel do negócio na nova interface (D4) que o Pipeline injeta nos slots
 * do `DealDetailPanel`: a etapa (botão + menu de mover) e as ações do Flow. Só desenho:
 * quem monta decide o que acontece ao escolher (motivo de perda, permissão e gravação
 * continuam nas mesmas funções de antes).
 */
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { IconChevronDown } from "@tabler/icons-react";

import { D4Layer } from "@/components/crm/d4/d4-layer";
import { LossReasonDialog } from "@/components/pipeline/loss-reason-dialog";
import { useCan } from "@/hooks/use-my-permissions";
import { MoveToStageMenu, usePipelineMoveStages } from "@/features/pipeline-v2/extras/move-to-stage-menu";
import { useMoveDeal, type MoveVars } from "@/features/pipeline-v2/hooks/use-deal-mutations";
import { usePipelineLossReasons } from "@/features/pipeline-v2/hooks/use-pipeline-loss-reasons";

type MenuStages = ComponentProps<typeof MoveToStageMenu>["stages"];

/** Etapa do negócio: o nome abre o menu de mover (etapas, Ganho, Perdido e outro funil). */
export function DealStageD4({
  stages,
  currentStageId,
  currentPipelineId,
  isPending,
  canMove = true,
  onSelect,
  openRequest = 0,
  stageEnteredAt,
}: {
  /** Entrada na etapa atual (ISO): "atual · N d" no menu. */
  stageEnteredAt?: string | null;
  stages: MenuStages;
  currentStageId: string | null;
  currentPipelineId: string | null;
  isPending: boolean;
  canMove?: boolean;
  onSelect: (stageId: string, toPipelineId?: string | null) => void;
  /** D4: "Mover de etapa" do menu do negócio pede a abertura (cada incremento abre uma vez). */
  openRequest?: number;
}) {
  const [open, setOpen] = useState(false);
  // Ajuste durante a renderização (sem efeito): um pedido novo abre o menu, se puder mover.
  const [seenRequest, setSeenRequest] = useState(openRequest);
  if (openRequest !== seenRequest) {
    setSeenRequest(openRequest);
    if (canMove && !isPending) setOpen(true);
  }
  const anchor = useRef<HTMLButtonElement>(null);
  const current = stages.find((s) => s.id === currentStageId);
  return (
    <>
      <button
        ref={anchor}
        type="button"
        disabled={isPending || !canMove}
        title={canMove ? undefined : "Sem permissão para mover entre etapas"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-busy={isPending || undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="d4-sdot" aria-hidden="true" />
        <span>{current?.name ?? "Selecionar etapa"}</span>
        <IconChevronDown aria-hidden />
      </button>
      <D4Layer
        open={open}
        onClose={() => setOpen(false)}
        anchor={anchor}
        align="start"
        role="dialog"
        aria-label="Mover de etapa"
        className="d4-mv-pop"
      >
        <MoveToStageMenu
          variant="d4"
          stageEnteredAt={stageEnteredAt}
          stages={stages}
          currentStageId={currentStageId}
          currentPipelineId={currentPipelineId}
          isPending={isPending}
          onSelect={(id, toPipelineId) => {
            onSelect(id, toPipelineId);
            setOpen(false);
          }}
        />
      </D4Layer>
    </>
  );
}

/**
 * Etapa do negócio na coluna do Flow: mesma regra do `HubStageDropdown` (permissão
 * `deal:change_stage`, motivo da perda quando o funil exige) com o desenho da D4.
 */
export function HubDealStageD4({
  dealId,
  currentStageId,
  stages,
  pipelineId,
  statusFilter,
  openRequest,
  stageEnteredAt,
}: {
  stageEnteredAt?: string | null;
  dealId: string;
  currentStageId: string;
  stages: (MenuStages[number] & { id: string })[];
  pipelineId: string;
  statusFilter: Parameters<typeof useMoveDeal>[1];
  openRequest?: number;
}) {
  const [pendingLost, setPendingLost] = useState<MoveVars | null>(null);
  const canMove = useCan("deal:change_stage");
  const move = useMoveDeal(pipelineId, statusFilter);
  const lossMeta = usePipelineLossReasons(pipelineId, { enabled: !!pendingLost });
  const moveStages = usePipelineMoveStages(pipelineId, stages);

  // Funil sem motivo obrigatório: move direto, como o menu atual (uma vez por pedido).
  const fired = useRef<MoveVars | null>(null);
  useEffect(() => {
    if (!pendingLost || lossMeta.isPending || lossMeta.data?.lossReasonRequired) return;
    if (fired.current === pendingLost) return;
    fired.current = pendingLost;
    move.mutate(pendingLost, { onSettled: () => setPendingLost(null) });
  }, [pendingLost, lossMeta.isPending, lossMeta.data, move]);

  function requestMove(stageId: string, toPipelineId?: string | null) {
    if (!canMove || stageId === currentStageId) return;
    const vars: MoveVars = { dealId, fromStageId: currentStageId, toStageId: stageId, toPipelineId: toPipelineId ?? null };
    if (moveStages.find((s) => s.id === stageId)?.isLost) {
      setPendingLost(vars);
      return;
    }
    move.mutate(vars);
  }

  return (
    <>
      <DealStageD4
        stages={stages}
        currentStageId={currentStageId}
        currentPipelineId={pipelineId}
        isPending={move.isPending}
        canMove={canMove}
        onSelect={requestMove}
        openRequest={openRequest}
        stageEnteredAt={stageEnteredAt}
      />
      <LossReasonDialog
        open={!!pendingLost && !!lossMeta.data?.lossReasonRequired}
        onOpenChange={(o) => {
          if (!o) setPendingLost(null);
        }}
        pipelineId={pipelineId}
        title="Mover para Perdido"
        description="Informe o motivo da perda para concluir a movimentação."
        onConfirm={(reason) => {
          if (!pendingLost) return;
          move.mutate({ ...pendingLost, lostReason: reason });
          setPendingLost(null);
        }}
      />
    </>
  );
}
