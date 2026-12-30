"use client";

/**
 * Aba Linha do tempo da ficha do negócio na nova interface (protótipo d4-b.js, `timelineHtml`).
 * Só desenho: os eventos são os que `DealTimelineTab` já busca, com a mesma frase da aba da conversa.
 */
import Link from "next/link";
import { IconCircleCheck, IconCircleX, IconHistory, IconUser, type Icon } from "@tabler/icons-react";

import { D4State } from "@/components/crm/d4/d4-state";
import { D4Timeline, type D4TimelineEntry } from "@/components/crm/d4/d4-timeline";
import { automationOrigin } from "@/components/crm/feed/event-config";
import { timelineEntryD4 } from "@/features/inbox-v2/extras/conversation-timeline-d4";
import type { DealTimelineEvent } from "@/features/pipeline-v2/api";

/** Tipos que só a aba do negócio conhece (fora do `EVENT_CONFIG`). */
const DEAL_ONLY: Record<string, (Pick<D4TimelineEntry, "text" | "mile" | "tone"> & { icon: Icon }) | undefined> = {
  WON: { text: "Negócio ganho", icon: IconCircleCheck, mile: true, tone: "success" },
  LOST: { text: "Negócio perdido", icon: IconCircleX, mile: true },
  ASSIGNED: { text: "Responsável alterado", icon: IconUser, mile: false },
};

export function dealTimelineEntryD4(ev: DealTimelineEvent): D4TimelineEntry {
  const entry = timelineEntryD4({
    id: ev.id,
    type: ev.type,
    occurredAt: ev.createdAt,
    newValue: ev.newValue,
    entityLabel: ev.entityLabel,
    meta: ev.meta ?? {},
  });
  const origin = automationOrigin(ev.meta);
  // Sem o motivo, a descrição repete o rótulo ("Falha no envio: Falha no envio").
  const [label, ...rest] = entry.text.split(": ");
  return {
    ...entry,
    text: rest.join(": ") === label ? label : entry.text,
    ...DEAL_ONLY[ev.type],
    by: ev.user?.name,
    origin: origin ? (
      origin.automationId ? (
        <Link href={`/automations/${origin.automationId}`}>{origin.text}</Link>
      ) : (
        origin.text
      )
    ) : undefined,
  };
}

export function DealTimelineD4({
  events,
  isLoading,
  isError,
}: {
  events: DealTimelineEvent[];
  isLoading: boolean;
  isError: boolean;
}) {
  if (isLoading) return <D4State kind="loading" title="Carregando a linha do tempo" />;
  if (isError) {
    return (
      <D4State
        kind="error"
        title="Não foi possível carregar a linha do tempo"
        text="Confira a conexão e abra esta aba de novo."
      />
    );
  }
  if (events.length === 0) {
    return (
      <D4State
        icon={IconHistory}
        title="Nenhum evento neste negócio"
        text="Mudanças de etapa, situação e responsável aparecem aqui."
      />
    );
  }
  return (
    <div className="d4-tlpane" data-deal="">
      <D4Timeline entries={events.map(dealTimelineEntryD4)} />
    </div>
  );
}
