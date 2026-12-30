/** @vitest-environment jsdom */
/** Linha do tempo do negócio: a D4 mostra todos os tipos que a clássica mostra; a clássica não muda. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EVENT_CONFIG } from "@/components/crm/feed/event-config";
import type { DealTimelineEvent } from "@/features/pipeline-v2/api";

const h = vi.hoisted(() => ({ useDealTimeline: vi.fn() }));
vi.mock("@/features/pipeline-v2/hooks", () => ({ useDealTimeline: h.useDealTimeline }));

import { DealTimelineTab } from "../deal-timeline-tab";
import { dealTimelineEntryD4 } from "../deal-timeline-d4";

/** Os tipos saem do próprio arquivo da aba clássica: tipo novo lá entra aqui sozinho. */
const source = readFileSync(join(process.cwd(), "src/features/pipeline-v2/extras/deal-timeline-tab.tsx"), "utf8");
const LOCAL = [...source.matchAll(/^ {2}([A-Z_]+): \{ label:/gm)].map((m) => m[1]);
const TYPES = [...new Set([...LOCAL, ...Object.keys(EVENT_CONFIG)])];

const ev = (over: Partial<DealTimelineEvent>): DealTimelineEvent => ({ id: "e", type: "CREATED", createdAt: "2020-12-02T10:14:00", ...over });
const setup = (over: object) => {
  h.useDealTimeline.mockReturnValue({ data: [], isLoading: false, isError: false, ...over });
  return render(<DealTimelineTab dealId="d1" />);
};

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

describe("Linha do tempo do negócio (D4)", () => {
  beforeEach(() => document.documentElement.classList.add("ui-d4"));

  it("nenhum tipo some, e todos têm frase e ícone", () => {
    expect(LOCAL).toHaveLength(32);
    const { container } = setup({ data: TYPES.map((type, i) => ev({ id: String(i), type })) });
    expect(container.querySelectorAll(".d4-tl-item")).toHaveLength(TYPES.length);
    for (const type of TYPES) {
      const { text, icon } = dealTimelineEntryD4(ev({ type }));
      expect(icon, type).toBeTruthy();
      expect(text, type).not.toMatch(/undefined|null|[A-Z]_[A-Z]|Negocio|Estagio|Responsavel|Automacao|Acao /);
      expect(text.trim(), type).not.toBe("");
    }
  });

  it("tipos só do negócio, desconhecido e texto repetido", () => {
    expect(dealTimelineEntryD4(ev({ type: "WON" }))).toMatchObject({ text: "Negócio ganho", mile: true, tone: "success" });
    expect(dealTimelineEntryD4(ev({ type: "LOST" })).text).toBe("Negócio perdido");
    expect(dealTimelineEntryD4(ev({ type: "ASSIGNED" })).text).toBe("Responsável alterado");
    expect(dealTimelineEntryD4(ev({ type: "ALGO_NOVO" }))).toMatchObject({ text: "Algo novo", mile: false });
    expect(dealTimelineEntryD4(ev({ type: "MESSAGE_FAILED" })).text).toBe("Falha no envio");
  });

  it("mudança de valor sai em reais, com a mesma frase da linha do tempo da conversa", () => {
    const text = dealTimelineEntryD4(ev({ type: "FIELD_UPDATED", meta: { field: "value", from: "24000", to: "28500" } })).text;
    expect(text.replace(/\s/g, " ")).toBe("Alterou o valor de R$ 24.000,00 para R$ 28.500,00");
  });

  it("por dia, só a hora à direita, com autor e a automação de origem", () => {
    setup({
      data: [
        ev({
          id: "2",
          type: "STAGE_CHANGED",
          createdAt: "2020-12-04T15:52:00",
          user: { name: "Marina" },
          meta: { from: { name: "Proposta" }, to: { name: "Negociação" }, automationOrigin: { automationId: "a1", automationName: "Boas-vindas", stepNumber: 3 } },
        }),
        ev({ id: "1" }),
      ],
    });
    expect(screen.getAllByRole("heading", { level: 3 }).map((e) => e.textContent)).toEqual(["4 de dezembro de 2020", "2 de dezembro de 2020"]);
    expect(screen.getByText("Moveu de Proposta para Negociação")).toBeTruthy();
    expect(screen.getByText("Marina")).toBeTruthy();
    expect(screen.getByText("15:52")).toBeTruthy();
    expect(screen.getByRole("link", { name: "via automação «Boas-vindas» · card #3" }).getAttribute("href")).toBe("/automations/a1");
  });

  it("todo item mostra o horário, e o número de atividades é o dos itens recolhidos do dia", () => {
    const { container } = setup({
      data: [
        ev({ id: "1", type: "STAGE_CHANGED", createdAt: "2020-12-04T15:52:00" }),
        ev({ id: "2", type: "TAG_ADDED", createdAt: "2020-12-04T14:05:00" }),
        ev({ id: "3", type: "NOTE_ADDED", createdAt: "2020-12-04T09:30:00" }),
        ev({ id: "4", type: "ALGO_NOVO", createdAt: "2020-12-04T00:07:00" }),
        ev({ id: "5", type: "TAG_REMOVED", createdAt: "2020-12-03T08:01:00" }),
        ev({ id: "6", type: "CREATED", createdAt: "2020-12-02T10:14:00" }),
      ],
    });
    const items = [...container.querySelectorAll(".d4-tl-item")];
    expect(items.map((i) => i.querySelector("time")?.textContent)).toEqual(["15:52", "14:05", "09:30", "00:07", "08:01", "10:14"]);
    const more = [...container.querySelectorAll("details")];
    expect(more.map((d) => [d.querySelector("summary")?.textContent, d.querySelectorAll(".d4-tl-item").length])).toEqual([
      ["3 atividades em detalhe", 3],
      ["1 atividade em detalhe", 1],
    ]);
    // Dentro do "em detalhe" o horário também está lá, no dia aberto e no recolhido.
    expect(more.map((d) => d.querySelectorAll("time").length)).toEqual([3, 1]);
  });

  it("carregando, erro e vazio", () => {
    setup({ isLoading: true });
    expect(screen.getByText("Carregando a linha do tempo")).toBeTruthy();
    cleanup();
    setup({ isError: true });
    expect(screen.getByRole("alert").textContent).toContain("Não foi possível carregar a linha do tempo");
    cleanup();
    setup({});
    expect(screen.getByText("Nenhum evento neste negócio")).toBeTruthy();
  });
});

describe("Linha do tempo do negócio (clássica)", () => {
  it("continua como na produção", () => {
    const { container } = setup({ data: [ev({ type: "STAGE_CHANGED", meta: { from: { name: "A" }, to: { name: "B" } } })] });
    expect(screen.getByText("Estagio alterado")).toBeTruthy();
    expect(screen.getByText("A → B")).toBeTruthy();
    expect(screen.getByText(/02\/12\/2020/)).toBeTruthy();
    expect(container.querySelector("[class*='d4-']")).toBeNull();
  });
});
