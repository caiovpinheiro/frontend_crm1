"use client";

/**
 * "Distribuir" e "Escolher pessoa" em cada conversa da fila da aba Ao vivo.
 *
 * Nada acontece sozinho: cada botão abre uma confirmação com o nome da conversa
 * e o destino, e só o clique em confirmar faz uma chamada (uma por confirmação).
 *
 * Quem pode, igual ao que o servidor cobra:
 * - Distribuir: `distribution:execute` ou `conversation:claim` (POST /api/distribution/execute);
 * - Escolher pessoa: `conversation:transfer` ou `conversation:reassign_others`
 *   (POST /api/conversations/:id/actions, `assign`).
 */
import { useState } from "react";
import { IconArrowsShuffle, IconUserPlus } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Badge } from "@/components/crm/d4";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { DISTRIBUTION_PENDING_KEY, DISTRIBUTION_RESPONSIBLES_KEY, useExecuteDistribution } from "@/features/distribution/hooks";
import { applyDistributionToast } from "@/features/distribution/outcome-toast";
import { BLOCK_REASON_LABELS, type DistributionResponsibleDto, type PendingDistributionDto } from "@/features/distribution/types";
import { useAssignConversation } from "@/features/inbox-v2/hooks/use-conversation-actions";
import { useCan } from "@/hooks/use-my-permissions";
import type { QueueItem } from "@/lib/distribution-data";

import { PersonAvatar, displayName } from "./dist-parts";

type QueueRow = { p: PendingDistributionDto; q: QueueItem };

/** Nome da conversa como a fila mostra: contato (ou telefone) e número. */
export function conversationLabel({ p, q }: QueueRow): string {
  return `${q.phone || q.contact}${p.number ? ` #${p.number}` : ""}`;
}

function personHint(r: DistributionResponsibleDto): string {
  const state = r.eligible ? "Elegível" : r.blockedReasons[0] ? BLOCK_REASON_LABELS[r.blockedReasons[0]] : "Indisponível";
  return `${state} · fila ${r.queueCount}/${r.queueLimit}`;
}

