"use client";

/*
 * ⋯ do cartão azul da Inbox, só na nova interface (protótipo `dealMenu`): abrir, mover de etapa,
 * trocar responsável, ganho, perdido ou reabrir. Mover e responsável abrem os mesmos controles do
 * cartão; ganho, perdido e reabrir fazem a mesma chamada do ⋯ do negócio no Pipeline
 * (`DealActionsMenu`), com o motivo da perda quando o funil exige.
 */

import { useQueryClient } from "@tanstack/react-query";
import {
  IconArrowsExchange,
  IconArrowsSplit,
  IconCircleX,
  IconDots,
  IconExternalLink,
  IconRefresh,
  IconTrophy,
  IconUser,
} from "@tabler/icons-react";
import { useState } from "react";

import { D4Menu, type D4MenuItem } from "@/components/crm/d4";
import { LossReasonDialog } from "@/components/pipeline/loss-reason-dialog";
import type { DealStatus } from "@/features/pipeline-v2/api";
import { usePipelineLossReasons, useSetDealStatus } from "@/features/pipeline-v2/hooks";

export interface InboxDealMenuD4Props {
  deal: { id: string; title: string; status?: string | null };
  pipelineId: string | null;
  onOpenPage: () => void;
  /** Sem ele (sem permissão ou sem etapas), o item não aparece. */
  onMoveStage?: () => void;
  /** Sem ele (sem permissão), o item não aparece. */
  onChangeOwner?: () => void;
  /** Outros negócios do contato ("Trocar de negócio"). */
  switchTo?: D4MenuItem[];
  /** Itens da ficha (ex.: modo de ver). */
  extra?: D4MenuItem[];
}

export function InboxDealMenuD4({ deal, pipelineId, onOpenPage, onMoveStage, onChangeOwner, switchTo = [], extra = [] }: InboxDealMenuD4Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [lostOpen, setLostOpen] = useState(false);
  const setStatus = useSetDealStatus(pipelineId);
  // Só com o menu ou a janela da perda abertos, como no ⋯ do Pipeline.
  const loss = usePipelineLossReasons(pipelineId, { enabled: open || lostOpen });
  const lossLoading = !!pipelineId && loss.isLoading;
  const isOpen = (deal.status ?? "OPEN").toUpperCase() === "OPEN";

  const apply = (status: DealStatus, lostReason?: string) =>
    setStatus.mutate(
      { dealId: deal.id, status, lostReason },
      // A ficha lê a etapa e a situação do contato: refaz a mesma consulta que "Mover de etapa" já refaz.
      { onSuccess: () => void qc.refetchQueries({ queryKey: ["contact-sidebar"], type: "active" }) },
    );

  const items: D4MenuItem[] = [
    { label: "Abrir página do negócio", icon: IconExternalLink, onSelect: onOpenPage },
    ...(onMoveStage
      ? [{ label: "Mover de etapa", description: "Escolher outra etapa do funil", icon: IconArrowsSplit, onSelect: onMoveStage }]
      : []),
    ...(onChangeOwner ? [{ label: "Trocar responsável", icon: IconUser, onSelect: onChangeOwner }] : []),
    ...(isOpen
      ? [
          { label: "Marcar como ganho", icon: IconTrophy, separated: true, disabled: setStatus.isPending, onSelect: () => apply("WON") },
          {
            label: "Marcar como perdido",
            icon: IconCircleX,
            disabled: setStatus.isPending || lossLoading,
            onSelect: () => (loss.data?.lossReasonRequired ? setLostOpen(true) : apply("LOST")),
          },
        ]
      : [{ label: "Reabrir negócio", icon: IconRefresh, separated: true, disabled: setStatus.isPending, onSelect: () => apply("OPEN") }]),
    ...(switchTo.length > 0 ? [{ label: "Trocar de negócio", icon: IconArrowsExchange, separated: true, children: switchTo }] : []),
    ...extra.map((item, i) => (i === 0 ? { ...item, separated: true } : item)),
  ];

  return (
    <>
      <D4Menu label={`Mais ações de ${deal.title}`} tip menuLabel="Ações do negócio" icon={IconDots} align="end" items={items} onOpenChange={setOpen} />
      <LossReasonDialog
        open={lostOpen}
        onOpenChange={setLostOpen}
        pipelineId={pipelineId}
        isPending={setStatus.isPending}
        summary={{ title: deal.title }}
        onConfirm={(reason) => {
          apply("LOST", reason);
          setLostOpen(false);
        }}
      />
    </>
  );
}
