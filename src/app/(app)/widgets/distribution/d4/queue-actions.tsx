"use client";

import { IconArrowsShuffle, IconUserPlus } from "@tabler/icons-react";

import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import type { PendingDistributionDto } from "@/features/distribution/types";
import type { QueueItem } from "@/lib/distribution-data";

export const QUEUE_ACTIONS_PENDING = "Dado pendente: ainda não dá para distribuir ou escolher a pessoa por aqui.";

/** Selo no cabeçalho da fila: explica os botões desligados das linhas. */
export function QueueActionsPending() {
  return <D4PendingBadge title={QUEUE_ACTIONS_PENDING} />;
}

/** "Distribuir" e "Escolher pessoa" do protótipo: à vista e desligados, porque a produção não tem estas ações. */
export function QueueRowActions({ p, q }: { p: PendingDistributionDto; q: QueueItem }) {
  const label = `${q.phone || q.contact}${p.number ? ` #${p.number}` : ""}`;
  return (
    <span className="d4-dist-qacts">
      <button type="button" className="d4-btn d4-btn-field" disabled title={QUEUE_ACTIONS_PENDING} aria-label={`Distribuir ${label}`}>
        <IconArrowsShuffle aria-hidden />
        <span>Distribuir</span>
      </button>
      <button type="button" className="d4-btn" data-variant="ghost" disabled title={QUEUE_ACTIONS_PENDING} aria-label={`Escolher pessoa para ${label}`}>
        <IconUserPlus aria-hidden />
        <span>Escolher pessoa</span>
      </button>
    </span>
  );
}
