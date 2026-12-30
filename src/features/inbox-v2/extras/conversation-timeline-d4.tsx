"use client";

/**
 * Aba Linha do tempo da conversa na nova interface (protótipo d4-b.js, `flTabBody` "tl").
 * Só desenho: os eventos são os que `ConversationTimelineTab` já busca.
 */
import { IconArrowsSplit, IconClock, IconHistory, IconPlus, type Icon } from "@tabler/icons-react";

import { D4State } from "@/components/crm/d4/d4-state";
import { D4Timeline, type D4TimelineEntry } from "@/components/crm/d4/d4-timeline";
import { EVENT_CONFIG, eventDescription, type FeedEvent } from "@/components/crm/feed/event-config";
import { formatCurrency } from "@/lib/utils";

const NOTE_TYPES = new Set(["NOTE_ADDED", "NOTE_UPDATED", "NOTE_DELETED"]);

/** Ícones do protótipo (d4-b.js, `TL_IC`) que diferem dos da interface clássica. */
const TL_ICON: Record<string, Icon> = { CREATED: IconPlus, STAGE_CHANGED: IconArrowsSplit };

/** O servidor grava o valor do negócio como texto ("15900", "15900.5"). Só número puro vira dinheiro. */
function plainMoney(v: unknown): string | null {
  const text = typeof v === "number" ? String(v) : v;
  return typeof text === "string" && /^\d+(\.\d+)?$/.test(text) ? formatCurrency(Number(text)) : null;
}

function sentence(ev: FeedEvent, label: string): string {
  const name = (side: unknown) => (side as { name?: string } | undefined)?.name;
  if (ev.type === "CREATED") return "Criou o negócio";
  if (ev.type === "CONTACT_CREATED") return "Criou o contato";
  if (ev.type === "STAGE_CHANGED") {
    const from = name(ev.meta?.from) ?? ev.oldValue;
    const to = name(ev.meta?.to) ?? ev.newValue;
    if (from && to) return `Moveu de ${from} para ${to}`;
  }
  if (ev.type === "FIELD_UPDATED" && (ev.meta?.field ?? ev.field) === "value") {
    const from = plainMoney(ev.meta?.from ?? ev.oldValue);
    const to = plainMoney(ev.meta?.to ?? ev.newValue);
    if (from && to) return `Alterou o valor de ${from} para ${to}`;
  }
  const desc = eventDescription(ev);
  return desc ? `${label}: ${desc}` : label;
}

/** Tipo que o CRM ainda não conhece: "ALGO_NOVO" vira "Algo novo". */
function prettifyType(type: string): string {
  const lower = type.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function timelineEntryD4(ev: FeedEvent): D4TimelineEntry {
  const cfg = EVENT_CONFIG[ev.type];
  const won = ev.type === "STATUS_CHANGED" && (ev.meta?.to ?? ev.newValue) === "WON";
  return {
    key: ev.id,
    at: new Date(ev.occurredAt),
    icon: TL_ICON[ev.type] ?? cfg?.Icon ?? IconClock,
    // Protótipo: etapa, criação e valor do negócio são marcos.
    mile:
      ev.type === "CREATED" ||
      ev.type === "STAGE_CHANGED" ||
      ev.type === "STATUS_CHANGED" ||
      (ev.type === "FIELD_UPDATED" && (ev.meta?.field ?? ev.field) === "value"),
    tone: NOTE_TYPES.has(ev.type) ? "note" : won || ev.type === "ACTIVITY_COMPLETED" ? "success" : undefined,
    text: sentence(ev, cfg?.label ?? prettifyType(ev.type)),
    by: ev.actorUser?.name ?? ev.actorLabel,
  };
}

export function ConversationTimelineD4({
  hasConversation,
  events,
  isLoading,
  isError,
  onRetry,
  hasMore,
  loadingMore,
  onLoadMore,
}: {
  hasConversation: boolean;
  events: FeedEvent[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  if (!hasConversation) return <D4State icon={IconHistory} title="Selecione uma conversa" />;
  if (isLoading) return <D4State kind="loading" title="Carregando a linha do tempo" />;
  if (isError) {
    return (
      <D4State
        kind="error"
        title="Não foi possível carregar a linha do tempo"
        text="Confira a conexão e tente de novo."
        actions={
          <button type="button" className="d4-btn" onClick={onRetry}>
            Tentar de novo
          </button>
        }
      />
    );
  }
  if (events.length === 0) {
    return (
      <D4State
        icon={IconHistory}
        title="Nenhum evento nesta conversa"
        text="Atribuições, tags e mudanças de etapa aparecem aqui."
      />
    );
  }
  return (
    <div className="d4-tlpane">
      <D4Timeline entries={events.map(timelineEntryD4)} />
      {hasMore ? (
        <button type="button" className="d4-btn" disabled={loadingMore} onClick={onLoadMore}>
          {loadingMore ? "Carregando…" : "Carregar mais"}
        </button>
      ) : null}
    </div>
  );
}
