/** @vitest-environment jsdom */
/** Aba Linha do tempo na D4: por dia, marcos à vista e frases montadas só com o que a API manda. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IconArrowsSplit, IconPlus } from "@tabler/icons-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FeedEvent } from "@/components/crm/feed/event-config";
import { ConversationTimelineD4, timelineEntryD4 } from "../conversation-timeline-d4";

afterEach(cleanup);

const ev = (over: Partial<FeedEvent>): FeedEvent => ({ id: "e", type: "CREATED", occurredAt: "2026-12-02T10:14:00", meta: {}, ...over });

function setup(events: FeedEvent[], over = {}) {
  const fns = { onRetry: vi.fn(), onLoadMore: vi.fn() };
  render(<ConversationTimelineD4 hasConversation events={events} isLoading={false} isError={false} hasMore={false} loadingMore={false} {...fns} {...over} />);
  return fns;
}

describe("aba Linha do tempo (D4)", () => {
  it("frases, marcos e autor", () => {
    const stage = timelineEntryD4(
      ev({ type: "STAGE_CHANGED", meta: { from: { name: "Proposta" }, to: { name: "Negociação" } }, actorUser: { id: "u", name: "Marina", avatarUrl: null } }),
    );
    expect(stage).toMatchObject({ text: "Moveu de Proposta para Negociação", mile: true, by: "Marina", icon: IconArrowsSplit });
    expect(timelineEntryD4(ev({}))).toMatchObject({ text: "Criou o negócio", icon: IconPlus });
    // Sem os nomes das etapas a frase não é inventada.
    expect(timelineEntryD4(ev({ type: "STAGE_CHANGED" })).text).toBe("Etapa alterada: ? → ?");
    expect(timelineEntryD4(ev({ type: "ALGO_NOVO" }))).toMatchObject({ text: "Algo novo", mile: false });
    expect(timelineEntryD4(ev({ type: "NOTE_ADDED", meta: { preview: "Pediu desconto" } })).tone).toBe("note");
  });

  it("valor do negócio: número puro vira dinheiro; o resto fica como estava", () => {
    const text = (meta: Record<string, unknown>, type = "FIELD_UPDATED") => timelineEntryD4(ev({ type, meta })).text.replace(/\u00a0/g, " ");
    expect(text({ field: "value", from: "15900", to: "18400.5" })).toBe("Alterou o valor de R$ 15.900,00 para R$ 18.400,50");
    expect(text({ field: "value", from: "0", to: "10" })).toBe("Alterou o valor de R$ 0,00 para R$ 10,00");
    expect(text({ field: "value", from: "15900", to: "a combinar" })).toBe("Campo atualizado: Valor: 15900 → a combinar");
    expect(text({ field: "value", from: "15.900,00", to: "18400" })).toBe("Campo atualizado: Valor: 15.900,00 → 18400");
    expect(text({ field: "value", from: "", to: "18400" })).toBe("Campo atualizado: Valor: vazio → 18400");
    expect(text({ field: "value", from: "15900", to: null })).toBe("Campo atualizado: Valor: 15900 → vazio");
    expect(text({ field: "title", from: "10", to: "20" })).toBe("Campo atualizado: Título: 10 → 20");
    expect(text({ field: "value", from: "10", to: "20" }, "CONTACT_FIELD_CHANGED")).not.toContain("R$");
  });

  it("agrupa por dia, com o resto em detalhe", () => {
    setup([
      ev({ id: "1", type: "STATUS_CHANGED", occurredAt: "2020-12-04T15:52:00", meta: { from: "OPEN", to: "WON" } }),
      ev({ id: "2", type: "TAG_ADDED", occurredAt: "2020-12-04T09:00:00", meta: { tagName: "VIP" } }),
      ev({ id: "3", occurredAt: "2020-12-02T10:14:00" }),
    ]);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "4 de dezembro de 2020",
      "2 de dezembro de 2020",
    ]);
    expect(screen.getByText("1 atividade em detalhe")).toBeTruthy();
    expect(screen.getByText("Criou o negócio")).toBeTruthy();
    expect(screen.getByText("15:52")).toBeTruthy();
  });

  it("erro, vazio e carregar mais", () => {
    const { onRetry } = setup([], { isError: true });
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    cleanup();
    setup([]);
    expect(screen.getByText("Nenhum evento nesta conversa")).toBeTruthy();
    cleanup();
    const { onLoadMore } = setup([ev({})], { hasMore: true });
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});