function PickPersonDialog({
  row,
  people,
  onClose,
  onPick,
}: {
  row: QueueRow;
  people: DistributionResponsibleDto[];
  onClose: () => void;
  onPick: (person: DistributionResponsibleDto) => void;
}) {
  const [userId, setUserId] = useState<string | null>(null);
  const inDept = (r: DistributionResponsibleDto) => !!row.p.departmentId && !!r.departments?.some((d) => d.id === row.p.departmentId);
  const list = people
    .filter((r) => r.participates)
    .sort((a, b) => Number(inDept(b)) - Number(inDept(a)) || Number(b.eligible) - Number(a.eligible));
  const picked = list.find((r) => r.userId === userId);
  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Escolher quem recebe ${conversationLabel(row)}`}
      description="Quem não está elegível também pode receber: a escolha manual passa por cima das regras."
      size="md"
      className="d4-dist-dlg"
      footer={
        <>
          <ButtonGlass type="button" variant="glass" className={formDialogCancelClass} onClick={onClose}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass type="button" variant="primary" className={formDialogPrimaryClass} disabled={!picked} onClick={() => picked && onPick(picked)}>
            Entregar
          </ButtonGlass>
        </>
      }
    >
      {list.length === 0 ? (
        <p className="d4-meta">Ninguém participa da distribuição. Adicione consultores na aba Equipe.</p>
      ) : (
        <ul className="d4-dist-pick" role="radiogroup" aria-label="Consultor">
          {list.map((r) => (
            <li key={r.userId} role="presentation">
              <label className="d4-dist-pickr">
                <input type="radio" name="d4-dist-pick-person" className="d4-dist-radio" checked={userId === r.userId} onChange={() => setUserId(r.userId)} />
                <PersonAvatar r={r} />
                <span className="d4-dist-whon">
                  <strong>{displayName(r)}</strong>
                  <span className="d4-meta">{personHint(r)}</span>
                </span>
                {row.p.departmentId && !inDept(r) ? <D4Badge>Outro departamento</D4Badge> : null}
              </label>
            </li>
          ))}
        </ul>
      )}
    </FormDialog>
  );
}

/** Permissões, confirmações e chamadas da fila. Os botões de cada linha usam `QueueRowActions`. */
export function useQueueActions(people: DistributionResponsibleDto[]) {
  const canExecute = useCan("distribution:execute");
  const canClaim = useCan("conversation:claim");
  const canTransfer = useCan("conversation:transfer");
  const canReassign = useCan("conversation:reassign_others");
  const qc = useQueryClient();
  const execute = useExecuteDistribution();
  const assign = useAssignConversation();
  const { confirm, dialog } = useConfirm();
  const [picking, setPicking] = useState<QueueRow | null>(null);

  const distribute = (row: QueueRow) => {
    const label = conversationLabel(row);
    const { p, q } = row;
    void confirm({
      title: `Distribuir ${label}?`,
      description: p.departmentId
        ? `A conversa vai para quem as regras escolherem agora em ${q.department}. Se ninguém puder receber, ela continua na fila.`
        : "A conversa vai para quem as regras escolherem agora. Se ninguém puder receber, ela continua na fila.",
      confirmLabel: "Distribuir",
      pendingLabel: "Distribuindo…",
      action: async () => {
        const result = await execute.mutateAsync({
          conversationId: p.id,
          contactId: p.contactId ?? undefined,
          departmentIds: p.departmentId ? [p.departmentId] : undefined,
        });
        applyDistributionToast(toast, result, p.departmentName);
      },
    });
  };

  const deliver = (row: QueueRow, person: DistributionResponsibleDto) => {
    const label = conversationLabel(row);
    const name = displayName(person);
    setPicking(null);
    void confirm({
      title: `Entregar ${label} para ${name}?`,
      description: `A conversa sai da fila e ${name} passa a ser responsável por ela.${person.eligible ? "" : ` Agora: ${personHint(person)}.`}`,
      confirmLabel: "Entregar",
      pendingLabel: "Entregando…",
      action: async () => {
        await assign.mutateAsync({ conversationId: row.p.id, assignedToId: person.userId });
        void qc.invalidateQueries({ queryKey: DISTRIBUTION_PENDING_KEY });
        void qc.invalidateQueries({ queryKey: DISTRIBUTION_RESPONSIBLES_KEY });
        toast.success(`${label} foi para ${name}.`);
      },
    });
  };

  return {
    distribute: canExecute || canClaim ? distribute : null,
    pick: canTransfer || canReassign ? setPicking : null,
    dialogs: (
      <>
        {picking ? <PickPersonDialog key={picking.p.id} row={picking} people={people} onClose={() => setPicking(null)} onPick={(person) => deliver(picking, person)} /> : null}
        {dialog}
      </>
    ),
  };
}

export function QueueRowActions({ row, actions }: { row: QueueRow; actions: ReturnType<typeof useQueueActions> }) {
  const { distribute, pick } = actions;
  if (!distribute && !pick) return null;
  const label = conversationLabel(row);
  return (
    <span className="d4-dist-qacts">
      {distribute ? (
        <button type="button" className="d4-btn d4-dist-field" aria-label={`Distribuir ${label}`} onClick={() => distribute(row)}>
          <IconArrowsShuffle aria-hidden />
          <span>Distribuir</span>
        </button>
      ) : null}
      {pick ? (
        <button type="button" className="d4-btn" data-variant="ghost" aria-haspopup="dialog" aria-label={`Escolher pessoa para ${label}`} onClick={() => pick(row)}>
          <IconUserPlus aria-hidden />
          <span>Escolher pessoa</span>
        </button>
      ) : null}
    </span>
  );
}
